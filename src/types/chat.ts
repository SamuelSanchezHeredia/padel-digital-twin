import type { DataSource, HvacMode, LightZoneId } from './twin';

export type ChatWeatherStatus = 'loading' | 'ready' | 'refreshing' | 'stale' | 'error';

export interface CourtChatContext {
  timestamp: string;
  court: {
    id: string;
    lengthMeters: number;
    widthMeters: number;
  };
  occupancy: {
    playersCount: number;
    status: 'EMPTY' | 'IN_MATCH';
    source: 'SIMULATED_PIR_CAMERA';
  };
  lighting: {
    powerWatts: number;
    source: 'SIMULATED_RELAY';
    zones: Array<{
      id: LightZoneId;
      label: string;
      on: boolean;
      intensityPct: number;
      powerWatts: number;
    }>;
  };
  hvac: {
    active: boolean;
    mode: HvacMode;
    powerWatts: number;
    targetTempC: number;
    targetHumidityPct: number;
  };
  indoorTelemetry: {
    temperatureC: number;
    humidityPct: number;
    glassFogPct: number;
    energyKwh: number;
    source: 'SIMULATED';
  };
  outdoorWeather: {
    temperatureC: number;
    relativeHumidityPct: number;
    apparentTemperatureC: number;
    dewPointC: number;
    precipitationMm: number;
    windSpeedKmh: number;
    windDirectionDeg: number;
    cloudCoverPct: number;
    pressureHpa: number;
    weatherCode: number;
    location: string;
    observedAt: string | null;
    source: DataSource;
    refreshStatus: ChatWeatherStatus;
  };
  totalPowerWatts: number;
}
