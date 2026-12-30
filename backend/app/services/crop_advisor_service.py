import json
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy.orm import Session

from app.core.cache import cache
from app.models.models import CropProfile, Farm, SensorReading, SoilTest


def fetch_weather_advisory(farm: Optional[Farm], latest: Optional[SensorReading]) -> Dict[str, Any]:
    """Feature #4: Combine local sensor telemetry with cached Open-Meteo 3-day forecast."""
    lat = farm.latitude if farm else 26.8467
    lon = farm.longitude if farm else 80.9462
    weather_cache_key = f"sa360:weather:{lat:.2f}:{lon:.2f}"
    forecast: List[Dict[str, Any]] = cache.get_json(weather_cache_key) or []
    advisory = "Local sensor conditions active."

    if not forecast:
        try:
            url = (
                f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
                "&daily=temperature_2m_max,precipitation_sum&forecast_days=3&timezone=auto"
            )
            with httpx.Client(timeout=3.5) as client:
                resp = client.get(url)
                if resp.status_code == 200:
                    daily = resp.json().get("daily", {})
                    dates = daily.get("time", [])
                    temps = daily.get("temperature_2m_max", [])
                    rains = daily.get("precipitation_sum", [])
                    for d, t_max, r_mm in zip(dates, temps, rains):
                        forecast.append({"date": d, "tempMax": t_max, "rainMm": r_mm})
                    if forecast:
                        cache.set_json(weather_cache_key, forecast, ttl_seconds=1800)
        except Exception:
            pass

    if latest and latest.rain_detected:
        advisory = "Local rain sensor triggered — automatic irrigation paused."
    elif forecast and any(day.get("rainMm", 0) >= 5 for day in forecast):
        advisory = "Rain forecasted within 72 hours — consider conservative watering."
    elif latest and latest.humidity >= 75:
        advisory = "High humidity (>=75%) — watch for fungal spots and prefer morning irrigation."
    elif latest and latest.temperature >= 34:
        advisory = "High temperature — irrigate early morning or evening to reduce evaporation."
    else:
        advisory = "Moderate weather — standard moisture thresholds apply."

    return {"forecast": forecast, "advisory": advisory}


def recommend_crops(
    db: Session,
    season: str,
    ph: Optional[float],
    ec: Optional[float],
    soil_texture: str,
    latest_reading: Optional[SensorReading],
    latest_soil_test: Optional[SoilTest],
) -> Dict[str, Any]:
    """Transparent rule-based crop suitability recommendation engine (Section 10)."""
    eff_ph = ph if ph is not None else (latest_soil_test.ph if latest_soil_test else None)
    eff_ec = ec if ec is not None else (latest_soil_test.ec if latest_soil_test else None)
    eff_texture = soil_texture or (latest_soil_test.soil_texture if latest_soil_test else "Loam")

    temp = latest_reading.temperature if latest_reading else 24.0
    hum = latest_reading.humidity if latest_reading else 58.0
    moist = latest_reading.soil_zone_a if latest_reading else 45

    missing: List[str] = []
    if eff_ph is None:
        missing.append("Soil pH")
    if eff_ec is None:
        missing.append("Soil EC (salinity)")
    missing.append("Lab N-P-K macronutrients (excluded from prototype hardware)")

    crops = db.query(CropProfile).all()
    results = []
    for c in crops:
        score = 0
        reasons: List[str] = []
        textures = json.loads(c.textures_json)

        if c.season == season:
            score += 25
            reasons.append(f"Matches {season} growing season")
        else:
            reasons.append(f"Off-season ({c.season} crop)")

        if c.temp_min <= temp <= c.temp_max:
            score += 20
            reasons.append(f"Temperature {temp:.1f}°C fits {c.temp_min}–{c.temp_max}°C")

        if c.humidity_min <= hum <= c.humidity_max:
            score += 10

        if c.moisture_min <= moist <= c.moisture_max:
            score += 15
            reasons.append(f"Soil moisture {moist}% within target band")

        if eff_texture in textures:
            score += 10
            reasons.append(f"{eff_texture} soil texture suitable")

        if eff_ph is not None and c.ph_min <= eff_ph <= c.ph_max:
            score += 12
            reasons.append(f"pH {eff_ph} optimal ({c.ph_min}–{c.ph_max})")

        if eff_ec is not None and eff_ec <= c.ec_max:
            score += 8
            reasons.append(f"EC {eff_ec} dS/m within safe limit")

        results.append(
            {
                "id": c.id,
                "name_en": c.name_en,
                "name_hi": c.name_hi,
                "season": c.season,
                "score": score,
                "reasons": reasons,
                "reference_source": c.reference_source,
            }
        )

    results.sort(key=lambda x: x["score"], reverse=True)
    return {
        "recommendations": results,
        "missing_parameters": missing,
        "limitations": (
            "Moisture, temperature, or pH alone cannot guarantee yield or replace full lab N-P-K and "
            "micronutrient testing."
        ),
        "suggested_tests": [
            "District Soil Health Card N-P-K + Micronutrient assay",
            "Soil pH & EC test before sowing" if eff_ph is None or eff_ec is None else "Annual organic carbon check",
        ],
    }
