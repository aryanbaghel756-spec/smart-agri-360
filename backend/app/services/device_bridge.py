import json
import logging
import re
import threading
import time
from typing import Optional

from app.core.config import settings
from app.db.database import SessionLocal
from app.models.models import Device
from app.schemas.schemas import EnvironmentPayload, SoilPayload, TelemetryIngestRequest
from app.services.telemetry_service import record_telemetry

logger = logging.getLogger("smartagri.bridge")

SOIL_A_RE = re.compile(r"Soil\s*A\s*[:=]\s*(\d+)\s*%", re.IGNORECASE)
SOIL_B_RE = re.compile(r"Soil\s*B\s*[:=]\s*(\d+)\s*%", re.IGNORECASE)
TANK_RE = re.compile(r"Tank\s*[:=]\s*(\d+)\s*%", re.IGNORECASE)
TEMP_RE = re.compile(r"(?:Temp|T)\s*[:=]\s*([0-9.-]+)\s*C", re.IGNORECASE)
HUM_RE = re.compile(r"(?:Hum(?:id)?|H)\s*[:=]\s*(\d+)\s*%", re.IGNORECASE)
LIGHT_RE = re.compile(r"Light\s*[:=]\s*(\d+)\s*%?", re.IGNORECASE)
RAIN_RE = re.compile(r"Rain\s*[:=]\s*(YES|NO|1|0)", re.IGNORECASE)
PIR_RE = re.compile(r"PIR\s*[:=]\s*(MOTION|ALERT|OK|SAFE)", re.IGNORECASE)


