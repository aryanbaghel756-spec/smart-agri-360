# Smart Agri 360 — Complete Architecture, Wiring, API, MQTT & Run Guide

## 1. System Architecture
- **Edge (ESP32 DevKit V1)**: Non-blocking local safety loop (`GPIO 34/35/4/27/32/33/14/26/25`), OLED Plant Mood Avatar, Captive Portal Wi-Fi setup, LittleFS offline buffering, and dual USB Serial JSON + MQTT telemetry.
- **Backend (Python FastAPI + SQLAlchemy)**:
  - SQLite for local/college demo (`smart_agri_360.db`), PostgreSQL-ready via `DATABASE_URL`.
  - Security: `bcrypt` password & secret hashing, signed `HS256` JWT tokens, sliding-window auth rate limiting, strict farm/device IDOR ownership checks.
  - Intelligence modules: Sensor Reliability Checker, Water Budget Manager, After-Action Verification (leak detection), Weather-Aware Crop Advisor, and Crop Health & Nutrient Advisor.
- **Frontend (React + Vite + TypeScript + Tailwind + Recharts)**:
  - Protected routes (`ProtectedRoute`), explicit **Demo Preview vs. Live Hardware** isolation, English/Hindi UI, 18 routes.

## 2. Running Locally (Full Stack)

### A. Backend (Terminal 1)
```powershell
cd C:\Users\aryan\.gemini\antigravity\scratch\smart-agri-360\backend
.\.venv\Scripts\activate
# Optional: Enable live USB ESP32 bridge on COM6:
# $env:SERIAL_BRIDGE_ENABLED="true"; $env:SERIAL_PORT="COM6"
uvicorn app.main:app --reload --port 8000
```
API Docs: `http://localhost:8000/docs`

### B. Frontend (Terminal 2)
```powershell
cd C:\Users\aryan\.gemini\antigravity\scratch\smart-agri-360\frontend
npm.cmd run dev
```
Web App: `http://localhost:5173`

### C. Pre-Provisioned Hardware Pairing (QR Flow)
1. Register a farmer account on `/register` (or log in on `/login`).
2. On `/pairing`, enter Factory Device UID **`SA360-001`** and Claim Token **`AGRI360-CLAIM-001`**.
3. If your ESP32 is flashing `firmware/smart_agri_360/smart_agri_360.ino` over USB `COM6` (with `$env:SERIAL_BRIDGE_ENABLED="true"`), switch the top header toggle to **Live Mode** to stream live desk sensor readings!

## 3. MQTT Topics Contract
- `smartagri/{device_id}/telemetry` (ESP32 → Backend, QoS 1)
- `smartagri/{device_id}/status` (ESP32 → Backend, QoS 1, Retained + LWT)
- `smartagri/{device_id}/commands` (Backend → ESP32, QoS 1)
- `smartagri/{device_id}/config` (Backend → ESP32, QoS 1, Retained)
- `smartagri/{device_id}/alerts` (ESP32 → Backend, QoS 1)

## 4. Hardware Pinout (ESP32 DevKit V1)
- `GPIO 34`: Capacitive Soil A (Calibrated: Dry `3195`, Wet `1125`)
- `GPIO 35`: Capacitive Soil B (Optional 2nd probe)
- `GPIO 4`: DHT11 Temperature & Humidity
- `GPIO 27`: Rain Drop Sensor (`DO`)
- `GPIO 32`: LDR Sunlight Sensor (`AO`)
- `GPIO 33`: Water Level Sensor (`S`)
- `GPIO 14`: PIR HC-SR501 (`VCC` on `VIN 5V`)
- `GPIO 26`: 5V Relay / Logic-level MOSFET Pump Driver
- `GPIO 25`: Physical Manual Override Button (`INPUT_PULLUP`)
- `GPIO 21 / 22`: 0.96" I2C OLED (`SDA` / `SCL`)
