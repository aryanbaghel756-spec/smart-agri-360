import os
from pathlib import Path
import tempfile

import pytest
from fastapi.testclient import TestClient

# Point tests at an isolated temporary SQLite database
TEST_DB = Path(tempfile.gettempdir()) / "smart_agri_360_test.db"
if TEST_DB.exists():
    TEST_DB.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"
os.environ["MQTT_ENABLED"] = "false"
os.environ["SERIAL_BRIDGE_ENABLED"] = "false"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _register_and_login(client: TestClient, phone: str, password: str, name: str):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": name,
            "phone": phone,
            "password": password,
            "farm_name": f"{name} Plot",
            "location": "Lucknow, UP",
            "preferred_lang": "en",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_auth_security_and_bypass_blocked(client: TestClient):
    # Unauthenticated access must fail with 401
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/devices/SA360-001/telemetry/latest").status_code == 401

    # Forged JWT must fail with 401
    bad = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer fake.jwt.token"},
    )
    assert bad.status_code == 401

    # Register farmer A
    reg = _register_and_login(client, "+919900000001", "secret123", "Aryan")
    token_a = reg["access_token"]

    # Wrong password rejected
    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"phone": "+919900000001", "password": "wrongpassword"},
    )
    assert wrong_pw.status_code == 401

    # Valid login works
    ok = client.post(
        "/api/v1/auth/login",
        json={"phone": "+919900000001", "password": "secret123"},
    )
    assert ok.status_code == 200
    assert ok.json()["user"]["full_name"] == "Aryan"
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"}).status_code == 200


def test_qr_pairing_idor_and_telemetry_flow(client: TestClient):
    # Register Farmer A and Farmer B
    farmer_a = _register_and_login(client, "+919900000002", "passA123", "Farmer A")
    farmer_b = _register_and_login(client, "+919900000003", "passB123", "Farmer B")

    hdr_a = {"Authorization": f"Bearer {farmer_a['access_token']}"}
    hdr_b = {"Authorization": f"Bearer {farmer_b['access_token']}"}

    # Invalid QR claim token rejected
    bad_pair = client.post(
        "/api/v1/devices/pair/qr",
        headers=hdr_a,
        json={
            "device_uid": "SA360-001",
            "claim_token": "WRONG-TOKEN",
            "farm_id": farmer_a["user"]["farm_id"],
            "device_name": "Node 1",
        },
    )
    assert bad_pair.status_code == 401

    # Valid QR pairing by Farmer A succeeds
    pair = client.post(
        "/api/v1/devices/pair/qr",
        headers=hdr_a,
        json={
            "device_uid": "SA360-001",
            "claim_token": "AGRI360-CLAIM-001",
            "farm_id": farmer_a["user"]["farm_id"],
            "device_name": "Node 1",
        },
    )
    assert pair.status_code == 200

    # IDOR check: Farmer B cannot read Farmer A's device or control pump
    assert client.get("/api/v1/devices/SA360-001/telemetry/latest", headers=hdr_b).status_code == 403
    assert (
        client.post(
            "/api/v1/devices/SA360-001/irrigation/command",
            headers=hdr_b,
            json={"action": "PUMP_ON"},
        ).status_code
        == 403
    )

    # Device ingestion with invalid key rejected
    assert (
        client.post(
            "/api/v1/devices/SA360-001/telemetry/ingest",
            headers={"X-Device-Key": "WRONG"},
            json={
                "device_id": "SA360-001",
                "soil": {"zone_a": 25},
                "environment": {"temperature": 24.0, "humidity": 55},
                "water_level": 12,
            },
        ).status_code
        == 401
    )

    # Valid device ingestion with low tank (12%) blocks Pump ON command
    ing = client.post(
        "/api/v1/devices/SA360-001/telemetry/ingest",
        headers={"X-Device-Key": "SA360-DEV-KEY-001"},
        json={
            "device_id": "SA360-001",
            "soil": {"zone_a": 25},
            "environment": {"temperature": 24.0, "humidity": 55},
            "water_level": 12,
            "rain_detected": False,
            "light_level": 600,
            "animal_motion": True,
            "pump_status": False,
        },
    )
    assert ing.status_code == 200
    assert ing.json()["plantMood"] == "ALERT"

    # Safety interlock blocks PUMP_ON when tank is 12%
    blocked = client.post(
        "/api/v1/devices/SA360-001/irrigation/command",
        headers=hdr_a,
        json={"action": "PUMP_ON"},
    )
    assert blocked.status_code == 409

    # Alerts generated for low water & PIR motion
    alerts = client.get("/api/v1/alerts", headers=hdr_a).json()
    alert_types = {a["type"] for a in alerts}
    assert "LOW_WATER" in alert_types
    assert "ANIMAL_MOTION" in alert_types

    # Verify Pulse-Soak gap mode ('AUTO_SOAK') keeps mood THIRSTY while settling soil moisture
    soak = client.post(
        "/api/v1/devices/SA360-001/telemetry/ingest",
        headers={"X-Device-Key": "SA360-DEV-KEY-001"},
        json={
            "device_id": "SA360-001",
            "soil": {"zone_a": 42},
            "environment": {"temperature": 24.0, "humidity": 55},
            "water_level": 75,
            "rain_detected": False,
            "light_level": 600,
            "animal_motion": False,
            "pump_status": False,
            "pump_mode": "AUTO_SOAK",
        },
    )
    assert soak.status_code == 200
    assert soak.json()["pumpMode"] == "AUTO_SOAK"
    assert soak.json()["plantMood"] == "THIRSTY"

    # Verify factory Zone A default is Money Plant
    zones = client.get("/api/v1/devices/SA360-001/zones", headers=hdr_a)
    assert zones.status_code == 200
    zone_a = [z for z in zones.json() if z["zone"] == "A"][0]
    assert zone_a["cropNameEn"] == "Money Plant"
    assert zone_a["cropNameHi"] == "मनी प्लांट"


