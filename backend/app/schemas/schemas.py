from typing import List, Optional

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    username: Optional[str] = Field(default=None, min_length=2, max_length=60)
    phone: str = Field(min_length=6, max_length=40)
    email: Optional[str] = Field(default=None, max_length=150)
    password: str = Field(min_length=4, max_length=128)
    farm_name: str = Field(min_length=2, max_length=120)
    location: str = Field(default="India", max_length=160)
    preferred_lang: str = Field(default="en", pattern="^(en|hi)$")


class LoginRequest(BaseModel):
    phone: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=4, max_length=128)


class UserProfileOut(BaseModel):
    id: str
    full_name: str
    username: Optional[str] = None
    phone: str
    email: Optional[str] = None
    preferred_lang: str
    farm_id: str
    farm_name: str
    location: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfileOut


class OtpSendRequest(BaseModel):
    email: str = Field(min_length=5, max_length=150)
    purpose: str = Field(default="login", pattern="^(login|register)$")


class OtpSendResponse(BaseModel):
    message: str
    masked_email: str
    expires_in_sec: int
    delivery_channel: str = "gmail_smtp"


class OtpVerifyLoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=150)
    otp: str = Field(min_length=6, max_length=6, pattern="^\\d{6}$")


class Password2FaStartRequest(BaseModel):
    identifier: str = Field(min_length=4, max_length=150)
    password: str = Field(min_length=4, max_length=128)


class OtpVerifyRegisterRequest(RegisterRequest):
    email: str = Field(min_length=5, max_length=150)
    otp: str = Field(min_length=6, max_length=6, pattern="^\\d{6}$")


class PairQrRequest(BaseModel):
    device_uid: str = Field(min_length=3, max_length=40)
    claim_token: str = Field(min_length=4, max_length=100)
    farm_id: str
    device_name: str = Field(default="Main Field Controller", max_length=120)


class SoilPayload(BaseModel):
    zone_a: int = Field(ge=0, le=100)
    zone_b: Optional[int] = Field(default=None, ge=0, le=100)


class EnvironmentPayload(BaseModel):
    temperature: float = Field(ge=-20.0, le=80.0)
    humidity: float = Field(ge=0.0, le=100.0)


class TelemetryIngestRequest(BaseModel):
    device_id: str
    soil: SoilPayload
    environment: EnvironmentPayload
    rain_detected: bool = False
    light_level: int = Field(default=0, ge=0, le=4095)
    water_level: int = Field(ge=0, le=100)
    animal_motion: bool = False
    pump_status: bool = False
    pump_mode: str = "AUTO"
    offline_buffered: bool = False
    raw_soil_a: Optional[int] = None
    raw_water: Optional[int] = None


class PumpCommandRequest(BaseModel):
    action: str = Field(pattern="^(PUMP_ON|PUMP_OFF|AUTO_RESUME)$")


class SettingsUpdateRequest(BaseModel):
    autoIrrigationEnabled: bool = True
    zoneAMinMoisture: int = Field(default=35, ge=5, le=90)
    zoneATargetMoisture: int = Field(default=60, ge=10, le=95)
    zoneBMinMoisture: int = Field(default=35, ge=5, le=90)
    zoneBTargetMoisture: int = Field(default=60, ge=10, le=95)
    minWaterLevelPct: int = Field(default=20, ge=5, le=80)
    maxPumpRuntimeSec: int = Field(default=120, ge=5, le=1800)
    rainPauseMinutes: int = Field(default=30, ge=1, le=360)
    pirEnabled: bool = True
    pirCooldownSec: int = Field(default=15, ge=3, le=300)
    tankCapacityLiters: float = Field(default=100.0, gt=0.5, le=100000.0)
    pumpFlowLpm: float = Field(default=1.5, gt=0.05, le=500.0)
    soilADryRaw: int = Field(default=3195, ge=500, le=4095)
    soilAWetRaw: int = Field(default=1125, ge=100, le=3500)


class ZoneUpdateRequest(BaseModel):
    cropNameEn: Optional[str] = None
    cropNameHi: Optional[str] = None
    growthStageEn: Optional[str] = None
    growthStageHi: Optional[str] = None
    minMoisture: Optional[int] = Field(default=None, ge=5, le=90)
    targetMoisture: Optional[int] = Field(default=None, ge=10, le=95)


class SoilTestCreateRequest(BaseModel):
    testedAt: str
    source: str = "Manual Soil Health Card"
    ph: Optional[float] = Field(default=None, ge=0.0, le=14.0)
    ec: Optional[float] = Field(default=None, ge=0.0, le=20.0)
    soilTexture: str = "Loam"
    organicCarbonPct: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    notes: str = ""


class CropRecommendRequest(BaseModel):
    season: str = Field(default="Rabi", pattern="^(Rabi|Kharif|Zaid)$")
    ph: Optional[float] = None
    ec: Optional[float] = None
    soil_texture: str = "Loam"


class CropHealthAnalyzeRequest(BaseModel):
    symptom_code: str
    image_name: str = "smartphone_upload.jpg"


class CropHealthAnalyzeResponse(BaseModel):
    possible_issue: str
    confidence_note: str
    action_steps: List[str]
