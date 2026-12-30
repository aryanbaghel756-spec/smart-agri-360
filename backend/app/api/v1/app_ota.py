import hashlib
import json
from pathlib import Path
from typing import Any, Dict

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse

router = APIRouter(prefix="/app", tags=["Mobile OTA Updates"])

OTA_DIR = Path(__file__).resolve().parents[3] / "ota_bundles"
MANIFEST_PATH = OTA_DIR / "manifest.json"
BUNDLE_PATH = OTA_DIR / "dist.zip"


def _read_manifest() -> Dict[str, Any]:
    if not MANIFEST_PATH.exists():
        return {"version": "1.0.0", "notes": "Base release", "min_native": "1.0.0"}
    try:
        return json.loads(MANIFEST_PATH.read_text(encoding="utf-8-sig"))
    except Exception:
        return {"version": "1.0.0", "notes": "Base release"}


def _version_tuple(v: str) -> tuple[int, ...]:
    parts = []
    for p in v.strip().lstrip("v").split("."):
        try:
            parts.append(int(p))
        except ValueError:
            parts.append(0)
    return tuple(parts or [0])


@router.get("/ota/manifest")
def get_ota_manifest(current_version: str = "1.0.0"):
    """Check if a newer zipped frontend bundle is available for Capacitor Updater."""
    meta = _read_manifest()
    latest = str(meta.get("version", "1.0.0"))
    bundle_exists = BUNDLE_PATH.exists() and BUNDLE_PATH.stat().st_size > 100
    update_available = bundle_exists and (_version_tuple(latest) > _version_tuple(current_version))

    sha256 = ""
    if bundle_exists:
        sha256 = hashlib.sha256(BUNDLE_PATH.read_bytes()).hexdigest()

    return {
        "latest_version": latest,
        "current_version": current_version,
        "update_available": update_available,
        "bundle_path": "/api/v1/app/ota/bundle.zip",
        "sha256": sha256,
        "notes": str(meta.get("notes", "")),
    }


@router.get("/ota/bundle.zip")
def download_ota_bundle():
    """Serve the zipped Vite production build for silent in-app OTA updates."""
    if not BUNDLE_PATH.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No OTA bundle published yet. Run scripts/publish_ota.ps1 after building frontend.",
        )
    return FileResponse(
        path=BUNDLE_PATH,
        media_type="application/zip",
        filename="smart-agri-360-ota.zip",
    )