def test_soil_crop_advisor_and_crop_health(client: TestClient):
    farmer = _register_and_login(client, "+919900000004", "passC123", "Farmer C")
    hdr = {"Authorization": f"Bearer {farmer['access_token']}"}
    farm_id = farmer["user"]["farm_id"]

    st = client.post(
        f"/api/v1/farms/{farm_id}/soil-tests",
        headers=hdr,
        json={
            "testedAt": "2026-12-01",
            "source": "Manual Soil Health Card",
            "ph": 6.6,
            "ec": 0.4,
            "soilTexture": "Loam",
            "organicCarbonPct": 0.65,
            "notes": "Verified KVK report",
        },
    )
    assert st.status_code == 201

    rec = client.post(
        f"/api/v1/farms/{farm_id}/crop-recommendations",
        headers=hdr,
        json={"season": "Rabi", "soil_texture": "Loam"},
    )
    assert rec.status_code == 200
    body = rec.json()
    assert len(body["recommendations"]) >= 4
    assert "limitations" in body
    assert "Lab N-P-K" in " ".join(body["missing_parameters"])

    health = client.post(
        f"/api/v1/farms/{farm_id}/crop-health",
        headers=hdr,
        json={"symptom_code": "yellow_lower_leaves", "image_name": "leaf.jpg"},
    )
    assert health.status_code == 200
    assert "Nitrogen" in health.json()["possible_issue"]


