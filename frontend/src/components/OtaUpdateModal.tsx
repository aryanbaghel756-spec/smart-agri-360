import React, { useEffect, useState } from 'react';
import { DownloadCloud, Sparkles, Sprout, X } from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import {
  AvailableOtaUpdate,
  downloadAndApplyOtaUpdate,
  subscribeOtaPrompt,
} from '../services/otaUpdater';

export const OtaUpdateModal: React.FC = () => {
  const { lang } = useAgri();
  const [update, setUpdate] = useState<AvailableOtaUpdate | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    return subscribeOtaPrompt((info) => {
      setError('');
      setProgress(0);
      setDownloading(false);
      setUpdate(info);
    });
  }, []);

  if (!update) return null;

  const handleInstall = async () => {
    setError('');
    setDownloading(true);
    setProgress(5);
    try {
      await downloadAndApplyOtaUpdate(update, (pct) => setProgress(pct));
    } catch (err) {
      setDownloading(false);
      setError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
            ? 'अपडेट डाउनलोड नहीं हो सका। इंटरनेट जांचें।'
            : 'Failed to download update. Check connection.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 backdrop-blur-sm sm:items-center">
      <div className="safe-bottom animate-modal-pop w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm">
              <Sprout className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                <Sparkles className="h-3 w-3" />
                {lang === 'hi' ? 'नया ऐप अपडेट' : 'Update Available'}
              </span>
              <h2 className="mt-1 text-base font-bold text-slate-900">Smart Agri 360</h2>
              <p className="text-xs font-medium text-slate-500">
                v{update.currentVersion} →{' '}
                <span className="font-bold text-emerald-700">v{update.latestVersion}</span>
              </p>
            </div>
          </div>

          {!downloading && (
            <button
              type="button"
              onClick={() => setUpdate(null)}
              aria-label="Dismiss update"
              className="rounded-full bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            {lang === 'hi' ? 'इस अपडेट में नया क्या है' : "What's New"}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">{update.notes}</p>
        </div>

        {downloading && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>
                {progress >= 100
                  ? lang === 'hi'
                    ? 'इंस्टॉल और रीस्टार्ट हो रहा है...'
                    : 'Installing & restarting...'
                  : lang === 'hi'
                    ? 'अपडेट डाउनलोड हो रहा है...'
                    : 'Downloading update...'}
              </span>
              <span className="font-bold text-emerald-700">{progress}%</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                style={{ width: `${Math.max(6, progress)}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-5 flex gap-2.5">
          {!downloading && (
            <button
              type="button"
              onClick={() => setUpdate(null)}
              className="agri-btn-secondary flex-1"
            >
              {lang === 'hi' ? 'बाद में' : 'Later'}
            </button>
          )}
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleInstall()}
            className="agri-btn-primary flex-1"
          >
            <DownloadCloud className="h-4 w-4" />
            {downloading
              ? lang === 'hi'
                ? 'अपडेट हो रहा है...'
                : 'Updating...'
              : lang === 'hi'
                ? 'अभी अपडेट करें'
                : 'Update Now'}
          </button>
        </div>
      </div>
    </div>
  );
};
