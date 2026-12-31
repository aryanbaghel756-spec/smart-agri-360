/*
 * Smart Agri 360 — Production ESP32 Firmware (with Pulse & Soak Anti-Spike Irrigation)
 * Required Arduino Libraries:
 *  - Adafruit SSD1306 + Adafruit GFX Library
 *  - DHT sensor library for ESPx (DHTesp)
 *  - PubSubClient (by Nick O'Leary)
 *  - ArduinoJson (by Benoit Blanchon)
 */
#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <Preferences.h>
#include <LittleFS.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHTesp.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

#include "pins.h"
#include "config.h"

DHTesp dht;
Adafruit_SSD1306 display(128, 64, &Wire, -1);
WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
Preferences prefs;
WebServer portalServer(80);
DNSServer dnsServer;

// Runtime Configuration
int soilMinStart   = DEFAULT_SOIL_MIN;
int soilTargetStop = DEFAULT_SOIL_TGT;
int tankMinSafe    = DEFAULT_TANK_MIN;
unsigned long maxPumpMs = (unsigned long)DEFAULT_MAX_PUMP_S * 1000UL;
unsigned long pulseMs   = (unsigned long)DEFAULT_PULSE_SEC * 1000UL;
unsigned long soakMs    = (unsigned long)DEFAULT_SOAK_SEC * 1000UL;

String wifiSsid, wifiPass, mqttHost, mqttUser, mqttPass;
String latestTelemetryJson = "{}";
bool portalActive = false;

// Sensor & Irrigation State
float lastTemp = 0.0, lastHum = 0.0;
bool dhtHealthy = false;
bool manualOverride = false;
bool pumpRunning = false;
bool pumpTimedOut = false;
bool lastBtnState = HIGH;

// Pulse-Soak State Machine (prevents surface splash false 100% reading)
enum AutoCycleState { AUTO_IDLE = 0, AUTO_PULSE = 1, AUTO_SOAK = 2 };
AutoCycleState autoState = AUTO_IDLE;
unsigned long phaseStartMs = 0;
unsigned long cyclePumpAccumMs = 0;
int filteredSoilA = -1;

unsigned long pumpStartMs = 0;
unsigned long lastDhtMs = 0;
unsigned long lastLoopMs = 0;
unsigned long lastTelemetryMs = 0;
unsigned long lastBtnDebounce = 0;
unsigned long lastMqttAttempt = 0;
unsigned long lastWifiAttempt = 0;
bool prevPumpPublished = false;
String prevModePublished = "";

const char* OFFLINE_LOG_PATH = "/offline_queue.jsonl";

