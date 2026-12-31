import React, { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Clock,
  CloudRain,
  Droplets,
  Leaf,
  Power,
  RefreshCw,
  ShieldAlert,
  Sprout,
  Sun,
  Thermometer,
  Waves,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PlantMoodCard } from '../components/PlantMoodCard';
import { useAgri } from '../context/AgriContext';
import { getT } from '../i18n/translations';

const MOOD_META = {
  HAPPY: { emoji: '🌱', labelEn: 'Optimal', labelHi: 'स्वस्थ', pill: 'bg-emerald-50 text-emerald-700' },
  THIRSTY: { emoji: '💧', labelEn: 'Needs water', labelHi: 'पानी चाहिए', pill: 'bg-amber-50 text-amber-700' },
  DRINKING: { emoji: '🚿', labelEn: 'Watering', labelHi: 'सिंचाई चालू', pill: 'bg-blue-50 text-blue-700' },
  RAIN: { emoji: '☔', labelEn: 'Rain pause', labelHi: 'बारिश विराम', pill: 'bg-indigo-50 text-indigo-700' },
  ALERT: { emoji: '⚠️', labelEn: 'Alert', labelHi: 'चेतावनी', pill: 'bg-rose-50 text-rose-700' },
} as const;

export const DashboardPage: React.FC = () => {
  const {
    lang,
    user,
    telemetry,
    history,
    settings,
    zoneCrops,
    alerts,
    togglePumpManual,
    resumeAutoMode,
    refreshLiveData,
  } = useAgri();
  const t = getT(lang);
  const [pumpMsg, setPumpMsg] = useState<string | null>(null);

  const runPumpCommand = useCallback(
    async (action: 'ON' | 'OFF' | 'AUTO') => {
      setPumpMsg(null);
      try {
        if (action === 'AUTO') {
          await resumeAutoMode();
          setPumpMsg(lang === 'hi' ? 'ऑटो Pulse-Soak मोड सक्रिय' : 'Resumed Auto Pulse-Soak mode');
        } else {
          await togglePumpManual(action === 'ON');
          setPumpMsg(
            action === 'ON'
              ? lang === 'hi'
                ? 'मैनुअल ओवरराइड: पंप चालू'
                : 'Manual override sent: Pump ON'
              : lang === 'hi'
                ? 'मैनुअल ओवरराइड: पंप बंद'
                : 'Manual override sent: Pump OFF'
          );
        }
      } catch (err) {
        setPumpMsg(err instanceof Error ? err.message : 'Command failed');
      }
    },
    [lang, resumeAutoMode, togglePumpManual]
  );

  const isDryA = telemetry.soilZoneA < settings.zoneAMinMoisture;
  const lowTank = telemetry.waterLevel < settings.minWaterLevelPct;
  const pumpBlocked = lowTank || (telemetry.rainDetected && telemetry.pumpMode !== 'MANUAL');
  const zoneACrop = zoneCrops.find((z) => z.zone === 'A');
  const zoneACropName = zoneACrop
    ? lang === 'hi'
      ? zoneACrop.cropNameHi
      : zoneACrop.cropNameEn
    : lang === 'hi'
      ? 'मनी प्लांट'
      : 'Money Plant';

  const moodInfo = MOOD_META[telemetry.plantMood];

  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }).format(new Date()),
    [lang]
  );

  const hour = new Date().getHours();
  const greeting =
    lang === 'hi'
      ? hour < 12
        ? '🎉 नववर्ष 2027 व सुप्रभात'
        : hour < 17
          ? '🎉 नववर्ष 2027 की शुभकामनाएँ'
          : '🎉 नववर्ष 2027 व शुभ संध्या'
      : hour < 12
        ? '🎉 Happy New Year 2027, Morning'
        : hour < 17
          ? '🎉 Happy New Year 2027'
          : '🎉 Happy New Year 2027, Evening';

  const totalSlots = 18;
  const hydratedSlots = Math.min(
    totalSlots,
    Math.max(0, Math.round((telemetry.soilZoneA / 100) * totalSlots))
  );
  const targetSlots = Math.min(
    totalSlots,
    Math.max(hydratedSlots, Math.round((settings.zoneATargetMoisture / 100) * totalSlots))
  );

  const sensorRows = useMemo(
    () => [
    {
      id: 'GPIO 34',
      name: lang === 'hi' ? 'ज़ोन A मिट्टी' : 'Zone A · Soil',
      hw: 'Capacitive V2.0',
      owner: zoneACropName,
      fromLabel: '0%',
      toLabel: `Target ${settings.zoneATargetMoisture}%`,
      subText: isDryA ? 'Below threshold' : 'In healthy zone',
      pct: telemetry.online ? telemetry.soilZoneA : 0,
      shortVal: telemetry.online ? `${telemetry.soilZoneA}%` : '--',
      barColor: isDryA ? 'bg-amber-500' : 'bg-emerald-700',
      statusText: isDryA ? 'Needs water' : 'Optimal',
      badgeClass: isDryA ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700',
      dotClass: isDryA ? 'bg-amber-500' : 'bg-emerald-500',
      icon: Sprout,
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'D26 Relay',
      name: lang === 'hi' ? 'मुख्य पंप' : 'Pump Relay',
      hw: 'Pulse/Soak',
      owner: telemetry.pumpMode === 'AUTO_SOAK' ? 'SOAK GAP' : telemetry.pumpMode,
      fromLabel: 'Tank',
      toLabel: 'Drip Line',
      subText: telemetry.pumpStatus
        ? `Pulsing (~${telemetry.estimatedPumpSec}s)`
        : telemetry.pumpMode === 'AUTO_SOAK'
          ? 'Soak pause'
          : 'Standby ready',
      pct: telemetry.pumpStatus ? 100 : telemetry.pumpMode === 'AUTO_SOAK' ? 50 : 0,
      shortVal: telemetry.pumpStatus ? 'ON' : telemetry.pumpMode === 'AUTO_SOAK' ? 'SOAK' : 'IDLE',
      barColor: telemetry.pumpMode === 'AUTO_SOAK' ? 'bg-amber-500' : 'bg-blue-600',
      statusText: telemetry.pumpStatus
        ? 'Running'
        : telemetry.pumpMode === 'AUTO_SOAK'
          ? 'Soaking'
          : 'Idle',
      badgeClass: telemetry.pumpStatus
        ? 'bg-blue-50 text-blue-700'
        : telemetry.pumpMode === 'AUTO_SOAK'
          ? 'bg-amber-50 text-amber-800'
          : 'bg-slate-100 text-slate-600',
      dotClass: telemetry.pumpStatus
        ? 'bg-blue-500'
        : telemetry.pumpMode === 'AUTO_SOAK'
          ? 'bg-amber-500'
          : 'bg-slate-400',
      icon: Power,
      iconBg: 'bg-blue-50 text-blue-700',
    },
    {
      id: 'GPIO 33',
      name: lang === 'hi' ? 'टंकी स्तर' : 'Water Tank',
      hw: 'Reserve Sensor',
      owner: `Min ${settings.minWaterLevelPct}%`,
      fromLabel: 'Empty',
      toLabel: 'Full 100%',
      subText: lowTank ? 'Refill required' : 'Reserve healthy',
      pct: telemetry.online ? telemetry.waterLevel : 0,
      shortVal: telemetry.online ? `${telemetry.waterLevel}%` : '--',
      barColor: lowTank ? 'bg-rose-500' : 'bg-emerald-700',
      statusText: lowTank ? 'Low tank' : 'Ready',
      badgeClass: lowTank ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700',
      dotClass: lowTank ? 'bg-rose-500' : 'bg-emerald-500',
      icon: Waves,
      iconBg: 'bg-cyan-50 text-cyan-700',
    },
    {
      id: 'GPIO 4',
      name: 'DHT11 Air',
      hw: 'Temp & RH',
      owner: `${telemetry.temperature.toFixed(1)}°C`,
      fromLabel: 'Dry 0%',
      toLabel: 'RH 100%',
      subText: `Humidity ${telemetry.humidity}%`,
      pct: telemetry.online ? telemetry.humidity : 0,
      shortVal: telemetry.online ? `${telemetry.temperature.toFixed(0)}°C · ${telemetry.humidity}%` : '--',
      barColor: 'bg-emerald-700',
      statusText: 'Normal',
      badgeClass: 'bg-emerald-50 text-emerald-700',
      dotClass: 'bg-emerald-500',
      icon: Thermometer,
      iconBg: 'bg-rose-50 text-rose-600',
    },
    {
      id: 'GPIO 32',
      name: lang === 'hi' ? 'धूप सेंसर' : 'Sunlight LDR',
      hw: 'Photodiode',
      owner: `${Math.round(telemetry.lightLevel)} lx`,
      fromLabel: 'Night',
      toLabel: 'Peak Sun',
      subText: telemetry.lightLevel > 55 ? 'Daylight' : 'Moderate / night',
      pct: telemetry.online ? Math.min(100, Math.round(telemetry.lightLevel)) : 0,
      shortVal: telemetry.online ? `${Math.round(telemetry.lightLevel)} lx` : '--',
      barColor: 'bg-blue-600',
      statusText: telemetry.lightLevel > 55 ? 'Bright' : 'Ambient',
      badgeClass: 'bg-amber-50 text-amber-800',
      dotClass: 'bg-amber-500',
      icon: Sun,
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      id: 'GPIO 27',
      name: lang === 'hi' ? 'बारिश सेंसर' : 'Rain Sensor',
      hw: 'LM393 Digital',
      owner: telemetry.rainDetected ? 'Wet' : 'Dry',
      fromLabel: 'Clear',
      toLabel: 'Rain',
      subText: telemetry.rainDetected ? 'Auto paused' : 'Sky clear',
      pct: telemetry.rainDetected ? 100 : 0,
      shortVal: telemetry.rainDetected ? 'RAIN' : 'DRY',
      barColor: 'bg-indigo-500',
      statusText: telemetry.rainDetected ? 'Raining' : 'Clear',
      badgeClass: telemetry.rainDetected
        ? 'bg-indigo-50 text-indigo-700'
        : 'bg-emerald-50 text-emerald-700',
      dotClass: telemetry.rainDetected ? 'bg-indigo-500' : 'bg-emerald-500',
      icon: CloudRain,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      id: 'GPIO 14',
      name: lang === 'hi' ? 'PIR अलर्ट' : 'PIR Motion',
      hw: 'HC-SR501',
      owner: telemetry.animalMotion ? 'ALERT' : 'Watchdog',
      fromLabel: 'Idle',
      toLabel: 'Motion',
      subText: telemetry.animalMotion ? 'Movement detected!' : 'No animal motion',
      pct: telemetry.animalMotion ? 100 : 0,
      shortVal: telemetry.animalMotion ? 'MOTION' : 'SAFE',
      barColor: telemetry.animalMotion ? 'bg-rose-500' : 'bg-emerald-600',
      statusText: telemetry.animalMotion ? 'Motion!' : 'Safe',
      badgeClass: telemetry.animalMotion
        ? 'bg-rose-50 text-rose-700'
        : 'bg-emerald-50 text-emerald-700',
      dotClass: telemetry.animalMotion ? 'bg-rose-500' : 'bg-emerald-500',
      icon: ShieldAlert,
      iconBg: telemetry.animalMotion ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-700',
    },
  ],
    [lang, zoneACropName, settings.zoneATargetMoisture, settings.minWaterLevelPct, isDryA, lowTank, telemetry]
  );

  const queueItems: {
    id: string;
    title: string;
    detail: string;
    tag: string;
    dot: string;
    tagClass: string;
  }[] = [];

  if (isDryA) {
    queueItems.push({
      id: 'soil-a',
      title: `Zone A · ${zoneACropName}`,
      detail: `${telemetry.soilZoneA}% moisture · Needs ~${telemetry.waterNeededMlA} mL`,
      tag: 'Irrigate now',
      dot: 'bg-rose-500',
      tagClass: 'bg-blue-50 text-blue-700',
    });
  }
  if (lowTank) {
    queueItems.push({
      id: 'tank-low',
      title: 'Tank D33 · Low reserve',
      detail: `${telemetry.waterLevel}% level (below ${settings.minWaterLevelPct}% safety)`,
      tag: 'Refill tank',
      dot: 'bg-rose-500',
      tagClass: 'bg-rose-50 text-rose-700',
    });
  }
  if (telemetry.animalMotion) {
    queueItems.push({
      id: 'pir-alert',
      title: 'PIR D14 · Perimeter trigger',
      detail: 'Movement detected near Zone A crop bed',
      tag: 'Check field',
      dot: 'bg-amber-500',
      tagClass: 'bg-amber-50 text-amber-800',
    });
  }
  if (telemetry.rainDetected) {
    queueItems.push({
      id: 'rain-pause',
      title: 'Rain D27 · Auto-pause active',
      detail: 'Natural rain detected — watering suspended',
      tag: 'Water saved',
      dot: 'bg-indigo-500',
      tagClass: 'bg-indigo-50 text-indigo-700',
    });
  }
  alerts.slice(0, 4).forEach((a) => {
    if (queueItems.length < 4 && !queueItems.some((q) => q.title.includes(a.titleEn.slice(0, 8)))) {
      queueItems.push({
        id: a.id,
        title: lang === 'hi' ? a.titleHi : a.titleEn,
        detail: lang === 'hi' ? a.messageHi : a.messageEn,
        tag: a.severity === 'critical' ? 'Urgent' : a.severity === 'warning' ? 'Review' : 'Logged',
        dot:
          a.severity === 'critical'
            ? 'bg-rose-500'
            : a.severity === 'warning'
              ? 'bg-amber-500'
              : 'bg-emerald-500',
        tagClass:
          a.severity === 'critical'
            ? 'bg-rose-50 text-rose-700'
            : 'bg-blue-50 text-blue-700',
      });
    }
  });
  if (queueItems.length === 0) {
    queueItems.push({
      id: 'all-clear',
      title: 'All field systems healthy',
      detail: 'Pulse-Soak cycle & perimeter sensors running smoothly',
      tag: 'Optimal',
      dot: 'bg-emerald-500',
      tagClass: 'bg-emerald-50 text-emerald-700',
    });
  }

  return (
    <div className="mx-auto w-full max-w-[1380px] min-w-0 space-y-4 sm:space-y-5">
      {/* MOBILE / ANDROID APP EXCLUSIVE NEW YEAR 2027 HERO CARD (< md) */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-900 to-indigo-900 p-5 text-white shadow-lg ring-1 ring-amber-400/20 transition-all duration-300 md:hidden">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 ring-1 ring-amber-300/30 backdrop-blur-sm">
              <span>✨</span>
              <span>{todayLabel} · New Year 2027</span>
            </div>
            <h1 className="mt-1.5 truncate text-xl font-bold tracking-tight">
              {greeting}, {user?.name?.split(' ')[0] || 'Farmer'}!
            </h1>
            <p className="truncate text-xs text-emerald-100/90">
              {user?.farmName || 'My Farm'} · {telemetry.deviceId}
            </p>
          </div>
          <button
            onClick={() => void refreshLiveData()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur active:scale-95"
            title="Sync telemetry"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        {/* Giant Live Stat Trio */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl bg-black/15 p-3 backdrop-blur-sm">
          <div>
            <div className="text-[10px] font-medium text-emerald-100">Soil Moisture</div>
            <div className="mt-0.5 text-2xl font-extrabold tabular-nums">
              {telemetry.online ? `${telemetry.soilZoneA}%` : '--'}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-emerald-100">Water Tank</div>
            <div className="mt-0.5 text-2xl font-extrabold tabular-nums">
              {telemetry.online ? `${telemetry.waterLevel}%` : '--'}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-emerald-100">Climate</div>
            <div className="mt-0.5 text-2xl font-extrabold tabular-nums">
              {telemetry.online ? `${telemetry.temperature.toFixed(0)}°C` : '--'}
            </div>
          </div>
        </div>

        {/* Quick Thumb Pump Override + AI Camera Scan */}
        <div className="mt-3.5 grid grid-cols-4 gap-2">
          <button
            disabled={!telemetry.online || pumpBlocked}
            onClick={() => void runPumpCommand('ON')}
            className="rounded-xl bg-white py-2 text-xs font-bold text-emerald-800 shadow-sm active:scale-95 disabled:opacity-45"
          >
            ▶ Start
          </button>
          <button
            disabled={!telemetry.online}
            onClick={() => void runPumpCommand('OFF')}
            className="rounded-xl bg-rose-500 py-2 text-xs font-bold text-white shadow-sm active:scale-95 disabled:opacity-45"
          >
            ■ Stop
          </button>
          <button
            disabled={!telemetry.online}
            onClick={() => void runPumpCommand('AUTO')}
            className="rounded-xl bg-white/15 py-2 text-xs font-semibold text-white active:scale-95 disabled:opacity-45"
          >
            Auto
          </button>
          <Link
            to="/crop-health"
            className="flex items-center justify-center gap-1 rounded-xl bg-amber-400 py-2 text-xs font-bold text-slate-950 shadow-sm active:scale-95"
          >
            <Camera className="h-3.5 w-3.5" />
            Scan
          </Link>
        </div>

        {pumpMsg && (
          <div className="mt-2.5 rounded-xl bg-black/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-50">
            {pumpMsg}
          </div>
        )}
      </section>

      {/* TABLET & DESKTOP GREETING HEADER (md+) */}
      <div className="hidden flex-col gap-4 md:flex lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{todayLabel}</p>
          <h1 className="mt-0.5 truncate text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
            {greeting}, {user?.name?.split(' ')[0] || 'Farmer'}
          </h1>
          <p className="mt-0.5 truncate text-sm text-slate-500">
            {user?.farmName || 'Smart Agri Farm'} · {telemetry.deviceId} ·{' '}
            {telemetry.online ? '7 sensors monitoring' : 'Device offline'} · Soil A{' '}
            {telemetry.soilZoneA}%
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
            <span
              className={`h-2 w-2 rounded-full ${
                telemetry.online ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            {telemetry.online ? 'ESP32 live' : 'ESP32 offline'}
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${moodInfo.pill}`}
          >
            <span>{moodInfo.emoji}</span>
            <span>{lang === 'hi' ? moodInfo.labelHi : moodInfo.labelEn}</span>
          </div>

          <button
            onClick={() => void refreshLiveData()}
            className="agri-btn-secondary py-2 text-xs sm:text-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {lang === 'hi' ? 'डेटा सिंक' : 'Sync telemetry'}
          </button>

          <button
            disabled={!telemetry.online || (!telemetry.pumpStatus && pumpBlocked)}
            onClick={() => void runPumpCommand(telemetry.pumpStatus ? 'OFF' : 'ON')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition sm:text-sm ${
              telemetry.pumpStatus
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-emerald-700 hover:bg-emerald-800'
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <Power className="h-3.5 w-3.5" />
            {telemetry.pumpStatus ? t.actions.stopPump : t.actions.startPump}
          </button>
        </div>
      </div>

      {/* Animated Anime Plant Status Companion (Visible on Phone, Tablet & Desktop!) */}
      <PlantMoodCard />

      {/* 4-Column KPI Row (Tablet & Desktop; Mobile already gets crisp Hero Stats) */}
      <div className="hidden grid-cols-2 gap-4 md:grid xl:grid-cols-4">
        <div className="agri-card flex flex-col justify-between p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Sprout className="h-3.5 w-3.5 text-slate-400" />
            <span>{lang === 'hi' ? 'मिट्टी नमी (ज़ोन A)' : 'Soil moisture'}</span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tabular-nums tracking-tight text-slate-900">
              {telemetry.online ? `${telemetry.soilZoneA}%` : '--'}
            </span>
            <span className="text-xs font-medium text-slate-400">
              of {settings.zoneATargetMoisture}% target
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {zoneACropName} · Min {settings.zoneAMinMoisture}%
          </p>
        </div>

        <div className="agri-card flex flex-col justify-between p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Droplets className="h-3.5 w-3.5 text-slate-400" />
            <span>{lang === 'hi' ? 'पानी की जरूरत' : 'Water required'}</span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tabular-nums tracking-tight text-slate-900">
              {telemetry.waterNeededMlA}
            </span>
            <span className="text-xs font-medium text-slate-400">mL needed</span>
          </div>
          <p
            className={`mt-3 text-xs font-medium ${
              telemetry.waterNeededMlA > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {telemetry.waterNeededMlA > 0
              ? `~${telemetry.estimatedPumpSec} sec irrigation estimate`
              : 'All active zones hydrated'}
          </p>
        </div>

        <div className="agri-card flex flex-col justify-between p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Waves className="h-3.5 w-3.5 text-slate-400" />
            <span>{lang === 'hi' ? 'टंकी जल स्तर' : 'Tank reserve'}</span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span
              className={`text-3xl font-bold tabular-nums tracking-tight ${
                lowTank ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {telemetry.online ? `${telemetry.waterLevel}%` : '--'}
            </span>
            <span className="text-xs font-medium text-slate-400">of 100%</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Pump {telemetry.pumpStatus ? 'active' : 'idle'} · Cutoff {settings.minWaterLevelPct}%
          </p>
        </div>

        <div className="agri-card flex flex-col justify-between p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>{lang === 'hi' ? 'वातावरण व नमी' : 'Climate & air'}</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="text-3xl font-bold tabular-nums tracking-tight text-slate-900">
                {telemetry.online ? `${telemetry.temperature.toFixed(1)}°C` : '--'}
              </div>
              <p className="mt-3 text-xs text-slate-500">
                RH {telemetry.humidity}% · {history.length} pts
              </p>
            </div>
            <div className="h-11 w-24 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history.slice(-10)}>
                  <Area
                    type="monotone"
                    dataKey="soilA"
                    stroke="#15803d"
                    strokeWidth={1.75}
                    fill="#dcfce7"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE NATIVE 2-COLUMN BENTO SENSOR CARDS (< md) */}
      <section className="space-y-2.5 md:hidden">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm font-bold text-slate-900">
            {lang === 'hi' ? 'लाइव सेंसर कार्ड' : 'Live Field Sensors'}
          </h2>
          <Link to="/soil" className="text-xs font-semibold text-emerald-700">
            All zones →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {sensorRows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.id}
                className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${row.iconBg}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${row.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${row.dotClass}`} />
                    {row.statusText}
                  </span>
                </div>
                <div className="mt-2.5 truncate text-xs font-semibold text-slate-500">
                  {row.name}
                </div>
                <div className="mt-0.5 truncate text-lg font-extrabold tabular-nums text-slate-900">
                  {row.shortVal}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${row.barColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Responsive Workspace Grid */}
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        {/* LEFT COLUMN */}
        <div className="min-w-0 space-y-4 lg:col-span-8 lg:space-y-5">
          {/* Desktop / Tablet Sensor Board (hidden on < md where native bento renders) */}
          <section className="agri-card hidden p-5 md:block">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'hi' ? 'सेंसर और ज़ोन बोर्ड' : 'Sensor & zone board'}
                </h2>
                <span className="text-xs font-medium text-slate-400">
                  {sensorRows.length} nodes
                </span>
              </div>

              <Link
                to="/soil"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                All zones <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {sensorRows.map((row) => {
                const Icon = row.icon;
                return (
                  <div
                    key={row.id}
                    className="grid grid-cols-12 items-center gap-3 py-3.5"
                  >
                    <div className="col-span-4 flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${row.iconBg}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900">
                          {row.name}
                        </div>
                        <div className="truncate text-xs text-slate-400">
                          {row.id} · {row.hw}
                        </div>
                      </div>
                    </div>

                    <div className="col-span-2 truncate text-xs font-medium text-slate-700">
                      {row.owner}
                    </div>

                    <div className="col-span-3 min-w-0">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                        <span>{row.fromLabel}</span>
                        <span className="mx-2 h-px flex-1 bg-slate-200" />
                        <span>{row.toLabel}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-400">
                        {row.subText}
                      </div>
                    </div>

                    <div className="col-span-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100 xl:w-16">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${row.barColor}`}
                            style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-xs font-semibold tabular-nums text-slate-600">
                          {row.pct}%
                        </span>
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${row.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${row.dotClass}`} />
                        {row.statusText}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Moisture & Tank Trend Chart */}
          <section className="agri-card min-w-0 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                  {lang === 'hi' ? 'मिट्टी नमी और टंकी ट्रेंड' : 'Moisture & tank trend'}
                </h2>
                <p className="text-xs text-slate-400">Real-time telemetry history</p>
              </div>
              <Link
                to="/analytics"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Analytics <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="mt-4 h-52 w-full min-w-0 sm:h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="time" fontSize={10} stroke="#94a3b8" tickLine={false} />
                  <YAxis domain={[0, 100]} fontSize={10} stroke="#94a3b8" tickLine={false} width={30} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="soilA"
                    name="Soil A (%)"
                    stroke="#15803d"
                    fill="#dcfce7"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="waterLevel"
                    name="Tank (%)"
                    stroke="#2563eb"
                    fill="#dbeafe"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN STACK */}
        <div className="min-w-0 space-y-4 lg:col-span-4 lg:space-y-5">
          {/* Next Irrigation Plan & Manual Override */}
          <section className="agri-card p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-400">
              <span>{lang === 'hi' ? 'अगली सिंचाई' : 'Next irrigation'}</span>
              <span className="truncate">Relay D26 · {telemetry.pumpMode}</span>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <div className="min-w-0 truncate text-sm font-bold text-slate-900 sm:text-base">
                Zone A <span className="text-slate-400">→</span>{' '}
                <span className="text-emerald-700">{zoneACropName}</span>
              </div>
              <span className="shrink-0 text-xs font-medium text-slate-500">
                target {settings.zoneATargetMoisture}%
              </span>
            </div>

            {/* 3x6 Visual Capacity Grid */}
            <div className="mt-4 grid grid-cols-6 gap-1.5">
              {Array.from({ length: totalSlots }).map((_, idx) => {
                let blockClass = 'border border-dashed border-slate-200 bg-slate-50';
                if (idx < hydratedSlots) {
                  blockClass = 'bg-emerald-700';
                } else if (idx < targetSlots) {
                  blockClass = 'bg-blue-600';
                }
                return <div key={idx} className={`h-4 rounded-[4px] transition-all ${blockClass}`} />;
              })}
            </div>

            <div className="mt-4 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500">
                +{telemetry.waterNeededMlA} mL · ~{telemetry.estimatedPumpSec}s est.
              </span>
              <span
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  isDryA ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'
                }`}
              >
                {telemetry.soilZoneA}% full
              </span>
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>{lang === 'hi' ? 'मैनुअल ओवरराइड कंट्रोल' : 'Manual Override Controls'}</span>
                <span className="text-slate-400">Pin D25 / Web</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  disabled={!telemetry.online || pumpBlocked}
                  onClick={() => void runPumpCommand('ON')}
                  className="agri-btn-primary px-2 py-2 text-xs"
                >
                  ▶ Start
                </button>
                <button
                  disabled={!telemetry.online}
                  onClick={() => void runPumpCommand('OFF')}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-rose-600 px-2 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-45"
                >
                  ■ Stop
                </button>
                <button
                  disabled={!telemetry.online}
                  onClick={() => void runPumpCommand('AUTO')}
                  className="agri-btn-secondary px-2 py-2 text-xs"
                >
                  Auto
                </button>
              </div>
              {pumpMsg && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">
                  {pumpMsg}
                </div>
              )}
            </div>
          </section>

          {/* Needs Attention Queue */}
          <section className="agri-card p-4 sm:p-5">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                {lang === 'hi' ? 'तुरंत ध्यान दें' : 'Needs attention'}
              </h2>
              <Link
                to="/alerts"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Alerts <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {queueItems.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-2.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.dot}`} />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900">{item.title}</div>
                      <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                        {item.detail}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.tagClass}`}
                  >
                    {item.tag}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 border-t border-slate-100 pt-3">
              <Link
                to="/crops"
                className="flex items-center justify-between text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <Leaf className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Crop Advisor ({zoneACropName})</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
