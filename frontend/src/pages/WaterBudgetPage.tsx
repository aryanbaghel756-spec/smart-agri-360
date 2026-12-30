import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Droplets, Waves } from 'lucide-react';
import { useAgri } from '../context/AgriContext';

export const WaterBudgetPage: React.FC = () => {
  const { lang, telemetry, settings, irrigationLogs } = useAgri();

  const availableLiters = Math.round((telemetry.waterLevel / 100) * settings.tankCapacityLiters);
  const reserveLiters = Math.round((settings.minWaterLevelPct / 100) * settings.tankCapacityLiters);
  const usableLiters = Math.max(0, availableLiters - reserveLiters);
  const estRuntimeMin = settings.pumpFlowLpm > 0 ? (usableLiters / settings.pumpFlowLpm).toFixed(1) : '0';

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'पानी प्रबंधन और बजट' : 'Water Management & Budget'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'टंकी का स्तर, उपलब्ध सिंचाई समय और सिंचाई के बाद लीक जांच'
            : 'Tank reserve planning, estimated runtime budget, and after-action moisture verification'}
        </p>
      </div>

      {/* Water Budget Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="agri-card">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Waves className="h-4 w-4 text-cyan-600" />
            {lang === 'hi' ? 'उपलब्ध पानी' : 'Available Water'}
          </div>
          <div className="mt-2 text-3xl font-black text-slate-900">
            {telemetry.online ? `${availableLiters} L` : '--'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {telemetry.waterLevel}% of {settings.tankCapacityLiters}L tank
          </p>
        </div>

        <div className="agri-card">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Droplets className="h-4 w-4 text-agri-700" />
            {lang === 'hi' ? 'उपयोग योग्य पानी' : 'Usable Above Safety Reserve'}
          </div>
          <div className="mt-2 text-3xl font-black text-agri-800">
            {telemetry.online ? `${usableLiters} L` : '--'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Min safety lock at {settings.minWaterLevelPct}% ({reserveLiters}L)
          </p>
        </div>

        <div className="agri-card">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Clock className="h-4 w-4 text-emerald-700" />
            {lang === 'hi' ? 'अनुमानित पंप समय' : 'Est. Pump Budget'}
          </div>
          <div className="mt-2 text-3xl font-black text-slate-900">
            {telemetry.online ? `${estRuntimeMin} min` : '--'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Calibrated flow: {settings.pumpFlowLpm} L/min (1 shared pump)
          </p>
        </div>
      </div>

      {/* Feature #6: After-Action Verification Audit */}
      <div className="agri-card">
        <h2 className="text-lg font-extrabold text-slate-900">
          {lang === 'hi'
            ? 'सिंचाई के बाद जांच (After-Action Verification)'
            : 'After-Action Irrigation Verification'}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {lang === 'hi'
            ? 'पंप बंद होने के बाद यह सिस्टम जांचता है कि मिट्टी की नमी वास्तव में बढ़ी या पाइप में लीक/दोष है।'
            : 'Verifies whether soil moisture actually rose after each pump run to detect pipe leaks or dry-run faults.'}
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Duration</th>
                <th className="py-2 pr-4">Moisture Gain</th>
                <th className="py-2 pr-4">Tank Drop</th>
                <th className="py-2 pr-4">Verification</th>
                <th className="py-2">Stop Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {irrigationLogs.map((log) => {
                const gain =
                  log.postMoistureA !== null ? log.postMoistureA - log.preMoistureA : null;
                const ok = log.verificationStatus === 'VERIFIED';
                return (
                  <tr key={log.id}>
                    <td className="py-3 pr-4 font-semibold text-slate-800">{log.startedAt}</td>
                    <td className="py-3 pr-4">{log.durationSec}s</td>
                    <td className="py-3 pr-4 font-bold">
                      {log.preMoistureA}% → {log.postMoistureA ?? '--'}%{' '}
                      {gain !== null ? `(+${gain}%)` : ''}
                    </td>
                    <td className="py-3 pr-4">-{log.tankDropPct}%</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          ok ? 'bg-agri-100 text-agri-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {ok ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {ok ? 'Verified Effective' : 'Possible Leak / Fault'}
                      </span>
                    </td>
                    <td className="py-3 text-xs text-slate-600">{log.stopReason}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};