def test_redis_cache_layer_and_invalidation(client: TestClient):
    farmer = _register_and_login(client, "+919900000005", "passD123", "Cache Farmer")
    hdr = {"Authorization": f"Bearer {farmer['access_token']}"}
    farm_id = farmer["user"]["farm_id"]

    # Create a separate farm-owned device record or test via /health + settings cache hit
    health_before = client.get("/health").json()
    assert health_before["status"] == "ok"
    assert health_before["cache_backend"] in ("redis", "memory_fallback")

    # Test cache client write-through, hit counter, and delete invalidation directly
    from app.core.cache import cache

    hits_start = cache.hits
    cache.set_json("sa360:test:key", {"soilZoneA": 51}, ttl_seconds=10)
    assert cache.get_json("sa360:test:key") == {"soilZoneA": 51}
    assert cache.hits == hits_start + 1
    cache.delete("sa360:test:key")
    assert cache.get_json("sa360:test:key") is None
    assert farm_id is not None


def test_websocket_auth_idor_and_live_push(client: TestClient):
    from starlette.websockets import WebSocketDisconnect

    # Unauthenticated WS must fail
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/v1/ws/devices/SA360-001?token=bad.token"):
            pass

    # Farmer B (who does not own SA360-001) must fail IDOR check
    farmer_b = _register_and_login(client, "+919900000006", "passE123", "WS Outsider")
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(
            f"/api/v1/ws/devices/SA360-001?token={farmer_b['access_token']}"
        ):
            pass

    # Farmer A owns SA360-001 from test_qr_pairing_idor_and_telemetry_flow -> login & stream
    login_a = client.post(
        "/api/v1/auth/login",
        json={"phone": "+919900000002", "password": "passA123"},
    ).json()

    with client.websocket_connect(
        f"/api/v1/ws/devices/SA360-001?token={login_a['access_token']}"
    ) as ws:
        initial = ws.receive_json()
        assert initial["deviceId"] == "SA360-001"

        # Ingest fresh telemetry -> must push immediately over WebSocket
        res = client.post(
            "/api/v1/devices/SA360-001/telemetry/ingest",
            headers={"X-Device-Key": "SA360-DEV-KEY-001"},
            json={
                "device_id": "SA360-001",
                "soil": {"zone_a": 48},
                "environment": {"temperature": 25.0, "humidity": 52},
                "water_level": 80,
                "rain_detected": False,
                "light_level": 700,
                "animal_motion": False,
                "pump_status": False,
            },
        )
        assert res.status_code == 200
        pushed = ws.receive_json()
        assert pushed["soilZoneA"] == 48
        assert pushed["waterLevel"] == 80


