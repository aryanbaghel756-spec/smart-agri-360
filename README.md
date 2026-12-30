# Smart Agri 360

**Intelligent Farming. Smarter Decisions. Better Agriculture.**

Smart Agri 360 is a farmer-first IoT + Smart Agriculture ecosystem built around an ESP32 DevKit V1 hardware controller, FastAPI + SQLite/PostgreSQL backend, MQTT telemetry/command bridge, and a mobile-first bilingual (English / Hindi) React web application.

## Repository Structure
- `frontend/` — React + Vite + TypeScript + Tailwind CSS web application
- `backend/` — Python FastAPI REST API, MQTT worker, rule engines, and database models (Phase 3+)
- `firmware/` — ESP32 Arduino C++ firmware & pin configuration (Phase 4+)
- `docs/` — Architecture, hardware wiring, BOM, API & MQTT specifications

## Project Status
- **Phase 1 & 2 (Active):** Monorepo foundation, Farmer Web App (16+ pages), Demo Mode simulator (clearly labeled simulated data), English/Hindi UI.
- **Tested on Physical Desk Hardware (Incremental bring-up):** ESP32 DevKit V1 (`COM6`), 0.96" OLED, Capacitive Soil A (`GPIO 34`), DHT11 (`GPIO 4`), PIR (`GPIO 14`), Rain (`GPIO 27`), LDR (`GPIO 32`), Water Level (`GPIO 33`), 5V Relay (`GPIO 26`).
- **Planned:** FastAPI backend + SQLite/Postgres + MQTT integration, Water Pump load test, Wi-Fi Captive Portal + offline LittleFS sync.
- **Future Upgrades (Phase 2+):** Soil pH/EC probes, 2-zone independent solenoid valves, solar/battery BMS, ESP32-CAM animal AI, native mobile app.
