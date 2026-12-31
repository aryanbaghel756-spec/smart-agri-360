from datetime import datetime, timezone
import json
import math
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.core.cache import cache
from app.core.ws_manager import ws_manager
from app.models.models import (
    Alert,
    Device,
    DeviceSettings,
    IrrigationLog,
    SensorReading,
)
from app.schemas.schemas import TelemetryIngestRequest

ML_PER_PCT = 6
PUMP_ML_PER_SEC = 25


def evaluate_sensor_reliability(
    payload: TelemetryIngestRequest, prev: Optional[SensorReading]
) -> Dict[str, str]:
    """Feature #3: Pre-decision sanity checks for disconnected probes, spikes, and conflicts."""
    health: Dict[str, str] = {
        "soilA": "OK",
        "soilB": "OK" if payload.soil.zone_b is not None else "NOT_CONNECTED",
        "dht11": "OK",
        "rain": "OK",
        "ldr": "OK",
        "waterLevel": "OK",
        "pir": "ALERT" if payload.animal_motion else "OK",
    }

    if payload.raw_soil_a is not None and (payload.raw_soil_a < 20 or payload.raw_soil_a > 4075):
        health["soilA"] = "FAULT"

    if prev is not None and not payload.pump_status and not prev.pump_status:
        if abs(payload.soil.zone_a - prev.soil_zone_a) > 45:
            health["soilA"] = "WARN"

    if (
        math.isnan(payload.environment.temperature)
        or math.isinf(payload.environment.temperature)
        or math.isnan(payload.environment.humidity)
        or math.isinf(payload.environment.humidity)
        or payload.environment.humidity <= 0
    ):
        health["dht11"] = "FAULT"

    if payload.rain_detected and payload.environment.humidity < 25:
        health["rain"] = "WARN"

    if payload.raw_water is not None and payload.raw_water > 4080:
        health["waterLevel"] = "FAULT"

    return health


def compute_plant_mood(
    soil_a: int,
    soil_b: Optional[int],
    water_level: int,
    rain: bool,
    motion: bool,
    pump_status: bool,
    pump_mode: str,
    cfg: DeviceSettings,
) -> str:
    if water_level < cfg.min_water_level_pct or motion or pump_mode == "LOCKED_TIMEOUT":
        return "ALERT"
    if pump_status:
        return "DRINKING"
    if rain:
        return "RAIN"
    if pump_mode == "AUTO_SOAK" or soil_a < cfg.zone_a_min_moisture or (
        soil_b is not None and soil_b < cfg.zone_b_min_moisture
    ):
        return "THIRSTY"
    return "HAPPY"


def _create_alert_if_new(
    db: Session,
    device: Device,
    alert_type: str,
    severity: str,
    title_en: str,
    title_hi: str,
    message_en: str,
    message_hi: str,
) -> None:
    if not device.farm_id:
        return
    latest = (
        db.query(Alert)
        .filter(Alert.farm_id == device.farm_id, Alert.alert_type == alert_type)
        .order_by(Alert.created_at.desc())
        .first()
    )
    if latest:
        age = (datetime.now(timezone.utc) - latest.created_at.replace(tzinfo=timezone.utc)).total_seconds()
        if age < 60:
            return
    db.add(
        Alert(
            device_id=device.id,
            farm_id=device.farm_id,
            alert_type=alert_type,
            severity=severity,
            title_en=title_en,
            title_hi=title_hi,
            message_en=message_en,
            message_hi=message_hi,
        )
    )


