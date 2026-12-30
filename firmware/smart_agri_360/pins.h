#pragma once

// Configurable ESP32 DevKit V1 (30-pin) GPIO Mapping
#define PIN_SOIL_A     34  // ADC1_CH6 (Input-only)
#define PIN_SOIL_B     35  // ADC1_CH7 (Input-only)
#define PIN_DHT        4   // DHT11 Digital Data
#define PIN_RAIN       27  // Rain Sensor Digital Output (DO)
#define PIN_LDR        32  // ADC1_CH4 (LDR AO)
#define PIN_WATER      33  // ADC1_CH5 (Water Level S)
#define PIN_PIR        14  // HC-SR501 OUT (Powered via VIN 5V)
#define PIN_PUMP       26  // 5V Relay / Logic-level MOSFET
#define PIN_BTN_MANUAL 25  // Physical Manual Override Pushbutton (INPUT_PULLUP)
#define PIN_LED_PUMP   18  // Pump Active Status LED
#define PIN_LED_ALERT  19  // Safety / Motion Alert LED
#define PIN_OLED_SDA   21  // I2C SDA
#define PIN_OLED_SCL   22  // I2C SCL
