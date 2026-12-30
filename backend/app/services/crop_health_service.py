from typing import Optional

from sqlalchemy.orm import Session

from app.models.models import CropHealthReport, Farm, SensorReading, SoilTest


def analyze_crop_health(
    db: Session,
    farm: Farm,
    symptom_code: str,
    image_name: str,
    latest_soil: Optional[SoilTest],
    latest_reading: Optional[SensorReading],
) -> dict:
    """Feature #5: Combine crop symptom + image metadata + verified soil test records."""
    ph_note = f"Soil pH {latest_soil.ph}" if latest_soil and latest_soil.ph is not None else "Soil pH not tested"
    moisture = latest_reading.soil_zone_a if latest_reading else None
    humidity = latest_reading.humidity if latest_reading else None

    if symptom_code == "yellow_lower_leaves":
        issue = "Possible Nitrogen Deficiency or Root Waterlogging Stress"
        steps = [
            f"Soil A moisture is {moisture}% — ensure soil drains between irrigations."
            if moisture is not None
            else "Check field drainage and avoid over-watering.",
            "Verify nitrogen status on your Soil Health Card before applying urea.",
        ]
    elif symptom_code in ("brown_spots", "white_powder"):
        issue = "Possible Fungal Leaf Spot / Mildew Indicator"
        steps = [
            f"Current air humidity: {humidity}%." if humidity is not None else "Monitor morning dew/humidity.",
            "Avoid late-evening overhead watering and consult your local KVK agronomist.",
        ]
    elif symptom_code == "purple_tint":
        issue = "Possible Phosphorus Uptake Lockout"
        steps = [
            f"{ph_note}. Extreme pH (<5.5 or >7.8) reduces phosphorus availability.",
            "Confirm with a Soil Health Card lab phosphorus test.",
        ]
    else:
        issue = "Possible Moisture Stress or Leaf-Feeding Pest Indicator"
        steps = [
            "Inspect the underside of affected leaves for mites/aphids.",
            "Verify soil moisture probe placement near active roots.",
        ]

    confidence_note = (
        f"Combined visual symptom ({symptom_code}) + {ph_note}. Advisory indicator only — not a lab diagnosis."
    )

    report = CropHealthReport(
        farm_id=farm.id,
        image_name=image_name,
        symptom_code=symptom_code,
        possible_issue=issue,
        confidence_note=confidence_note,
    )
    db.add(report)
    db.commit()

    return {
        "possible_issue": issue,
        "confidence_note": confidence_note,
        "action_steps": steps,
    }
