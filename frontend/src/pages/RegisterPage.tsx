import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Sprout } from 'lucide-react';
import { ServerSwitcher } from '../components/ServerSwitcher';
import { useAgri } from '../context/AgriContext';

export const RegisterPage: React.FC = () => {
  const { lang, registerFarmer } = useAgri();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [farmName, setFarmName] = useState('');
  const [location, setLocation] = useState('');
  const [email, setEmail] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || phone.replace(/\D/g, '').length < 10 || !farmName.trim()) {
      setError(
        lang === 'hi'
          ? 'कृपया नाम, सही 10-अंक मोबाइल नंबर और खेत का नाम भरें'
          : 'Please enter full name, valid 10-digit mobile number, and farm name'
      );
      return;
    }
    if (password.length < 4) {
      setError(
        lang === 'hi'
          ? 'कम से कम 4-अंकों का PIN या पासवर्ड डालें'
          : 'Please set at least a 4-digit PIN or password'
      );
      return;
    }

    setSubmitting(true);
    try {
      await registerFarmer({
        name: name.trim(),
        username: username.trim() || undefined,
        phone: phone.trim(),
        email: email.trim() || undefined,
        password,
        farmName: farmName.trim(),
        location: location.trim() || 'India',
      });
      navigate('/pairing');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="safe-top safe-bottom flex min-h-screen items-center justify-center bg-[#f7f8f7] px-4 py-6 sm:py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {lang === 'hi' ? 'आसान किसान पंजीकरण' : 'Quick Farmer Registration'}
              </h1>
              <p className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                1-Step Mobile Signup (No Email Needed)
              </p>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-slate-500 hover:text-slate-800">
            Home
          </Link>
        </div>

        <form onSubmit={handleRegister} className="mt-5 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'hi' ? 'पूरा नाम' : 'Full Name'}
            </label>
            <input
              type="text"
              placeholder={lang === 'hi' ? 'जैसे: रमेश कुमार' : 'e.g. Aryan Baghel'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'hi' ? 'किसान यूज़रनेम (लॉगिन के लिए)' : 'Farmer Username (Easy Sign-In)'}
            </label>
            <input
              type="text"
              placeholder="e.g. aryan_kisan"
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s+/g, '_').toLowerCase())}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'hi' ? 'मोबाइल नंबर (10 अंक)' : 'Mobile Number (10 digits)'}
            </label>
            <input
              type="tel"
              placeholder="9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'hi' ? '4+ अंक PIN या पासवर्ड बनाएं' : 'Create 4+ Digit PIN / Password'}
            </label>
            <input
              type="password"
              placeholder="••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'खेत का नाम' : 'Farm Name'}
              </label>
              <input
                type="text"
                placeholder="Plot A"
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'जिला / राज्य' : 'District, State'}
              </label>
              <input
                type="text"
                placeholder="Lucknow, UP"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500">
              {lang === 'hi' ? 'ईमेल (वैकल्पिक — जरूरी नहीं)' : 'Email (Optional)'}
            </label>
            <input
              type="email"
              placeholder="name@gmail.com (optional)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm font-medium focus:border-emerald-600 focus:bg-white focus:outline-none"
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
                ? 'खाता बन रहा है...'
                : 'Creating Account...'
              : lang === 'hi'
                ? 'खाता बनाएं और डैशबोर्ड खोलें'
                : 'Create Account & Start'}
          </button>
        </form>

        <p className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          {lang === 'hi' ? 'पहले से खाता है?' : 'Already registered?'}{' '}
          <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
            {lang === 'hi' ? 'नंबर से लॉगिन करें' : 'Sign In'}
          </Link>
        </p>

        <div className="mt-4">
          <ServerSwitcher compact />
        </div>
      </div>
    </div>
  );
};
