import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Droplets, ShieldCheck, Sprout, Waves } from 'lucide-react';
import { ServerSwitcher } from '../components/ServerSwitcher';
import { useAgri } from '../context/AgriContext';
import { getT } from '../i18n/translations';

export const LandingPage: React.FC = () => {
  const { lang, setLang } = useAgri();
  const t = getT(lang);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#f7f8f7] text-slate-900">
      {/* Crisp Minimal Enterprise Header (safe-area aware on Android) */}
      <header className="glass-header safe-top sticky top-0 z-20">
        <div className="mx-auto flex min-h-[56px] max-w-6xl items-center justify-between gap-2 px-3.5 py-2 sm:h-16 sm:px-5 sm:py-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm sm:h-9 sm:w-9">
              <Sprout className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                {t.brand}
              </h1>
              <p className="hidden truncate text-[11px] font-medium text-slate-500 sm:block">
                {t.tagline}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 sm:px-3 sm:text-xs"
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            <Link
              to="/login"
              className="agri-btn-secondary min-h-[34px] whitespace-nowrap px-3 py-1.5 text-[11px] sm:min-h-[38px] sm:text-xs"
            >
              {lang === 'hi' ? 'लॉगिन' : 'Login'}
            </Link>
            <Link
              to="/dashboard"
              className="agri-btn-primary hidden min-h-[38px] whitespace-nowrap px-3.5 py-1.5 text-xs sm:inline-flex"
            >
              {t.nav.dashboard}
            </Link>
          </div>
        </div>
      </header>

      <main className="safe-bottom animate-page-enter mx-auto max-w-6xl px-4 pb-12 pt-7 sm:px-5 sm:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-semibold text-emerald-800 shadow-sm sm:px-3.5 sm:py-1.5 sm:text-xs">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span className="truncate">
              {lang === 'hi'
                ? '🎄 क्रिसमस स्पेशल v1.0.7 • ESP32 लाइव • Pulse-Soak'
                : '🎄 Christmas Edition v1.0.7 • Live ESP32 • Pulse-Soak'}
            </span>
          </span>

          <h2 className="mt-5 text-[26px] font-bold leading-tight tracking-tight text-slate-900 sm:mt-6 sm:text-5xl">
            {lang === 'hi'
              ? 'स्मार्ट सिंचाई, फसल सलाह और खेत सुरक्षा — सब एक जगह।'
              : 'Precision Farming, Automated Irrigation & Live Field Control.'}
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:mt-4 sm:text-lg">
            {lang === 'hi'
              ? 'किसानों के लिए बनाया गया आधुनिक डैशबोर्ड — रुक-रुक कर (Pulse-Soak) सही सिंचाई और सुरक्षित पंप नियंत्रण।'
              : 'Built farmer-first with real-time soil moisture gauges, Pulse-Soak anti-spike watering, tank safety lock, and anime plant status.'}
          </p>

          <div className="mt-6 flex flex-col justify-center gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:gap-3">
            <Link to="/login" className="agri-btn-primary w-full px-6 py-3 text-sm sm:w-auto">
              {lang === 'hi' ? 'मोबाइल नंबर से लॉगिन करें' : 'Sign In with Mobile Number'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/register" className="agri-btn-secondary w-full px-6 py-3 text-sm sm:w-auto">
              {lang === 'hi' ? 'नया खाता बनाएं (10 सेकंड)' : 'Create Farmer Account'}
            </Link>
          </div>

          <div className="mt-5">
            <ServerSwitcher />
          </div>
        </div>

        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="agri-card">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Droplets className="h-5 w-5" />
            </div>
            <h3 className="mt-3.5 text-sm font-bold text-slate-900">
              {lang === 'hi' ? 'Pulse-Soak सिंचाई + मैनुअल' : 'Pulse-Soak & Manual Override'}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {lang === 'hi'
                ? 'सूखी मिट्टी पर 4s पानी और 10s सोखने का गैप — ताकि गलत रीडिंग न आए। साथ में मैनुअल कंट्रोल भी।'
                : 'Waters in controlled 4s pulses with 10s soak pauses so soil settles accurately, plus full manual pump control.'}
            </p>
          </div>

          <div className="agri-card">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Waves className="h-5 w-5" />
            </div>
            <h3 className="mt-3.5 text-sm font-bold text-slate-900">
              {lang === 'hi' ? 'टंकी सुरक्षा व जांच' : 'Tank Guard & Water Budget'}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {lang === 'hi'
                ? 'टंकी खाली होने पर पंप खुद बंद रहता है और सिंचाई के बाद नमी बढ़ने की जांच होती है।'
                : 'Dry-run cutoff protects the pump below 20% reserve and logs post-irrigation moisture gain.'}
            </p>
          </div>

          <div className="agri-card">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-3.5 text-sm font-bold text-slate-900">
              {lang === 'hi' ? 'PIR जानवर अलर्ट' : 'PIR Farm Perimeter Guard'}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {lang === 'hi'
                ? 'खेत के पास हलचल होने पर तुरंत डैशबोर्ड और अलर्ट सूचना मिलती है।'
                : 'Live HC-SR501 motion monitoring raises instant security alerts on your field board.'}
            </p>
          </div>

          <div className="agri-card">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Sprout className="h-5 w-5" />
            </div>
            <h3 className="mt-3.5 text-sm font-bold text-slate-900">
              {lang === 'hi' ? 'फसल व मिट्टी सलाह' : 'Soil & Crop Advisor'}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {lang === 'hi'
                ? 'मिट्टी जांच (pH/EC) और मौसम के हिसाब से सही फसल सुझाव और लाइव स्वास्थ्य जांच।'
                : 'Crop suitability recommendations backed by soil health cards, weather forecasts, and plant mood.'}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
