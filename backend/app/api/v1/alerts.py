from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.database import get_db
from app.models.models import Alert, Device, Farm, SensorReading, User
from app.services.crop_advisor_service import fetch_weather_advisory

router = APIRouter(tags=["Alerts & Weather"])


@router.get("/alerts")
def list_alerts(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farms = db.query(Farm).filter(Farm.user_id == user.id).all()
    farm_ids = [f.id for f in farms]
    if not farm_ids:
        return []
    rows = (
        db.query(Alert)
        .filter(Alert.farm_id.in_(farm_ids))
        .order_by(Alert.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": a.id,
            "severity": a.severity,
            "type": a.alert_type,
            "titleEn": a.title_en,
            "titleHi": a.title_hi,
            "messageEn": a.message_en,
            "messageHi": a.message_hi,
            "timestamp": a.created_at.strftime("%Y-%m-%d %H:%M"),
            "read": a.is_read,
        }
        for a in rows
    ]


@router.patch("/alerts/{alert_id}/read")
def mark_alert_read(
    alert_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = db.get(Alert, alert_id)
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    farm = db.get(Farm, alert.farm_id)
    if not farm or farm.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    alert.is_read = True
    db.commit()
    return {"ok": True}


@router.get("/weather/advisory")
def get_weather_advisory(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.user_id == user.id).first()
    dev = db.query(Device).filter(Device.farm_id == farm.id).first() if farm else None
    latest = (
        db.query(SensorReading)
        .filter(SensorReading.device_id == dev.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
        if dev
        else None
    )
    return fetch_weather_advisory(farm, latest)
