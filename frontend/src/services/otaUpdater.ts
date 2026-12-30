import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { CLOUD_API_BASE_URL, getApiBaseUrl } from './api';

export const NATIVE_BASE_VERSION = '1.0.3';

interface OtaManifestResponse {
  latest_version: string;
  current_version: string;
  update_available: boolean;
  bundle_path: string;
  sha256: string;
  notes: string;
}

export async function getRunningAppVersion(): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    return NATIVE_BASE_VERSION;
  }
  try {
    const info = await CapacitorUpdater.current();
    const ver = info.bundle?.version;
    if (!ver || ver === 'builtin') {
      return NATIVE_BASE_VERSION;
    }
    return ver;
  } catch {
    return NATIVE_BASE_VERSION;
  }
}

async function fetchManifestFromBase(
  apiBase: string,
  currentVersion: string
): Promise<{ origin: string; manifest: OtaManifestResponse } | null> {
  try {
    const cleanBase = apiBase.replace(/\/+$/, '');
    const res = await fetch(
      `${cleanBase}/app/ota/manifest?current_version=${encodeURIComponent(currentVersion)}`
    );
    if (!res.ok) return null;
    const manifest = (await res.json()) as OtaManifestResponse;
    return { origin: cleanBase.replace(/\/api\/v1$/, ''), manifest };
  } catch {
    return null;
  }
}

export async function checkAndApplyOtaUpdate(silent = true): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    return 'Web version updates automatically on refresh.';
  }
  try {
    const currentVersion = await getRunningAppVersion();
    const primaryBase = getApiBaseUrl();

    // Check active server first, then fallback to Cloud Render OTA if LAN is unreachable
    let found = await fetchManifestFromBase(primaryBase, currentVersion);
    if ((!found || !found.manifest.update_available) && primaryBase !== CLOUD_API_BASE_URL) {
      const cloudFound = await fetchManifestFromBase(CLOUD_API_BASE_URL, currentVersion);
      if (cloudFound && (!found || cloudFound.manifest.update_available)) {
        found = cloudFound;
      }
    }

    if (!found) {
      throw new Error('OTA server unreachable');
    }

    if (!found.manifest.update_available) {
      return `Up to date (v${currentVersion})`;
    }

    const bundleUrl = `${found.origin}${found.manifest.bundle_path}?v=${encodeURIComponent(found.manifest.latest_version)}`;

    const downloaded = await CapacitorUpdater.download({
      url: bundleUrl,
      version: found.manifest.latest_version,
    });

    await CapacitorUpdater.set({ id: downloaded.id });
    return `Updated to v${found.manifest.latest_version}`;
  } catch (err) {
    if (!silent) {
      throw err;
    }
    return '';
  }
}

export function initOtaUpdater(): void {
  if (!Capacitor.isNativePlatform()) return;

  CapacitorUpdater.notifyAppReady().catch(() => undefined);
  window.setTimeout(() => {
    void checkAndApplyOtaUpdate(true);
  }, 3500);
}
