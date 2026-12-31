from datetime import datetime, timezone
import uuid

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.db.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=new_uuid)
    full_name = Column(String(120), nullable=False)
    username = Column(String(60), unique=True, index=True, nullable=True)
    phone = Column(String(40), unique=True, index=True, nullable=False)
    email = Column(String(150), unique=True, nullable=True)
    password_hash = Column(String(255), nullable=False)
    preferred_lang = Column(String(8), default="en", nullable=False)
    role = Column(String(32), default="farmer", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    farms = relationship("Farm", back_populates="owner", cascade="all, delete-orphan")


class Farm(Base):
    __tablename__ = "farms"

    id = Column(String, primary_key=True, default=new_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    location = Column(String(160), default="India", nullable=False)
    latitude = Column(Float, default=26.8467, nullable=False)
    longitude = Column(Float, default=80.9462, nullable=False)
    area_acres = Column(Float, default=1.0, nullable=False)
    soil_texture = Column(String(40), default="Loam", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    owner = relationship("User", back_populates="farms")
    devices = relationship("Device", back_populates="farm")
    soil_tests = relationship("SoilTest", back_populates="farm", cascade="all, delete-orphan")


class Device(Base):
    __tablename__ = "devices"

    id = Column(String, primary_key=True, default=new_uuid)
    device_uid = Column(String(40), unique=True, index=True, nullable=False)
    farm_id = Column(String, ForeignKey("farms.id"), nullable=True, index=True)
    name = Column(String(120), default="Main Field Controller", nullable=False)
    claim_code_hash = Column(String(255), nullable=False)
    device_api_key_hash = Column(String(255), nullable=False)
    mqtt_username = Column(String(80), nullable=False)
    firmware_version = Column(String(32), default="1.0.0", nullable=False)
    status = Column(String(24), default="offline", nullable=False)
    last_seen_at = Column(DateTime(timezone=True), nullable=True)
    paired_at = Column(DateTime(timezone=True), nullable=True)

    farm = relationship("Farm", back_populates="devices")
    settings = relationship(
        "DeviceSettings", back_populates="device", uselist=False, cascade="all, delete-orphan"
    )
    readings = relationship("SensorReading", back_populates="device", cascade="all, delete-orphan")
    irrigation_logs = relationship(
        "IrrigationLog", back_populates="device", cascade="all, delete-orphan"
    )
    zone_crops = relationship(
        "ZoneCropAssignment", back_populates="device", cascade="all, delete-orphan"
    )


class DeviceSettings(Base):
    __tablename__ = "device_settings"

    id = Column(String, primary_key=True, default=new_uuid)
    device_id = Column(String, ForeignKey("devices.id"), unique=True, nullable=False)
    auto_irrigation_enabled = Column(Boolean, default=True, nullable=False)
    zone_a_min_moisture = Column(Integer, default=35, nullable=False)
    zone_a_target_moisture = Column(Integer, default=60, nullable=False)
    zone_b_min_moisture = Column(Integer, default=35, nullable=False)
    zone_b_target_moisture = Column(Integer, default=60, nullable=False)
    min_water_level_pct = Column(Integer, default=20, nullable=False)
    max_pump_runtime_sec = Column(Integer, default=120, nullable=False)
    rain_pause_minutes = Column(Integer, default=30, nullable=False)
    pir_enabled = Column(Boolean, default=True, nullable=False)
    pir_cooldown_sec = Column(Integer, default=15, nullable=False)
    tank_capacity_liters = Column(Float, default=100.0, nullable=False)
    pump_flow_lpm = Column(Float, default=1.5, nullable=False)
    soil_a_dry_raw = Column(Integer, default=3195, nullable=False)
    soil_a_wet_raw = Column(Integer, default=1125, nullable=False)

    device = relationship("Device", back_populates="settings")


class ZoneCropAssignment(Base):
    __tablename__ = "zone_crop_assignments"

    id = Column(String, primary_key=True, default=new_uuid)
    device_id = Column(String, ForeignKey("devices.id"), nullable=False, index=True)
    zone = Column(String(4), nullable=False)  # 'A' or 'B'
    crop_name_en = Column(String(80), default="Tomato", nullable=False)
    crop_name_hi = Column(String(80), default="टमाटर", nullable=False)
    sowing_date = Column(String(20), default="2026-10-20", nullable=False)
    growth_stage_en = Column(String(80), default="Flowering & Fruit Set", nullable=False)
    growth_stage_hi = Column(String(80), default="फूल और फल अवस्था", nullable=False)
    min_moisture = Column(Integer, default=35, nullable=False)
    target_moisture = Column(Integer, default=60, nullable=False)
    probe_connected = Column(Boolean, default=True, nullable=False)

    device = relationship("Device", back_populates="zone_crops")


class SensorReading(Base):
    __tablename__ = "sensor_readings"

    id = Column(String, primary_key=True, default=new_uuid)
    device_id = Column(String, ForeignKey("devices.id"), nullable=False, index=True)
    recorded_at = Column(DateTime(timezone=True), default=utcnow, index=True, nullable=False)
    is_offline_buffered = Column(Boolean, default=False, nullable=False)
    soil_zone_a = Column(Integer, nullable=False)
    soil_zone_b = Column(Integer, nullable=True)
    temperature = Column(Float, nullable=False)
    humidity = Column(Float, nullable=False)
    rain_detected = Column(Boolean, default=False, nullable=False)
    light_level = Column(Integer, default=0, nullable=False)
    water_level = Column(Integer, nullable=False)
    animal_motion = Column(Boolean, default=False, nullable=False)
    pump_status = Column(Boolean, default=False, nullable=False)
    pump_mode = Column(String(32), default="AUTO", nullable=False)
    sensor_fault_flags = Column(Text, default="{}", nullable=False)

    device = relationship("Device", back_populates="readings")
    __table_args__ = (
        Index("ix_sensor_readings_device_recorded", "device_id", "recorded_at"),
    )


class IrrigationLog(Base):
    __tablename__ = "irrigation_logs"

    id = Column(String, primary_key=True, default=new_uuid)
    device_id = Column(String, ForeignKey("devices.id"), nullable=False, index=True)
    channel = Column(String(40), default="Main Pump (Shared)", nullable=False)
    source = Column(String(24), default="AUTO", nullable=False)
    action = Column(String(16), default="OFF", nullable=False)
    started_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    duration_sec = Column(Integer, default=0, nullable=False)
    pre_moisture_a = Column(Integer, default=0, nullable=False)
    post_moisture_a = Column(Integer, nullable=True)
    tank_drop_pct = Column(Integer, default=0, nullable=False)
    verification_status = Column(String(32), default="PENDING", nullable=False)
    stop_reason = Column(String(160), default="", nullable=False)

    device = relationship("Device", back_populates="irrigation_logs")
    __table_args__ = (
        Index("ix_irrigation_logs_device_started", "device_id", "started_at"),
    )


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(String, primary_key=True, default=new_uuid)
    device_id = Column(String, ForeignKey("devices.id"), nullable=True, index=True)
    farm_id = Column(String, ForeignKey("farms.id"), nullable=False, index=True)
    alert_type = Column(String(40), nullable=False)
    severity = Column(String(20), default="info", nullable=False)
    title_en = Column(String(160), nullable=False)
    title_hi = Column(String(160), nullable=False)
    message_en = Column(Text, nullable=False)
    message_hi = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    __table_args__ = (
        Index("ix_alerts_farm_type_created", "farm_id", "alert_type", "created_at"),
    )


class SoilTest(Base):
    __tablename__ = "soil_tests"

    id = Column(String, primary_key=True, default=new_uuid)
    farm_id = Column(String, ForeignKey("farms.id"), nullable=False, index=True)
    tested_at = Column(String(24), nullable=False)
    source = Column(String(80), default="Manual Soil Health Card", nullable=False)
    ph = Column(Float, nullable=True)
    ec = Column(Float, nullable=True)
    soil_texture = Column(String(40), default="Loam", nullable=False)
    organic_carbon_pct = Column(Float, nullable=True)
    notes = Column(Text, default="", nullable=False)

    farm = relationship("Farm", back_populates="soil_tests")


class CropProfile(Base):
    __tablename__ = "crop_profiles"

    id = Column(String(40), primary_key=True)
    name_en = Column(String(80), nullable=False)
    name_hi = Column(String(80), nullable=False)
    season = Column(String(24), nullable=False)
    ph_min = Column(Float, nullable=False)
    ph_max = Column(Float, nullable=False)
    ec_max = Column(Float, nullable=False)
    moisture_min = Column(Integer, nullable=False)
    moisture_max = Column(Integer, nullable=False)
    temp_min = Column(Float, nullable=False)
    temp_max = Column(Float, nullable=False)
    humidity_min = Column(Integer, nullable=False)
    humidity_max = Column(Integer, nullable=False)
    textures_json = Column(Text, nullable=False)
    reference_source = Column(String(160), nullable=False)


class CropHealthReport(Base):
    __tablename__ = "crop_health_reports"

    id = Column(String, primary_key=True, default=new_uuid)
    farm_id = Column(String, ForeignKey("farms.id"), nullable=False, index=True)
    image_name = Column(String(180), nullable=False)
    symptom_code = Column(String(60), nullable=False)
    possible_issue = Column(String(200), nullable=False)
    confidence_note = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
