import React from 'react';
import { Download } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAgri } from '../context/AgriContext';

export const AnalyticsPage: React.FC = () => {
  const { lang, history } = useAgri();

  const handleExportCsv = () => {
    const header = 'Time,SoilA_Pct,SoilB_Pct,Temp_C,Humidity_Pct,Tank_Pct,Light\n';
    const rows = history
      .map((p) => `${p.time},${p.soilA},${p.soilB},${p.temperature},${p.humidity},${p.waterLevel},${p.lightLevel}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smart-agri-360-history.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            {lang === 'hi' ? 'ऐतिहासिक डेटा और ग्राफ' : 'Historical Analytics'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'hi'
              ? 'मिट्टी, तापमान, नमी और पानी के स्तर का रिकॉर्ड'
              : 'Historical sensor trends across moisture, climate, and water tank levels.'}
          </p>
        </div>
        <button onClick={handleExportCsv} className="agri-btn-secondary py-2 text-sm">
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <div className="agri-card">
        <h2 className="text-base font-extrabold text-slate-900">Moisture & Tank History (%)</h2>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" fontSize={12} />
              <YAxis domain={[0, 100]} fontSize={12} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="soilA" name="Zone A (%)" stroke="#15803d" strokeWidth={2.5} />
              <Line type="monotone" dataKey="soilB" name="Zone B (%)" stroke="#65a30d" strokeWidth={2} />
              <Line type="monotone" dataKey="waterLevel" name="Tank (%)" stroke="#0284c7" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="agri-card">
        <h2 className="text-base font-extrabold text-slate-900">Temperature (°C) & Humidity (%)</h2>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="temperature" name="Temp (°C)" stroke="#dc2626" strokeWidth={2.5} />
              <Line type="monotone" dataKey="humidity" name="Humidity (%)" stroke="#0ea5e9" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
