import React, { useEffect, useState } from 'react';
import { CloudRain, Droplets, Sun, Thermometer } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { apiRequest } from '../services/api';

interface WeatherForecastDay {
  date: string;
  tempMax: number;
  rainMm: number;
}

export const WeatherPage: React.FC = () => {
  const { lang, telemetry, user } = useAgri();
  const [forecast, setForecast] = useState<WeatherForecastDay[]>([]);
  const [advisory, setAdvisory] = useState<string>('');

  useEffect(() => {
    if (user) {
      apiRequest<{ forecast: WeatherForecastDay[]; advisory: string }>('/weather/advisory')
        .then((res) => {
          setForecast(res.forecast || []);
          setAdvisory(res.advisory || '');
        })
        .catch(() => undefined);
    }
  }, [user]);

  const highHumidityWarning = telemetry.online && telemetry.humidity >= 75;
  const highHeatWarning = telemetry.online && telemetry.temperature >= 34;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'मौसम और धूप निगरानी' : 'Weather & Sunlight Monitoring'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'DHT11 तापमान/नमी, बारिश सेंसर और LDR धूप के आधार पर खेती सलाह'
            : 'Local DHT11 + Rain + LDR telemetry combined with weather-aware irrigation advice.'}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="agri-card">
          <Thermometer className="h-6 w-6 text-rose-600" />
          <div className="mt-2 text-xs font-bold uppercase text-slate-500">Temperature</div>
          <div className="text-3xl font-black text-slate-900">
            {telemetry.online ? `${telemetry.temperature.toFixed(1)}°C` : '--'}
          </div>
        </div>

        <div className="agri-card">
          <Droplets className="h-6 w-6 text-blue-600" />
          <div className="mt-2 text-xs font-bold uppercase text-slate-500">Humidity</div>
          <div className="text-3xl font-black text-slate-900">
            {telemetry.online ? `${telemetry.humidity}%` : '--'}
          </div>
        </div>

        <div className="agri-card">
          <CloudRain className="h-6 w-6 text-indigo-600" />
          <div className="mt-2 text-xs font-bold uppercase text-slate-500">Rain Detection</div>
          <div className="text-2xl font-black text-slate-900">
            {telemetry.online ? (telemetry.rainDetected ? 'RAINING' : 'DRY') : '--'}
          </div>
          <p className="mt-1 text-xs text-slate-500">Droplet detector (not mm gauge)</p>
        </div>

        <div className="agri-card">
          <Sun className="h-6 w-6 text-amber-500" />
          <div className="mt-2 text-xs font-bold uppercase text-slate-500">Relative Light (LDR)</div>
          <div className="text-3xl font-black text-slate-900">
            {telemetry.online ? telemetry.lightLevel : '--'}
          </div>
        </div>
      </div>

      <div className="agri-card space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">
          {lang === 'hi' ? 'मौसम आधारित सुझाव' : 'Weather-Aware Farm Advisory'}
        </h2>
        <p className="text-sm text-slate-700">
          {advisory ||
            (telemetry.rainDetected
              ? 'Rain detected — automatic irrigation is paused to prevent over-watering.'
              : highHumidityWarning
                ? 'Humidity is high (>=75%) — monitor leaves for fungal spots and avoid evening irrigation.'
                : highHeatWarning
                  ? 'High daytime heat detected — prefer early morning or evening watering to cut evaporation.'
                  : 'Ambient conditions are moderate for scheduled morning/evening irrigation.')}
        </p>

        {forecast.length > 0 && (
          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            {forecast.slice(0, 3).map((d) => (
              <div key={d.date} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <div className="font-bold text-slate-800">{d.date}</div>
                <div className="text-xs text-slate-600">
                  Max {d.tempMax}°C • Rain {d.rainMm} mm
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
