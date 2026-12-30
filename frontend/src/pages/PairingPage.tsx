import React, { useState } from 'react';
import { QrCode, Wifi, CheckCircle2 } from 'lucide-react';
import { useAgri } from '../context/AgriContext';

export const PairingPage: React.FC = () => {
  const { lang, pairedDevices, pairDeviceByCode } = useAgri();
  const [deviceId, setDeviceId] = useState('SA360-001');
  const [claimToken, setClaimToken] = useState('AGRI360-CLAIM-001');
  const [deviceName, setDeviceName] = useState('Main Field Controller');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handlePair = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await pairDeviceByCode(deviceId, claimToken, deviceName);
      setStatusMsg(
        lang === 'hi'
          ? `डिवाइस ${deviceId.toUpperCase()} सफलतापूर्वक जुड़ गया!`
          : `Device ${deviceId.toUpperCase()} paired to your farm!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pairing failed');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'QR कोड से डिवाइस जोड़ें' : 'QR Device Onboarding & Wi-Fi Setup'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'बॉक्स पर लगे QR कोड का ID और क्लेम कोड डालकर अपना ESP32 जोड़ें — कोई कोडिंग नहीं!'
            : 'Claim your preconfigured Smart Agri 360 hardware box using the QR sticker ID & claim token.'}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={handlePair} className="agri-card space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-agri-900">
            <QrCode className="h-5 w-5" />
            Claim Hardware Unit
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Device UID (from QR sticker)</label>
            <input
              type="text"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold uppercase"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">QR Claim Token</label>
            <input
              type="text"
              value={claimToken}
              onChange={(e) => setClaimToken(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Friendly Name</label>
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>

          <button type="submit" className="agri-btn-primary w-full py-2.5 text-sm">
            Pair Device Now
          </button>

          {statusMsg && <p className="text-xs font-bold text-agri-700">{statusMsg}</p>}
          {errorMsg && <p className="text-xs font-bold text-rose-600">{errorMsg}</p>}
        </form>

        <div className="space-y-4">
          <div className="agri-card space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-slate-900">
              <Wifi className="h-5 w-5 text-agri-700" />
              Guided Wi-Fi Onboarding (Farmer Steps)
            </div>
            <ol className="list-inside list-decimal space-y-2 text-xs text-slate-700">
              <li>Power ON your Smart Agri 360 box using the 5V adapter.</li>
              <li>
                On your phone Wi-Fi settings, connect to <strong>SmartAgri-SA360-001</strong>.
              </li>
              <li>
                Select your <strong>2.4 GHz Home Wi-Fi / Hotspot</strong> on the setup popup & save.
              </li>
              <li>OLED will show Wi-Fi Connected, then pair above to see live sensor cards.</li>
            </ol>
          </div>

          <div className="agri-card space-y-2">
            <h2 className="text-sm font-extrabold text-slate-900">Paired Farm Devices</h2>
            {pairedDevices.length === 0 ? (
              <p className="text-xs text-slate-500">No devices paired yet.</p>
            ) : (
              pairedDevices.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold"
                >
                  <span>
                    {d.id} — {d.name}
                  </span>
                  <span className="inline-flex items-center gap-1 text-agri-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {d.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
