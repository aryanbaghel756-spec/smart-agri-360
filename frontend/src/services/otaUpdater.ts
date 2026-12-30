import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { apiRequest, getApiBaseUrl } from './api';

export const NATIVE_BASE_VERSION = '1.0.0';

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

export async function checkAndApplyOtaUpdate(silent = true): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    return 'Web version updates automatically on refresh.';
  }
  try {
    const currentVersion = await getRunningAppVersion();
    const manifest = await apiRequest<OtaManifestResponse>(
      `/app/ota/manifest?current_version=${encodeURIComponent(currentVersion)}`
    );

    if (!manifest.update_available) {
      return `Up to date (v${currentVersion})`;
    }

    const baseOrigin = getApiBaseUrl().replace(/\/api\/v1$/, '');
    const bundleUrl = `${baseOrigin}${manifest.bundle_path}?v=${encodeURIComponent(manifest.latest_version)}`;

    const downloaded = await CapacitorUpdater.download({
      url: bundleUrl,
      version: manifest.latest_version,
    });

    await CapacitorUpdater.set({ id: downloaded.id });
    return `Updated to v${manifest.latest_version}`;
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
