import hashlib
import json
from pathlib import Path
import threading
from typing import Any, Dict, Tuple

from fastapi import APIRouter, HTTPException, Response, status
from fastapi.responses import FileResponse

router = APIRouter(prefix="/app", tags=["Mobile OTA Updates"])

OTA_DIR = Path(__file__).resolve().parents[3] / "ota_bundles"
MANIFEST_PATH = OTA_DIR / "manifest.json"
BUNDLE_PATH = OTA_DIR / "dist.zip"

_cache_lock = threading.Lock()
_sha_cache: Tuple[int, int, str] | None = None
_manifest_cache: Tuple[int, Dict[str, Any]] | None = None


def _read_manifest() -> Dict[str, Any]:
    global _manifest_cache
    if not MANIFEST_PATH.exists():
        return {"version": "1.0.0", "notes": "Base release", "min_native": "1.0.0"}
    try:
        mtime = MANIFEST_PATH.stat().st_mtime_ns
        with _cache_lock:
            if _manifest_cache and _manifest_cache[0] == mtime:
                return _manifest_cache[1]
        data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8-sig"))
        with _cache_lock:
            _manifest_cache = (mtime, data)
        return data
    except Exception:
        return {"version": "1.0.0", "notes": "Base release"}


def _get_bundle_sha256() -> tuple[bool, str]:
    global _sha_cache
    if not BUNDLE_PATH.exists():
        return False, ""
    stat = BUNDLE_PATH.stat()
    if stat.st_size <= 100:
        return False, ""
    with _cache_lock:
        if _sha_cache and _sha_cache[0] == stat.st_mtime_ns and _sha_cache[1] == stat.st_size:
            return True, _sha_cache[2]
    digest = hashlib.sha256()
    with BUNDLE_PATH.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            digest.update(chunk)
    sha = digest.hexdigest()
    with _cache_lock:
        _sha_cache = (stat.st_mtime_ns, stat.st_size, sha)
    return True, sha


def _version_tuple(v: str) -> tuple[int, ...]:
    parts = []
    for p in v.strip().lstrip("v").split("."):
        try:
            parts.append(int(p))
        except ValueError:
            parts.append(0)
    return tuple(parts or [0])


@router.get("/ota/manifest")
def get_ota_manifest(response: Response, current_version: str = "1.0.0"):
    """Check if a newer zipped frontend bundle is available for Capacitor Updater."""
    response.headers["Cache-Control"] = "no-store"
    meta = _read_manifest()
    latest = str(meta.get("version", "1.0.0"))
    bundle_exists, sha256 = _get_bundle_sha256()
    update_available = bundle_exists and (_version_tuple(latest) > _version_tuple(current_version))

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
        headers={"Cache-Control": "public, max-age=300"},
    )
