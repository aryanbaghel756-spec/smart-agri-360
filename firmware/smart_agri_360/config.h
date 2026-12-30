#pragma once

// Device Identity (Provisioned per hardware unit)
#define DEVICE_UID         "SA360-001"
#define AP_SETUP_SSID      "SmartAgri-SA360-001"

// Hardware Polarity & Probe Configuration
#define ZONE_B_CONNECTED   false   // Set true when 2nd capacitive probe is wired to GPIO 35
#define RAIN_ACTIVE_LOW    true    // Most LM393 rain modules output LOW when wet
#define RELAY_ACTIVE_LOW   true    // SHIVITEK 5V relay turns ON at LOW

// Real Calibrated Sensor Constants (Measured on physical hardware)
#define SOIL_A_DRY_RAW     3195
#define SOIL_A_WET_RAW     1125
#define SOIL_B_DRY_RAW     3195
#define SOIL_B_WET_RAW     1125
#define TANK_EMPTY_RAW     100
#define TANK_FULL_RAW      1800

// Default Irrigation & Safety Thresholds (Overridable via MQTT config)
#define DEFAULT_SOIL_MIN   35      // Auto irrigation starts when settled soil moisture < 35%
#define DEFAULT_SOIL_TGT   60      // Auto irrigation stops when settled soil moisture >= 60%
#define DEFAULT_TANK_MIN   20      // Tank sensor safety cutoff (< 20% blocks pump)
#define DEFAULT_MAX_PUMP_S 120     // Max cumulative pump ON time per cycle before safety lock

// Pulse & Soak Anti-False-Moisture Timing
#define DEFAULT_PULSE_SEC  4       // Watering pulse duration (4s ON)
#define DEFAULT_SOAK_SEC   10      // Soak & settle gap between pulses (10s OFF)

#define ML_PER_MOIST_PCT   6
#define PUMP_ML_PER_SEC    25

// Default MQTT Broker (Override via Captive Portal or NVS Preferences — never hardcode secrets)
#define DEFAULT_MQTT_HOST  "broker.emqx.io"
#define DEFAULT_MQTT_PORT  1883