const uint8_t BMP_HAPPY[] PROGMEM = {
  0x00,0x00,0x00,0x0E,0x00,0x70,0x1F,0x00,0xF8,0x3F,0x81,0xFC,0x3F,0xC3,0xFC,0x1F,0xE7,0xF8,
  0x07,0xFF,0xE0,0x01,0xFF,0x80,0x00,0x18,0x00,0x00,0x18,0x00,0x1F,0xFF,0xF8,0x1F,0xFF,0xF8,
  0x0F,0xFF,0xF0,0x0F,0xFF,0xF0,0x0C,0xFF,0x30,0x0C,0xFF,0x30,0x0F,0xFF,0xF0,0x0E,0xFE,0xF0,
  0x07,0x01,0xE0,0x07,0xFF,0xE0,0x07,0xFF,0xE0,0x03,0xFF,0xC0,0x03,0xFF,0xC0,0x00,0x00,0x00
};
const uint8_t BMP_THIRSTY[] PROGMEM = {
  0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x3C,0x00,0x07,0xFF,0xE0,0x1F,0x18,0xF8,0x3C,0x18,0x3C,
  0x38,0x18,0x1C,0x30,0x18,0x0C,0x00,0x18,0x02,0x00,0x18,0x07,0x1F,0xFF,0xFA,0x1F,0xFF,0xF8,
  0x0F,0xFF,0xF0,0x0C,0xFF,0x30,0x0C,0xFF,0x30,0x0F,0xFF,0xF0,0x0F,0x00,0xF0,0x0E,0x00,0x70,
  0x06,0xFF,0x60,0x07,0xFF,0xE0,0x07,0xFF,0xE0,0x03,0xFF,0xC0,0x03,0xFF,0xC0,0x00,0x00,0x00
};
const uint8_t BMP_RAIN[] PROGMEM = {
  0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x7C,0x00,0x01,0xFE,0x00,0x07,0xFF,0x80,0x1F,0xFF,0xE0,
  0x3F,0xFF,0xF0,0x7F,0xFF,0xF8,0x7F,0xFF,0xF8,0x3F,0xFF,0xF0,0x00,0x00,0x00,0x10,0x42,0x10,
  0x30,0xC6,0x30,0x20,0x84,0x20,0x00,0x00,0x00,0x08,0x21,0x08,0x18,0x63,0x18,0x10,0x42,0x10,
  0x00,0x00,0x00,0x04,0x10,0x80,0x0C,0x31,0x80,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00
};
const uint8_t BMP_ALERT[] PROGMEM = {
  0x00,0x00,0x00,0x00,0x18,0x00,0x00,0x3C,0x00,0x00,0x7E,0x00,0x00,0xE7,0x00,0x01,0xE7,0x80,
  0x03,0xE7,0xC0,0x07,0xE7,0xE0,0x0F,0xE7,0xF0,0x1F,0xE7,0xF8,0x3F,0xE7,0xFC,0x7F,0xE7,0xFE,
  0x7F,0xFF,0xFE,0xFF,0xE7,0xFF,0xFF,0xE7,0xFF,0xFF,0xFF,0xFF,0x7F,0xFF,0xFE,0x00,0x00,0x00,
  0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00
};

int readMedianSmooth(int pin) {
  int vals[9];
  for (int i = 0; i < 9; i++) {
    vals[i] = analogRead(pin);
    delay(3);
  }
  for (int i = 0; i < 8; i++) {
    for (int j = i + 1; j < 9; j++) {
      if (vals[j] < vals[i]) {
        int tmp = vals[i];
        vals[i] = vals[j];
        vals[j] = tmp;
      }
    }
  }
  // Average middle 3 samples to reject electrical & water-drop spikes
  return (vals[3] + vals[4] + vals[5]) / 3;
}

void setPumpOutput(bool on) {
  bool level = RELAY_ACTIVE_LOW ? !on : on;
  digitalWrite(PIN_PUMP, level ? HIGH : LOW);
  digitalWrite(PIN_LED_PUMP, on ? HIGH : LOW);
}

void appendOfflineLog(const String& jsonLine) {
  if (!LittleFS.begin(true)) return;
  File f = LittleFS.open(OFFLINE_LOG_PATH, FILE_APPEND);
  if (!f) return;
  if (f.size() < 24000) {
    f.println(jsonLine);
  }
  f.close();
}

void flushOfflineLogs() {
  if (!mqtt.connected() || !LittleFS.exists(OFFLINE_LOG_PATH)) return;
  File f = LittleFS.open(OFFLINE_LOG_PATH, FILE_READ);
  if (!f) return;
  String topic = String("smartagri/") + DEVICE_UID + "/telemetry";
  bool allSent = true;
  int sentCount = 0;
  while (f.available() && sentCount < 40) {
    String line = f.readStringUntil('\n');
    line.trim();
    if (line.length() > 10) {
      if (!mqtt.publish(topic.c_str(), line.c_str())) {
        allSent = false;
        break;
      }
      sentCount++;
      mqtt.loop();
    }
  }
  bool remaining = f.available();
  f.close();
  if (allSent && !remaining) {
    LittleFS.remove(OFFLINE_LOG_PATH);
  }
}

