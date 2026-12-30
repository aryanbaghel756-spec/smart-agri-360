import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Droplets, ShieldCheck, Sprout, Waves } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { getT } from '../i18n/translations';

export const LandingPage: React.FC = () => {
  const { lang, setLang } = useAgri();
  const t = getT(lang);

  return (
    <div className="min-h-screen bg-[#f7f8f7] text-slate-900">
      {/* Crisp Minimal Enterprise Header */}
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">{t.brand}</h1>
              <p className="text-[11px] font-medium text-slate-500">{t.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {lang === 'en' ? 'हिंदी' : 'English'}
            </button>
            <Link to="/login" className="agri-btn-secondary py-1.5 text-xs">
              {t.nav.login}
            </Link>
            <Link to="/dashboard" className="agri-btn-primary py-1.5 text-xs">
              {t.nav.dashboard}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {lang === 'hi'
              ? 'ESP32 लाइव हार्डवेयर • Pulse-Soak सिंचाई • आसान नंबर लॉगिन'
              : 'Live ESP32 Hardware • Pulse-Soak Irrigation • 1-Step Phone Sign In'}
          </span>

          <h2 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            {lang === 'hi'
              ? 'स्मार्ट सिंचाई, फसल सलाह और खेत सुरक्षा — सब एक जगह।'
              : 'Precision Farming, Automated Irrigation & Live Field Control.'}
          </h2>

          <p className="mt-4 text-base text-slate-600 sm:text-lg">
            {lang === 'hi'
              ? 'किसानों के लिए बनाया गया आधुनिक डैशबोर्ड — रुक-रुक कर (Pulse-Soak) सही सिंचाई और सुरक्षित पंप नियंत्रण।'
              : 'Built farmer-first with real-time soil moisture gauges, Pulse-Soak anti-spike watering, tank safety lock, and anime plant status.'}
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/login" className="agri-btn-primary px-6 py-3 text-sm">
              {lang === 'hi' ? 'मोबाइल नंबर से लॉगिन करें' : 'Sign In with Mobile Number'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/register" className="agri-btn-secondary px-6 py-3 text-sm">
              {lang === 'hi' ? 'नया खाता बनाएं (10 सेकंड)' : 'Create Farmer Account'}
            </Link>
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
