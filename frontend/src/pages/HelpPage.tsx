import React from 'react';
import { HelpCircle, Wrench } from 'lucide-react';
import { useAgri } from '../context/AgriContext';

export const HelpPage: React.FC = () => {
  const { lang } = useAgri();

  const faqs = [
    {
      qEn: 'Pump is not starting even when soil is dry?',
      qHi: 'मिट्टी सूखी होने पर भी पंप चालू क्यों नहीं हो रहा?',
      aEn: 'Check 3 things: (1) Tank Water Level must be above 20%, (2) Rain Sensor must be dry, (3) Check if Max Runtime Lock triggered — press Manual Override or reset lock.',
      aHi: '3 चीजें जांचें: (1) टंकी में पानी 20% से ज्यादा हो, (2) बारिश सेंसर सूखा हो, (3) कहीं मैक्स रनटाइम लॉक तो नहीं लगा।',
    },
    {
      qEn: 'What happens if Wi-Fi / Internet goes down?',
      qHi: 'अगर खेत में इंटरनेट या वाई-फाई बंद हो जाए तो क्या होगा?',
      aEn: 'ESP32 keeps reading all sensors, displaying Plant Mood on the OLED, running safe automatic irrigation locally, and buffering logs until Wi-Fi returns.',
      aHi: 'इंटरनेट बंद होने पर भी ESP32 सेंसर पढ़ता रहेगा, OLED पर डेटा दिखाएगा और ऑटो सिंचाई सुरक्षित रूप से जारी रहेगी।',
    },
    {
      qEn: 'How to connect ESP32 live to this dashboard?',
      qHi: 'ESP32 को इस वेबसाइट से लाइव कैसे जोड़ें?',
      aEn: 'Start the FastAPI backend (with SERIAL_PORT=COM6 for USB live bridge or MQTT_BROKER_HOST for Wi-Fi), switch top toggle to Live Mode, and sign in.',
      aHi: 'FastAPI बैकएंड चालू करें (USB COM6 या Wi-Fi MQTT के साथ), ऊपर Live Mode चुनें और अपने खाते से लॉगिन करें।',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'किसान सहायता और समस्या समाधान' : 'Help & Farmer Troubleshooting'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'आसान भाषा में सेटअप और आम समस्याओं के समाधान'
            : 'Simple field setup, safety checks, and common troubleshooting answers.'}
        </p>
      </div>

      <div className="space-y-4">
        {faqs.map((f) => (
          <div key={f.qEn} className="agri-card space-y-2">
            <div className="flex items-center gap-2 font-extrabold text-agri-900">
              <HelpCircle className="h-5 w-5 shrink-0" />
              <span>{lang === 'hi' ? f.qHi : f.qEn}</span>
            </div>
            <p className="text-sm text-slate-700">{lang === 'hi' ? f.aHi : f.aEn}</p>
          </div>
        ))}
      </div>

      <div className="agri-card space-y-2 border-emerald-200 bg-agri-50">
        <div className="flex items-center gap-2 font-extrabold text-agri-900">
          <Wrench className="h-5 w-5" />
          ESP32 Pinout Quick Reference (Tested Setup)
        </div>
        <p className="text-xs text-slate-700">
          Soil A: GPIO 34 • Soil B: GPIO 35 • DHT11: GPIO 4 • Rain: GPIO 27 • LDR: GPIO 32 • Water
          Level: GPIO 33 • PIR: GPIO 14 (5V VIN) • Relay/MOSFET Pump: GPIO 26 • Manual Button: GPIO
          25 • OLED SDA/SCL: GPIO 21 / 22.
        </p>
      </div>
    </div>
  );
};
