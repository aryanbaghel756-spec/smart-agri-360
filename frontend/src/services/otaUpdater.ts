import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { CLOUD_API_BASE_URL, getApiBaseUrl } from './api';

export const NATIVE_BASE_VERSION = '1.0.11';

interface OtaManifestResponse {
  latest_version: string;
  current_version: string;
  update_available: boolean;
  bundle_path: string;
  sha256: string;
  notes: string;
}

export interface AvailableOtaUpdate {
  currentVersion: string;
  latestVersion: string;
  notes: string;
  bundleUrl: string;
  sha256: string;
  updateAvailable: boolean;
}

type OtaPromptListener = (update: AvailableOtaUpdate) => void;
const promptListeners = new Set<OtaPromptListener>();

export function subscribeOtaPrompt(listener: OtaPromptListener): () => void {
  promptListeners.add(listener);
  return () => {
    promptListeners.delete(listener);
  };
}

export function emitOtaPrompt(update: AvailableOtaUpdate): void {
  promptListeners.forEach((fn) => fn(update));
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

export async function checkOtaManifest(): Promise<AvailableOtaUpdate> {
  const currentVersion = await getRunningAppVersion();
  const primaryBase = getApiBaseUrl();

  let found = await fetchManifestFromBase(primaryBase, currentVersion);
  if ((!found || !found.manifest.update_available) && primaryBase !== CLOUD_API_BASE_URL) {
    const cloudFound = await fetchManifestFromBase(CLOUD_API_BASE_URL, currentVersion);
    if (cloudFound && (!found || cloudFound.manifest.update_available)) {
      found = cloudFound;
    }
  }

  if (!found) {
    throw new Error('Update server unreachable. Check internet connection.');
  }

  const { manifest, origin } = found;
  return {
    currentVersion,
    latestVersion: manifest.latest_version,
    notes: manifest.notes || 'Bug fixes and UI improvements.',
    bundleUrl: `${origin}${manifest.bundle_path}?v=${encodeURIComponent(manifest.latest_version)}${manifest.sha256 ? `&sha=${encodeURIComponent(manifest.sha256.slice(0, 8))}` : ''}`,
    sha256: manifest.sha256 || '',
    updateAvailable: manifest.update_available,
  };
}

export async function downloadAndApplyOtaUpdate(
  update: AvailableOtaUpdate,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (!update.sha256) {
    throw new Error('Server OTA manifest missing SHA-256 checksum.');
  }
  let handle: PluginListenerHandle | undefined;
  try {
    handle = await CapacitorUpdater.addListener('updaterEvent', (event) => {
      if (event.type === 'download') {
        onProgress?.(Math.max(0, Math.min(100, Math.round(event.data.percent))));
      }
    });

    onProgress?.(5);
    const downloaded = await CapacitorUpdater.download({
      url: update.bundleUrl,
      version: update.latestVersion,
      checksum: update.sha256,
    });

    onProgress?.(100);
    await handle.remove();
    handle = undefined;
    await CapacitorUpdater.set({ id: downloaded.id });
    return `Updated to v${update.latestVersion}`;
  } finally {
    if (handle) {
      await handle.remove().catch(() => undefined);
    }
  }
}

export async function checkAndApplyOtaUpdate(silent = true): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    return 'Web version updates automatically on refresh.';
  }
  try {
    const info = await checkOtaManifest();
    if (!info.updateAvailable) {
      return `Up to date (v${info.currentVersion})`;
    }
    emitOtaPrompt(info);
    return `Update v${info.latestVersion} ready — tap Update Now.`;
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
    void checkOtaManifest()
      .then((info) => {
        if (info.updateAvailable) {
          emitOtaPrompt(info);
        }
      })
      .catch(() => undefined);
  }, 2500);
}
