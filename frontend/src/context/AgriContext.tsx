import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_SETTINGS, INITIAL_ZONE_CROPS } from '../data/demoData';
import { apiRequest, getApiBaseUrl, getAuthToken, setAuthToken } from '../services/api';
import {
  getSavedAccount,
  markSessionBiometricUnlocked,
  persistCredentialsForBiometric,
  saveAccountProfile,
} from '../services/biometricAuth';
import {
  AlertItem,
  DeviceSettingsState,
  HistoricalPoint,
  IrrigationLogEntry,
  Language,
  SoilTestRecord,
  TelemetrySnapshot,
  ZoneCropProfile,
} from '../types/agri';

export interface FarmerUser {
  id: string;
  name: string;
  username?: string | null;
  phone: string;
  email?: string | null;
  farmId: string;
  farmName: string;
  location: string;
}

export interface OtpRequestResult {
  message: string;
  masked_email: string;
  expires_in_sec: number;
  delivery_channel: string;
}

export interface Password2FaStartResult extends OtpRequestResult {
  email: string;
}

interface RegisterPayload {
  name: string;
  username?: string;
  phone: string;
  email?: string;
  password: string;
  farmName: string;
  location: string;
}

interface RegisterWithOtpPayload extends RegisterPayload {
  email: string;
  otp: string;
}

interface AuthApiUser {
  id: string;
  full_name: string;
  username?: string | null;
  phone: string;
  email?: string | null;
  preferred_lang: Language;
  farm_id: string;
  farm_name: string;
  location: string;
}

const OFFLINE_TELEMETRY: TelemetrySnapshot = {
  deviceId: 'SA360-001',
  timestamp: new Date(0).toISOString(),
  online: false,
  isSimulated: false,
  soilZoneA: 0,
  soilZoneB: null,
  temperature: 0,
  humidity: 0,
  rainDetected: false,
  lightLevel: 0,
  waterLevel: 0,
  animalMotion: false,
  pumpStatus: false,
  pumpMode: 'AUTO',
  plantMood: 'HAPPY',
  waterNeededMlA: 0,
  waterNeededMlB: 0,
  estimatedPumpSec: 0,
  sensorHealth: {
    soilA: 'NOT_CONNECTED',
    soilB: 'NOT_CONNECTED',
    dht11: 'NOT_CONNECTED',
    rain: 'NOT_CONNECTED',
    ldr: 'NOT_CONNECTED',
    waterLevel: 'NOT_CONNECTED',
    pir: 'NOT_CONNECTED',
  },
};

interface AgriContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  user: FarmerUser | null;
  authLoading: boolean;
  loginFarmer: (phone: string, password: string) => Promise<void>;
  registerFarmer: (data: RegisterPayload) => Promise<void>;
  requestEmailOtp: (email: string, purpose: 'login' | 'register') => Promise<OtpRequestResult>;
  startPassword2FaLogin: (identifier: string, password: string) => Promise<Password2FaStartResult>;
  loginWithEmailOtp: (email: string, otp: string) => Promise<void>;
  registerWithEmailOtp: (data: RegisterWithOtpPayload) => Promise<void>;
  logoutFarmer: () => void;
  wsConnected: boolean;
  telemetry: TelemetrySnapshot;
  history: HistoricalPoint[];
  zoneCrops: ZoneCropProfile[];
  updateZoneCrop: (zone: 'A' | 'B', patch: Partial<ZoneCropProfile>) => Promise<void>;
  settings: DeviceSettingsState;
  updateSettings: (patch: Partial<DeviceSettingsState>) => Promise<void>;
  alerts: AlertItem[];
  markAlertRead: (id: string) => Promise<void>;
  irrigationLogs: IrrigationLogEntry[];
  soilTests: SoilTestRecord[];
  addSoilTest: (record: Omit<SoilTestRecord, 'id'>) => Promise<void>;
  togglePumpManual: (turnOn: boolean) => Promise<void>;
  resumeAutoMode: () => Promise<void>;
  pairedDevices: { id: string; name: string; status: 'online' | 'offline' }[];
  pairDeviceByCode: (deviceId: string, claimToken: string, name: string) => Promise<void>;
  activeDeviceId: string;
  refreshLiveData: () => Promise<void>;
}

const AgriContext = createContext<AgriContextValue | null>(null);

