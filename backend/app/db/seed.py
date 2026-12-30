import json

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.models import CropProfile, Device, DeviceSettings, ZoneCropAssignment


SEED_CROPS = [
    {
        "id": "wheat",
        "name_en": "Wheat",
        "name_hi": "गेहूँ",
        "season": "Rabi",
        "ph_min": 6.0,
        "ph_max": 7.5,
        "ec_max": 1.5,
        "moisture_min": 40,
        "moisture_max": 70,
        "temp_min": 12.0,
        "temp_max": 25.0,
        "humidity_min": 40,
        "humidity_max": 70,
        "textures": ["Loam", "Clay Loam"],
        "reference_source": "ICAR Rabi Agronomy Guidelines",
    },
    {
        "id": "tomato",
        "name_en": "Tomato",
        "name_hi": "टमाटर",
        "season": "Rabi",
        "ph_min": 6.0,
        "ph_max": 7.0,
        "ec_max": 1.2,
        "moisture_min": 45,
        "moisture_max": 75,
        "temp_min": 18.0,
        "temp_max": 30.0,
        "humidity_min": 45,
        "humidity_max": 75,
        "textures": ["Loam", "Sandy Loam"],
        "reference_source": "ICAR Vegetable Production Guide",
    },
    {
        "id": "mustard",
        "name_en": "Mustard",
        "name_hi": "सरसों",
        "season": "Rabi",
        "ph_min": 6.0,
        "ph_max": 7.8,
        "ec_max": 1.6,
        "moisture_min": 30,
        "moisture_max": 60,
        "temp_min": 10.0,
        "temp_max": 26.0,
        "humidity_min": 35,
        "humidity_max": 65,
        "textures": ["Sandy Loam", "Loam"],
        "reference_source": "DRMR Mustard Cultivation Reference",
    },
    {
        "id": "chickpea",
        "name_en": "Chickpea (Gram)",
        "name_hi": "चना",
        "season": "Rabi",
        "ph_min": 6.0,
        "ph_max": 8.0,
        "ec_max": 1.0,
        "moisture_min": 25,
        "moisture_max": 55,
        "temp_min": 15.0,
        "temp_max": 28.0,
        "humidity_min": 35,
        "humidity_max": 65,
        "textures": ["Sandy Loam", "Loam", "Clay Loam"],
        "reference_source": "IIPR Pulse Crop Advisory",
    },
    {
        "id": "maize",
        "name_en": "Maize",
        "name_hi": "मक्का",
        "season": "Kharif",
        "ph_min": 5.8,
        "ph_max": 7.5,
        "ec_max": 1.4,
        "moisture_min": 45,
        "moisture_max": 75,
        "temp_min": 20.0,
        "temp_max": 34.0,
        "humidity_min": 50,
        "humidity_max": 80,
        "textures": ["Loam", "Sandy Loam"],
        "reference_source": "IIMR Maize Production Manual",
    },
    {
        "id": "okra",
        "name_en": "Okra (Bhindi)",
        "name_hi": "भिंडी",
        "season": "Zaid",
        "ph_min": 6.0,
        "ph_max": 7.5,
        "ec_max": 1.3,
        "moisture_min": 45,
        "moisture_max": 75,
        "temp_min": 24.0,
        "temp_max": 36.0,
        "humidity_min": 45,
        "humidity_max": 80,
        "textures": ["Sandy Loam", "Loam", "Clay Loam"],
        "reference_source": "ICAR Summer Vegetable Reference",
    },
]


def seed_initial_data(db: Session) -> None:
    """Seed verified crop reference profiles and pre-provisioned factory device SA360-001."""
    for item in SEED_CROPS:
        if not db.get(CropProfile, item["id"]):
            db.add(
                CropProfile(
                    id=item["id"],
                    name_en=item["name_en"],
                    name_hi=item["name_hi"],
                    season=item["season"],
                    ph_min=item["ph_min"],
                    ph_max=item["ph_max"],
                    ec_max=item["ec_max"],
                    moisture_min=item["moisture_min"],
                    moisture_max=item["moisture_max"],
                    temp_min=item["temp_min"],
                    temp_max=item["temp_max"],
                    humidity_min=item["humidity_min"],
                    humidity_max=item["humidity_max"],
                    textures_json=json.dumps(item["textures"]),
                    reference_source=item["reference_source"],
                )
            )

    # Pre-provisioned ESP32 unit ready for QR claim onboarding
    existing_dev = db.query(Device).filter(Device.device_uid == "SA360-001").first()
    if not existing_dev:
        dev = Device(
            device_uid="SA360-001",
            name="Smart Agri 360 Field Node #1",
            claim_code_hash=hash_password("AGRI360-CLAIM-001"),
            device_api_key_hash=hash_password("SA360-DEV-KEY-001"),
            mqtt_username="sa360_001",
            firmware_version="1.0.0",
            status="offline",
        )
        db.add(dev)
        db.flush()
        db.add(DeviceSettings(device_id=dev.id))
        db.add(
            ZoneCropAssignment(
                device_id=dev.id,
                zone="A",
                crop_name_en="Tomato",
                crop_name_hi="टमाटर",
                probe_connected=True,
            )
        )
        db.add(
            ZoneCropAssignment(
                device_id=dev.id,
                zone="B",
                crop_name_en="Wheat",
                crop_name_hi="गेहूँ",
                probe_connected=False,
            )
        )

    db.commit()
