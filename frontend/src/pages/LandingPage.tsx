import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Droplets,
  Fingerprint,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Sprout,
  UserCheck,
  Waves,
} from 'lucide-react';
import { ServerSwitcher } from '../components/ServerSwitcher';
import { useAgri } from '../context/AgriContext';
import {
  BiometricCapability,
  clearSavedAccount,
  getBiometricCapability,
  getSavedAccount,
  SavedFarmerAccount,
  unlockSavedCredentialsWithBiometrics,
} from '../services/biometricAuth';

export const LandingPage: React.FC = () => {
  const { lang, setLang, user, loginFarmer } = useAgri();
  const navigate = useNavigate();

  const [saved, setSaved] = useState<SavedFarmerAccount | null>(() => getSavedAccount());
  const [bioCap, setBioCap] = useState<BiometricCapability | null>(null);
  const [bioLoading, setBioLoading] = useState(false);
  const [bioError, setBioError] = useState('');

  useEffect(() => {
    void getBiometricCapability().then(setBioCap);
  }, []);

  const handleQuickBioLaunch = async (mode: 'fingerprint' | 'face') => {
    if (user) {
      navigate('/dashboard');
      return;
    }
    setBioError('');
    setBioLoading(true);
    try {
      const creds = await unlockSavedCredentialsWithBiometrics(mode);
      await loginFarmer(creds.username, creds.password);
      navigate('/dashboard');
    } catch (err) {
      setBioError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
            ? 'अनलॉक नहीं हुआ — PIN से लॉगिन करें।'
            : 'Unlock cancelled. Tap Sign In to use PIN.'
      );
    } finally {
      setBioLoading(false);
    }
  };

  const activeName = user?.name || saved?.name;
  const activeUsername = user?.username || saved?.username;
  const activeFarm = user?.farmName || saved?.farmName;

  return (
    <div className="safe-top safe-bottom flex min-h-screen w-full flex-col justify-between overflow-x-hidden bg-gradient-to-b from-slate-950 via-emerald-950 to-[#f7f8f7] text-slate-900">
      {/* Compact Native App Status Strip (No Website Navbar) */}
      <header className="px-4 pb-2 pt-3">
        <div className="mx-auto flex max-w-lg items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md">
              <Sprout className="h-5 w-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-white">Smart Agri 360</span>
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                  🎉 v1.0.12
                </span>
              </div>
              <p className="text-[11px] font-medium text-emerald-200/90">
                {lang === 'hi' ? 'स्मार्ट किसान मोबाइल ऐप' : 'Smart Field Companion App'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm transition active:scale-95"
          >
            {lang === 'en' ? 'हिंदी' : 'EN'}
          </button>
        </div>
      </header>

      {/* Main Native App Launch Card */}
      <main className="animate-page-enter mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-4">
        <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-white/95 p-5 shadow-2xl backdrop-blur-xl sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              {lang === 'hi' ? 'ESP32 लाइव • नववर्ष 2027 एडिशन' : 'New Year 2027 · Live IoT'}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Cloud Ready
            </span>
          </div>

          {activeName ? (
            <div className="mt-4">
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 via-white to-sky-50/70 p-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-lg font-extrabold text-white shadow-sm">
                  {activeName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                    <UserCheck className="h-3.5 w-3.5" />
                    {user
                      ? lang === 'hi'
                        ? 'खाता सक्रिय है'
                        : 'Session Active'
                      : lang === 'hi'
                        ? 'सेव किया गया खाता'
                        : 'Saved Farmer Account'}
                  </div>
                  <h1 className="truncate text-base font-extrabold text-slate-900">
                    {activeName}
                  </h1>
                  <p className="truncate text-xs text-slate-500">
                    {activeUsername ? `@${activeUsername} · ` : ''}
                    {activeFarm || 'Smart Agri Farm'}
                  </p>
                </div>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="agri-btn-primary mt-4 w-full py-3 text-sm"
                >
                  {lang === 'hi' ? 'अपना खेत डैशबोर्ड खोलें' : 'Open My Farm Dashboard'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  {bioCap?.pluginInstalled && (saved?.biometricEnabled || bioCap?.isAvailable || bioCap?.deviceIsSecure) && (
                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={bioLoading}
                        onClick={() => void handleQuickBioLaunch('fingerprint')}
                        className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 py-3 text-xs font-bold text-emerald-800 shadow-sm transition active:scale-95 disabled:opacity-50"
                      >
                        <Fingerprint className="h-5 w-5 text-emerald-700" />
                        {lang === 'hi' ? 'फिंगरप्रिंट' : 'Fingerprint'}
                      </button>

                      <button
                        type="button"
                        disabled={bioLoading}
                        onClick={() => void handleQuickBioLaunch('face')}
                        className="flex items-center justify-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 py-3 text-xs font-bold text-sky-900 shadow-sm transition active:scale-95 disabled:opacity-50"
                      >
                        <ScanFace className="h-5 w-5 text-sky-700" />
                        {lang === 'hi' ? 'फेस लॉक' : 'Face Lock'}
                      </button>
                    </div>
                  )}

                  {bioCap?.isNative && !bioCap?.pluginInstalled && (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                      {lang === 'hi'
                        ? 'Fingerprint / Face Lock के लिए नया Android APK (v1.0.8+) इंस्टॉल करें — OTA अपडेट में native plugin नहीं आता।'
                        : 'Install the latest Android APK (v1.0.8+) to enable Fingerprint & Face Lock — OTA updates cannot add native plugins.'}
                    </div>
                  )}

                  <Link to="/login" className="agri-btn-primary mt-3 w-full py-3 text-sm">
                    {lang === 'hi' ? `${activeName} — PIN से खोलें` : `Sign In as ${activeName} (PIN)`}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}

              {bioError && (
                <div className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {bioError}
                </div>
              )}

              {!user && (
                <div className="mt-3 flex items-center justify-between text-xs font-semibold text-slate-500">
                  <Link to="/register" className="text-emerald-700 hover:underline">
                    {lang === 'hi' ? 'नया खाता बनाएं' : 'Create New Account'}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      clearSavedAccount();
                      setSaved(null);
                    }}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    {lang === 'hi' ? 'खाता बदलें' : 'Switch Account'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900">
                {lang === 'hi'
                  ? 'आपका स्मार्ट खेत, आपकी मुट्ठी में।'
                  : 'Smart Farming, Right in Your Pocket.'}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {lang === 'hi'
                  ? 'फार्मर यूज़रनेम, मोबाइल नंबर, फिंगरप्रिंट व फेस लॉक से एक सेकंड में जुड़ें — लाइव मोटर कंट्रोल, Pulse-Soak सिंचाई और AI फसल डॉक्टर।'
                  : 'One-tap access with Farmer Username, Fingerprint & Face Lock — live Pulse-Soak irrigation, tank guard, and AI Camera Crop Doctor.'}
              </p>

              <div className="mt-4 space-y-2.5">
                <Link to="/login" className="agri-btn-primary w-full py-3 text-sm">
                  {lang === 'hi' ? 'किसान लॉगिन (Username / नंबर)' : 'Farmer Sign In (Username / Phone)'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/register" className="agri-btn-secondary w-full py-2.5 text-sm">
                  {lang === 'hi' ? 'नया किसान खाता बनाएं' : 'Create Farmer Account'}
                </Link>
              </div>
            </div>
          )}

          {/* Compact Mobile App Capability Dock (2x2) */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 p-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Droplets className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-slate-800">Pulse-Soak</div>
                <div className="truncate text-[10px] text-slate-500">4s ON / 10s Gap</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 p-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Camera className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-slate-800">AI Plant Scan</div>
                <div className="truncate text-[10px] text-slate-500">Gemini Vision</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 p-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                <Waves className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-slate-800">Tank Guard</div>
                <div className="truncate text-[10px] text-slate-500">&lt;20% Safe Lock</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 p-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-slate-800">Bio + PIR Lock</div>
                <div className="truncate text-[10px] text-slate-500">Face &amp; Finger</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <ServerSwitcher />
        </div>
      </main>
    </div>
  );
};
