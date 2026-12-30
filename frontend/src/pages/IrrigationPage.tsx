import React from 'react';
import { CheckCircle2, Lock, Power, ShieldAlert } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { getT } from '../i18n/translations';

export const IrrigationPage: React.FC = () => {
  const { lang, telemetry, settings, togglePumpManual, resumeAutoMode } = useAgri();
  const t = getT(lang);

  const lowWater = telemetry.waterLevel < settings.minWaterLevelPct;
  const rainBlocked = telemetry.rainDetected && telemetry.pumpMode !== 'MANUAL';

  const safetyRules = [
    {
      label: lang === 'hi' ? 'कम पानी सुरक्षा (टंकी < न्यूनतम)' : 'Low Water Tank Cutoff',
      pass: !lowWater,
      detail: `${telemetry.waterLevel}% (Min ${settings.minWaterLevelPct}%)`,
    },
    {
      label: lang === 'hi' ? 'बारिश रोक नियम' : 'Rain Auto-Pause Interlock',
      pass: !telemetry.rainDetected,
      detail: telemetry.rainDetected ? 'Rain Detected' : 'Sky Clear',
    },
    {
      label: lang === 'hi' ? 'अधिकतम रनटाइम सीमा' : 'Max Pump Runtime Cap',
      pass: telemetry.pumpMode !== 'LOCKED_TIMEOUT',
      detail: `Limit: ${settings.maxPumpRuntimeSec}s`,
    },
    {
      label: lang === 'hi' ? 'इंटरनेट के बिना लोकल ऑटोमेशन' : 'Offline Local Automation',
      pass: true,
      detail: 'Active inside ESP32 firmware',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'सिंचाई नियंत्रण' : 'Irrigation Control'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'मुख्य पंप चैनल (ज़ोन A व B साझा पंप — भविष्य में 2 वॉल्व सपोर्ट के लिए तैयार)'
            : 'Main shared pump channel (software-ready for Phase 2 dual-zone valves)'}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="agri-card space-y-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-extrabold text-slate-800">
              <Power className="h-5 w-5 text-agri-700" />
              Channel 1 — Main DC Pump
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-black ${
                telemetry.pumpStatus ? 'bg-agri-100 text-agri-900' : 'bg-rose-100 text-rose-800'
              }`}
            >
              {telemetry.pumpStatus ? 'ON' : 'OFF'}
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 text-sm">
            <div className="font-bold text-slate-700">Current Mode: {telemetry.pumpMode}</div>
            {lowWater && (
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-rose-700">
                <Lock className="h-3.5 w-3.5" />
                Blocked: Tank level below {settings.minWaterLevelPct}%
              </div>
            )}
            {rainBlocked && (
              <div className="mt-1 text-xs font-bold text-indigo-700">
                Auto paused due to rain detection.
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <button
              disabled={!telemetry.online || lowWater || rainBlocked}
              onClick={() => togglePumpManual(true)}
              className="agri-btn-primary w-full"
            >
              ▶ {t.actions.startPump}
            </button>
            <button
              disabled={!telemetry.online}
              onClick={() => togglePumpManual(false)}
              className="inline-flex w-full items-center justify-center rounded-xl bg-rose-600 px-5 py-3 text-base font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              ■ {t.actions.stopPump}
            </button>
            <button
              disabled={!telemetry.online}
              onClick={resumeAutoMode}
              className="agri-btn-secondary w-full py-2.5 text-sm"
            >
              {t.actions.autoMode}
            </button>
          </div>
        </div>

        {/* Live Safety Interlocks */}
        <div className="agri-card space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">
            {lang === 'hi' ? 'सुरक्षा नियम स्थिति' : 'Hardware Safety Interlocks'}
          </h2>
          {safetyRules.map((rule) => (
            <div
              key={rule.label}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-3"
            >
              <div>
                <div className="text-sm font-bold text-slate-800">{rule.label}</div>
                <div className="text-xs text-slate-500">{rule.detail}</div>
              </div>
              {rule.pass ? (
                <CheckCircle2 className="h-5 w-5 text-agri-700" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-rose-600" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};