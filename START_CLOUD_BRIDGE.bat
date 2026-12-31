@echo off
title Smart Agri 360 - College Live Cloud Bridge
cd /d "%~dp0backend"

echo ==================================================
echo   SMART AGRI 360 - ESP32 TO CLOUD BRIDGE
echo ==================================================
echo Detecting ESP32 USB COM port...

for /f "delims=" %%P in ('".venv\Scripts\python.exe" -c "import serial.tools.list_ports as lp; ports=list(lp.comports()); esp=[p.device for p in ports if 'BLUETOOTH' not in (p.description or '').upper() and 'BTHENUM' not in (p.hwid or '').upper() and any(k in (p.description or '').upper() for k in ('CP210','CH340','SILABS','FTDI','USB'))]; print(esp[0] if esp else 'COM6')"') do set DETECTED_PORT=%%P

if "%DETECTED_PORT%"=="" set DETECTED_PORT=COM6

echo Using Serial Port : %DETECTED_PORT%
echo Cloud MQTT Broker : broker.emqx.io
echo Render Backend    : https://smart-agri-360.onrender.com
echo Web Dashboard     : https://smart-agri-360.vercel.app
echo.
echo Keep this window OPEN during your college demo!
echo Press Ctrl+C to stop.
echo ==================================================

set SERIAL_BRIDGE_ENABLED=true
set SERIAL_PORT=%DETECTED_PORT%
set MQTT_ENABLED=true
set MQTT_BROKER_HOST=broker.emqx.io
set MQTT_CLOUD_RELAY=true
set PYTHONUNBUFFERED=1

".venv\Scripts\uvicorn.exe" app.main:app --host 0.0.0.0 --port 8000
pause