def test_otp_authentication_flow(client: TestClient, monkeypatch):
    from app.core.config import settings
    from app.services import otp_service

    # Without SMTP configured, requesting real Email OTP must return 503 (never fake an OTP)
    with monkeypatch.context() as m:
        m.setattr(settings, "smtp_password", "")
        unconfigured = client.post(
            "/api/v1/auth/otp/request",
            json={"email": "farmer.otp@gmail.com", "purpose": "register"},
        )
        assert unconfigured.status_code == 503

    # Capture real SMTP calls cleanly in test via monkeypatch
    sent_emails = []

    def fake_send_smtp(recipient_email: str, code: str, purpose: str) -> None:
        sent_emails.append({"to": recipient_email, "code": code, "purpose": purpose})

    monkeypatch.setattr(otp_service, "_send_email_smtp", fake_send_smtp)

    # Unknown email cannot request login OTP
    unknown = client.post(
        "/api/v1/auth/otp/request",
        json={"email": "farmer.otp@gmail.com", "purpose": "login"},
    )
    assert unknown.status_code == 404

    # Request Email OTP for new farmer registration
    reg_otp_res = client.post(
        "/api/v1/auth/otp/request",
        json={"email": "farmer.otp@gmail.com", "purpose": "register"},
    )
    assert reg_otp_res.status_code == 200, reg_otp_res.text
    assert "dev_otp" not in reg_otp_res.json()
    assert len(sent_emails) == 1
    reg_code = sent_emails[-1]["code"]

    # Wrong OTP must be rejected
    bad_reg = client.post(
        "/api/v1/auth/otp/verify-register",
        json={
            "full_name": "OTP Farmer",
            "phone": "+919876500001",
            "email": "farmer.otp@gmail.com",
            "password": "otpuser123",
            "farm_name": "OTP Field",
            "location": "Lucknow, UP",
            "preferred_lang": "en",
            "otp": "000000" if reg_code != "000000" else "999999",
        },
    )
    assert bad_reg.status_code == 401

    # Valid Email OTP creates verified account and issues JWT
    ok_reg = client.post(
        "/api/v1/auth/otp/verify-register",
        json={
            "full_name": "OTP Farmer",
            "phone": "+919876500001",
            "email": "farmer.otp@gmail.com",
            "password": "otpuser123",
            "farm_name": "OTP Field",
            "location": "Lucknow, UP",
            "preferred_lang": "en",
            "otp": reg_code,
        },
    )
    assert ok_reg.status_code == 201, ok_reg.text
    assert ok_reg.json()["user"]["email"] == "farmer.otp@gmail.com"

    # Strict 2FA Login: Wrong password rejected before sending OTP
    bad_pw = client.post(
        "/api/v1/auth/login-2fa/start",
        json={"identifier": "farmer.otp@gmail.com", "password": "wrongpassword"},
    )
    assert bad_pw.status_code == 401

    # Strict 2FA Login: Correct password dispatches Email OTP
    start_2fa = client.post(
        "/api/v1/auth/login-2fa/start",
        json={"identifier": "9876500001", "password": "otpuser123"},
    )
    assert start_2fa.status_code == 200, start_2fa.text
    login_code = sent_emails[-1]["code"]

    # Valid Email OTP returns JWT
    ok_login = client.post(
        "/api/v1/auth/otp/verify-login",
        json={"email": "farmer.otp@gmail.com", "otp": login_code},
    )
    assert ok_login.status_code == 200, ok_login.text
    token = ok_login.json()["access_token"]
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200

    # Single-use enforcement: reusing the same OTP must fail
    reuse = client.post(
        "/api/v1/auth/otp/verify-login",
        json={"email": "farmer.otp@gmail.com", "otp": login_code},
    )
    assert reuse.status_code == 401


