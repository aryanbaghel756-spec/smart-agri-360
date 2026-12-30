import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, Phone, Server, ShieldCheck, Sprout } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { getApiBaseUrl, setApiBaseUrl } from '../services/api';

export const LoginPage: React.FC = () => {
  const { lang, loginFarmer, requestEmailOtp, loginWithEmailOtp } = useAgri();
  const navigate = useNavigate();

  // Primary 1-step Phone + PIN/Password for effortless farmer access; optional Email OTP tab
  const [mode, setMode] = useState<'quick' | 'email_otp'>('quick');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const [resolvedEmail, setResolvedEmail] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showServerBox, setShowServerBox] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());
  const digitRefs = useRef<(HTMLInputElement | null)[]>([]);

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
    if (!identifier.trim() || password.length < 4) {
      setError(
        lang === 'hi'
          ? 'कृपया मोबाइल नंबर और कम से कम 4-अंकों का PIN / पासवर्ड डालें'
          : 'Enter your mobile number and at least 4-digit PIN / password'
      );
      return;
    }

    setSubmitting(true);
    try {
      await loginFarmer(identifier.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f8f7] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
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
                Smart Agri 360 · Instant Access
              </p>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-slate-500 hover:text-slate-800">
            Home
          </Link>
        </div>

        {/* Simple Login Switcher */}
        <div className="mt-5 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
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
            <Phone className="h-3.5 w-3.5" />
            {lang === 'hi' ? 'नंबर + PIN लॉगिन' : 'Phone + PIN'}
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
            {lang === 'hi' ? 'Email OTP लॉगिन' : 'Email OTP'}
          </button>
        </div>

        {mode === 'quick' ? (
          <form onSubmit={handleQuickLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'मोबाइल नंबर (या ईमेल)' : 'Mobile Number (or Email)'}
              </label>
              <input
                type="text"
                placeholder="9876543210"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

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
                  ? 'एक क्लिक में लॉगिन करें'
                  : 'Sign In to Dashboard'}
            </button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={handleSendEmailOtp} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'पंजीकृत ईमेल पता' : 'Registered Email Address'}
              </label>
              <input
                type="email"
                placeholder="name@gmail.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none"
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
            {lang === 'hi' ? 'सिर्फ नंबर से तुरंत रजिस्टर करें' : 'Quick Register (Phone + PIN)'}
          </Link>
        </p>

        {/* Mobile App LAN Server Config */}
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => setShowServerBox((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-600"
          >
            <Server className="h-3 w-3" />
            Server: {serverUrl.replace(/^https?:\/\//, '').replace('/api/v1', '')}
          </button>

          {showServerBox && (
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="http://192.168.1.35:8000/api/v1"
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  setApiBaseUrl(serverUrl);
                  setShowServerBox(false);
                }}
                className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                Save
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
