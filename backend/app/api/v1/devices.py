from datetime import datetime, timezone
import json

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.cache import cache
from app.core.deps import (
    get_current_user,
    get_owned_device,
    verify_device_api_key,
)
from app.core.security import verify_password
from app.db.database import get_db
from app.models.models import (
    Device,
    DeviceSettings,
    Farm,
    IrrigationLog,
    SensorReading,
    User,
    ZoneCropAssignment,
)
from app.schemas.schemas import (
    PairQrRequest,
    PumpCommandRequest,
    SettingsUpdateRequest,
    TelemetryIngestRequest,
    ZoneUpdateRequest,
)
from app.services.device_bridge import device_bridge
from app.services.telemetry_service import build_snapshot, record_telemetry

router = APIRouter(prefix="/devices", tags=["Devices & Telemetry"])


@router.post("/pair/qr")
def pair_device_by_qr(
    payload: PairQrRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = db.get(Farm, payload.farm_id)
    if not farm or farm.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid farm")

    device = db.query(Device).filter(Device.device_uid == payload.device_uid.upper()).first()
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device UID not registered")
    if not verify_password(payload.claim_token, device.claim_code_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid QR claim token")
    if device.farm_id and device.farm_id != farm.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Device is already claimed by another farm",
        )

    device.farm_id = farm.id
    device.name = payload.device_name
    device.paired_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True, "device_uid": device.device_uid, "farm_id": farm.id}


@router.post("/{device_uid}/telemetry/ingest")
def ingest_telemetry_http(
    payload: TelemetryIngestRequest,
    device: Device = Depends(verify_device_api_key),
    db: Session = Depends(get_db),
):
    """Authenticated HTTPS telemetry fallback endpoint for ESP32 devices."""
    return record_telemetry(db, device, payload)


@router.get("/{device_uid}/telemetry/latest")
def get_latest_telemetry(
    device: Device = Depends(get_owned_device),
    db: Session = Depends(get_db),
):
    cache_key = f"sa360:telemetry:latest:{device.device_uid}"
    cached = cache.get_json(cache_key)
    if cached is not None:
        return cached

    latest = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == device.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
    )
    cfg = device.settings or DeviceSettings(device_id=device.id)
    snapshot = build_snapshot(device, latest, cfg)
    cache.set_json(cache_key, snapshot, ttl_seconds=15)
    return snapshot


@router.get("/{device_uid}/telemetry/history")
def get_telemetry_history(
    limit: int = 24,
    device: Device = Depends(get_owned_device),
    db: Session = Depends(get_db),
):
    safe_limit = max(1, min(limit, 500))
    rows = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == device.id)
        .order_by(SensorReading.recorded_at.desc())
        .limit(safe_limit)
        .all()
    )
    rows.reverse()
    return [
        {
            "time": r.recorded_at.strftime("%H:%M"),
            "soilA": r.soil_zone_a,
            "soilB": r.soil_zone_b if r.soil_zone_b is not None else 0,
            "temperature": r.temperature,
            "humidity": r.humidity,
            "waterLevel": r.water_level,
            "lightLevel": r.light_level,
        }
        for r in rows
    ]


@router.post("/{device_uid}/irrigation/command")
def send_pump_command(
    payload: PumpCommandRequest,
    device: Device = Depends(get_owned_device),
    db: Session = Depends(get_db),
):
    cfg = device.settings or DeviceSettings(device_id=device.id)
    latest = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == device.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
    )

    if payload.action == "PUMP_ON":
        if latest and latest.water_level < cfg.min_water_level_pct:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Safety block: Tank level {latest.water_level}% is below {cfg.min_water_level_pct}%",
            )
        if latest and latest.rain_detected:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Safety block: Rain detected — cannot start irrigation",
            )

    transport = device_bridge.send_command(
        device.device_uid, payload.action, cfg.max_pump_runtime_sec
    )
    return {"ok": True, "action": payload.action, "transport": transport}


@router.get("/{device_uid}/irrigation/logs")
def get_irrigation_logs(
    device: Device = Depends(get_owned_device),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(IrrigationLog)
        .filter(IrrigationLog.device_id == device.id)
        .order_by(IrrigationLog.started_at.desc())
        .limit(30)
        .all()
    )
    return [
        {
            "id": l.id,
            "startedAt": l.started_at.strftime("%Y-%m-%d %H:%M"),
            "durationSec": l.duration_sec,
            "source": l.source,
            "channel": l.channel,
            "preMoistureA": l.pre_moisture_a,
            "postMoistureA": l.post_moisture_a,
            "tankDropPct": l.tank_drop_pct,
            "verificationStatus": l.verification_status,
            "stopReason": l.stop_reason,
        }
        for l in logs
    ]


@router.get("/{device_uid}/settings")
def get_device_settings(
    device: Device = Depends(get_owned_device),
):
    cache_key = f"sa360:settings:{device.device_uid}"
    cached = cache.get_json(cache_key)
    if cached is not None:
        return cached

    cfg = device.settings or DeviceSettings(device_id=device.id)
    data = {
        "deviceId": device.device_uid,
        "autoIrrigationEnabled": cfg.auto_irrigation_enabled,
        "zoneAMinMoisture": cfg.zone_a_min_moisture,
        "zoneATargetMoisture": cfg.zone_a_target_moisture,
        "zoneBMinMoisture": cfg.zone_b_min_moisture,
        "zoneBTargetMoisture": cfg.zone_b_target_moisture,
        "minWaterLevelPct": cfg.min_water_level_pct,
        "maxPumpRuntimeSec": cfg.max_pump_runtime_sec,
        "rainPauseMinutes": cfg.rain_pause_minutes,
        "pirEnabled": cfg.pir_enabled,
        "pirCooldownSec": cfg.pir_cooldown_sec,
        "tankCapacityLiters": cfg.tank_capacity_liters,
        "pumpFlowLpm": cfg.pump_flow_lpm,
        "soilADryRaw": cfg.soil_a_dry_raw,
        "soilAWetRaw": cfg.soil_a_wet_raw,
    }
    cache.set_json(cache_key, data, ttl_seconds=300)
    return data