class DeviceBridge:
    """Manages optional MQTT broker and USB Serial (COM6) connections to the physical ESP32."""

    def __init__(self) -> None:
        self._mqtt_client = None
        self._serial_conn = None
        self._stop_event = threading.Event()
        self._serial_thread: Optional[threading.Thread] = None
        self._last_serial_ingest: float = 0.0

    def start(self) -> None:
        if settings.mqtt_enabled:
            self._start_mqtt()
        if settings.serial_bridge_enabled:
            self._start_serial()

    def stop(self) -> None:
        self._stop_event.set()
        if self._mqtt_client is not None:
            try:
                self._mqtt_client.loop_stop()
                self._mqtt_client.disconnect()
            except Exception:
                pass
        if self._serial_conn is not None:
            try:
                self._serial_conn.close()
            except Exception:
                pass

    def send_command(self, device_uid: str, action: str, max_sec: int = 120) -> str:
        payload = json.dumps({"action": action, "channel": "main", "max_sec": max_sec})
        sent_via = []

        if self._mqtt_client is not None:
            try:
                topic = f"smartagri/{device_uid}/commands"
                self._mqtt_client.publish(topic, payload, qos=1)
                sent_via.append("mqtt")
            except Exception as exc:
                logger.warning("MQTT publish failed: %s", exc)

        if self._serial_conn is not None and self._serial_conn.is_open:
            try:
                self._serial_conn.write((payload + "\n").encode("utf-8"))
                sent_via.append("serial")
            except Exception as exc:
                logger.warning("Serial write failed: %s", exc)

        return "+".join(sent_via) if sent_via else "queued_offline"

    def publish_config(self, device_uid: str, config_dict: dict) -> None:
        if self._mqtt_client is not None:
            try:
                self._mqtt_client.publish(
                    f"smartagri/{device_uid}/config",
                    json.dumps(config_dict),
                    qos=1,
                    retain=True,
                )
            except Exception as exc:
                logger.warning("MQTT config publish failed: %s", exc)

    def _ingest_json(self, raw_json: str) -> None:
        data = json.loads(raw_json)
        uid = str(data.get("device_id") or settings.serial_device_uid)
        req = TelemetryIngestRequest(
            device_id=uid,
            soil=SoilPayload(
                zone_a=int(data["soil"]["zone_a"]),
                zone_b=data["soil"].get("zone_b"),
            ),
            environment=EnvironmentPayload(
                temperature=float(data["environment"]["temperature"]),
                humidity=float(data["environment"]["humidity"]),
            ),
            rain_detected=bool(data.get("rain_detected", False)),
            light_level=int(data.get("light_level", 0)),
            water_level=int(data.get("water_level", 0)),
            animal_motion=bool(data.get("animal_motion", False)),
            pump_status=bool(data.get("pump_status", False)),
            pump_mode=str(data.get("pump_mode", "AUTO")),
            offline_buffered=bool(data.get("offline_buffered", False)),
            raw_soil_a=data.get("raw_soil_a"),
            raw_water=data.get("raw_water"),
        )
        with SessionLocal() as db:
            dev = db.query(Device).filter(Device.device_uid == uid).first()
            if dev:
                record_telemetry(db, dev, req)

    def _parse_text_line(self, line: str) -> Optional[TelemetryIngestRequest]:
        m_soil_a = SOIL_A_RE.search(line)
        if not m_soil_a:
            return None
        m_soil_b = SOIL_B_RE.search(line)
        m_tank = TANK_RE.search(line)
        m_temp = TEMP_RE.search(line)
        m_hum = HUM_RE.search(line)
        m_light = LIGHT_RE.search(line)
        m_rain = RAIN_RE.search(line)
        m_pir = PIR_RE.search(line)

        return TelemetryIngestRequest(
            device_id=settings.serial_device_uid,
            soil=SoilPayload(
                zone_a=int(m_soil_a.group(1)),
                zone_b=int(m_soil_b.group(1)) if m_soil_b else None,
            ),
            environment=EnvironmentPayload(
                temperature=float(m_temp.group(1)) if m_temp else 0.0,
                humidity=float(m_hum.group(1)) if m_hum else 0.0,
            ),
            light_level=int(m_light.group(1)) * 10 if m_light else 0,
            water_level=int(m_tank.group(1)) if m_tank else 50,
            rain_detected=(m_rain.group(1).upper() in ("YES", "1")) if m_rain else False,
            animal_motion=(m_pir.group(1).upper() in ("MOTION", "ALERT")) if m_pir else False,
        )

    def _start_mqtt(self) -> None:
        try:
            import paho.mqtt.client as mqtt

            client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
            if settings.mqtt_username:
                client.username_pw_set(settings.mqtt_username, settings.mqtt_password)

            def on_connect(cli, _userdata, _flags, reason_code, _properties=None):
                logger.info("MQTT connected: %s", reason_code)
                print(f"[MQTT] Connected to {settings.mqtt_broker_host} (rc={reason_code})")
                if settings.mqtt_cloud_relay:
                    cli.subscribe("smartagri/+/commands", qos=1)
                else:
                    cli.subscribe("smartagri/+/telemetry", qos=1)
                    cli.subscribe("smartagri/+/status", qos=1)

            def on_message(_cli, _userdata, msg):
                try:
                    raw = msg.payload.decode("utf-8")
                    if msg.topic.endswith("/commands") and settings.mqtt_cloud_relay:
                        if self._serial_conn is not None and self._serial_conn.is_open:
                            self._serial_conn.write((raw.strip() + "\n").encode("utf-8"))
                            print(f"[CloudRelay] Forwarded command -> {settings.serial_port}: {raw.strip()}")
                    elif msg.topic.endswith("/telemetry") and not settings.mqtt_cloud_relay:
                        self._ingest_json(raw)
                except Exception as exc:
                    logger.warning("Invalid MQTT payload: %s", exc)

            client.on_connect = on_connect
            client.on_message = on_message
            client.connect_async(settings.mqtt_broker_host, settings.mqtt_broker_port, 60)
            client.loop_start()
            self._mqtt_client = client
        except Exception as exc:
            logger.warning("MQTT bridge disabled/unavailable: %s", exc)

    def _relay_telemetry_to_cloud(self, uid: str, json_payload: str) -> None:
        if not settings.mqtt_cloud_relay or self._mqtt_client is None:
            return
        try:
            self._mqtt_client.publish(f"smartagri/{uid}/telemetry", json_payload, qos=0)
        except Exception as exc:
            print(f"[CloudRelay] Publish failed: {exc}")

    def _start_serial(self) -> None:
        def reader_loop() -> None:
            import serial

            print(f"[SerialBridge] Starting reader on {settings.serial_port} @ {settings.serial_baud}...")
            while not self._stop_event.is_set():
                try:
                    if self._serial_conn is None or not self._serial_conn.is_open:
                        conn = serial.Serial(
                            settings.serial_port, settings.serial_baud, timeout=1
                        )
                        try:
                            conn.dtr = False
                            conn.rts = False
                        except Exception:
                            pass
                        self._serial_conn = conn
                        print(f"[SerialBridge] Connected to {settings.serial_port}!")

                    line = self._serial_conn.readline().decode("utf-8", errors="ignore").strip()
                    if not line:
                        continue

                    now = time.monotonic()
                    if now - self._last_serial_ingest < 1.2:
                        continue

                    if line.startswith("{"):
                        self._ingest_json(line)
                        self._last_serial_ingest = now
                        uid = str(json.loads(line).get("device_id") or settings.serial_device_uid)
                        self._relay_telemetry_to_cloud(uid, line)
                        print(f"[SerialBridge] Live JSON + Cloud MQTT -> {line[:80]}")
                    else:
                        req = self._parse_text_line(line)
                        if req is not None:
                            with SessionLocal() as db:
                                dev = (
                                    db.query(Device)
                                    .filter(Device.device_uid == settings.serial_device_uid)
                                    .first()
                                )
                                if dev:
                                    record_telemetry(db, dev, req)
                                    self._last_serial_ingest = now
                                    self._relay_telemetry_to_cloud(
                                        settings.serial_device_uid, req.model_dump_json()
                                    )
                                    print(f"[SerialBridge] Live line + Cloud MQTT -> SoilA={req.soil.zone_a}% T={req.environment.temperature}C")
                except Exception as exc:
                    print(f"[SerialBridge] Waiting on {settings.serial_port}: {exc}")
                    if self._serial_conn is not None:
                        try:
                            self._serial_conn.close()
                        except Exception:
                            pass
                        self._serial_conn = None
                    time.sleep(3)

        self._serial_thread = threading.Thread(target=reader_loop, daemon=True)
        self._serial_thread.start()


device_bridge = DeviceBridge()
