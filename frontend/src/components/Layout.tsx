import React, { useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  CalendarClock,
  Camera,
  CloudSun,
  Droplets,
  FlaskConical,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  Leaf,
  LogOut,
  Plus,
  Power,
  QrCode,
  Search,
  Settings,
  ShieldAlert,
  Sprout,
  Stethoscope,
  User,
  Waves,
  X,
} from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { getT } from '../i18n/translations';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, setLang, wsConnected, telemetry, alerts, user, logoutFarmer } = useAgri();
  const t = getT(lang);
  const [appSheetOpen, setAppSheetOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const unreadCount = useMemo(() => alerts.filter((a) => !a.read).length, [alerts]);

  const navItems = useMemo(
    () => [
      { to: '/dashboard', label: lang === 'en' ? 'Overview' : t.nav.dashboard, icon: LayoutDashboard },
      { to: '/soil', label: t.nav.soil, icon: Sprout },
      { to: '/weather', label: t.nav.weather, icon: CloudSun },
      { to: '/water', label: t.nav.water, icon: Waves },
      { to: '/irrigation', label: t.nav.irrigation, icon: Power },
      { to: '/security', label: t.nav.security, icon: ShieldAlert },
      { to: '/soil-testing', label: t.nav.soilTesting, icon: FlaskConical },
      { to: '/crops', label: t.nav.crops, icon: Leaf },
      { to: '/crop-health', label: t.nav.cropHealth, icon: Stethoscope },
      { to: '/analytics', label: t.nav.analytics, icon: Activity },
      { to: '/alerts', label: t.nav.alerts, icon: Bell, badge: unreadCount },
      { to: '/pairing', label: t.nav.pairing, icon: QrCode },
      { to: '/settings', label: t.nav.settings, icon: Settings },
      { to: '/help', label: t.nav.help, icon: HelpCircle },
    ],
    [lang, t, unreadCount]
  );

  const activeNav = useMemo(
    () => navItems.find((n) => location.pathname.startsWith(n.to)) || navItems[0],
    [navItems, location.pathname]
  );
  const filteredQuick = useMemo(
    () => navItems.filter((n) => n.label.toLowerCase().includes(query.trim().toLowerCase())),
    [navItems, query]
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#f7f8f7] text-slate-900 lg:flex">
      {/* Desktop / Large Tablet Slim Icon Rail */}
      <aside className="sticky top-0 z-30 hidden h-screen w-16 shrink-0 flex-col items-center justify-between border-r border-slate-200/80 bg-white py-3.5 lg:flex">
        <div className="flex flex-col items-center gap-2">
          <Link
            to="/"
            title={t.brand}
            className="mb-1 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm transition hover:bg-emerald-800"
          >
            <Droplets className="h-5 w-5" />
          </Link>

          <button
            onClick={() => setQuickOpen(true)}
            title="Quick jump"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <Search className="h-4 w-4" />
          </button>

          <div className="my-1 h-px w-6 bg-slate-200" />

          <nav className="flex max-h-[calc(100vh-220px)] flex-col items-center gap-1 overflow-y-auto px-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px]" />
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                  ) : null}
                  <span className="pointer-events-none fixed left-[70px] z-50 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white shadow-lg group-hover:block">
                    {item.label}
                  </span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2 pt-2">
          <Link
            to="/pairing"
            title={t.nav.pairing}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-white shadow-sm transition hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
          </Link>

          <button
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            title="Switch Language"
            className="flex h-8 w-9 items-center justify-center rounded-lg border border-slate-200 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            {lang === 'en' ? 'HI' : 'EN'}
          </button>

          {user && (
            <button
              onClick={() => {
                logoutFarmer();
                navigate('/login');
              }}
              title={t.nav.logout}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Native Android / Mobile Bottom Sheet App Launcher Drawer */}
      {appSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-sm lg:hidden"
          onClick={() => setAppSheetOpen(false)}
        >
          <div
            className="safe-bottom animate-sheet-up w-full max-w-lg rounded-t-3xl border-t border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300" />

            <div className="flex items-center justify-between pb-3">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {user ? user.name : t.brand}
                </div>
                <div className="text-[11px] text-slate-500">
                  {user ? `${user.farmName} · ${user.location}` : 'Smart Agri 360 App Modules'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  {lang === 'en' ? 'हिंदी' : 'EN'}
                </button>
                <button
                  onClick={() => setAppSheetOpen(false)}
                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid max-h-[56vh] grid-cols-3 gap-2.5 overflow-y-auto py-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname.startsWith(item.to);
                return (
                  <button
                    key={item.to}
                    onClick={() => {
                      navigate(item.to);
                      setAppSheetOpen(false);
                    }}
                    className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition active:scale-95 ${
                      active
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="line-clamp-1 text-[11px] font-semibold">{item.label}</span>
                    {item.badge && item.badge > 0 ? (
                      <span className="absolute right-2 top-2 rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {user && (
              <button
                onClick={() => {
                  setAppSheetOpen(false);
                  logoutFarmer();
                  navigate('/login');
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t.nav.logout}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Search Modal */}
      {quickOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/30 p-4 pt-20 backdrop-blur-sm"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="animate-modal-pop w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to page (soil, pump, alerts, crops)..."
                className="w-full text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
              <button
                onClick={() => setQuickOpen(false)}
                className="rounded-md px-1.5 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {filteredQuick.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    onClick={() => {
                      navigate(item.to);
                      setQuickOpen(false);
                      setQuery('');
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    <Icon className="h-4 w-4 text-slate-400" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Responsive Top App / Desktop Header */}
        <header className="glass-header safe-top sticky top-0 z-20">
          <div className="flex h-14 items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                to="/dashboard"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white lg:hidden"
              >
                <Sprout className="h-4 w-4" />
              </Link>
              <span className="truncate rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                {activeNav.label}
              </span>
              <span className="hidden truncate text-xs font-medium text-slate-400 sm:inline">
                {user ? `${user.farmName} · ${user.location}` : t.brand}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {/* Live Hardware Status Dot */}
              <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                <span
                  className={`h-2 w-2 rounded-full ${
                    telemetry.online
                      ? 'animate-pulse bg-emerald-500'
                      : wsConnected
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                  }`}
                />
                <span className="hidden sm:inline">
                  {telemetry.online
                    ? `ESP32 Live (${telemetry.deviceId})`
                    : wsConnected
                      ? 'Waiting ESP32'
                      : 'Offline'}
                </span>
                <span className="sm:hidden">
                  {telemetry.online ? 'LIVE' : 'OFFLINE'}
                </span>
              </div>

              <button
                onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
                className="flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-600 lg:hidden"
              >
                {lang === 'en' ? 'HI' : 'EN'}
              </button>

              <Link
                to="/irrigation"
                title={t.nav.irrigation}
                className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 sm:flex"
              >
                <CalendarClock className="h-4 w-4" />
              </Link>

              <Link
                to="/alerts"
                title={t.nav.alerts}
                className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </Link>

              <Link
                to="/settings"
                title={user ? user.name : 'Settings'}
                className="hidden h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-700 transition hover:border-emerald-300 sm:flex"
              >
                <User className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </header>

        {/* Smooth animated route container */}
        <main className="min-w-0 flex-1 px-3.5 pb-24 pt-4 sm:px-6 lg:p-8">
          <div key={location.pathname} className="animate-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Native Android / Mobile Bottom Tab Bar with Center Camera FAB */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2 py-1.5">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${
                isActive ? 'text-emerald-700' : 'text-slate-500'
              }`
            }
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>{lang === 'hi' ? 'होम' : 'Home'}</span>
          </NavLink>

          <NavLink
            to="/soil"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${
                isActive ? 'text-emerald-700' : 'text-slate-500'
              }`
            }
          >
            <Sprout className="h-5 w-5" />
            <span>{lang === 'hi' ? 'खेत' : 'Soil'}</span>
          </NavLink>

          {/* Elevated Native Camera Scan Button */}
          <div className="flex justify-center">
            <Link
              to="/crop-health"
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#f7f8f7] bg-emerald-700 text-white shadow-lg transition active:scale-95"
              title="Camera Plant Scan"
            >
              <Camera className="h-6 w-6" />
            </Link>
          </div>

          <NavLink
            to="/irrigation"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${
                isActive ? 'text-emerald-700' : 'text-slate-500'
              }`
            }
          >
            <Power className="h-5 w-5" />
            <span>{lang === 'hi' ? 'मोटर' : 'Pump'}</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setAppSheetOpen(true)}
            className={`relative flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${
              appSheetOpen ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span>{lang === 'hi' ? 'मेनू' : 'More'}</span>
            {unreadCount > 0 && (
              <span className="absolute right-4 top-0.5 h-2 w-2 rounded-full bg-rose-500" />
            )}
          </button>
        </div>
      </nav>
    </div>
  );
};