function toFarmerUser(u: AuthApiUser): FarmerUser {
  return {
    id: u.id,
    name: u.full_name,
    username: u.username,
    phone: u.phone,
    email: u.email,
    farmId: u.farm_id,
    farmName: u.farm_name,
    location: u.location,
  };
}

export const AgriProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Language>('en');
  const [user, setUser] = useState<FarmerUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [activeDeviceId, setActiveDeviceId] = useState<string>('SA360-001');
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(OFFLINE_TELEMETRY);
  const [history, setHistory] = useState<HistoricalPoint[]>([]);
  const [zoneCrops, setZoneCrops] = useState<ZoneCropProfile[]>(INITIAL_ZONE_CROPS);
  const [settings, setSettings] = useState<DeviceSettingsState>(INITIAL_SETTINGS);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [irrigationLogs, setIrrigationLogs] = useState<IrrigationLogEntry[]>([]);
  const [soilTests, setSoilTests] = useState<SoilTestRecord[]>([]);
  const [pairedDevices, setPairedDevices] = useState<
    { id: string; name: string; status: 'online' | 'offline' }[]
  >([]);
  const wsConnectedRef = useRef(false);
  const refreshInflightRef = useRef<Promise<void> | null>(null);
  wsConnectedRef.current = wsConnected;

  const setIfChanged = useCallback(
    <T,>(setter: React.Dispatch<React.SetStateAction<T>>, next: T) => {
      setter((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    },
    []
  );

  const loadBootstrapFromBackend = useCallback(async (u: FarmerUser) => {
    try {
      const devices = await apiRequest<{
        device_uid: string;
        name: string;
        status: string;
      }[]>(`/farms/${u.farmId}/devices`);

      if (devices.length > 0) {
        setPairedDevices(
          devices.map((d) => ({
            id: d.device_uid,
            name: d.name,
            status: d.status === 'online' ? 'online' : 'offline',
          }))
        );
        setActiveDeviceId(devices[0].device_uid);
      } else {
        setPairedDevices([]);
      }
    } catch {
      setPairedDevices([]);
    }
  }, []);

  // Verify existing JWT token on initial page load (preserves saved mobile session on transient cold-start)
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    apiRequest<AuthApiUser>('/auth/me')
      .then(async (me) => {
        const loggedUser = toFarmerUser(me);
        setUser(loggedUser);
        setLang(me.preferred_lang || 'en');
        const prevSaved = getSavedAccount();
        saveAccountProfile({
          name: loggedUser.name,
          username: loggedUser.username,
          phone: loggedUser.phone,
          farmName: loggedUser.farmName,
          location: loggedUser.location,
          biometricEnabled: prevSaved?.biometricEnabled ?? false,
        });
        await loadBootstrapFromBackend(loggedUser);
      })
      .catch(() => {
        if (!getAuthToken()) {
          setUser(null);
        }
      })
      .finally(() => setAuthLoading(false));
  }, [loadBootstrapFromBackend]);

  const refreshLiveData = useCallback(
    async (forceLatest = true) => {
      if (!user) return;
      if (refreshInflightRef.current) {
        return refreshInflightRef.current;
      }

      const task = (async () => {
        try {
          const shouldFetchLatest = forceLatest || !wsConnectedRef.current;
          const [latestRes, histRes, logsRes, alertsRes, soilRes, settingsRes, zonesRes] = await Promise.all([
            shouldFetchLatest
              ? apiRequest<TelemetrySnapshot>(`/devices/${activeDeviceId}/telemetry/latest`)
              : Promise.resolve(null),
            apiRequest<HistoricalPoint[]>(`/devices/${activeDeviceId}/telemetry/history?limit=24`),
            apiRequest<IrrigationLogEntry[]>(`/devices/${activeDeviceId}/irrigation/logs`),
            apiRequest<AlertItem[]>('/alerts'),
            apiRequest<SoilTestRecord[]>(`/farms/${user.farmId}/soil-tests`),
            apiRequest<DeviceSettingsState>(`/devices/${activeDeviceId}/settings`),
            apiRequest<ZoneCropProfile[]>(`/devices/${activeDeviceId}/zones`).catch(() => null),
          ]);

          if (latestRes) setTelemetry(latestRes);
          setIfChanged(setHistory, histRes);
          setIfChanged(setIrrigationLogs, logsRes);
          setIfChanged(setAlerts, alertsRes);
          setIfChanged(setSoilTests, soilRes);
          setIfChanged(setSettings, settingsRes);
          if (zonesRes && zonesRes.length > 0) {
            setIfChanged(setZoneCrops, zonesRes);
          }
        } catch {
          setTelemetry((prev) => ({
            ...prev,
            deviceId: activeDeviceId,
            online: false,
            isSimulated: false,
            pumpStatus: false,
          }));
        } finally {
          refreshInflightRef.current = null;
        }
      })();

      refreshInflightRef.current = task;
      return task;
    },
    [user, activeDeviceId, setIfChanged]
  );

  // Live WebSocket stream + visibility-aware 15s sync for history, logs, and alerts
  useEffect(() => {
    if (!user) return;
    void refreshLiveData(true);
    const pollId = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        void refreshLiveData(false);
      }
    }, 15000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshLiveData(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let cancelled = false;

    const connectWs = () => {
      const token = getAuthToken();
      if (!token || cancelled) return;
      const apiBase = getApiBaseUrl();
      const wsUrl =
        apiBase.replace(/^http/i, 'ws') +
        `/ws/devices/${activeDeviceId}?token=${encodeURIComponent(token)}`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => setWsConnected(true);
      ws.onmessage = (evt) => {
        try {
          const snap = JSON.parse(evt.data) as TelemetrySnapshot;
          setTelemetry(snap);
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connectWs, 3000);
        }
      };
    };

    connectWs();

    return () => {
      cancelled = true;
      setWsConnected(false);
      window.clearInterval(pollId);
      document.removeEventListener('visibilitychange', onVisibility);
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      if (ws && ws.readyState < WebSocket.CLOSING) {
        ws.close();
      }
    };
  }, [user, activeDeviceId, refreshLiveData]);

  const applyAuthenticatedSession = async (
    res: { access_token: string; user: AuthApiUser },
    credentialSecret?: { identifier: string; password: string }
  ) => {
    setAuthToken(res.access_token);
    markSessionBiometricUnlocked(true);
    const loggedUser = toFarmerUser(res.user);
    setUser(loggedUser);
    setLang(res.user.preferred_lang || 'en');
    if (credentialSecret) {
      await persistCredentialsForBiometric(credentialSecret.identifier, credentialSecret.password, {
        name: loggedUser.name,
        username: loggedUser.username,
        phone: loggedUser.phone,
        farmName: loggedUser.farmName,
        location: loggedUser.location,
      });
    } else {
      const prevSaved = getSavedAccount();
      saveAccountProfile({
        name: loggedUser.name,
        username: loggedUser.username,
        phone: loggedUser.phone,
        farmName: loggedUser.farmName,
        location: loggedUser.location,
        biometricEnabled: prevSaved?.biometricEnabled ?? false,
      });
    }
    await loadBootstrapFromBackend(loggedUser);
  };

  const requestEmailOtp = async (email: string, purpose: 'login' | 'register') => {
    return apiRequest<OtpRequestResult>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ email, purpose }),
    });
  };

  const startPassword2FaLogin = async (identifier: string, password: string) => {
    return apiRequest<Password2FaStartResult>('/auth/login-2fa/start', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
  };

  const loginWithEmailOtp = async (email: string, otp: string) => {
    const res = await apiRequest<{ access_token: string; user: AuthApiUser }>(
      '/auth/otp/verify-login',
      {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      }
    );
    await applyAuthenticatedSession(res);
  };

  const registerWithEmailOtp = async (data: RegisterWithOtpPayload) => {
    const res = await apiRequest<{ access_token: string; user: AuthApiUser }>(
      '/auth/otp/verify-register',
      {
        method: 'POST',
        body: JSON.stringify({
          full_name: data.name,
          username: data.username || null,
          phone: data.phone,
          email: data.email,
          password: data.password,
          farm_name: data.farmName,
          location: data.location,
          preferred_lang: lang,
          otp: data.otp,
        }),
      }
    );
    await applyAuthenticatedSession(res, {
      identifier: data.username?.trim() || data.phone,
      password: data.password,
    });
  };

  const loginFarmer = async (phone: string, password: string) => {
    const res = await apiRequest<{ access_token: string; user: AuthApiUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    });
    await applyAuthenticatedSession(res, { identifier: phone, password });
  };

  const registerFarmer = async (data: RegisterPayload) => {
    const res = await apiRequest<{ access_token: string; user: AuthApiUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: data.name,
        username: data.username || null,
        phone: data.phone,
        email: data.email || null,
        password: data.password,
        farm_name: data.farmName,
        location: data.location,
        preferred_lang: lang,
      }),
    });
    await applyAuthenticatedSession(res, {
      identifier: data.username?.trim() || data.phone,
      password: data.password,
    });
  };

  const logoutFarmer = () => {
    // Keep saved farmer card & biometric preference intact; require PIN/Biometric on next sign-in
    markSessionBiometricUnlocked(false);
    setAuthToken(null);
    setUser(null);
    setTelemetry(OFFLINE_TELEMETRY);
    setHistory([]);
    setAlerts([]);
    setIrrigationLogs([]);
    setSoilTests([]);
    setPairedDevices([]);
  };

  const updateZoneCrop = async (zone: 'A' | 'B', patch: Partial<ZoneCropProfile>) => {
    setZoneCrops((prev) => prev.map((z) => (z.zone === zone ? { ...z, ...patch } : z)));
    if (user) {
      await apiRequest(`/devices/${activeDeviceId}/zones/${zone}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      }).catch(() => undefined);
    }
  };

  const updateSettings = async (patch: Partial<DeviceSettingsState>) => {
    const merged = { ...settings, ...patch };
    setSettings(merged);
    if (user) {
      await apiRequest(`/devices/${activeDeviceId}/settings`, {
        method: 'PUT',
        body: JSON.stringify(merged),
      });
    }
  };

  const markAlertRead = async (id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
    if (user) {
      await apiRequest(`/alerts/${id}/read`, { method: 'PATCH' }).catch(() => undefined);
    }
  };

  const addSoilTest = async (record: Omit<SoilTestRecord, 'id'>) => {
    if (!user) return;
    const created = await apiRequest<SoilTestRecord>(`/farms/${user.farmId}/soil-tests`, {
      method: 'POST',
      body: JSON.stringify(record),
    });
    setSoilTests((prev) => [created, ...prev]);
  };

  const togglePumpManual = async (turnOn: boolean) => {
    if (!user) return;
    await apiRequest(`/devices/${activeDeviceId}/irrigation/command`, {
      method: 'POST',
      body: JSON.stringify({ action: turnOn ? 'PUMP_ON' : 'PUMP_OFF' }),
    });
    await refreshLiveData();
  };

  const resumeAutoMode = async () => {
    if (!user) return;
    await apiRequest(`/devices/${activeDeviceId}/irrigation/command`, {
      method: 'POST',
      body: JSON.stringify({ action: 'AUTO_RESUME' }),
    });
    await refreshLiveData();
  };

  const pairDeviceByCode = async (deviceId: string, claimToken: string, name: string) => {
    if (!user) return;
    await apiRequest('/devices/pair/qr', {
      method: 'POST',
      body: JSON.stringify({
        device_uid: deviceId.trim().toUpperCase(),
        claim_token: claimToken.trim(),
        farm_id: user.farmId,
        device_name: name.trim(),
      }),
    });
    await loadBootstrapFromBackend(user);
    await refreshLiveData();
  };

  const contextValue = useMemo<AgriContextValue>(
    () => ({
      lang,
      setLang,
      user,
      authLoading,
      loginFarmer,
      registerFarmer,
      requestEmailOtp,
      startPassword2FaLogin,
      loginWithEmailOtp,
      registerWithEmailOtp,
      logoutFarmer,
      wsConnected,
      telemetry,
      history,
      zoneCrops,
      updateZoneCrop,
      settings,
      updateSettings,
      alerts,
      markAlertRead,
      irrigationLogs,
      soilTests,
      addSoilTest,
      togglePumpManual,
      resumeAutoMode,
      pairedDevices,
      pairDeviceByCode,
      activeDeviceId,
      refreshLiveData,
    }),
    [
      lang,
      user,
      authLoading,
      wsConnected,
      telemetry,
      history,
      zoneCrops,
      settings,
      alerts,
      irrigationLogs,
      soilTests,
      pairedDevices,
      activeDeviceId,
      refreshLiveData,
    ]
  );

  return <AgriContext.Provider value={contextValue}>{children}</AgriContext.Provider>;
};

export function useAgri() {
  const ctx = useContext(AgriContext);
  if (!ctx) throw new Error('useAgri must be used inside AgriProvider');
  return ctx;
}
