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
  pluginInstalled: boolean;
  isAvailable: boolean;
  supportsFingerprint: boolean;
  supportsFace: boolean;
  deviceIsSecure: boolean;
  label: string;
}

function isBiometricPluginInstalled(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('NativeBiometric');
}

function isUserCancelError(err: unknown): boolean {
  const rec = err && typeof err === 'object' ? (err as { code?: unknown; message?: unknown }) : {};
  const code = String(rec.code ?? '');
  const msg = String(rec.message ?? (err instanceof Error ? err.message : '')).toLowerCase();
  return (
    code === '10' ||
    code === '13' ||
    code === '16' ||
    msg.includes('cancel') ||
    msg.includes('negative') ||
    msg.includes('dismiss')
  );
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
  if (isBiometricPluginInstalled()) {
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
      pluginInstalled: false,
      isAvailable: false,
      supportsFingerprint: false,
      supportsFace: false,
      deviceIsSecure: false,
      label: 'Web Browser',
    };
  }
  if (!isBiometricPluginInstalled()) {
    return {
      isNative: true,
      pluginInstalled: false,
      isAvailable: false,
      supportsFingerprint: false,
      supportsFace: false,
      deviceIsSecure: false,
      label: 'New APK required (v1.0.8+)',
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

    let label = res.deviceIsSecure ? 'Device Screen Lock' : 'Not enrolled in phone Settings';
    if (supportsFingerprint && supportsFace) label = 'Fingerprint & Face Lock';
    else if (supportsFace) label = 'Face Unlock';
    else if (supportsFingerprint) label = 'Fingerprint Lock';

    return {
      isNative: true,
      pluginInstalled: true,
      isAvailable: res.isAvailable,
      supportsFingerprint,
      supportsFace,
      deviceIsSecure: res.deviceIsSecure,
      label,
    };
  } catch {
    return {
      isNative: true,
      pluginInstalled: false,
      isAvailable: false,
      supportsFingerprint: false,
      supportsFace: false,
      deviceIsSecure: false,
      label: 'Unavailable on this APK',
    };
  }
}

export async function persistCredentialsForBiometric(
  identifier: string,
  password: string,
  account: Omit<SavedFarmerAccount, 'biometricEnabled'>
): Promise<boolean> {
  let biometricReady = false;
  if (isBiometricPluginInstalled()) {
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
  if (!isBiometricPluginInstalled()) {
    throw new Error(
      'Biometric plugin missing in this APK. Install the latest Smart Agri 360 APK (v1.0.8+) — OTA updates cannot add native sensors.'
    );
  }

  const baseTitle =
    mode === 'face'
      ? 'Smart Agri 360 Face Unlock'
      : mode === 'fingerprint'
        ? 'Smart Agri 360 Fingerprint Lock'
        : 'Smart Agri 360 Biometric Lock';

  // For 'auto', omit allowedBiometryTypes so Android BiometricPrompt allows
  // BOTH Fingerprint (Strong) and Face Unlock (Weak) + optional device PIN fallback.
  const options =
    mode === 'auto'
      ? {
          reason: 'Unlock Smart Agri 360',
          title: baseTitle,
          subtitle,
          negativeButtonText: 'Use PIN Instead',
          useFallback: true,
          maxAttempts: 4,
        }
      : {
          reason: 'Unlock Smart Agri 360',
          title: baseTitle,
          subtitle,
          negativeButtonText: 'Use PIN Instead',
          useFallback: false,
          allowedBiometryTypes: [
            mode === 'fingerprint' ? BiometryType.FINGERPRINT : BiometryType.FACE_AUTHENTICATION,
          ],
          maxAttempts: 4,
        };

  try {
    await NativeBiometric.verifyIdentity(options);
  } catch (err) {
    // Do NOT re-prompt when the user explicitly tapped Cancel or "Use PIN Instead".
    if (mode !== 'auto' && !isUserCancelError(err)) {
      // Fallback to unified biometric + device credential prompt for OEMs that group sensors.
      await NativeBiometric.verifyIdentity({
        reason: 'Unlock Smart Agri 360',
        title: 'Biometric Unlock',
        subtitle,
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
  if (!isBiometricPluginInstalled()) {
    throw new Error(
      'Biometric plugin missing in this APK. Please install the latest Smart Agri 360 APK (v1.0.8+).'
    );
  }
  await verifyBiometricIdentity(mode, 'Confirm Fingerprint or Face Lock to sign in');
  const creds = await NativeBiometric.getCredentials({ server: BIOMETRIC_SERVER });
  if (!creds?.username || !creds?.password) {
    throw new Error('No saved biometric credentials yet. Sign in once with PIN.');
  }
  return creds;
}
