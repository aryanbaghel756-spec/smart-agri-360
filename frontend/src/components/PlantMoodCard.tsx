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
    accentBg: 'bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/60',
    badgeBg: 'bg-emerald-700 text-white',
    border: 'border-amber-200/90',
    titleEn: '🎉 Happy New Year! Plant is Thriving',
    titleHi: '🎉 नववर्ष की शुभकामनाएँ! पौधा स्वस्थ है',
    descEn: 'Soil moisture is optimal. Wishing you a green, prosperous & joyful 2027!',
    descHi: 'मिट्टी में नमी बिल्कुल सही है। नया साल 2027 हरियाली और खुशहाली से भरा हो!',
  },
  THIRSTY: {
    accentBg: 'bg-gradient-to-br from-amber-50/90 via-white to-indigo-50/40',
    badgeBg: 'bg-amber-600 text-white',
    border: 'border-amber-200/90',
    titleEn: '✨ New Year Sip Needed',
    titleHi: '✨ पौधे को पानी की जरूरत है',
    descEn: 'Settled moisture is below target. Pulse-Soak cycle manages watering gently.',
    descHi: 'मिट्टी सूख रही है। रुक-रुक कर सिंचाई (Pulse-Soak) पानी दे रही है।',
  },
  DRINKING: {
    accentBg: 'bg-gradient-to-br from-sky-50/85 via-white to-amber-50/50',
    badgeBg: 'bg-blue-600 text-white',
    border: 'border-blue-200/90',
    titleEn: '🥂 Refreshing 2027 Hydration On',
    titleHi: '🥂 पौधा अभी पानी पी रहा है',
    descEn: 'Pump is actively pulsing fresh water to kick off a healthy New Year.',
    descHi: 'मोटर चालू है और आपके पौधे को ताजा पानी मिल रहा है।',
  },
  RAIN: {
    accentBg: 'bg-gradient-to-br from-indigo-50/85 via-white to-amber-50/40',
    badgeBg: 'bg-indigo-600 text-white',
    border: 'border-indigo-200/90',
    titleEn: '🎆 New Year Rain — Pump Paused',
    titleHi: '🎆 बारिश हो रही है — पंप रुका है',
    descEn: 'Moisture sensor detects rain. Auto irrigation paused to save tank water.',
    descHi: 'बारिश सेंसर सक्रिय है — पानी बचाने के लिए ऑटो पंप रुका है।',
  },
  ALERT: {
    accentBg: 'bg-gradient-to-br from-rose-50/90 via-white to-amber-50/50',
    badgeBg: 'bg-rose-600 text-white',
    border: 'border-rose-200/90',
    titleEn: '🔔 Safety Alert Active',
    titleHi: '🔔 सुरक्षा चेतावनी सक्रिय',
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
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-b from-indigo-50 via-white to-amber-50/60 shadow-sm">
      {/* Subtle New Year Sparkle inside Portrait */}
      <span className="animate-anime-sparkle absolute left-1.5 top-1 text-[10px] text-amber-500">✦</span>
      {(isDrinking || isRain) && (
        <div className="pointer-events-none absolute inset-0 flex justify-around px-3 pt-1">
          <span className="animate-anime-drop h-2.5 w-1.5 rounded-full bg-blue-500/80" />
          <span className="animate-anime-drop-delay h-3 w-1.5 rounded-full bg-cyan-500/80" />
          <span className="animate-anime-drop h-2 w-1.5 rounded-full bg-blue-400/80" />
        </div>
      )}

      {/* Animated Golden Star & Sparkles when Happy */}
      {mood === 'HAPPY' && (
        <>
          <span className="animate-anime-sparkle absolute left-2 top-5 text-xs">✨</span>
          <span className="animate-anime-sparkle absolute right-1.5 top-2 text-xs">⭐</span>
        </>
      )}

      {/* Animated Thirst Sweat / Soak Droplet */}
      {(mood === 'THIRSTY' || isSoaking) && !isDrinking && (
        <span className="animate-anime-drop absolute right-2 top-2.5 text-sm">💧</span>
      )}

      {/* Surprised Anime Alert Sign */}
      {mood === 'ALERT' && (
        <span className="animate-bounce absolute right-2 top-1.5 rounded-full bg-rose-600 px-1.5 text-[11px] font-black text-white shadow">
          !
        </span>
      )}

      {/* New Year 2027 Kawaii Anime Sprout Character SVG */}
      <svg
        viewBox="0 0 100 100"
        className={`h-20 w-20 ${mood === 'HAPPY' || isDrinking ? 'animate-anime-float' : ''}`}
      >
        {/* Evergreen Stem & Leaves with New Year Party Hat & Golden Garland */}
        <g className={isSad ? 'animate-anime-droop' : 'animate-anime-sway'}>
          {/* Stem */}
          <path
            d="M50 56 Q50 38 50 26"
            stroke="#15803d"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Left Leaf */}
          <path
            d={isSad ? 'M50 36 Q26 30 20 46 Q35 48 50 40 Z' : 'M50 34 Q26 16 18 32 Q34 42 50 37 Z'}
            fill={isSad ? '#84cc16' : '#16a34a'}
            stroke="#14532d"
            strokeWidth="2"
          />
          {/* Right Leaf */}
          <path
            d={isSad ? 'M50 34 Q74 28 80 44 Q65 46 50 38 Z' : 'M50 32 Q74 14 82 30 Q66 40 50 35 Z'}
            fill={isSad ? '#65a30d' : '#15803d'}
            stroke="#14532d"
            strokeWidth="2"
          />

          {/* New Year Twinkling Garland & Ornaments */}
          <path
            d="M25 32 Q50 42 75 30"
            stroke="#f59e0b"
            strokeWidth="1.2"
            fill="none"
            strokeDasharray="2 2"
          />
          <circle cx="27" cy="34" r="3" fill="#facc15" className="animate-twinkle" />
          <circle cx="50" cy="39" r="2.8" fill="#6366f1" className="animate-twinkle" />
          <circle cx="72" cy="33" r="3" fill="#38bdf8" className="animate-twinkle" />

          {/* Midnight Indigo & Gold New Year Party Hat */}
          <path d="M40 24 L51 6 L61 24 Z" fill="#312e81" stroke="#1e1b4b" strokeWidth="1.4" />
          <path d="M44.5 16.5 L57 16.5" stroke="#facc15" strokeWidth="2" />
          <rect x="38" y="23" width="24" height="5" rx="2.5" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />
          <circle cx="51" cy="6" r="3.4" fill="#fde047" stroke="#eab308" strokeWidth="1" className="animate-twinkle" />
        </g>

        {/* Soil Rim */}
        <ellipse cx="50" cy="56" rx="26" ry="5" fill="#78350f" />

        {/* Festive Terracotta Pot Body */}
        <path
          d="M25 56 L75 56 L68 88 Q67 92 62 92 L38 92 Q33 92 32 88 Z"
          fill="#ea580c"
          stroke="#9a3412"
          strokeWidth="2"
        />
        {/* Celebratory New Year Gold-Trimmed Pot Collar */}
        <rect
          x="21"
          y="53"
          width="58"
          height="9"
          rx="4"
          fill="#312e81"
          stroke="#1e1b4b"
          strokeWidth="1.8"
        />
        <rect x="26" y="55" width="48" height="2.2" rx="1" fill="#fde047" opacity="0.95" />

        {/* Rich Expressive Anime Face */}
        <g className="animate-anime-blink">
          {isDrinking ? (
            <>
              <path d="M35 73 Q40 67 45 73" stroke="#ffffff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <path d="M55 73 Q60 67 65 73" stroke="#ffffff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            </>
          ) : mood === 'HAPPY' ? (
            <>
              <circle cx="40" cy="73" r="3.7" fill="#0f172a" />
              <circle cx="60" cy="73" r="3.7" fill="#0f172a" />
              <circle cx="38.6" cy="71.4" r="1.4" fill="#ffffff" />
              <circle cx="58.6" cy="71.4" r="1.4" fill="#ffffff" />
              <circle cx="41.4" cy="74.4" r="0.8" fill="#fde047" />
              <circle cx="61.4" cy="74.4" r="0.8" fill="#fde047" />
            </>
          ) : mood === 'THIRSTY' ? (
            <>
              <circle cx="40" cy="73" r="3.6" fill="#0f172a" />
              <circle cx="60" cy="73" r="3.6" fill="#0f172a" />
              <circle cx="39" cy="71.6" r="1.4" fill="#ffffff" />
              <circle cx="59" cy="71.6" r="1.4" fill="#ffffff" />
              <circle cx="36.5" cy="77" r="1.4" fill="#7dd3fc" />
            </>
          ) : (
            <>
              <circle cx="40" cy="73" r="3.4" fill="#0f172a" />
              <circle cx="60" cy="73" r="3.4" fill="#0f172a" />
              <circle cx="38.8" cy="71.6" r="1.2" fill="#ffffff" />
              <circle cx="58.8" cy="71.6" r="1.2" fill="#ffffff" />
            </>
          )}
        </g>

        {/* Warm Cheeks */}
        <ellipse cx="33" cy="77.5" rx="3.6" ry="2" fill="#fecdd3" opacity="0.9" />
        <ellipse cx="67" cy="77.5" rx="3.6" ry="2" fill="#fecdd3" opacity="0.9" />

        {/* Alert Nose Pulse when Alert */}
        {mood === 'ALERT' && <circle cx="50" cy="75.5" r="2.2" fill="#ef4444" className="animate-twinkle" />}

        {/* Expressive Mouth */}
        {mood === 'HAPPY' || isDrinking ? (
          <path
            d="M44 79 Q50 85 56 79"
            stroke="#0f172a"
            strokeWidth="2.3"
            fill={isDrinking ? '#fda4af' : 'none'}
            strokeLinecap="round"
          />
        ) : mood === 'THIRSTY' || mood === 'ALERT' ? (
          <path
            d="M45 83 Q50 78 55 83"
            stroke="#0f172a"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
        ) : (
          <line x1="46" y1="80" x2="54" y2="80" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
};

export const PlantMoodCard: React.FC = React.memo(() => {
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
                {lang === 'hi' ? '🎉 नववर्ष 2027 OLED मिरर' : '🎉 New Year OLED Mirror'}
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
});
