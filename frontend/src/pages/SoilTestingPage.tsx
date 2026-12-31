import React, { useEffect, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { SoilTestRecord } from '../types/agri';

export const SoilTestingPage: React.FC = () => {
  const { lang, soilTests, addSoilTest } = useAgri();
  const [ph, setPh] = useState('6.8');
  const [ec, setEc] = useState('0.45');
  const [organicCarbon, setOrganicCarbon] = useState('0.60');
  const [texture, setTexture] = useState<SoilTestRecord['soilTexture']>('Loam');
  const [source, setSource] = useState<SoilTestRecord['source']>('Manual Soil Health Card');
  const [notes, setNotes] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await addSoilTest({
      testedAt: new Date().toISOString().slice(0, 10),
      source,
      ph: ph ? Number(ph) : null,
      ec: ec ? Number(ec) : null,
      soilTexture: texture,
      organicCarbonPct: organicCarbon ? Number(organicCarbon) : null,
      notes: notes.trim() || 'Recorded via Smart Agri 360',
    });
    setNotes('');
    setStatusMsg(lang === 'hi' ? 'मिट्टी परीक्षण रिकॉर्ड सेव हो गया' : 'Soil test record saved!');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setStatusMsg(''), 3000);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'मिट्टी परीक्षण रिकॉर्ड' : 'Soil Testing Integration'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'सरकारी मृदा स्वास्थ्य कार्ड या लैब टेस्ट के pH, EC और मिट्टी के प्रकार दर्ज करें (कोई फेक NPK सेंसर नहीं)।'
            : 'Enter verified Soil Health Card or lab test parameters (pH, EC, Texture). NPK probe is excluded from Phase 1 hardware.'}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        <form onSubmit={handleSubmit} className="agri-card space-y-4 md:col-span-5">
          <div className="flex items-center gap-2 font-extrabold text-agri-900">
            <FlaskConical className="h-5 w-5" />
            Add Soil Lab / Card Result
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-600">Soil pH (0–14)</label>
              <input
                type="number"
                step="0.1"
                min="3"
                max="10"
                value={ph}
                onChange={(e) => setPh(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Soil EC (dS/m)</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="10"
                value={ec}
                onChange={(e) => setEc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-600">Soil Texture</label>
              <select
                value={texture}
                onChange={(e) => setTexture(e.target.value as SoilTestRecord['soilTexture'])}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <option value="Loam">Loam (दोमट)</option>
                <option value="Clay Loam">Clay Loam</option>
                <option value="Sandy Loam">Sandy Loam</option>
                <option value="Clay">Clay (चिकनी)</option>
                <option value="Sandy">Sandy (बलुई)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Organic Carbon %</label>
              <input
                type="number"
                step="0.05"
                value={organicCarbon}
                onChange={(e) => setOrganicCarbon(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Source</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as SoilTestRecord['source'])}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            >
              <option value="Manual Soil Health Card">Manual Soil Health Card</option>
              <option value="Lab Test">Lab Test</option>
            </select>
          </div>

          <input
            type="text"
            placeholder="Optional notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <button type="submit" className="agri-btn-primary w-full py-2.5 text-sm">
            Save Soil Test
          </button>
          {statusMsg && <p className="text-xs font-bold text-agri-700">{statusMsg}</p>}
        </form>

        <div className="agri-card md:col-span-7">
          <h2 className="text-base font-extrabold text-slate-900">Saved Soil Records</h2>
          <div className="mt-4 space-y-3">
            {soilTests.map((st) => (
              <div key={st.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900">
                    {st.source} • {st.soilTexture}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">{st.testedAt}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-3 text-xs font-bold text-agri-900">
                  <span>pH: {st.ph ?? 'Not tested'}</span>
                  <span>EC: {st.ec !== null ? `${st.ec} dS/m` : 'Not tested'}</span>
                  <span>
                    OC: {st.organicCarbonPct !== null ? `${st.organicCarbonPct}%` : 'Not tested'}
                  </span>
                </div>
                {st.notes && <p className="mt-1 text-xs text-slate-600">{st.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
