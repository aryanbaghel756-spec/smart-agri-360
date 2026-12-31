import asyncio
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from app.api.v1 import alerts, app_ota, auth, devices, farms, ws
from app.core.cache import cache
from app.core.config import settings
from app.core.ws_manager import ws_manager
from app.db.database import Base, SessionLocal, engine
from app.db.seed import seed_initial_data
from app.services.device_bridge import device_bridge

logger = logging.getLogger("smartagri.api")


def _ensure_safe_migrations() -> None:
    """Safely add nullable columns and performance indexes to pre-existing tables without dropping data."""
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        if "users" in tables:
            cols = {c["name"] for c in inspector.get_columns("users")}
            if "username" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN username VARCHAR(60)"))
                conn.execute(
                    text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_username ON users (username)")
                )
        if "sensor_readings" in tables:
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_sensor_readings_device_recorded "
                    "ON sensor_readings (device_id, recorded_at)"
                )
            )
        if "irrigation_logs" in tables:
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_irrigation_logs_device_started "
                    "ON irrigation_logs (device_id, started_at)"
                )
            )
        if "alerts" in tables:
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_alerts_farm_type_created "
                    "ON alerts (farm_id, alert_type, created_at)"
                )
            )
        if "zone_crop_assignments" in tables:
            # Migrate old factory-default Tomato in Zone A to Money Plant without touching custom scanned crops
            conn.execute(
                text(
                    "UPDATE zone_crop_assignments "
                    "SET crop_name_en = 'Money Plant', crop_name_hi = 'मनी प्लांट', "
                    "growth_stage_en = 'Vegetative Growth', growth_stage_hi = 'वानस्पतिक वृद्धि' "
                    "WHERE zone = 'A' AND crop_name_en IN ('Tomato', 'Tomato (Pusa Ruby)')"
                )
            )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if (
        settings.app_env.lower() == "production"
        and settings.jwt_secret_key.startswith("dev-only-")
    ):
        logger.warning(
            "SECURITY WARNING: JWT_SECRET_KEY is using the default dev placeholder in production!"
        )
    ws_manager.set_loop(asyncio.get_running_loop())
    Base.metadata.create_all(bind=engine)
    _ensure_safe_migrations()
    with SessionLocal() as db:
        seed_initial_data(db)
    device_bridge.start()
    yield
    device_bridge.stop()


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

raw_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
has_wildcard_origin = "*" in raw_origins
origins = [o for o in raw_origins if o != "*"] + [
    "https://smart-agri-360.vercel.app",
    "capacitor://localhost",
    "https://localhost",
    "http://localhost",
]
origin_regex = (
    r"^https?://.*$"
    if has_wildcard_origin
    else r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(self), geolocation=()")
    return response

app.include_router(auth.router, prefix="/api/v1")
app.include_router(farms.router, prefix="/api/v1")
app.include_router(devices.router, prefix="/api/v1")
app.include_router(alerts.router, prefix="/api/v1")
app.include_router(ws.router, prefix="/api/v1")
app.include_router(app_ota.router, prefix="/api/v1")


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    parts = []
    for err in exc.errors():
        loc = [str(x) for x in err.get("loc", []) if x != "body"]
        field = loc[-1].replace("_", " ").title() if loc else "Field"
        msg = str(err.get("msg", "Invalid value"))
        parts.append(f"{field}: {msg}")
    detail = " | ".join(parts) if parts else "Please check your entered details."
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, content={"detail": detail})


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": settings.app_name,
        "cache_backend": cache.backend_name,
        "redis_connected": cache.is_redis_connected,
        "cache_hits": cache.hits,
        "cache_misses": cache.misses,
    }