void applyCommandAction(const String& action);

void startLocalWebAndWifiPortal(bool enableCaptiveDns) {
  portalActive = enableCaptiveDns;
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP(AP_SETUP_SSID);
  if (enableCaptiveDns) {
    dnsServer.start(53, "*", WiFi.softAPIP());
  }

  portalServer.on("/", HTTP_GET, []() {
    String html =
      "<html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
      "<body style='font-family:sans-serif;max-width:460px;margin:20px auto;padding:16px;background:#f7f8f7'>"
      "<div style='background:#fff;padding:18px;border-radius:16px;border:1px solid #e2e8f0'>"
      "<h2 style='color:#15803d;margin-top:0'>Smart Agri 360 (ESP32 Direct)</h2>"
      "<p style='font-size:13px;color:#475569'>Hotspot: <b>" + String(AP_SETUP_SSID) + "</b> (192.168.4.1)</p>"
      "<div style='margin:12px 0'>"
      "<a href='/api/pump?action=PUMP_ON' style='display:inline-block;padding:10px 14px;background:#15803d;color:#fff;border-radius:10px;text-decoration:none;margin-right:6px'>Start Pump</a>"
      "<a href='/api/pump?action=PUMP_OFF' style='display:inline-block;padding:10px 14px;background:#e11d48;color:#fff;border-radius:10px;text-decoration:none;margin-right:6px'>Stop</a>"
      "<a href='/api/pump?action=AUTO_RESUME' style='display:inline-block;padding:10px 14px;background:#334155;color:#fff;border-radius:10px;text-decoration:none'>Auto</a>"
      "</div>"
      "<pre id='s' style='background:#f1f5f9;padding:10px;border-radius:10px;font-size:12px;overflow:auto'>" + latestTelemetryJson + "</pre>"
      "<hr style='border:none;border-top:1px solid #e2e8f0;margin:16px 0'>"
      "<h3 style='margin:0 0 8px 0;font-size:14px'>Connect ESP32 to Router / Phone Hotspot</h3>"
      "<form method='POST' action='/save'>"
      "<input name='ssid' placeholder='2.4GHz Wi-Fi Name' required style='width:100%;padding:8px;margin-bottom:8px;border-radius:8px;border:1px solid #cbd5e1'><br>"
      "<input name='pass' type='password' placeholder='Wi-Fi Password' style='width:100%;padding:8px;margin-bottom:8px;border-radius:8px;border:1px solid #cbd5e1'><br>"
      "<input name='mqtt' value='" + mqttHost + "' placeholder='MQTT Host' style='width:100%;padding:8px;margin-bottom:10px;border-radius:8px;border:1px solid #cbd5e1'><br>"
      "<button type='submit' style='width:100%;padding:10px;background:#15803d;color:#fff;border:none;border-radius:10px;font-weight:bold'>Save Wi-Fi & Reboot</button>"
      "</form></div>"
      "<script>setInterval(()=>fetch('/api/status').then(r=>r.text()).then(t=>document.getElementById('s').textContent=t),2000);</script>"
      "</body></html>";
    portalServer.send(200, "text/html", html);
  });

  portalServer.on("/api/status", HTTP_GET, []() {
    portalServer.sendHeader("Access-Control-Allow-Origin", "*");
    portalServer.send(200, "application/json", latestTelemetryJson);
  });

  portalServer.on("/api/pump", HTTP_GET, []() {
    String act = portalServer.arg("action");
    if (act == "PUMP_ON" || act == "PUMP_OFF" || act == "AUTO_RESUME") {
      applyCommandAction(act);
    }
    portalServer.sendHeader("Access-Control-Allow-Origin", "*");
    portalServer.send(200, "application/json", "{\"ok\":true,\"action\":\"" + act + "\"}");
  });

  portalServer.on("/save", HTTP_POST, []() {
    prefs.begin("sa360", false);
    prefs.putString("ssid", portalServer.arg("ssid"));
    prefs.putString("pass", portalServer.arg("pass"));
    if (portalServer.arg("mqtt").length() > 0) {
      prefs.putString("mqtt", portalServer.arg("mqtt"));
    }
    prefs.end();
    portalServer.send(200, "text/html", "<h3>Saved! Rebooting ESP32...</h3>");
    delay(1000);
    ESP.restart();
  });

  portalServer.begin();
}

