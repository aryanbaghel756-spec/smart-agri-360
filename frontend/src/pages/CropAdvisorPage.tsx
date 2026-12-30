import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Leaf } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { VERIFIED_CROP_PROFILES } from '../data/demoData';

export const CropAdvisorPage: React.FC = () => {
  const { lang, telemetry, soilTests, user } = useAgri();
  const latestTest = soilTests[0];

  const [season, setSeason] = useState<'Rabi' | 'Kharif' | 'Zaid'>('Rabi');
  const [phInput, setPhInput] = useState<string>(latestTest?.ph ? String(latestTest.ph) : '');
  const [ecInput, setEcInput] = useState<string>(latestTest?.ec ? String(latestTest.ec) : '');
  const [texture, setTexture] = useState<string>(latestTest?.soilTexture || 'Loam');

  const evaluation = useMemo(() => {
    const ph = phInput ? Number(phInput) : null;
    const ec = ecInput ? Number(ecInput) : null;
    const moisture = telemetry.online ? telemetry.soilZoneA : 45;
    const temp = telemetry.online ? telemetry.temperature : 24;
    const hum = telemetry.online ? telemetry.humidity : 58;

    const missingParams: string[] = [];
    if (ph === null) missingParams.push('Soil pH');
    if (ec === null) missingParams.push('Soil EC (salinity)');
    missingParams.push('Lab N-P-K macronutrients (excluded from hardware kit)');

    const ranked = VERIFIED_CROP_PROFILES.map((crop) => {
      let score = 0;
      const reasons: string[] = [];

      if (crop.season === season) {
        score += 25;
        reasons.push(`Matches ${season} growing season`);
      } else {
        reasons.push(`Off-season (${crop.season} crop)`);
      }

      if (temp >= crop.tempMin && temp <= crop.tempMax) {
        score += 20;
        reasons.push(`Temperature ${temp.toFixed(1)}°C fits ${crop.tempMin}–${crop.tempMax}°C`);
      }

      if (hum >= crop.humidityMin && hum <= crop.humidityMax) {
        score += 10;
      }

      if (moisture >= crop.moistureMin && moisture <= crop.moistureMax) {
        score += 15;
        reasons.push(`Soil moisture ${moisture}% within range`);
      }

      if (crop.textures.includes(texture)) {
        score += 10;
        reasons.push(`${texture} texture suitable`);
      }

      if (ph !== null && ph >= crop.phMin && ph <= crop.phMax) {
        score += 12;
        reasons.push(`pH ${ph} optimal (${crop.phMin}–${crop.phMax})`);
      }

      if (ec !== null && ec <= crop.ecMax) {
        score += 8;
        reasons.push(`EC ${ec} dS/m safe`);
      }

      return { crop, score, reasons };
    }).sort((a, b) => b.score - a.score);

    return { ranked, missingParams };
  }, [season, phInput, ecInput, texture, telemetry]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'फसल उपयुक्तता सलाह (Rule-Based Advisor)' : 'Weather & Soil Crop Advisor'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'सेंसर डेटा, मौसम और सत्यापित मिट्टी परीक्षण के आधार पर पारदर्शी सुझाव — कोई फर्जी पैदावार दावा नहीं।'
            : 'Transparent rule-based crop suitability from verified agronomic ranges (ICAR/DRMR/IIPR). Never claims guaranteed yields.'}
        </p>
      </div>

      {/* Inputs */}
      <div className="agri-card grid gap-4 sm:grid-cols-4">
        <div>
          <label className="text-xs font-bold text-slate-600">Growing Season</label>
          <select
            value={season}
            onChange={(e) => setSeason(e.target.value as 'Rabi' | 'Kharif' | 'Zaid')}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
          >
            <option value="Rabi">Rabi (Winter)</option>
            <option value="Kharif">Kharif (Monsoon)</option>
            <option value="Zaid">Zaid (Summer)</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">Soil pH (Optional)</label>
          <input
            type="number"
            step="0.1"
            value={phInput}
            onChange={(e) => setPhInput(e.target.value)}
            placeholder="e.g. 6.8"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">Soil EC dS/m (Optional)</label>
          <input
            type="number"
            step="0.05"
            value={ecInput}
            onChange={(e) => setEcInput(e.target.value)}
            placeholder="e.g. 0.45"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600">Location & Texture</label>
          <select
            value={texture}
            onChange={(e) => setTexture(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
          >
            <option value="Loam">Loam ({user?.location || 'India'})</option>
            <option value="Clay Loam">Clay Loam</option>
            <option value="Sandy Loam">Sandy Loam</option>
            <option value="Clay">Clay</option>
          </select>
        </div>
      </div>

      {/* Limitations & Missing Parameters Notice */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <div className="flex items-center gap-2 font-extrabold">
          <AlertCircle className="h-4 w-4" />
          Important Limitations & Missing Soil Parameters
        </div>
        <p className="mt-1 text-xs">
          Moisture, temperature, or pH alone cannot guarantee crop yield. Missing:{' '}
          <strong>{evaluation.missingParams.join(', ')}</strong>. Suggested next test: District Soil
          Health Card lab N-P-K + Micronutrient assay.
        </p>
      </div>

      {/* Ranked Recommendations */}
      <div className="grid gap-4 md:grid-cols-2">
        {evaluation.ranked.slice(0, 4).map(({ crop, score, reasons }) => (
          <div key={crop.id} className="agri-card space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Leaf className="h-5 w-5 text-agri-700" />
                <h3 className="text-lg font-extrabold text-slate-900">
                  {lang === 'hi' ? `${crop.nameHi} (${crop.nameEn})` : crop.nameEn}
                </h3>
              </div>
              <span className="rounded-full bg-agri-100 px-3 py-1 text-xs font-black text-agri-900">
                {score}% Suitability
              </span>
            </div>

            <div className="text-xs font-semibold text-slate-500">
              Season: {crop.season} • Ref: {crop.referenceSource}
            </div>

            <ul className="space-y-1 text-xs text-slate-700">
              {reasons.map((r) => (
                <li key={r} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-agri-700" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};
