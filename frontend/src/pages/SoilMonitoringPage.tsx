import React from 'react';
import { Activity, CheckCircle2, AlertTriangle, Sprout } from 'lucide-react';
import { useAgri } from '../context/AgriContext';

const GROWTH_STAGES = [
  { en: 'Germination / Seedling', hi: 'अंकुरण अवस्था', min: 45, target: 70 },
  { en: 'Vegetative Growth', hi: 'वानस्पतिक वृद्धि', min: 38, target: 65 },
  { en: 'Flowering & Fruit Set', hi: 'फूल और फल अवस्था', min: 35, target: 60 },
  { en: 'Maturity / Pre-Harvest', hi: 'पकने की अवस्था', min: 25, target: 45 },
];

export const SoilMonitoringPage: React.FC = () => {
  const { lang, telemetry, zoneCrops, updateZoneCrop, updateSettings } = useAgri();

  const handleStageChange = async (zone: 'A' | 'B', stageEn: string) => {
    const found = GROWTH_STAGES.find((s) => s.en === stageEn) || GROWTH_STAGES[2];
    await updateZoneCrop(zone, {
      growthStageEn: found.en,
      growthStageHi: found.hi,
      minMoisture: found.min,
      targetMoisture: found.target,
    });
    if (zone === 'A') {
      await updateSettings({ zoneAMinMoisture: found.min, zoneATargetMoisture: found.target });
    } else {
      await updateSettings({ zoneBMinMoisture: found.min, zoneBTargetMoisture: found.target });
    }
  };

  const healthEntries = [
    { name: 'Zone A Soil Probe (GPIO 34)', status: telemetry.sensorHealth.soilA },
    { name: 'Zone B Soil Probe (GPIO 35)', status: telemetry.sensorHealth.soilB },
    { name: 'DHT11 Air Sensor (GPIO 4)', status: telemetry.sensorHealth.dht11 },
    { name: 'Rain Sensor (GPIO 27)', status: telemetry.sensorHealth.rain },
    { name: 'LDR Light Sensor (GPIO 32)', status: telemetry.sensorHealth.ldr },
    { name: 'Water Tank Sensor (GPIO 33)', status: telemetry.sensorHealth.waterLevel },
    { name: 'PIR Motion Sensor (GPIO 14)', status: telemetry.sensorHealth.pir },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'मिट्टी निगरानी और फसल चरण' : 'Soil Monitoring & Crop-wise Intelligence'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'हर ज़ोन की फसल और विकास चरण के अनुसार नमी की सीमा और सेंसर स्वास्थ्य जांच'
            : 'Per-zone moisture monitoring, growth-stage threshold tuning, and pre-decision sensor reliability checks.'}
        </p>
      </div>

      {/* Zone A & B Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {zoneCrops.map((z) => {
          const moisture = z.zone === 'A' ? telemetry.soilZoneA : telemetry.soilZoneB;
          return (
            <div key={z.zone} className="agri-card space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sprout className="h-5 w-5 text-agri-700" />
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Zone {z.zone} — {lang === 'hi' ? z.cropNameHi : z.cropNameEn}
                  </h2>
                </div>
                <span className="rounded-full bg-agri-100 px-3 py-1 text-xs font-bold text-agri-800">
                  {moisture !== null && telemetry.online ? `${moisture}%` : 'Not Connected'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs font-semibold text-slate-500">Min Start Threshold</div>
                  <div className="mt-0.5 text-xl font-black text-slate-900">{z.minMoisture}%</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs font-semibold text-slate-500">Target Stop Threshold</div>
                  <div className="mt-0.5 text-xl font-black text-agri-700">{z.targetMoisture}%</div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500">
                  {lang === 'hi' ? 'फसल का विकास चरण चुनें' : 'Crop Growth Stage (Auto-tunes thresholds)'}
                </label>
                <select
                  value={z.growthStageEn}
                  onChange={(e) => handleStageChange(z.zone, e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                >
                  {GROWTH_STAGES.map((st) => (
                    <option key={st.en} value={st.en}>
                      {lang === 'hi' ? st.hi : st.en} (Min {st.min}% → Target {st.target}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </div>

      {/* Feature #3: Sensor Reliability Checker */}
      <div className="agri-card">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-agri-700" />
          <h2 className="text-lg font-extrabold text-slate-900">
            {lang === 'hi'
              ? 'सेंसर विश्वसनीयता जांच (Sensor Reliability Checker)'
              : 'Sensor Reliability & Pre-Decision Sanity Check'}
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          {lang === 'hi'
            ? 'गलत या टूटे तार वाले सेंसर से सिंचाई निर्णय लेने से पहले यह जांच होती है।'
            : 'Detects disconnected probes, out-of-range ADC readings, or cross-sensor conflicts before triggering irrigation.'}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {healthEntries.map((item) => {
            const ok = item.status === 'OK';
            return (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
              >
                <span className="text-xs font-bold text-slate-800">{item.name}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    ok
                      ? 'bg-agri-100 text-agri-800'
                      : item.status === 'NOT_CONNECTED'
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                  {item.status}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