void applyCommandAction(const String& action) {
  if (action == "PUMP_ON") {
    manualOverride = true;
    pumpTimedOut = false;
    autoState = AUTO_IDLE;
  } else if (action == "PUMP_OFF") {
    manualOverride = false;
    pumpRunning = false;
    autoState = AUTO_IDLE;
    setPumpOutput(false);
  } else if (action == "AUTO_RESUME") {
    manualOverride = false;
    pumpTimedOut = false;
    autoState = AUTO_IDLE;
    cyclePumpAccumMs = 0;
  }
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<512> doc;
  if (deserializeJson(doc, payload, length)) return;

  String tStr(topic);
  if (tStr.endsWith("/commands")) {
    applyCommandAction(doc["action"] | "");
  } else if (tStr.endsWith("/config")) {
    if (doc.containsKey("zoneAMinMoisture")) {
      soilMinStart = constrain(doc["zoneAMinMoisture"].as<int>(), 10, 85);
    }
    if (doc.containsKey("zoneATargetMoisture")) {
      soilTargetStop = constrain(doc["zoneATargetMoisture"].as<int>(), min(90, soilMinStart + 5), 95);
    }
    if (doc.containsKey("minWaterLevelPct")) {
      tankMinSafe = constrain(doc["minWaterLevelPct"].as<int>(), 5, 80);
    }
    if (doc.containsKey("maxPumpRuntimeSec")) {
      int sec = constrain(doc["maxPumpRuntimeSec"].as<int>(), 10, 600);
      maxPumpMs = (unsigned long)sec * 1000UL;
    }
  }
}

void handleSerialCommands() {
  if (!Serial.available()) return;
  String line = Serial.readStringUntil('\n');
  line.trim();
  if (!line.startsWith("{")) return;
  StaticJsonDocument<256> doc;
  if (deserializeJson(doc, line)) return;
  applyCommandAction(doc["action"] | "");
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(50);
  pinMode(PIN_RAIN, INPUT);
  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_BTN_MANUAL, INPUT_PULLUP);
  pinMode(PIN_PUMP, OUTPUT);
  pinMode(PIN_LED_PUMP, OUTPUT);
  pinMode(PIN_LED_ALERT, OUTPUT);
  setPumpOutput(false);
  digitalWrite(PIN_LED_ALERT, LOW);

  Wire.begin(PIN_OLED_SDA, PIN_OLED_SCL);
  dht.setup(PIN_DHT, DHTesp::DHT11);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);

  LittleFS.begin(true);

  prefs.begin("sa360", true);
  wifiSsid = prefs.getString("ssid", "");
  wifiPass = prefs.getString("pass", "");
  mqttHost = prefs.getString("mqtt", DEFAULT_MQTT_HOST);
  mqttUser = prefs.getString("muser", "");
  mqttPass = prefs.getString("mpass", "");
  prefs.end();

  // Always expose SmartAgri-SA360-001 SoftAP (192.168.4.1) so phone can always connect directly
  startLocalWebAndWifiPortal(wifiSsid.length() == 0);
  if (wifiSsid.length() > 0) {
    WiFi.setAutoReconnect(true);
    WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());
  }

  mqtt.setBufferSize(512);
  mqtt.setServer(mqttHost.c_str(), DEFAULT_MQTT_PORT);
  mqtt.setCallback(onMqttMessage);
}

