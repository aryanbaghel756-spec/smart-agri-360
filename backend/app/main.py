import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.api.v1 import alerts, app_ota, auth, devices, farms, ws
from app.core.cache import cache
from app.core.config import settings
from app.core.ws_manager import ws_manager
from app.db.database import Base, SessionLocal, engine
from app.db.seed import seed_initial_data
from app.services.device_bridge import device_bridge


def _ensure_safe_migrations() -> None:
    """Safely add nullable columns to pre-existing SQLite/PostgreSQL tables without dropping data."""
    inspector = inspect(engine)
    if "users" in inspector.get_table_names():
        cols = {c["name"] for c in inspector.get_columns("users")}
        if "username" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE users ADD COLUMN username VARCHAR(60)"))
                conn.execute(
                    text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_username ON users (username)")
                )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ws_manager.set_loop(asyncio.get_running_loop())
    Base.metadata.create_all(bind=engine)
    _ensure_safe_migrations()
    with SessionLocal() as db:
        seed_initial_data(db)
    device_bridge.start()
    yield
    device_bridge.stop()


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

origins = [
    o.strip() for o in settings.cors_origins.split(",") if o.strip()
] + ["capacitor://localhost", "https://localhost", "http://localhost"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(farms.router, prefix="/api/v1")
app.include_router(devices.router, prefix="/api/v1")
app.include_router(alerts.router, prefix="/api/v1")
app.include_router(ws.router, prefix="/api/v1")
app.include_router(app_ota.router, prefix="/api/v1")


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