@router.put("/{device_uid}/settings")
def update_device_settings(
    payload: SettingsUpdateRequest,
    device: Device = Depends(get_owned_device),
    db: Session = Depends(get_db),
):
    cfg = device.settings
    if not cfg:
        cfg = DeviceSettings(device_id=device.id)
        db.add(cfg)

    cfg.auto_irrigation_enabled = payload.autoIrrigationEnabled
    cfg.zone_a_min_moisture = payload.zoneAMinMoisture
    cfg.zone_a_target_moisture = payload.zoneATargetMoisture
    cfg.zone_b_min_moisture = payload.zoneBMinMoisture
    cfg.zone_b_target_moisture = payload.zoneBTargetMoisture
    cfg.min_water_level_pct = payload.minWaterLevelPct
    cfg.max_pump_runtime_sec = payload.maxPumpRuntimeSec
    cfg.rain_pause_minutes = payload.rainPauseMinutes
    cfg.pir_enabled = payload.pirEnabled
    cfg.pir_cooldown_sec = payload.pirCooldownSec
    cfg.tank_capacity_liters = payload.tankCapacityLiters
    cfg.pump_flow_lpm = payload.pumpFlowLpm
    cfg.soil_a_dry_raw = payload.soilADryRaw
    cfg.soil_a_wet_raw = payload.soilAWetRaw
    db.commit()

    cache.delete(f"sa360:settings:{device.device_uid}")
    cache.delete(f"sa360:telemetry:latest:{device.device_uid}")
    device_bridge.publish_config(device.device_uid, payload.model_dump())
    return {"ok": True, "deviceId": device.device_uid}


@router.get("/{device_uid}/zones")
def get_zone_assignments(
    device: Device = Depends(get_owned_device),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(ZoneCropAssignment)
        .filter(ZoneCropAssignment.device_id == device.id)
        .order_by(ZoneCropAssignment.zone.asc())
        .all()
    )
    if not rows:
        zone_a = ZoneCropAssignment(
            device_id=device.id,
            zone="A",
            crop_name_en="Money Plant",
            crop_name_hi="मनी प्लांट",
            growth_stage_en="Vegetative Growth",
            growth_stage_hi="वानस्पतिक वृद्धि",
            probe_connected=True,
        )
        zone_b = ZoneCropAssignment(
            device_id=device.id,
            zone="B",
            crop_name_en="Wheat",
            crop_name_hi="गेहूँ",
            probe_connected=False,
        )
        db.add_all([zone_a, zone_b])
        db.commit()
        rows = [zone_a, zone_b]

    return [
        {
            "zone": r.zone,
            "cropNameEn": r.crop_name_en,
            "cropNameHi": r.crop_name_hi,
            "sowingDate": r.sowing_date or "",
            "growthStageEn": r.growth_stage_en,
            "growthStageHi": r.growth_stage_hi,
            "minMoisture": r.min_moisture,
            "targetMoisture": r.target_moisture,
            "probeConnected": bool(r.probe_connected),
        }
        for r in rows
    ]


@router.put("/{device_uid}/zones/{zone}")
def update_zone_assignment(
    zone: str,
    payload: ZoneUpdateRequest,
    device: Device = Depends(get_owned_device),
    db: Session = Depends(get_db),
):
    z = zone.upper()
    if z not in ("A", "B"):
        raise HTTPException(status_code=400, detail="Zone must be A or B")

    row = (
        db.query(ZoneCropAssignment)
        .filter(ZoneCropAssignment.device_id == device.id, ZoneCropAssignment.zone == z)
        .first()
    )
    if not row:
        row = ZoneCropAssignment(device_id=device.id, zone=z)
        db.add(row)

    if payload.cropNameEn is not None:
        row.crop_name_en = payload.cropNameEn
    if payload.cropNameHi is not None:
        row.crop_name_hi = payload.cropNameHi
    if payload.growthStageEn is not None:
        row.growth_stage_en = payload.growthStageEn
    if payload.growthStageHi is not None:
        row.growth_stage_hi = payload.growthStageHi
    if payload.minMoisture is not None:
        row.min_moisture = payload.minMoisture
    if payload.targetMoisture is not None:
        row.target_moisture = payload.targetMoisture

    db.commit()
    return {"ok": True, "zone": z}


@router.get("/{device_uid}/health")
def get_device_health(
    device: Device = Depends(get_owned_device),
    db: Session = Depends(get_db),
):
    latest = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == device.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
    )
    return {
        "device_uid": device.device_uid,
        "status": device.status,
        "firmware_version": device.firmware_version,
        "last_seen_at": device.last_seen_at.isoformat() if device.last_seen_at else None,
        "sensor_health": json.loads(latest.sensor_fault_flags) if latest else {},
    }
