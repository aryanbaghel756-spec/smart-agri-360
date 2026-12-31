import React, { useEffect, useState } from 'react';
import { DownloadCloud, Fingerprint, ScanFace, Server, Settings } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { getApiBaseUrl, setApiBaseUrl } from '../services/api';
import {
  BiometricCapability,
  getBiometricCapability,
  getSavedAccount,
  saveAccountProfile,
  verifyBiometricIdentity,
} from '../services/biometricAuth';
import { checkAndApplyOtaUpdate } from '../services/otaUpdater';

export const SettingsPage: React.FC = () => {
  const { lang, settings, updateSettings } = useAgri();
  const [form, setForm] = useState(settings);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());
  const [savedMsg, setSavedMsg] = useState('');
  const [otaStatus, setOtaStatus] = useState('');
  const [bioCap, setBioCap] = useState<BiometricCapability | null>(null);
  const [bioEnabled, setBioEnabled] = useState<boolean>(() => Boolean(getSavedAccount()?.biometricEnabled));
  const [bioMsg, setBioMsg] = useState('');

  useEffect(() => {
    void getBiometricCapability().then(setBioCap);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiBaseUrl(serverUrl);
    await updateSettings(form);
    setSavedMsg(lang === 'hi' ? 'सेटिंग्स सेव और सिंक हो गईं!' : 'Settings saved & synced!');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'डिवाइस और कैलिब्रेशन सेटिंग्स' : 'Device & Calibration Settings'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'मिट्टी की सीमा, टंकी क्षमता, पंप फ्लो रेट और ADC कैलिब्रेशन बदलें।'
            : 'Configure moisture thresholds, tank reserve safety, max pump runtime, and real sensor calibration.'}
        </p>
      </div>

      <form onSubmit={handleSave} className="agri-card space-y-5">
        <div className="flex items-center gap-2 font-extrabold text-agri-900">
          <Settings className="h-5 w-5" />
          Controller: {form.deviceId}
        </div>

        <label className="flex items-center justify-between rounded-xl bg-agri-50 px-4 py-3 text-sm font-bold text-agri-950">
          <span>Enable Automatic Local Irrigation</span>
          <input
            type="checkbox"
            checked={form.autoIrrigationEnabled}
            onChange={(e) => setForm({ ...form, autoIrrigationEnabled: e.target.checked })}
            className="h-5 w-5 accent-agri-700"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-slate-600">Zone A Min Start (%)</label>
            <input
              type="number"
              value={form.zoneAMinMoisture}
              onChange={(e) => setForm({ ...form, zoneAMinMoisture: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Zone A Target Stop (%)</label>
            <input
              type="number"
              value={form.zoneATargetMoisture}
              onChange={(e) => setForm({ ...form, zoneATargetMoisture: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Min Tank Safety Reserve (%)</label>
            <input
              type="number"
              value={form.minWaterLevelPct}
              onChange={(e) => setForm({ ...form, minWaterLevelPct: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Max Pump Runtime (sec)</label>
            <input
              type="number"
              value={form.maxPumpRuntimeSec}
              onChange={(e) => setForm({ ...form, maxPumpRuntimeSec: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Tank Capacity (Liters)</label>
            <input
              type="number"
              value={form.tankCapacityLiters}
              onChange={(e) => setForm({ ...form, tankCapacityLiters: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Pump Flow Rate (L/min)</label>
            <input
              type="number"
              step="0.1"
              value={form.pumpFlowLpm}
              onChange={(e) => setForm({ ...form, pumpFlowLpm: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Soil A Dry ADC Raw</label>
            <input
              type="number"
              value={form.soilADryRaw}
              onChange={(e) => setForm({ ...form, soilADryRaw: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Soil A Wet ADC Raw</label>
            <input
              type="number"
              value={form.soilAWetRaw}
              onChange={(e) => setForm({ ...form, soilAWetRaw: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Server className="h-3.5 w-3.5 text-emerald-700" />
            Mobile App Backend Server URL (Cloud / LAN IP)
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setServerUrl('https://smart-agri-360.onrender.com/api/v1')}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              Use Cloud (Render Live)
            </button>
            <button
              type="button"
              onClick={() => setServerUrl('http://192.168.1.35:8000/api/v1')}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              Use Local PC (192.168.1.35)
            </button>
          </div>
          <input
            type="text"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            placeholder="https://smart-agri-360.onrender.com/api/v1"
            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Use Cloud (Render) from anywhere, or Local PC IP when on the same Wi-Fi with USB ESP32.
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Fingerprint className="h-4 w-4 text-emerald-700" />
                <ScanFace className="h-4 w-4 text-sky-700" />
                <span>App Biometric Lock (Fingerprint &amp; Face Unlock)</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {bioCap?.isNative
                  ? bioCap.pluginInstalled
                    ? `Detected on device: ${bioCap.label}. Unlocks app directly without re-typing PIN.`
                    : 'Your installed APK does not include the Biometric plugin. Install the new APK (v1.0.8+) to enable Fingerprint & Face Lock.'
                  : 'Available on the installed Android App (APK v1.0.8+).'}
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(bioCap?.isNative && !bioCap?.pluginInstalled)}
              onClick={async () => {
                setBioMsg('');
                const acct = getSavedAccount();
                if (!acct) return;
                if (!bioEnabled) {
                  try {
                    await verifyBiometricIdentity('auto', 'Verify Fingerprint or Face Lock to enable');
                    saveAccountProfile({ ...acct, biometricEnabled: true });
                    setBioEnabled(true);
                    setBioMsg('Fingerprint & Face Lock enabled!');
                  } catch (err) {
                    setBioMsg(err instanceof Error ? err.message : 'Biometric test failed');
                  }
                } else {
                  saveAccountProfile({ ...acct, biometricEnabled: false });
                  setBioEnabled(false);
                  setBioMsg('Biometric lock paused.');
                }
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                bioEnabled
                  ? 'bg-emerald-700 text-white'
                  : 'border border-slate-300 bg-white text-slate-700'
              }`}
            >
              {bioEnabled ? 'Biometric Lock: ON' : 'Enable Biometric Lock'}
            </button>
          </div>
          {bioMsg && <p className="mt-1.5 text-xs font-semibold text-emerald-700">{bioMsg}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="agri-btn-primary">
            {lang === 'hi' ? 'सेव करें और ESP32 पर भेजें' : 'Save & Sync to ESP32'}
          </button>
          <button
            type="button"
            onClick={async () => {
              setOtaStatus('Checking...');
              try {
                const msg = await checkAndApplyOtaUpdate(false);
                setOtaStatus(msg);
              } catch (err) {
                setOtaStatus(err instanceof Error ? err.message : 'Update check failed');
              }
            }}
            className="agri-btn-secondary"
          >
            <DownloadCloud className="h-4 w-4" />
            Check In-App Update (OTA)
          </button>
        </div>
        {savedMsg && <p className="text-xs font-bold text-emerald-700">{savedMsg}</p>}
        {otaStatus && <p className="text-xs font-semibold text-slate-600">{otaStatus}</p>}
      </form>
    </div>
  );
};
