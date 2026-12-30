import React from 'react';
import { Droplets, Radio, ShieldAlert, Sprout, Timer } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { PlantMood } from '../types/agri';

const MOOD_CONFIG: Record<
  PlantMood,
  {
    accentBg: string;
    badgeBg: string;
    border: string;
    titleEn: string;
    titleHi: string;
    descEn: string;
    descHi: string;
  }
> = {
  HAPPY: {
    accentBg: 'bg-emerald-50/70',
    badgeBg: 'bg-emerald-700 text-white',
    border: 'border-emerald-200/90',
    titleEn: 'Plant is Happy & Hydrated',
    titleHi: 'पौधा खुश और स्वस्थ है',
    descEn: 'Soil moisture is in a comfortable range. Pump stands by safely.',
    descHi: 'मिट्टी में नमी सही है। पौधे को अभी पानी की जरूरत नहीं है।',
  },
  THIRSTY: {
    accentBg: 'bg-amber-50/75',
    badgeBg: 'bg-amber-600 text-white',
    border: 'border-amber-200/90',
    titleEn: 'Plant Needs Water',
    titleHi: 'पौधे को पानी चाहिए',
    descEn: 'Settled moisture is below target. Pulse-Soak cycle manages watering.',
    descHi: 'मिट्टी सूख रही है। रुक-रुक कर सिंचाई (Pulse-Soak) पानी दे रही है।',
  },
  DRINKING: {
    accentBg: 'bg-blue-50/75',
    badgeBg: 'bg-blue-600 text-white',
    border: 'border-blue-200/90',
    titleEn: 'Drinking Water Now',
    titleHi: 'पौधा अभी पानी पी रहा है',
    descEn: 'Pump is actively pulsing water toward target soil hydration.',
    descHi: 'मोटर चालू है और पौधे को ताजा पानी मिल रहा है।',
  },
  RAIN: {
    accentBg: 'bg-indigo-50/75',
    badgeBg: 'bg-indigo-600 text-white',
    border: 'border-indigo-200/90',
    titleEn: 'Rain Detected — Pump Paused',
    titleHi: 'बारिश हो रही है — पंप रुका है',
    descEn: 'Rain sensor active. Auto irrigation paused to conserve tank water.',
    descHi: 'बारिश सेंसर सक्रिय है — पानी बचाने के लिए ऑटो पंप रुका है।',
  },
  ALERT: {
    accentBg: 'bg-rose-50/80',
    badgeBg: 'bg-rose-600 text-white',
    border: 'border-rose-200/90',
    titleEn: 'Safety Alert Active',
    titleHi: 'सुरक्षा चेतावनी सक्रिय',
    descEn: 'Check Tank Reserve, PIR Motion Perimeter, or Runtime Safety Lock.',
    descHi: 'टंकी का स्तर, PIR जानवर हलचल या सुरक्षा लॉक जांचें।',
  },
};

