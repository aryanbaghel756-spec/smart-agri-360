from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    app_name: str = "Smart Agri 360 API"
    app_env: str = "development"
    database_url: str = "sqlite:///./smart_agri_360.db"

    jwt_secret_key: str = "dev-only-change-before-production-smart-agri-360-key-64chars"
    jwt_algorithm: str = "HS256"
    jwt_access_expire_minutes: int = 1440

    # Optional env-configured owner account auto-restored if cloud disk resets
    default_farmer_name: str = ""
    default_farmer_phone: str = ""
    default_farmer_pin: str = ""
    default_farm_name: str = "Smart Agri Farm"
    default_farm_location: str = "India"

    otp_ttl_seconds: int = 300
    otp_max_attempts: int = 5
    otp_resend_cooldown_seconds: int = 30

    # Real Gmail / SMTP configuration for Email OTP delivery
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 465
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_name: str = "Smart Agri 360"

    # Real Vision AI for Plant/Crop Identification & Disease Diagnosis (Google AI Studio)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3-flash-preview"

    mqtt_enabled: bool = False
    mqtt_broker_host: str = "localhost"
    mqtt_broker_port: int = 1883
    mqtt_username: str = ""
    mqtt_password: str = ""
    mqtt_cloud_relay: bool = False

    serial_bridge_enabled: bool = False
    serial_port: str = "COM6"
    serial_baud: int = 115200
    serial_device_uid: str = "SA360-001"

    redis_enabled: bool = True
    redis_url: str = "redis://127.0.0.1:6379/0"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
