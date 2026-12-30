export type Language = 'en' | 'hi';

export type PlantMood = 'HAPPY' | 'THIRSTY' | 'DRINKING' | 'RAIN' | 'ALERT';

export type PumpMode =
  | 'AUTO'
  | 'AUTO_SOAK'
  | 'MANUAL'
  | 'PAUSED_RAIN'
  | 'BLOCKED_LOW_WATER'
  | 'LOCKED_TIMEOUT';

export type SensorStatus = 'OK' | 'WARN' | 'FAULT' | 'NOT_CONNECTED';

export interface TelemetrySnapshot {
  deviceId: string;
  timestamp: string;
  online: boolean;
  isSimulated: boolean;
  soilZoneA: number;
  soilZoneB: number | null;
  temperature: number;
  humidity: number;
  rainDetected: boolean;
  lightLevel: number;
  waterLevel: number;
  animalMotion: boolean;
  pumpStatus: boolean;
  pumpMode: PumpMode;
  plantMood: PlantMood;
  waterNeededMlA: number;
  waterNeededMlB: number;
  estimatedPumpSec: number;
  sensorHealth: {
    soilA: SensorStatus;
    soilB: SensorStatus;
    dht11: SensorStatus;
    rain: SensorStatus;
    ldr: SensorStatus;
    waterLevel: SensorStatus;
    pir: SensorStatus;
  };
}

export interface HistoricalPoint {
  time: string;
  soilA: number;
  soilB: number;
  temperature: number;
  humidity: number;
  waterLevel: number;
  lightLevel: number;
}

export interface ZoneCropProfile {
  zone: 'A' | 'B';
  cropNameEn: string;
  cropNameHi: string;
  sowingDate: string;
  growthStageEn: string;
  growthStageHi: string;
  minMoisture: number;
  targetMoisture: number;
  probeConnected: boolean;
}

export interface IrrigationLogEntry {
  id: string;
  startedAt: string;
  durationSec: number;
  source: 'AUTO' | 'MANUAL_WEB' | 'MANUAL_PHYSICAL';
  channel: 'Main Pump (Shared)';
  preMoistureA: number;
  postMoistureA: number | null;
  tankDropPct: number;
  verificationStatus: 'VERIFIED' | 'POSSIBLE_LEAK_OR_FAULT' | 'PENDING';
  stopReason: string;
}

export interface AlertItem {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  type: 'LOW_WATER' | 'ANIMAL_MOTION' | 'RAIN_PAUSE' | 'PUMP_TIMEOUT' | 'SENSOR_FAULT' | 'LEAK_CHECK';
  titleEn: string;
  titleHi: string;
  messageEn: string;
  messageHi: string;
  timestamp: string;
  read: boolean;
}

export interface SoilTestRecord {
  id: string;
  testedAt: string;
  source: 'Manual Soil Health Card' | 'Lab Test';
  ph: number | null;
  ec: number | null;
  soilTexture: 'Loam' | 'Clay Loam' | 'Sandy Loam' | 'Clay' | 'Sandy';
  organicCarbonPct: number | null;
  notes: string;
}

export interface CropProfileRef {
  id: string;
  nameEn: string;
  nameHi: string;
  season: 'Kharif' | 'Rabi' | 'Zaid';
  phMin: number;
  phMax: number;
  ecMax: number;
  moistureMin: number;
  moistureMax: number;
  tempMin: number;
  tempMax: number;
  humidityMin: number;
  humidityMax: number;
  textures: string[];
  referenceSource: string;
}

export interface DeviceSettingsState {
  deviceId: string;
  autoIrrigationEnabled: boolean;
  zoneAMinMoisture: number;
  zoneATargetMoisture: number;
  zoneBMinMoisture: number;
  zoneBTargetMoisture: number;
  minWaterLevelPct: number;
  maxPumpRuntimeSec: number;
  rainPauseMinutes: number;
  pirEnabled: boolean;
  pirCooldownSec: number;
  tankCapacityLiters: number;
  pumpFlowLpm: number;
  soilADryRaw: number;
  soilAWetRaw: number;
}
