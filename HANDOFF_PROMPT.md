# Smart Agri 360 — Handoff Prompt for Any New Antigravity Session

Copy-paste the prompt below into any new Antigravity chat to resume with full context:

```text
You are continuing work on my live college project **Smart Agri 360** (AID151 PBL — Lloyd Institute of Engineering & Technology, Greater Noida).
Workspace path: C:\Users\aryan\.gemini\antigravity\scratch\smart-agri-360
GitHub Repo: https://github.com/aryanbaghel756-spec/smart-agri-360 (branch: main, latest commit: bcdf88e+)

### 1. Live Deployed Architecture (Already Working)
- **Web Frontend (Vercel)**: https://smart-agri-360.vercel.app (rootDirectory: `frontend`, React 18 + Vite + Tailwind CSS, `VITE_API_BASE_URL=https://smart-agri-360.onrender.com/api/v1`).
- **Cloud Backend (Render Free)**: https://smart-agri-360.onrender.com (FastAPI + Uvicorn in `backend/`, `/health` returns ok, Swagger `/docs`). Note: Free tier sleeps after ~15 min inactivity (~30-40s cold start).
- **Permanent Cloud Database**: Render PostgreSQL (`smart-agri-db`) connected via `DATABASE_URL` env var on Render (`backend/app/db/database.py` normalizes `postgres://`/`postgresql://` to `postgresql+psycopg://`).
- **Cloud MQTT Broker**: `broker.emqx.io` (`1883`) on topics `smartagri/SA360-001/telemetry` & `smartagri/SA360-001/commands`.
- **Hardware 2-Way USB-to-Cloud Bridge**: Run `START_CLOUD_BRIDGE.bat` in workspace root (runs `uvicorn` on `0.0.0.0:8000` with `SERIAL_BRIDGE_ENABLED=true`, auto-detected `COM6`/USB port, `MQTT_ENABLED=true`, `MQTT_BROKER_HOST=broker.emqx.io`, `MQTT_CLOUD_RELAY=true`).

### 2. Physical Hardware & Firmware (`firmware/smart_agri_360/`)
- Board: ESP32 DevKit V1 (30-pin) | Device UID: `SA360-001` | Claim Token: `AGRI360-CLAIM-001`
- Pins (`pins.h`):
  - `GPIO 34`: Capacitive Soil Moisture V2.0 (`SOIL_A_DRY_RAW=3195`, `SOIL_A_WET_RAW=1125`)
  - `GPIO 33`: Water Tank Level (`TANK_EMPTY_RAW=100`, `TANK_FULL_RAW=1800`, safety cutoff `<20%`)
  - `GPIO 4`: DHT11 Temp & Humidity | `GPIO 27`: Rain Sensor (LM393 Active-LOW) | `GPIO 32`: LDR Sunlight
  - `GPIO 14`: PIR HC-SR501 (5V VIN) | `GPIO 26`: SHIVITEK 5V Relay (`RELAY_ACTIVE_LOW=true`) + Water Pump
  - `GPIO 25`: Manual Pushbutton | `GPIO 18/19`: Status LEDs | `GPIO 21/22`: SSD1306 OLED (0x3C)
- Logic (`smart_agri_360.ino`): Pulse-Soak state machine (4s ON -> 10s Soak gap), Median-of-9 ADC smoothing, Dry-run `<20%` lock (`BLOCKED_LOW_WATER`), SoftAP portal `SmartAgri-SA360-001` at `192.168.4.1`.

### 3. Android APK & Play-Store-Style OTA (`frontend/` + `backend/ota_bundles/`)
- Installed APK native base: **`v1.0.5`** (`frontend/android/app/build.gradle`, `com.smartagri360.app`, defaults to Render Cloud, `localStorage` persistent auth token, native `WindowInsetsCompat` status-bar safe-area in `MainActivity.java`, `httpsOnly: false`, `responseTimeout: 60` in `capacitor.config.ts`).
- Latest Live OTA Web Bundle on Render: **`v1.0.7` Christmas Snowfall Edition** (`backend/ota_bundles/manifest.json` + `dist.zip`, served via `/api/v1/app/ota/manifest` & `/bundle.zip`).
- `frontend/src/services/otaUpdater.ts` + `OtaUpdateModal.tsx` show a Play-Store-style popup (`Update Available`) and MUST pass `checksum: manifest.sha256` to `@capgo/capacitor-updater@9.1.9` (`download()` throws `Checksum required` without it).
- AI Camera Plant Doctor (`POST /api/v1/farms/{farm_id}/plant-scan`) uses Gemini Vision (`GEMINI_API_KEY` on Render).

### 4. Project Reports & Team (`docs/` & `C:\Users\aryan\Downloads\Smart_Agri_360_Reports\`)
- Group: Aryan Baghel (Leader, CSE AI/ML), Kirti (CSE AI/ML), Hitesh Chauhan (CSE AI/ML), Shashvat (CSE Core) | Faculty: Mr. Irfan Khan (`AID151`).
- Ready DOCX + PDF files already generated in `C:\Users\aryan\Downloads\Smart_Agri_360_Reports\`.

### 5. Rules Before You Change Anything
- Read relevant files first before editing.
- Keep Render PostgreSQL (`DATABASE_URL`) and `SA360-001` claim tokens intact.
- To ship a new OTA UI update without rebuilding APK: update `NATIVE_BASE_VERSION` in `otaUpdater.ts`, run `powershell -ExecutionPolicy Bypass -File .\scripts\publish_ota.ps1 -Version "1.0.8" -Notes "..."`, run `pytest` in `backend/`, then commit & push to `main`.
- Never fabricate hardware readings, URLs, or test results.
```