const AnimePlantMascot: React.FC<{
  mood: PlantMood;
  pumpMode: string;
}> = ({ mood, pumpMode }) => {
  const isSad = mood === 'THIRSTY' || mood === 'ALERT';
  const isSoaking = pumpMode === 'AUTO_SOAK';
  const isDrinking = mood === 'DRINKING';
  const isRain = mood === 'RAIN';

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      {/* Animated Water Shower / Raindrops Overlay */}
      {(isDrinking || isRain) && (
        <div className="pointer-events-none absolute inset-0 flex justify-around px-3 pt-1">
          <span className="animate-anime-drop h-2.5 w-1.5 rounded-full bg-blue-500/80" />
          <span className="animate-anime-drop-delay h-3 w-1.5 rounded-full bg-cyan-500/80" />
          <span className="animate-anime-drop h-2 w-1.5 rounded-full bg-blue-400/80" />
        </div>
      )}

      {/* Animated Sparkles when Happy */}
      {mood === 'HAPPY' && (
        <>
          <span className="animate-anime-sparkle absolute left-2 top-2 text-xs">✨</span>
          <span className="animate-anime-sparkle absolute right-2 top-3 text-xs">🌿</span>
        </>
      )}

      {/* Animated Thirst Sweat / Soak Droplet */}
      {(mood === 'THIRSTY' || isSoaking) && !isDrinking && (
        <span className="animate-anime-drop absolute right-2.5 top-2.5 text-sm">💧</span>
      )}

      {/* Surprised Anime Alert Sign */}
      {mood === 'ALERT' && (
        <span className="animate-bounce absolute right-2 top-1.5 rounded-full bg-rose-600 px-1.5 text-[11px] font-black text-white shadow">
          !
        </span>
      )}

      {/* Custom Kawaii Anime Sprout Character SVG */}
      <svg
        viewBox="0 0 100 100"
        className={`h-20 w-20 ${mood === 'HAPPY' || isDrinking ? 'animate-anime-float' : ''}`}
      >
        {/* Leaves */}
        <g className={isSad ? 'animate-anime-droop' : 'animate-anime-sway'}>
          {/* Stem */}
          <path
            d="M50 56 Q50 38 50 28"
            stroke="#15803d"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Left Leaf */}
          <path
            d={isSad ? 'M50 34 Q28 28 22 44 Q36 46 50 38 Z' : 'M50 33 Q28 16 20 30 Q34 40 50 36 Z'}
            fill={isSad ? '#84cc16' : '#22c55e'}
            stroke="#166534"
            strokeWidth="2"
          />
          {/* Right Leaf */}
          <path
            d={isSad ? 'M50 32 Q72 26 78 42 Q64 44 50 36 Z' : 'M50 30 Q72 12 80 28 Q66 38 50 34 Z'}
            fill={isSad ? '#65a30d' : '#16a34a'}
            stroke="#14532d"
            strokeWidth="2"
          />
        </g>

        {/* Soil Rim */}
        <ellipse cx="50" cy="56" rx="26" ry="5" fill="#78350f" />

        {/* Terracotta Pot Body */}
        <path
          d="M25 56 L75 56 L68 88 Q67 92 62 92 L38 92 Q33 92 32 88 Z"
          fill="#f97316"
          stroke="#c2410c"
          strokeWidth="2"
        />
        {/* Pot Collar */}
        <rect
          x="21"
          y="53"
          width="58"
          height="9"
          rx="4"
          fill="#fb923c"
          stroke="#c2410c"
          strokeWidth="2"
        />

        {/* Kawaii Anime Face on Pot */}
        {/* Eyes */}
        <g className="animate-anime-blink">
          {isDrinking ? (
            <>
              {/* Happy curved anime eyes (^ ^) */}
              <path d="M36 73 Q40 68 44 73" stroke="#1e293b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <path d="M56 73 Q60 68 64 73" stroke="#1e293b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="40" cy="73" r="3.4" fill="#0f172a" />
              <circle cx="60" cy="73" r="3.4" fill="#0f172a" />
              {/* Anime Eye Sparkle Highlights */}
              <circle cx="38.8" cy="71.6" r="1.2" fill="#ffffff" />
              <circle cx="58.8" cy="71.6" r="1.2" fill="#ffffff" />
            </>
          )}
        </g>

        {/* Rosy Anime Cheeks */}
        <ellipse cx="34" cy="77.5" rx="3.2" ry="1.8" fill="#fda4af" opacity="0.85" />
        <ellipse cx="66" cy="77.5" rx="3.2" ry="1.8" fill="#fda4af" opacity="0.85" />

        {/* Expressive Mouth */}
        {mood === 'HAPPY' || isDrinking ? (
          <path
            d="M45 78 Q50 84 55 78"
            stroke="#0f172a"
            strokeWidth="2.2"
            fill={isDrinking ? '#f43f5e' : 'none'}
            strokeLinecap="round"
          />
        ) : mood === 'THIRSTY' || mood === 'ALERT' ? (
          <path
            d="M45 81 Q50 76 55 81"
            stroke="#0f172a"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
        ) : (
          <line x1="46" y1="79" x2="54" y2="79" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
};

export const PlantMoodCard: React.FC = () => {
  const { telemetry, lang } = useAgri();
  const cfg = MOOD_CONFIG[telemetry.plantMood];

  if (!telemetry.online) {
    return (
      <div className="agri-card flex items-center gap-4 p-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <Sprout className="h-7 w-7" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            {lang === 'hi' ? 'ESP32 लाइव कनेक्शन की प्रतीक्षा' : 'Awaiting Live ESP32 Connection'}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {lang === 'hi'
              ? 'ESP32 जुड़ते ही यहां एनिमेटेड पौधे की स्थिति और पानी की जरूरत दिखेगी।'
              : 'Connect your ESP32 via COM6/MQTT to see your live animated plant companion.'}
          </p>
        </div>
      </div>
    );
  }

  const isSoak = telemetry.pumpMode === 'AUTO_SOAK';

  return (
    <div className={`min-w-0 rounded-2xl border p-3.5 shadow-sm transition-all sm:p-4 ${cfg.border} ${cfg.accentBg}`}>
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <AnimePlantMascot mood={telemetry.plantMood} pumpMode={telemetry.pumpMode} />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${cfg.badgeBg}`}>
                {isSoak ? 'SOAK GAP' : telemetry.plantMood}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                <Radio className="h-3 w-3 text-emerald-600" />
                {lang === 'hi' ? 'OLED मिरर लाइव' : 'Live OLED Mirror'}
              </span>
            </div>

            <h3 className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg">
              {isSoak
                ? lang === 'hi'
                  ? 'मिट्टी पानी सोख रही है (10s Gap)'
                  : 'Soaking & Settling Soil Moisture'
                : lang === 'hi'
                  ? cfg.titleHi
                  : cfg.titleEn}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {lang === 'hi' ? cfg.descHi : cfg.descEn}
            </p>
          </div>
        </div>

        {/* Crisp Operational Metric Pills */}
        <div className="grid min-w-0 grid-cols-3 gap-2 lg:min-w-[360px]">
          <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 sm:px-3 sm:py-2.5">
            <div className="flex items-center gap-1 truncate text-[10px] font-medium text-slate-500 sm:text-[11px]">
              <Droplets className="h-3 w-3 shrink-0 text-blue-600" />
              <span className="truncate">{lang === 'hi' ? 'जरूरत' : 'Water'}</span>
            </div>
            <div className="mt-0.5 truncate text-xs font-bold text-slate-900 sm:text-sm">
              {telemetry.waterNeededMlA > 0 ? `~${telemetry.waterNeededMlA} mL` : '0 mL'}
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 sm:px-3 sm:py-2.5">
            <div className="flex items-center gap-1 truncate text-[10px] font-medium text-slate-500 sm:text-[11px]">
              <Timer className="h-3 w-3 shrink-0 text-emerald-700" />
              <span className="truncate">{lang === 'hi' ? 'मोड' : 'Mode'}</span>
            </div>
            <div className="mt-0.5 truncate text-[11px] font-bold text-slate-900 sm:text-xs">
              {isSoak ? 'AUTO SOAK' : telemetry.pumpMode}
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 sm:px-3 sm:py-2.5">
            <div className="flex items-center gap-1 truncate text-[10px] font-medium text-slate-500 sm:text-[11px]">
              <ShieldAlert
                className={`h-3 w-3 shrink-0 ${telemetry.animalMotion ? 'text-rose-600' : 'text-emerald-600'}`}
              />
              <span className="truncate">PIR Guard</span>
            </div>
            <div
              className={`mt-0.5 truncate text-[11px] font-bold sm:text-xs ${
                telemetry.animalMotion ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {telemetry.animalMotion ? 'MOTION!' : 'SAFE'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
