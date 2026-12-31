import { Capacitor } from '@capacitor/core';
import { BiometryType, NativeBiometric } from '@capgo/capacitor-native-biometric';

const BIOMETRIC_SERVER = 'com.smartagri360.app';
const SAVED_PROFILE_KEY = 'sa360_saved_account';
const APP_UNLOCKED_KEY = 'sa360_session_unlocked';

export interface SavedFarmerAccount {
  name: string;
  username?: string | null;
  phone: string;
  farmName: string;
  location: string;
  biometricEnabled: boolean;
}

export interface BiometricCapability {
  isNative: boolean;
  isAvailable: boolean;
  supportsFingerprint: boolean;
  supportsFace: boolean;
  deviceIsSecure: boolean;
  label: string;
}

export function getSavedAccount(): SavedFarmerAccount | null {
  try {
    const raw = localStorage.getItem(SAVED_PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedFarmerAccount;
  } catch {
    return null;
  }
}

export function saveAccountProfile(account: SavedFarmerAccount): void {
  try {
    localStorage.setItem(SAVED_PROFILE_KEY, JSON.stringify(account));
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedAccount(): void {
  try {
    localStorage.removeItem(SAVED_PROFILE_KEY);
  } catch {
    // Ignore
  }
  if (Capacitor.isNativePlatform()) {
    void NativeBiometric.deleteCredentials({ server: BIOMETRIC_SERVER }).catch(() => undefined);
  }
}

export function isSessionBiometricUnlocked(): boolean {
  if (!Capacitor.isNativePlatform()) return true;
  try {
    return sessionStorage.getItem(APP_UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSessionBiometricUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      sessionStorage.setItem(APP_UNLOCKED_KEY, '1');
    } else {
      sessionStorage.removeItem(APP_UNLOCKED_KEY);
    }
  } catch {
    // Ignore
  }
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  if (!Capacitor.isNativePlatform()) {
    return {
      isNative: false,
      isAvailable: false,
      supportsFingerprint: false,
      supportsFace: false,
      deviceIsSecure: false,
      label: 'Web Browser',
    };
  }
  try {
    const res = await NativeBiometric.isAvailable({
      useFallback: false,
      preferMultipleBiometryType: true,
    });
    const t = res.biometryType;
    const isMulti = t === BiometryType.MULTIPLE;
    const supportsFingerprint =
      res.isAvailable &&
      (isMulti || t === BiometryType.FINGERPRINT || t === BiometryType.TOUCH_ID || res.strongBiometryIsAvailable);
    const supportsFace =
      res.isAvailable &&
      (isMulti || t === BiometryType.FACE_AUTHENTICATION || t === BiometryType.FACE_ID);

    let label = 'Device Lock';
    if (supportsFingerprint && supportsFace) label = 'Fingerprint & Face Lock';
    else if (supportsFace) label = 'Face Unlock';
    else if (supportsFingerprint) label = 'Fingerprint Lock';

    return {
      isNative: true,
      isAvailable: res.isAvailable,
      supportsFingerprint,
      supportsFace,
      deviceIsSecure: res.deviceIsSecure,
      label,
    };
  } catch {
    return {
      isNative: true,
      isAvailable: false,
      supportsFingerprint: false,
      supportsFace: false,
      deviceIsSecure: false,
      label: 'Unavailable',
    };
  }
}

export async function persistCredentialsForBiometric(
  identifier: string,
  password: string,
  account: Omit<SavedFarmerAccount, 'biometricEnabled'>
): Promise<boolean> {
  let biometricReady = false;
  if (Capacitor.isNativePlatform()) {
    try {
      const cap = await getBiometricCapability();
      if (cap.isAvailable || cap.deviceIsSecure) {
        await NativeBiometric.setCredentials({
          server: BIOMETRIC_SERVER,
          username: identifier,
          password,
        });
        biometricReady = true;
      }
    } catch {
      biometricReady = false;
    }
  }
  saveAccountProfile({ ...account, biometricEnabled: biometricReady });
  return biometricReady;
}

export async function verifyBiometricIdentity(
  mode: 'fingerprint' | 'face' | 'auto' = 'auto',
  subtitle = 'Verify your Fingerprint or Face Lock to open Smart Agri 360'
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Biometric lock works on the Android App.');
  }

  const allowedTypes: BiometryType[] =
    mode === 'fingerprint'
      ? [BiometryType.FINGERPRINT]
      : mode === 'face'
        ? [BiometryType.FACE_AUTHENTICATION]
        : [BiometryType.FINGERPRINT, BiometryType.FACE_AUTHENTICATION];

  try {
    await NativeBiometric.verifyIdentity({
      reason: 'Unlock Smart Agri 360',
      title:
        mode === 'face'
          ? 'Smart Agri 360 Face Unlock'
          : mode === 'fingerprint'
            ? 'Smart Agri 360 Fingerprint Lock'
            : 'Smart Agri 360 Biometric Lock',
      subtitle,
      negativeButtonText: 'Use PIN Instead',
      useFallback: mode === 'auto',
      allowedBiometryTypes: allowedTypes,
      maxAttempts: 4,
    });
  } catch (err) {
    // On some Android phones Face/Fingerprint are grouped under general biometric prompt;
    // retry once with unified biometric prompt + device credential fallback.
    if (mode !== 'auto') {
      await NativeBiometric.verifyIdentity({
        reason: 'Unlock Smart Agri 360',
        title: 'Biometric Unlock',
        subtitle,
        negativeButtonText: 'Use PIN Instead',
        useFallback: true,
        maxAttempts: 4,
      });
      return;
    }
    throw err;
  }
}

export async function unlockSavedCredentialsWithBiometrics(
  mode: 'fingerprint' | 'face' | 'auto' = 'auto'
): Promise<{ username: string; password: string }> {
  await verifyBiometricIdentity(mode, 'Confirm Fingerprint or Face Lock to sign in');
  const creds = await NativeBiometric.getCredentials({ server: BIOMETRIC_SERVER });
  if (!creds?.username || !creds?.password) {
    throw new Error('No saved biometric credentials yet. Sign in once with PIN.');
  }
  return creds;
}