def test_plant_scan_camera_upload_endpoint(client: TestClient, monkeypatch):
    from app.core.config import settings
    from app.services import plant_scan_service

    farmer = _register_and_login(client, "+919900000077", "scan123", "Scan Farmer")
    hdr = {"Authorization": f"Bearer {farmer['access_token']}"}
    farm_id = farmer["user"]["farm_id"]

    # Without GEMINI_API_KEY configured, returns honest 503 (never fabricates plant species)
    with monkeypatch.context() as m:
        m.setattr(settings, "gemini_api_key", "")
        no_key = client.post(
            f"/api/v1/farms/{farm_id}/plant-scan",
            headers=hdr,
            files={"image": ("leaf.jpg", b"\xff\xd8\xff\xe0fakejpegbytes", "image/jpeg")},
        )
        assert no_key.status_code == 503

    # With mocked Gemini Vision response, multipart upload returns structured agronomy report
    class FakeResp:
        status_code = 200
        def raise_for_status(self):
            return None
        def json(self):
            return {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": '{"is_plant": true, "plant_name": "Tomato (Tamatar)", "scientific_name": "Solanum lycopersicum", "category": "Vegetable", "growing_season": "Rabi / Zaid", "ideal_climate": "20-28C, Full Sun", "soil_and_water_guide": "pH 6.0-6.8, Pulse-Soak watering", "health_status": "Infected", "infection_name": "Early Blight (Alternaria solani)", "confidence_note": "Clear leaf spots visible", "symptoms_observed": ["Concentric brown spots"], "organic_solutions": ["Neem oil 3ml/L spray"], "chemical_or_expert_treatment": ["Mancozeb 75% WP per KVK"], "preventive_tips": ["Avoid overhead leaf wetting"], "reference_sources": ["ICAR Tomato Advisory"]}'
                                }
                            ]
                        }
                    }
                ]
            }

    monkeypatch.setattr(settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(plant_scan_service._gemini_http_client, "post", lambda *a, **kw: FakeResp())

    res = client.post(
        f"/api/v1/farms/{farm_id}/plant-scan",
        headers=hdr,
        files={"image": ("leaf.jpg", b"\xff\xd8\xff\xe0fakejpegbytes", "image/jpeg")},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["plant_name"] == "Tomato (Tamatar)"
    assert data["infection_name"] == "Early Blight (Alternaria solani)"
    assert "Neem oil 3ml/L spray" in data["organic_solutions"]
    assert data["zone_a_updated"] is False

    # When farm owns a device (Farmer A owns SA360-001), scanning a plant auto-updates Zone A
    farmer_a = client.post(
        "/api/v1/auth/login",
        json={"phone": "+919900000002", "password": "passA123"},
    ).json()
    hdr_a = {"Authorization": f"Bearer {farmer_a['access_token']}"}
    farm_a_id = farmer_a["user"]["farm_id"]
    scan_a = client.post(
        f"/api/v1/farms/{farm_a_id}/plant-scan",
        headers=hdr_a,
        files={"image": ("moneyplant.jpg", b"\xff\xd8\xff\xe0fakejpegbytes", "image/jpeg")},
    )
    assert scan_a.status_code == 200, scan_a.text
    assert scan_a.json()["zone_a_updated"] is True
    assert scan_a.json()["zone_a_name_en"] == "Tomato"
    assert scan_a.json()["zone_a_name_hi"] == "Tamatar"
    zones_after = client.get("/api/v1/devices/SA360-001/zones", headers=hdr_a).json()
    zone_a_after = [z for z in zones_after if z["zone"] == "A"][0]
    assert zone_a_after["cropNameEn"] == "Tomato"
    assert zone_a_after["cropNameHi"] == "Tamatar"


def test_mobile_ota_manifest_endpoint(client: TestClient):
    res = client.get("/api/v1/app/ota/manifest?current_version=1.0.0")
    assert res.status_code == 200, res.text
    body = res.json()
    assert "latest_version" in body
    assert "update_available" in body
    assert body["bundle_path"] == "/api/v1/app/ota/bundle.zip"


def test_database_url_normalization_and_env_farmer_seed(client: TestClient, monkeypatch):
    from app.core.config import settings
    from app.db.database import SessionLocal, normalize_database_url
    from app.db.seed import seed_initial_data

    assert normalize_database_url("postgres://u:p@h:5432/db") == "postgresql+psycopg://u:p@h:5432/db"
    assert normalize_database_url("postgresql://u:p@h:5432/db") == "postgresql+psycopg://u:p@h:5432/db"
    assert normalize_database_url("sqlite:///./smart_agri_360.db") == "sqlite:///./smart_agri_360.db"

    with monkeypatch.context() as m:
        m.setattr(settings, "default_farmer_phone", "9876500099")
        m.setattr(settings, "default_farmer_pin", "4321")
        m.setattr(settings, "default_farmer_name", "Demo Kisan")
        with SessionLocal() as db:
            seed_initial_data(db)

    login = client.post(
        "/api/v1/auth/login",
        json={"phone": "9876500099", "password": "4321"},
    )
    assert login.status_code == 200, login.text
    assert login.json()["user"]["full_name"] == "Demo Kisan"


def test_farmer_username_and_name_login(client: TestClient):
    from app.main import _ensure_safe_migrations

    _ensure_safe_migrations()
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Neeraj Kumar",
            "username": "neeraj_kisan",
            "phone": "9876511122",
            "password": "1234",
            "farm_name": "Green Valley",
            "location": "UP",
            "preferred_lang": "hi",
        },
    )
    assert reg.status_code == 201, reg.text
    assert reg.json()["user"]["username"] == "neeraj_kisan"

    # Login with farmer username
    by_uname = client.post(
        "/api/v1/auth/login",
        json={"phone": "neeraj_kisan", "password": "1234"},
    )
    assert by_uname.status_code == 200, by_uname.text
    assert by_uname.json()["user"]["phone"] == "+919876511122"

    # Login with unique full_name
    by_name = client.post(
        "/api/v1/auth/login",
        json={"phone": "Neeraj Kumar", "password": "1234"},
    )
    assert by_name.status_code == 200, by_name.text


