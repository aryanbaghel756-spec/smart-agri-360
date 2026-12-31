from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import get_owned_farm
from app.core.security import ai_scan_rate_limiter
from app.db.database import get_db
from app.models.models import (
    Device,
    Farm,
    IrrigationLog,
    SensorReading,
    SoilTest,
)
from app.schemas.schemas import (
    CropHealthAnalyzeRequest,
    CropHealthAnalyzeResponse,
    CropRecommendRequest,
    SoilTestCreateRequest,
)
from app.services.crop_advisor_service import recommend_crops
from app.services.crop_health_service import analyze_crop_health
from app.services.plant_scan_service import scan_plant_from_image

router = APIRouter(prefix="/farms", tags=["Farms & Agronomy"])


@router.get("/{farm_id}/devices")
def list_farm_devices(
    farm: Farm = Depends(get_owned_farm),
    db: Session = Depends(get_db),
):
    devices = db.query(Device).filter(Device.farm_id == farm.id).all()
    return [
        {
            "id": d.id,
            "device_uid": d.device_uid,
            "name": d.name,
            "status": d.status,
            "firmware_version": d.firmware_version,
            "last_seen_at": d.last_seen_at.isoformat() if d.last_seen_at else None,
        }
        for d in devices
    ]


@router.get("/{farm_id}/soil-tests")
def list_soil_tests(
    farm: Farm = Depends(get_owned_farm),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SoilTest)
        .filter(SoilTest.farm_id == farm.id)
        .order_by(SoilTest.tested_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "testedAt": r.tested_at,
            "source": r.source,
            "ph": r.ph,
            "ec": r.ec,
            "soilTexture": r.soil_texture,
            "organicCarbonPct": r.organic_carbon_pct,
            "notes": r.notes,
        }
        for r in rows
    ]


@router.post("/{farm_id}/soil-tests", status_code=status.HTTP_201_CREATED)
def create_soil_test(
    payload: SoilTestCreateRequest,
    farm: Farm = Depends(get_owned_farm),
    db: Session = Depends(get_db),
):
    row = SoilTest(
        farm_id=farm.id,
        tested_at=payload.testedAt,
        source=payload.source,
        ph=payload.ph,
        ec=payload.ec,
        soil_texture=payload.soilTexture,
        organic_carbon_pct=payload.organicCarbonPct,
        notes=payload.notes,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "testedAt": row.tested_at,
        "source": row.source,
        "ph": row.ph,
        "ec": row.ec,
        "soilTexture": row.soil_texture,
        "organicCarbonPct": row.organic_carbon_pct,
        "notes": row.notes,
    }


@router.post("/{farm_id}/crop-recommendations")
def get_crop_recommendations(
    payload: CropRecommendRequest,
    farm: Farm = Depends(get_owned_farm),
    db: Session = Depends(get_db),
):
    latest_soil = (
        db.query(SoilTest)
        .filter(SoilTest.farm_id == farm.id)
        .order_by(SoilTest.tested_at.desc())
        .first()
    )
    dev = db.query(Device).filter(Device.farm_id == farm.id).first()
    latest_reading = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == dev.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
        if dev
        else None
    )
    return recommend_crops(
        db=db,
        season=payload.season,
        ph=payload.ph,
        ec=payload.ec,
        soil_texture=payload.soil_texture,
        latest_reading=latest_reading,
        latest_soil_test=latest_soil,
    )


@router.post("/{farm_id}/crop-health", response_model=CropHealthAnalyzeResponse)
def analyze_farm_crop_health(
    payload: CropHealthAnalyzeRequest,
    farm: Farm = Depends(get_owned_farm),
    db: Session = Depends(get_db),
):
    latest_soil = (
        db.query(SoilTest)
        .filter(SoilTest.farm_id == farm.id)
        .order_by(SoilTest.tested_at.desc())
        .first()
    )
    dev = db.query(Device).filter(Device.farm_id == farm.id).first()
    latest_reading = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == dev.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
        if dev
        else None
    )
    return analyze_crop_health(
        db=db,
        farm=farm,
        symptom_code=payload.symptom_code,
        image_name=payload.image_name,
        latest_soil=latest_soil,
        latest_reading=latest_reading,
    )


@router.post("/{farm_id}/plant-scan")
async def scan_farm_plant_photo(
    image: UploadFile = File(...),
    farm: Farm = Depends(get_owned_farm),
    db: Session = Depends(get_db),
):
    ai_scan_rate_limiter.check(f"plant_scan:{farm.user_id}")
    max_upload = 8 * 1024 * 1024
    chunks = []
    total = 0
    while True:
        chunk = await image.read(65536)
        if not chunk:
            break
        total += len(chunk)
        if total > max_upload:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Image must be under 8 MB.",
            )
        chunks.append(chunk)
    content = b"".join(chunks)

    latest_soil = (
        db.query(SoilTest)
        .filter(SoilTest.farm_id == farm.id)
        .order_by(SoilTest.tested_at.desc())
        .first()
    )
    dev = db.query(Device).filter(Device.farm_id == farm.id).first()
    latest_reading = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == dev.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
        if dev
        else None
    )
    return scan_plant_from_image(
        image_bytes=content,
        content_type=image.content_type or "image/jpeg",
        farm=farm,
        latest_soil=latest_soil,
        latest_reading=latest_reading,
    )


@router.get("/{farm_id}/analytics/summary")
def farm_analytics_summary(
    farm: Farm = Depends(get_owned_farm),
    db: Session = Depends(get_db),
):
    device_ids = [
        d_id for (d_id,) in db.query(Device.id).filter(Device.farm_id == farm.id).all()
    ]
    if not device_ids:
        return {"total_readings": 0, "total_irrigation_cycles": 0, "total_pump_seconds": 0}

    readings_count = (
        db.query(func.count(SensorReading.id))
        .filter(SensorReading.device_id.in_(device_ids))
        .scalar()
        or 0
    )
    total_cycles, total_seconds = (
        db.query(
            func.count(IrrigationLog.id),
            func.coalesce(func.sum(IrrigationLog.duration_sec), 0),
        )
        .filter(IrrigationLog.device_id.in_(device_ids))
        .one()
    )
    return {
        "total_readings": int(readings_count),
        "total_irrigation_cycles": int(total_cycles or 0),
        "total_pump_seconds": int(total_seconds or 0),
    }
