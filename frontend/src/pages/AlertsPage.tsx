import React from 'react';
import { Bell, Check } from 'lucide-react';
import { useAgri } from '../context/AgriContext';

export const AlertsPage: React.FC = () => {
  const { lang, alerts, markAlertRead } = useAgri();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'hi' ? 'अलर्ट और सूचनाएं' : 'Alerts & Notifications'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'hi'
            ? 'कम पानी, जानवर हलचल, बारिश रोक और सिंचाई जांच अलर्ट'
            : 'Real-time safety alerts, movement events, and leak-check warnings.'}
        </p>
      </div>

      <div className="space-y-3">
        {alerts.length === 0 ? (
          <div className="agri-card text-sm text-slate-500">No alerts yet.</div>
        ) : (
          alerts.map((a) => (
            <div
              key={a.id}
              className={`agri-card flex flex-col justify-between gap-3 sm:flex-row sm:items-center ${
                a.read ? 'opacity-75' : 'border-emerald-300 bg-emerald-50/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    a.severity === 'critical'
                      ? 'bg-rose-100 text-rose-700'
                      : a.severity === 'warning'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {lang === 'hi' ? a.titleHi : a.titleEn}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {lang === 'hi' ? a.messageHi : a.messageEn}
                  </p>
                  <div className="mt-1 text-[11px] font-semibold text-slate-400">{a.timestamp}</div>
                </div>
              </div>

              {!a.read && (
                <button
                  onClick={() => markAlertRead(a.id)}
                  className="agri-btn-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
