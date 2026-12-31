import base64
import json
import logging
import re
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status
import httpx

from app.core.config import settings
from app.models.models import Farm, SensorReading, SoilTest

logger = logging.getLogger(__name__)
_gemini_http_client = httpx.Client(
    timeout=httpx.Timeout(connect=8.0, read=30.0, write=15.0, pool=8.0)
)


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL | re.IGNORECASE)
    return fence.group(1).strip() if fence else cleaned


def _coerce_str_list(val: Any) -> List[str]:
    if not isinstance(val, list):
        return []
    return [str(item).strip() for item in val if str(item).strip()]

ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
}
MAX_IMAGE_BYTES = 8 * 1024 * 1024  # 8 MB


def scan_plant_from_image(
    image_bytes: bytes,
    content_type: str,
    farm: Farm,
    latest_soil: Optional[SoilTest] = None,
    latest_reading: Optional[SensorReading] = None,
) -> Dict[str, Any]:
    """
    Analyze a real camera photo of any plant or crop using Gemini Vision API.
    Returns structured identification (name, scientific name, season, climate),
    infection/disease diagnosis, and verified treatment recommendations.
    """
    mime = (content_type or "image/jpeg").split(";")[0].strip().lower()
    if mime not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported image format '{mime}'. Use JPEG, PNG, or WEBP.",
        )
    if not image_bytes or len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image must be non-empty and under 8 MB.",
        )

    api_key = settings.gemini_api_key.strip()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI Vision key (GEMINI_API_KEY) is not configured in backend/.env. "
                "Add a free key from aistudio.google.com/apikey to identify unknown plants/diseases from photos, "
                "or use the Offline Symptom Checker below."
            ),
        )

    soil_ctx = (
        f"Latest Soil Test: pH={latest_soil.ph}, EC={latest_soil.ec}, Texture={latest_soil.soil_texture}"
        if latest_soil
        else "Soil test not recorded yet"
    )
    sensor_ctx = (
        f"Live ESP32 Field Telemetry: SoilMoisture={latest_reading.soil_zone_a}%, "
        f"Temp={latest_reading.temperature}C, Humidity={latest_reading.humidity}%"
        if latest_reading
        else "No live sensor frame attached"
    )

    prompt = (
        "You are an expert agronomist, botanist, and plant pathologist helping Indian farmers. "
        "Carefully inspect the uploaded plant/leaf/crop photograph and return STRICT JSON matching this exact schema:\n"
        "{\n"
        '  "is_plant": true,\n'
        '  "plant_name": "Common Name (with Hindi name in brackets)",\n'
        '  "scientific_name": "Botanical species name",\n'
        '  "category": "Crop | Vegetable | Fruit | Herb | Indoor/Ornamental | Tree | Unknown",\n'
        '  "growing_season": "Best Indian growing season(s) e.g. Rabi (Oct-Mar) or Kharif (Jun-Oct) or Year-round",\n'
        '  "ideal_climate": "Ideal temperature range, sunlight, and target soil moisture %",\n'
        '  "soil_and_water_guide": "Preferred soil type/pH and practical watering schedule",\n'
        '  "health_status": "Healthy | Infected | Pest Damage | Nutrient Deficiency | Unclear",\n'
        '  "infection_name": "None Detected OR exact disease/fungus/pest/deficiency name",\n'
        '  "confidence_note": "Honest confidence observation based on image clarity",\n'
        '  "symptoms_observed": ["visual symptom 1", "visual symptom 2"],\n'
        '  "organic_solutions": ["practical organic/home remedy 1", "remedy 2"],\n'
        '  "chemical_or_expert_treatment": ["recommended agricultural treatment / active ingredient / KVK verification"],\n'
        '  "preventive_tips": ["prevention tip 1", "tip 2"],\n'
        '  "reference_sources": ["ICAR / Krishi Vigyan Kendra / Plant Pathology extension"]\n'
        "}\n"
        f"Farm Context: Location={farm.location}. {soil_ctx}. {sensor_ctx}. "
        "If the photo does not clearly show a plant or leaf, set is_plant=false and say so honestly."
    )

    b64 = base64.b64encode(image_bytes).decode("ascii")
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": mime, "data": b64}},
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }

    candidates = [settings.gemini_model]
    if "gemini-3.1-flash-lite" not in candidates:
        candidates.append("gemini-3.1-flash-lite")

    parsed = None
    last_exc: Optional[Exception] = None
    for idx, model_name in enumerate(candidates):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
        try:
            resp = _gemini_http_client.post(
                url,
                params={"key": api_key},
                json=payload,
            )
            if resp.status_code in (404, 429, 503) and idx + 1 < len(candidates):
                logger.warning("Gemini model %s returned %s, retrying fallback...", model_name, resp.status_code)
                continue
            resp.raise_for_status()
            body = resp.json()
            cands = body.get("candidates") or []
            if not cands:
                raise ValueError("Empty AI candidate response (image may be unclear or safety-filtered)")
            parts = cands[0].get("content", {}).get("parts") or []
            text = _strip_json_fences(str(parts[0].get("text", ""))) if parts else ""
            if not text:
                raise ValueError("Empty response text from Vision AI")
            parsed = json.loads(text)
            if not isinstance(parsed, dict):
                raise ValueError("Unexpected non-object JSON response from Vision AI")
            break
        except httpx.TimeoutException as exc:
            last_exc = exc
            logger.warning("Gemini Vision timed out (%s): %s", model_name, exc)
            if idx + 1 < len(candidates):
                continue
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Vision AI request timed out. Try a clearer, smaller photo or retry shortly.",
            ) from exc
        except httpx.HTTPStatusError as exc:
            last_exc = exc
            logger.error("Gemini Vision HTTP error (%s): %s %s", model_name, exc.response.status_code, exc.response.text[:300])
            if exc.response.status_code in (404, 429, 503) and idx + 1 < len(candidates):
                continue
            if exc.response.status_code == 429:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="AI Vision quota temporarily busy. Please wait 30 seconds or use the Offline Symptom Checker below.",
                ) from exc
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Vision AI request failed (HTTP {exc.response.status_code}). Verify GEMINI_API_KEY.",
            ) from exc
        except Exception as exc:
            last_exc = exc
            logger.error("Gemini Vision parse/connect error (%s): %s", model_name, exc)
            if idx + 1 < len(candidates):
                continue
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Could not analyze plant image: {exc}",
            ) from exc

    if parsed is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not analyze plant image: {last_exc}",
        )

    return {
        "is_plant": bool(parsed.get("is_plant", True)),
        "plant_name": str(parsed.get("plant_name") or "Unidentified Plant"),
        "scientific_name": str(parsed.get("scientific_name") or "Unknown"),
        "category": str(parsed.get("category") or "Plant"),
        "growing_season": str(parsed.get("growing_season") or "Depends on local climate"),
        "ideal_climate": str(parsed.get("ideal_climate") or "Moderate sunlight & well-drained moisture"),
        "soil_and_water_guide": str(parsed.get("soil_and_water_guide") or "Water when top soil dries"),
        "health_status": str(parsed.get("health_status") or "Unknown"),
        "infection_name": str(parsed.get("infection_name") or "None Detected"),
        "confidence_note": str(parsed.get("confidence_note") or ""),
        "symptoms_observed": _coerce_str_list(parsed.get("symptoms_observed")),
        "organic_solutions": _coerce_str_list(parsed.get("organic_solutions")),
        "chemical_or_expert_treatment": _coerce_str_list(parsed.get("chemical_or_expert_treatment")),
        "preventive_tips": _coerce_str_list(parsed.get("preventive_tips")),
        "reference_sources": _coerce_str_list(parsed.get("reference_sources"))
        or ["ICAR / Krishi Vigyan Kendra Advisory"],
    }