void loop() {
  unsigned long now = millis();

  if (portalActive) {
    dnsServer.processNextRequest();
  }
  portalServer.handleClient();

  handleSerialCommands();

  // Physical Manual Override Button (GPIO 25 to GND)
  bool btn = digitalRead(PIN_BTN_MANUAL);
  if (btn == LOW && lastBtnState == HIGH && (now - lastBtnDebounce > 200)) {
    manualOverride = !manualOverride;
    pumpTimedOut = false;
    autoState = AUTO_IDLE;
    lastBtnDebounce = now;
  }
  lastBtnState = btn;

  // Periodic Wi-Fi recovery if router temporarily drops
  if (!portalActive && wifiSsid.length() > 0 && WiFi.status() != WL_CONNECTED) {
    if (now - lastWifiAttempt > 30000) {
      lastWifiAttempt = now;
      WiFi.reconnect();
    }
  }

  // Non-blocking MQTT reconnect
  if (!portalActive && WiFi.status() == WL_CONNECTED) {
    if (!mqtt.connected() && (now - lastMqttAttempt > 5000)) {
      lastMqttAttempt = now;
      String statusTopic = String("smartagri/") + DEVICE_UID + "/status";
      bool ok = mqttUser.length() > 0
        ? mqtt.connect(DEVICE_UID, mqttUser.c_str(), mqttPass.c_str(), statusTopic.c_str(), 1, true, "{\"status\":\"offline\"}")
        : mqtt.connect(DEVICE_UID, statusTopic.c_str(), 1, true, "{\"status\":\"offline\"}");
      if (ok) {
        mqtt.publish(statusTopic.c_str(), "{\"status\":\"online\"}", true);
        mqtt.subscribe((String("smartagri/") + DEVICE_UID + "/commands").c_str());
        mqtt.subscribe((String("smartagri/") + DEVICE_UID + "/config").c_str());
        flushOfflineLogs();
      }
    }
    mqtt.loop();
  }

  if (now - lastDhtMs >= 2500 || lastDhtMs == 0) {
    TempAndHumidity d = dht.getTempAndHumidity();
    if (dht.getStatus() == DHTesp::ERROR_NONE) {
      lastTemp = d.temperature;
      lastHum = d.humidity;
      dhtHealthy = true;
    } else {
      dhtHealthy = false;
    }
    lastDhtMs = now;
  }

  if (now - lastLoopMs < 350) return;
  lastLoopMs = now;

  int rawA = readMedianSmooth(PIN_SOIL_A);
  int instSoilA = constrain(map(rawA, SOIL_A_DRY_RAW, SOIL_A_WET_RAW, 0, 100), 0, 100);
  if (filteredSoilA < 0) {
    filteredSoilA = instSoilA;
  } else {
    // Low-pass smoothing prevents sudden splash spikes from faking 100%
    filteredSoilA = (filteredSoilA * 7 + instSoilA * 3) / 10;
  }
  int soilA = filteredSoilA;

  int rawWater = readMedianSmooth(PIN_WATER);
  int tankPct = constrain(map(rawWater, TANK_EMPTY_RAW, TANK_FULL_RAW, 0, 100), 0, 100);
  int lightLvl = constrain(map(readMedianSmooth(PIN_LDR), 4095, 0, 0, 1000), 0, 1000);
  bool rain = RAIN_ACTIVE_LOW ? (digitalRead(PIN_RAIN) == LOW) : (digitalRead(PIN_RAIN) == HIGH);
  bool motion = (digitalRead(PIN_PIR) == HIGH);

  bool sensorFault = (rawA < 20 || rawA > 4075);

  // Local Safety + Pulse-Soak Irrigation State Machine (Always active offline!)
  bool desiredPump = false;
  String modeStr = "AUTO";
  String statusMsg = "AUTO: PLANT OK";

  if (sensorFault) {
    desiredPump = false;
    autoState = AUTO_IDLE;
    cyclePumpAccumMs = 0;
    modeStr = "LOCKED_TIMEOUT";
    statusMsg = "FAULT: SOIL PROBE";
  } else if (tankPct < tankMinSafe) {
    desiredPump = false;
    autoState = AUTO_IDLE;
    cyclePumpAccumMs = 0;
    modeStr = "BLOCKED_LOW_WATER";
    statusMsg = "BLOCK: LOW TANK!";
  } else if (pumpTimedOut) {
    desiredPump = false;
    autoState = AUTO_IDLE;
    modeStr = "LOCKED_TIMEOUT";
    statusMsg = "LOCK: MAX RUNTIME";
    if (soilA >= soilTargetStop) {
      pumpTimedOut = false;
      cyclePumpAccumMs = 0;
    }
  } else if (manualOverride) {
    desiredPump = true;
    autoState = AUTO_IDLE;
    modeStr = "MANUAL";
    statusMsg = "MANUAL PUMP ON";
  } else if (rain) {
    desiredPump = false;
    autoState = AUTO_IDLE;
    cyclePumpAccumMs = 0;
    modeStr = "PAUSED_RAIN";
    statusMsg = "PAUSE: RAINING";
  } else {
    // AUTO PULSE & SOAK IRRIGATION CYCLE
    if (autoState == AUTO_IDLE) {
      if (soilA < soilMinStart) {
        autoState = AUTO_PULSE;
        phaseStartMs = now;
        cyclePumpAccumMs = 0;
      } else {
        cyclePumpAccumMs = 0;
      }
    }

    if (autoState == AUTO_PULSE) {
      unsigned long pulseElapsed = now - phaseStartMs;
      if (pulseElapsed < pulseMs) {
        desiredPump = true;
        modeStr = "AUTO";
        int remSec = max(1, (int)((pulseMs - pulseElapsed + 999) / 1000));
        statusMsg = "PULSE ON: " + String(remSec) + "s";
      } else {
        // End of pulse -> pause to let soil soak & settle before checking real moisture
        cyclePumpAccumMs += pulseElapsed;
        autoState = AUTO_SOAK;
        phaseStartMs = now;
        desiredPump = false;
        modeStr = "AUTO_SOAK";
        statusMsg = "SOAKING: WAIT";
      }
    } else if (autoState == AUTO_SOAK) {
      unsigned long soakElapsed = now - phaseStartMs;
      desiredPump = false;
      if (soakElapsed < soakMs) {
        modeStr = "AUTO_SOAK";
        int remSec = max(1, (int)((soakMs - soakElapsed + 999) / 1000));
        statusMsg = "SOAK: " + String(remSec) + "s (A:" + String(soilA) + "%)";
      } else {
        // Soak complete -> trust settled soil reading!
        if (soilA >= soilTargetStop) {
          autoState = AUTO_IDLE;
          cyclePumpAccumMs = 0;
          modeStr = "AUTO";
          statusMsg = "AUTO: TARGET OK";
        } else if (cyclePumpAccumMs >= maxPumpMs) {
          autoState = AUTO_IDLE;
          pumpTimedOut = true;
          modeStr = "LOCKED_TIMEOUT";
          statusMsg = "LOCK: MAX RUNTIME";
        } else {
          // Soil still needs water after soaking -> start next pulse
          autoState = AUTO_PULSE;
          phaseStartMs = now;
          desiredPump = true;
          modeStr = "AUTO";
          statusMsg = "PULSE ON: NEXT";
        }
      }
    }
  }

  if (desiredPump && !pumpRunning) {
    pumpRunning = true;
    pumpStartMs = now;
  } else if (!desiredPump && pumpRunning) {
    pumpRunning = false;
  }

  // Hard manual-mode max runtime guard
  if (manualOverride && pumpRunning && (now - pumpStartMs >= maxPumpMs)) {
    pumpRunning = false;
    manualOverride = false;
    pumpTimedOut = true;
    modeStr = "LOCKED_TIMEOUT";
    statusMsg = "LOCK: MAX RUNTIME";
  }

  setPumpOutput(pumpRunning);
  digitalWrite(PIN_LED_ALERT, (motion || tankPct < tankMinSafe || pumpTimedOut || sensorFault) ? HIGH : LOW);

  // Plant Mood & Water Need
  String mood = "HAPPY";
  if (tankPct < tankMinSafe || motion || pumpTimedOut || sensorFault) mood = "ALERT";
  else if (pumpRunning) mood = "DRINKING";
  else if (rain) mood = "RAIN";
  else if (soilA < soilMinStart || autoState == AUTO_SOAK) mood = "THIRSTY";

  int needMl = max(0, soilTargetStop - soilA) * ML_PER_MOIST_PCT;

  // OLED Render
  display.clearDisplay();
  display.setCursor(0, 0);
  display.printf("AGRI360 | %s", mood.c_str());
  display.drawLine(0, 10, 127, 10, SSD1306_WHITE);

  const uint8_t* bmp = BMP_HAPPY;
  if (mood == "ALERT") bmp = BMP_ALERT;
  else if (mood == "THIRSTY") bmp = BMP_THIRSTY;
  else if (mood == "RAIN") bmp = BMP_RAIN;
  display.drawBitmap(2, 16, bmp, 24, 24, SSD1306_WHITE);

  display.setCursor(30, 14);
  display.printf("A:%2d%% %dml", soilA, needMl);
  display.setCursor(30, 25);
  display.printf("Tank:%2d%% R:%s", tankPct, rain ? "Y" : "N");
  display.setCursor(30, 36);
  if (dhtHealthy) display.printf("T:%.0fC H:%.0f%%", lastTemp, lastHum);
  else display.printf("Lux:%d", lightLvl);
  display.setCursor(30, 46);
  display.printf("%s", WiFi.status() == WL_CONNECTED ? "WiFi:OK" : "OFFLINE");
  display.drawLine(0, 54, 127, 54, SSD1306_WHITE);
  display.setCursor(0, 56);
  display.print(statusMsg);
  display.display();

  // Emit Telemetry JSON every 1.5s or immediately on pump/mode state change
  bool stateChanged = (pumpRunning != prevPumpPublished) || (modeStr != prevModePublished);
  if (stateChanged || (now - lastTelemetryMs >= 1500)) {
    lastTelemetryMs = now;
    prevPumpPublished = pumpRunning;
    prevModePublished = modeStr;

    StaticJsonDocument<512> doc;
    doc["device_id"] = DEVICE_UID;
    doc["soil"]["zone_a"] = soilA;
    if (ZONE_B_CONNECTED) {
      doc["soil"]["zone_b"] = constrain(map(readMedianSmooth(PIN_SOIL_B), SOIL_B_DRY_RAW, SOIL_B_WET_RAW, 0, 100), 0, 100);
    }
    doc["environment"]["temperature"] = dhtHealthy ? lastTemp : 0.0;
    doc["environment"]["humidity"] = dhtHealthy ? (int)lastHum : 0;
    doc["rain_detected"] = rain;
    doc["light_level"] = lightLvl;
    doc["water_level"] = tankPct;
    doc["animal_motion"] = motion;
    doc["pump_status"] = pumpRunning;
    doc["pump_mode"] = modeStr;
    doc["raw_soil_a"] = rawA;
    doc["raw_water"] = rawWater;

    String out;
    serializeJson(doc, out);
    latestTelemetryJson = out;
    Serial.println(out);

    if (mqtt.connected()) {
      String topic = String("smartagri/") + DEVICE_UID + "/telemetry";
      mqtt.publish(topic.c_str(), out.c_str());
    } else {
      doc["offline_buffered"] = true;
      String bufOut;
      serializeJson(doc, bufOut);
      appendOfflineLog(bufOut);
    }
  }
}
