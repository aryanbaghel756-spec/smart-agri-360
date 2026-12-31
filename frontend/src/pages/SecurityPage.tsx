import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAgri } from '../context/AgriContext';

export const SecurityPage: React.FC = () => {
  const { lang, telemetry, settings, updateSettings, alerts } = useAgri();
  const [cooldown, setCooldown] = useState(settings.pirCooldownSec);
  const [pirEnabled, setPirEnabled] = useState(settings.pirEnabled);
  const [savedMsg, setSavedMsg] = useState('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const motionAlerts = alerts.filter((a) => a.type === 'ANIMAL_MOTION');

  const handleSave = async () => {
    await updateSettings({ pirEnabled, pirCooldownSec: cooldown });
    setSavedMsg(lang === 'hi' ? 'सुरक्षा सेटिंग सेव हो गई' : 'PIR settings synced');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setSavedMsg(''), 3000);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'खेत सुरक्षा (PIR मोशन सेंसर)' : 'Farm Security (PIR Motion Detection)'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'HC-SR501 सेंसर से खेत के पास हलचल की सूचना। (यह प्रजाति पहचान नहीं करता)'
            : 'Detects movement around the perimeter using HC-SR501. Does not claim animal species identification.'}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="agri-card space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold uppercase text-slate-500">Live Perimeter Status</span>
            {telemetry.animalMotion ? (
              <ShieldAlert className="h-7 w-7 text-rose-600" />
            ) : (
              <ShieldCheck className="h-7 w-7 text-agri-700" />
            )}
          </div>
          <div
            className={`text-3xl font-black ${
              telemetry.animalMotion ? 'text-rose-600' : 'text-agri-800'
            }`}
          >
            {telemetry.online ? (telemetry.animalMotion ? 'MOVEMENT DETECTED' : 'AREA CLEAR') : '--'}
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <label className="flex items-center justify-between text-sm font-bold text-slate-800">
              <span>{lang === 'hi' ? 'PIR अलर्ट चालू रखें' : 'Enable PIR Alerts'}</span>
              <input
                type="checkbox"
                checked={pirEnabled}
                onChange={(e) => setPirEnabled(e.target.checked)}
                className="h-5 w-5 accent-agri-700"
              />
            </label>

            <div>
              <label className="block text-sm font-bold text-slate-700">
                Cooldown Period: {cooldown} sec
              </label>
              <input
                type="range"
                min={5}
                max={120}
                value={cooldown}
                onChange={(e) => setCooldown(Number(e.target.value))}
                className="mt-1 w-full accent-agri-700"
              />
            </div>

            <button onClick={handleSave} className="agri-btn-primary w-full py-2.5 text-sm">
              Save Security Settings
            </button>
            {savedMsg && <p className="text-xs font-bold text-agri-700">{savedMsg}</p>}
          </div>
        </div>

        <div className="agri-card">
          <h2 className="text-base font-extrabold text-slate-900">Recent Movement Events</h2>
          <div className="mt-3 space-y-2.5">
            {motionAlerts.length === 0 ? (
              <p className="text-sm text-slate-500">No recent movement alerts recorded.</p>
            ) : (
              motionAlerts.map((a) => (
                <div key={a.id} className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-sm">
                  <div className="font-bold text-rose-900">
                    {lang === 'hi' ? a.titleHi : a.titleEn}
                  </div>
                  <div className="text-xs text-rose-700">{a.timestamp}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
