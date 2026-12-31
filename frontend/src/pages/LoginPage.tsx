import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Fingerprint,
  KeyRound,
  Mail,
  ScanFace,
  ShieldCheck,
  Sprout,
  User,
  UserCheck,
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

export const LoginPage: React.FC = () => {
  const { lang, loginFarmer, requestEmailOtp, loginWithEmailOtp } = useAgri();
  const navigate = useNavigate();

  const [savedAccount, setSavedAccount] = useState<SavedFarmerAccount | null>(() => getSavedAccount());
  const [useSavedCard, setUseSavedCard] = useState<boolean>(() => Boolean(getSavedAccount()));
  const [bioCap, setBioCap] = useState<BiometricCapability | null>(null);

  const [mode, setMode] = useState<'quick' | 'email_otp'>('quick');
  const [identifier, setIdentifier] = useState(() => {
    const saved = getSavedAccount();
    return saved ? saved.username || saved.phone : '';
  });
  const [password, setPassword] = useState('');

  const [resolvedEmail, setResolvedEmail] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const digitRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    void getBiometricCapability().then(setBioCap);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleQuickLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const loginId = useSavedCard && savedAccount ? savedAccount.username || savedAccount.phone : identifier.trim();
    if (!loginId || password.length < 4) {
      setError(
        lang === 'hi'
          ? 'कृपया किसान यूज़रनेम / मोबाइल नंबर और कम से कम 4-अंकों का PIN डालें'
          : 'Enter Farmer Username / Mobile Number and at least 4-digit PIN'
      );
      return;
    }

    setSubmitting(true);
    try {
      await loginFarmer(loginId, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBiometricLogin = async (biometricMode: 'fingerprint' | 'face') => {
    setError('');
    setSubmitting(true);
    try {
      const creds = await unlockSavedCredentialsWithBiometrics(biometricMode);
      await loginFarmer(creds.username, creds.password);
      navigate('/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
            ? 'बायोमेट्रिक अनलॉक नहीं हुआ — कृपया PIN डालकर लॉगिन करें।'
            : 'Biometric unlock failed or cancelled. Please enter PIN.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendEmailOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    const targetEmail = otpSent && resolvedEmail ? resolvedEmail : identifier.trim();
    if (!targetEmail.includes('@')) {
      setError(
        lang === 'hi' ? 'कृपया सही Gmail / ईमेल पता डालें' : 'Please enter a valid email address'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestEmailOtp(targetEmail, 'login');
      setResolvedEmail(targetEmail.toLowerCase());
      setMaskedEmail(res.masked_email);
      setOtpSent(true);
      setCooldown(30);
      setOtpDigits(['', '', '', '', '', '']);
      window.setTimeout(() => digitRefs.current[0]?.focus(), 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send Email OTP');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '');
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setOtpDigits(next);
      digitRefs.current[Math.min(5, chars.length)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      digitRefs.current[idx + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      digitRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError(lang === 'hi' ? '6 अंकों का OTP पूरा डालें' : 'Enter the complete 6-digit OTP');
      return;
    }

    setSubmitting(true);
    try {
      await loginWithEmailOtp(resolvedEmail, code);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired OTP');
    } finally {
      setSubmitting(false);
    }
  };

  const showBiometrics =
    Boolean(savedAccount) &&
    Boolean(bioCap?.pluginInstalled && (bioCap?.isAvailable || bioCap?.deviceIsSecure));
  const needsNewApkForBio = Boolean(bioCap?.isNative && !bioCap?.pluginInstalled);

  return (
    <div className="safe-top safe-bottom flex min-h-screen items-center justify-center bg-[#f7f8f7] px-4 py-6 sm:py-8">
      <div className="animate-modal-pop w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {lang === 'hi' ? 'किसान सुरक्षित लॉगिन' : 'Farmer Sign In'}
              </h1>
              <p className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Username · Biometric · PIN
              </p>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-slate-500 hover:text-slate-800">
            Home
          </Link>
        </div>

        {/* Saved Farmer Account Card + Biometric Fingerprint & Face Lock */}
        {useSavedCard && savedAccount && mode === 'quick' && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-white to-sky-50/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 font-bold text-white">
                  {savedAccount.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-700">
                    <UserCheck className="h-3 w-3" />
                    {lang === 'hi' ? 'सेव किया गया खाता' : 'Saved Farmer Profile'}
                  </div>
                  <div className="truncate text-sm font-bold text-slate-900">{savedAccount.name}</div>
                  <div className="truncate text-[11px] text-slate-500">
                    {savedAccount.username ? `@${savedAccount.username} · ` : ''}
                    {savedAccount.phone}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUseSavedCard(false);
                  setIdentifier('');
                  setPassword('');
                }}
                className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-rose-600"
              >
                {lang === 'hi' ? 'बदलें' : 'Switch'}
              </button>
            </div>

            {showBiometrics && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleBiometricLogin('fingerprint')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white py-2.5 text-xs font-bold text-emerald-800 shadow-sm transition active:scale-95 disabled:opacity-50"
                >
                  <Fingerprint className="h-4 w-4 text-emerald-700" />
                  {lang === 'hi' ? 'फिंगरप्रिंट' : 'Fingerprint'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleBiometricLogin('face')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-300 bg-white py-2.5 text-xs font-bold text-sky-900 shadow-sm transition active:scale-95 disabled:opacity-50"
                >
                  <ScanFace className="h-4 w-4 text-sky-700" />
                  {lang === 'hi' ? 'फेस लॉक' : 'Face Lock'}
                </button>
              </div>
            )}

            {needsNewApkForBio && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                {lang === 'hi'
                  ? 'Fingerprint / Face Lock के लिए नया Android APK (v1.0.8+) इंस्टॉल करें — OTA अपडेट सिर्फ UI बदलता है।'
                  : 'Fingerprint & Face Lock need the latest Android APK (v1.0.8+) — OTA updates only refresh the UI.'}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                clearSavedAccount();
                setSavedAccount(null);
                setUseSavedCard(false);
                setIdentifier('');
              }}
              className="mt-2 block w-full text-right text-[10px] font-medium text-slate-400 hover:text-rose-600"
            >
              {lang === 'hi' ? 'सेव किया खाता हटाएं' : 'Forget saved account on this device'}
            </button>
          </div>
        )}

        {/* Simple Login Switcher */}
        <div className="mt-4 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('quick');
              setOtpSent(false);
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'quick' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            {lang === 'hi' ? 'यूज़रनेम + PIN' : 'Username / Phone'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('email_otp');
              setOtpSent(false);
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'email_otp' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            {lang === 'hi' ? 'Email OTP' : 'Email OTP'}
          </button>
        </div>

        {mode === 'quick' ? (
          <form onSubmit={handleQuickLogin} className="mt-4 space-y-3.5">
            {(!useSavedCard || !savedAccount) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {lang === 'hi'
                    ? 'किसान यूज़रनेम / मोबाइल नंबर'
                    : 'Farmer Username / Mobile Number'}
                </label>
                <input
                  type="text"
                  placeholder="e.g. aryan_kisan or 9876543210"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'PIN / पासवर्ड' : 'PIN / Password'}
              </label>
              <input
                type="password"
                placeholder="••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="agri-btn-primary w-full">
              <KeyRound className="h-3.5 w-3.5" />
              {submitting
                ? lang === 'hi'
                  ? 'लॉगिन हो रहा है...'
                  : 'Signing In...'
                : lang === 'hi'
                  ? 'PIN से लॉगिन करें'
                  : 'Sign In & Save Account'}
            </button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={handleSendEmailOtp} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'रजिस्टर्ड Gmail / ईमेल' : 'Registered Gmail / Email'}
              </label>
              <input
                type="email"
                placeholder="farmer@gmail.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="agri-btn-primary w-full">
              {submitting
                ? lang === 'hi'
                  ? 'OTP भेजा जा रहा है...'
                  : 'Sending OTP Email...'
                : lang === 'hi'
                  ? 'ईमेल पर OTP भेजें'
                  : 'Send 6-Digit Email OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setError('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {maskedEmail}
              </button>
              <span className="text-[11px] font-medium text-slate-400">Valid 5 min</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? '6-अंकों का OTP डालें' : 'Enter 6-Digit Email OTP'}
              </label>
              <div className="mt-2 grid grid-cols-6 gap-2">
                {otpDigits.map((d, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      digitRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={d}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 text-center text-lg font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="agri-btn-primary w-full">
              {submitting ? 'Verifying...' : 'Verify OTP & Sign In'}
            </button>

            <div className="text-center">
              <button
                type="button"
                disabled={cooldown > 0 || submitting}
                onClick={() => void handleSendEmailOtp()}
                className="text-xs font-semibold text-emerald-700 hover:underline disabled:text-slate-400 disabled:no-underline"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP Email'}
              </button>
            </div>
          </form>
        )}

        <p className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          {lang === 'hi' ? 'नया किसान खाता बनाना है?' : 'New farmer?'}{' '}
          <Link to="/register" className="font-semibold text-emerald-700 hover:underline">
            {lang === 'hi' ? 'तुरंत रजिस्टर करें' : 'Quick Register (Username + Phone)'}
          </Link>
        </p>

        <div className="mt-4">
          <ServerSwitcher compact />
        </div>
      </div>
    </div>
  );
};
