import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Fingerprint, KeyRound, ScanFace, ShieldCheck, Sprout } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAgri } from '../context/AgriContext';
import {
  BiometricCapability,
  getBiometricCapability,
  getSavedAccount,
  isSessionBiometricUnlocked,
  markSessionBiometricUnlocked,
  verifyBiometricIdentity,
} from '../services/biometricAuth';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authLoading, logoutFarmer, lang } = useAgri();
  const location = useLocation();
  const saved = getSavedAccount();
  const needsBiometricGate =
    Capacitor.isNativePlatform() &&
    Boolean(saved?.biometricEnabled) &&
    !isSessionBiometricUnlocked();

  const [unlocked, setUnlocked] = useState(!needsBiometricGate);
  const [cap, setCap] = useState<BiometricCapability | null>(null);
  const [unlockError, setUnlockError] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!user || unlocked) return;
    let active = true;
    void getBiometricCapability().then((c) => {
      if (!active) return;
      setCap(c);
      if (!c.isAvailable && !c.deviceIsSecure) {
        markSessionBiometricUnlocked(true);
        setUnlocked(true);
        return;
      }
      // Auto-trigger biometric prompt seamlessly when already signed in
      void handleBiometric('auto');
    });
    return () => {
      active = false;
    };
  }, [user, unlocked]);

  const handleBiometric = async (mode: 'fingerprint' | 'face' | 'auto') => {
    setUnlockError('');
    setVerifying(true);
    try {
      await verifyBiometricIdentity(
        mode,
        lang === 'hi'
          ? 'फिंगरप्रिंट या फेस लॉक से डैशबोर्ड खोलें'
          : 'Confirm Fingerprint or Face Lock to enter Smart Agri 360'
      );
      markSessionBiometricUnlocked(true);
      setUnlocked(true);
    } catch (err) {
      setUnlockError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
            ? 'बायोमेट्रिक अनलॉक रद्द हुआ — नीचे PIN से लॉगिन चुनें।'
            : 'Biometric check cancelled. Tap again or switch to PIN.'
      );
    } finally {
      setVerifying(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f8f7] text-sm font-bold text-emerald-800">
        Verifying farmer session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!unlocked) {
    return (
      <div className="safe-top safe-bottom flex min-h-screen items-center justify-center bg-gradient-to-b from-emerald-900 via-emerald-800 to-slate-900 px-4">
        <div className="animate-modal-pop w-full max-w-sm rounded-3xl border border-white/15 bg-white p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-md">
            <Sprout className="h-7 w-7" />
          </div>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            {lang === 'hi' ? 'सुरक्षित किसान लॉक' : 'Saved Farmer Lock'}
          </span>
          <h2 className="mt-2 text-lg font-bold text-slate-900">{user.name}</h2>
          <p className="text-xs font-medium text-slate-500">
            {user.username ? `@${user.username} · ` : ''}
            {user.farmName}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={verifying}
              onClick={() => void handleBiometric('fingerprint')}
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs font-bold text-emerald-800 transition active:scale-95 disabled:opacity-50"
            >
              <Fingerprint className="h-7 w-7 text-emerald-700" />
              <span>{lang === 'hi' ? 'फिंगरप्रिंट लॉक' : 'Fingerprint'}</span>
            </button>

            <button
              type="button"
              disabled={verifying}
              onClick={() => void handleBiometric('face')}
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs font-bold text-sky-900 transition active:scale-95 disabled:opacity-50"
            >
              <ScanFace className="h-7 w-7 text-sky-700" />
              <span>{lang === 'hi' ? 'फेस अनलॉक' : 'Face Lock'}</span>
            </button>
          </div>

          {cap && (
            <p className="mt-2.5 text-[11px] font-medium text-slate-400">
              Device Sensor: {cap.label}
            </p>
          )}

          {unlockError && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {unlockError}
            </div>
          )}

          <button
            type="button"
            onClick={() => logoutFarmer()}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {lang === 'hi' ? 'लॉगआउट करें / PIN से खोलें' : 'Sign Out / Unlock with PIN'}
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