def record_telemetry(
    db: Session, device: Device, payload: TelemetryIngestRequest
) -> Dict[str, Any]:
    """Persist telemetry, run reliability + after-action verification, and return UI snapshot."""
    prev = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == device.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
    )
    cfg = device.settings or DeviceSettings(device_id=device.id)
    health = evaluate_sensor_reliability(payload, prev)

    device.status = "online"
    device.last_seen_at = datetime.now(timezone.utc)

    reading = SensorReading(
        device_id=device.id,
        is_offline_buffered=payload.offline_buffered,
        soil_zone_a=payload.soil.zone_a,
        soil_zone_b=payload.soil.zone_b,
        temperature=payload.environment.temperature,
        humidity=payload.environment.humidity,
        rain_detected=payload.rain_detected,
        light_level=payload.light_level,
        water_level=payload.water_level,
        animal_motion=payload.animal_motion,
        pump_status=payload.pump_status,
        pump_mode=payload.pump_mode,
        sensor_fault_flags=json.dumps(health),
    )
    db.add(reading)

    # Track irrigation start / stop & Feature #6 After-Action Verification
    if prev is not None and not prev.pump_status and payload.pump_status:
        db.add(
            IrrigationLog(
                device_id=device.id,
                source="MANUAL_WEB" if payload.pump_mode == "MANUAL" else "AUTO",
                action="ON",
                pre_moisture_a=payload.soil.zone_a,
                tank_drop_pct=0,
                verification_status="PENDING",
                stop_reason="Running",
            )
        )
    elif prev is not None and prev.pump_status and not payload.pump_status:
        active_log = (
            db.query(IrrigationLog)
            .filter(
                IrrigationLog.device_id == device.id,
                IrrigationLog.verification_status == "PENDING",
            )
            .order_by(IrrigationLog.started_at.desc())
            .first()
        )
        if active_log:
            now_utc = datetime.now(timezone.utc)
            started_utc = active_log.started_at.replace(tzinfo=timezone.utc)
            duration = max(1, int((now_utc - started_utc).total_seconds()))
            gain = payload.soil.zone_a - active_log.pre_moisture_a
            tank_drop = max(0, prev.water_level - payload.water_level)
            if duration >= 10 and gain < 2:
                status_str = "POSSIBLE_LEAK_OR_FAULT"
                reason = f"Low moisture gain (+{gain}%) after {duration}s run"
                _create_alert_if_new(
                    db,
                    device,
                    "LEAK_CHECK",
                    "warning",
                    "After-Action Check: Low Moisture Gain",
                    "सिंचाई जांच: नमी बहुत कम बढ़ी",
                    reason,
                    "पंप चलने के बाद नमी नहीं बढ़ी। पाइप लीक या सेंसर जांचें।",
                )
            else:
                status_str = "VERIFIED"
                reason = "Target or manual stop verified"

            active_log.action = "OFF"
            active_log.ended_at = now_utc
            active_log.duration_sec = duration
            active_log.post_moisture_a = payload.soil.zone_a
            active_log.tank_drop_pct = tank_drop
            active_log.verification_status = status_str
            active_log.stop_reason = reason

    # Alerts for PIR and Low Water
    if payload.animal_motion:
        _create_alert_if_new(
            db,
            device,
            "ANIMAL_MOTION",
            "critical",
            "Animal Movement Detected (PIR)",
            "खेत में हलचल दिखी (PIR)",
            "Movement detected near farm boundary.",
            "खेत की सीमा पर हलचल मिली है।",
        )
    if payload.water_level < cfg.min_water_level_pct:
        _create_alert_if_new(
            db,
            device,
            "LOW_WATER",
            "critical",
            "Low Water Tank Cutoff Active",
            "टंकी में पानी कम — पंप बंद",
            f"Tank at {payload.water_level}% (below {cfg.min_water_level_pct}% safety minimum).",
            f"टंकी का स्तर {payload.water_level}% है। पंप सुरक्षित रूप से बंद है।",
        )

    db.commit()
    snapshot = build_snapshot(device, reading, cfg, health)
    cache.set_json(f"sa360:telemetry:latest:{device.device_uid}", snapshot, ttl_seconds=15)
    ws_manager.broadcast_sync(device.device_uid, snapshot)
    return snapshot


def build_snapshot(
    device: Device,
    reading: Optional[SensorReading],
    cfg: DeviceSettings,
    health_override: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    if not reading:
        return {
            "deviceId": device.device_uid,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "online": False,
            "isSimulated": False,
            "soilZoneA": 0,
            "soilZoneB": None,
            "temperature": 0.0,
            "humidity": 0,
            "rainDetected": False,
            "lightLevel": 0,
            "waterLevel": 0,
            "animalMotion": False,
            "pumpStatus": False,
            "pumpMode": "AUTO",
            "plantMood": "HAPPY",
            "waterNeededMlA": 0,
            "waterNeededMlB": 0,
            "estimatedPumpSec": 0,
            "sensorHealth": {
                "soilA": "NOT_CONNECTED",
                "soilB": "NOT_CONNECTED",
                "dht11": "NOT_CONNECTED",
                "rain": "NOT_CONNECTED",
                "ldr": "NOT_CONNECTED",
                "waterLevel": "NOT_CONNECTED",
                "pir": "NOT_CONNECTED",
            },
        }

    age_sec = (
        datetime.now(timezone.utc) - reading.recorded_at.replace(tzinfo=timezone.utc)
    ).total_seconds()
    is_online = age_sec < 60
    health = health_override or json.loads(reading.sensor_fault_flags or "{}")

    def_a = max(0, cfg.zone_a_target_moisture - reading.soil_zone_a)
    def_b = (
        max(0, cfg.zone_b_target_moisture - reading.soil_zone_b)
        if reading.soil_zone_b is not None
        else 0
    )
    ml_a = def_a * ML_PER_PCT
    ml_b = def_b * ML_PER_PCT
    est_sec = math.ceil(max(ml_a, ml_b) / PUMP_ML_PER_SEC) if max(ml_a, ml_b) > 0 else 0

    mood = compute_plant_mood(
        reading.soil_zone_a,
        reading.soil_zone_b,
        reading.water_level,
        reading.rain_detected,
        reading.animal_motion,
        reading.pump_status,
        reading.pump_mode,
        cfg,
    )

    return {
        "deviceId": device.device_uid,
        "timestamp": reading.recorded_at.isoformat(),
        "online": is_online,
        "isSimulated": False,
        "soilZoneA": reading.soil_zone_a,
        "soilZoneB": reading.soil_zone_b,
        "temperature": reading.temperature,
        "humidity": reading.humidity,
        "rainDetected": reading.rain_detected,
        "lightLevel": reading.light_level,
        "waterLevel": reading.water_level,
        "animalMotion": reading.animal_motion,
        "pumpStatus": reading.pump_status,
        "pumpMode": reading.pump_mode,
        "plantMood": mood,
        "waterNeededMlA": ml_a,
        "waterNeededMlB": ml_b,
        "estimatedPumpSec": est_sec,
        "sensorHealth": health,
    }