def test_security_headers_analytics_summary_and_ai_edge_cases(client: TestClient, monkeypatch):
    import math
    from app.core.config import settings
    from app.schemas.schemas import EnvironmentPayload, SoilPayload, TelemetryIngestRequest
    from app.services import plant_scan_service
    from app.services.telemetry_service import evaluate_sensor_reliability

    # 1. Security headers verified on responses
    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.headers.get("x-content-type-options") == "nosniff"
    assert health_res.headers.get("x-frame-options") == "DENY"
    assert health_res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"

    # 2. Analytics SQL aggregation summary check
    farmer = _register_and_login(client, "+919900000088", "audit123", "Audit Farmer")
    hdr = {"Authorization": f"Bearer {farmer['access_token']}"}
    farm_id = farmer["user"]["farm_id"]
    summary = client.get(f"/api/v1/farms/{farm_id}/analytics/summary", headers=hdr)
    assert summary.status_code == 200
    assert summary.json() == {
        "total_readings": 0,
        "total_irrigation_cycles": 0,
        "total_pump_seconds": 0,
    }

    # 3. Sensor reliability detects NaN DHT11 values as FAULT
    req = TelemetryIngestRequest(
        device_id="SA360-001",
        soil=SoilPayload(zone_a=45),
        environment=EnvironmentPayload(temperature=25.0, humidity=50.0),
        water_level=80,
    )
    req.environment.temperature = math.nan
    rel = evaluate_sensor_reliability(req, None)
    assert rel["dht11"] == "FAULT"

    # 4. Gemini markdown-fenced JSON parsing resilience
    class FencedResp:
        status_code = 200
        def raise_for_status(self):
            return None
        def json(self):
            return {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": '```json\n{"is_plant": true, "plant_name": "Wheat (Gehun)", "health_status": "Healthy", "infection_name": "None Detected"}\n```'
                                }
                            ]
                        }
                    }
                ]
            }

    with monkeypatch.context() as m:
        m.setattr(settings, "gemini_api_key", "test-key")
        m.setattr(plant_scan_service._gemini_http_client, "post", lambda *a, **kw: FencedResp())
        scan = client.post(
            f"/api/v1/farms/{farm_id}/plant-scan",
            headers=hdr,
            files={"image": ("wheat.jpg", b"\xff\xd8\xff\xe0imgbytes", "image/jpeg")},
        )
        assert scan.status_code == 200, scan.text
        assert scan.json()["plant_name"] == "Wheat (Gehun)"

    # 5. Single-character farm_name (e.g. Plot "A") registers cleanly & bad 422 returns readable text
    short_farm = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Hitesh",
            "username": "hitesh_kisan",
            "phone": "7428703474",
            "password": "123456",
            "farm_name": "A",
            "location": "GB, UP",
            "preferred_lang": "en",
        },
    )
    assert short_farm.status_code == 201, short_farm.text
    assert short_farm.json()["user"]["farm_name"] == "A"

    bad_pin = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Bad",
            "phone": "9998887776",
            "password": "12",
            "farm_name": "A",
            "location": "UP",
            "preferred_lang": "en",
        },
    )
    assert bad_pin.status_code == 422
    assert isinstance(bad_pin.json()["detail"], str)
    assert "Password" in bad_pin.json()["detail"]
