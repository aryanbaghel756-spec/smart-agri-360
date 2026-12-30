import React, { useState } from 'react';
import { Check, Cloud, Laptop, Server } from 'lucide-react';
import {
  CLOUD_API_BASE_URL,
  getApiBaseUrl,
  LAN_API_BASE_URL,
  setApiBaseUrl,
} from '../services/api';

interface ServerSwitcherProps {
  compact?: boolean;
  onChanged?: (url: string) => void;
}

export const ServerSwitcher: React.FC<ServerSwitcherProps> = ({ compact = false, onChanged }) => {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(getApiBaseUrl());
  const [savedNotice, setSavedNotice] = useState(false);

  const isCloud = url.includes('onrender.com');
  const displayHost = url.replace(/^https?:\/\//, '').replace(/\/api\/v1$/, '');

  const applyUrl = (nextUrl: string) => {
    const cleaned = nextUrl.trim().replace(/\/+$/, '');
    if (!cleaned) return;
    setUrl(cleaned);
    setApiBaseUrl(cleaned);
    setSavedNotice(true);
    onChanged?.(cleaned);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className={compact ? 'w-full' : 'mx-auto w-full max-w-md'}>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
        >
          <Server className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
          <span className="truncate">
            {isCloud ? 'Cloud Live' : 'Custom / LAN'}: {displayHost}
          </span>
          <span className="shrink-0 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
            Change
          </span>
        </button>

        {savedNotice && (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
            <Check className="h-3.5 w-3.5" /> Saved
          </span>
        )}
      </div>

      {open && (
        <div className="mt-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-md">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Select Backend Server
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => applyUrl(CLOUD_API_BASE_URL)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                isCloud
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Cloud className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Cloud (Anywhere)</span>
            </button>

            <button
              type="button"
              onClick={() => applyUrl(LAN_API_BASE_URL)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                url === LAN_API_BASE_URL
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Laptop className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Local PC (LAN)</span>
            </button>
          </div>

          <div className="mt-2.5 flex gap-1.5">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://smart-agri-360.onrender.com/api/v1"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-[11px] text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                applyUrl(url);
                setOpen(false);
              }}
              className="shrink-0 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
