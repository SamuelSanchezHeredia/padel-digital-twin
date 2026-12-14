export type ScenarioId = 'empty' | 'singles' | 'doubles';
export type LightZoneId = 'FOCO_NO' | 'FOCO_NE' | 'FOCO_SO' | 'FOCO_SE';
export type SelectionId = 'court' | 'climate' | LightZoneId;
export type DataSource = 'simulated' | 'real';
export type HvacMode = 'auto' | 'cool' | 'dry';

export interface WeatherLocation {
  name: string;
  region: string | null;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface OutdoorWeather {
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
  location: WeatherLocation;
  observedAt: string | null;
  source: DataSource;
}

export interface LightZone {
  id: LightZoneId;
  label: string;
  position: [number, number, number];
  on: boolean;
  intensity: number;
}

export interface HistoryPoint {
  time: string;
  temperature: number;
  humidity: number;
  power: number;
}

export interface SavedCourtSetup {
  version: 1;
  scenario: ScenarioId;
  lights: Array<Pick<LightZone, 'id' | 'on' | 'intensity'>>;
  autoEnergySaving: boolean;
  hvacActive: boolean;
  hvacMode: HvacMode;
  targetTempC: number;
  targetHumidityPct: number;
}

export interface CourtDigitalTwinState {
  metadata: {
    courtId: string;
    timestamp: string;
    simulationMode: boolean;
    autoEnergySaving: boolean;
    paused: boolean;
  };
  occupancy: {
    playersCount: number;
    status: 'EMPTY' | 'IN_MATCH';
    source: 'SIMULATED_PIR_CAMERA';
    emptySeconds: number;
  };
  lighting: {
    zones: LightZone[];
    nominalPowerPerLightWatts: number;
    powerWatts: number;
    source: 'SIMULATED_RELAY';
  };
  climate: {
    indoorTempC: number;
    indoorHumidityPct: number;
    outdoorWeather: OutdoorWeather;
    indoorSource: 'SIMULATED_THERMO_HYGROMETER';
    hvacActive: boolean;
    hvacMode: HvacMode;
    hvacPowerWatts: number;
    targetTempC: number;
    targetHumidityPct: number;
    glassFogLevel: number;
    energyKwh: number;
  };
  selectedElement: SelectionId;
  history: HistoryPoint[];
}

export type TwinAction =
  | { type: 'tick'; now: Date }
  | { type: 'set-scenario'; scenario: ScenarioId }
  | { type: 'toggle-light'; lightId: LightZoneId }
  | { type: 'set-light-intensity'; lightId: LightZoneId; intensity: number }
  | { type: 'toggle-hvac' }
  | { type: 'toggle-energy-saving' }
  | { type: 'select-element'; element: SelectionId }
  | { type: 'set-outdoor-weather'; weather: OutdoorWeather }
  | { type: 'set-hvac-mode'; mode: HvacMode }
  | { type: 'set-target-temperature'; temperature: number }
  | { type: 'set-target-humidity'; humidity: number }
  | { type: 'restore-setup'; setup: SavedCourtSetup; now: Date }
  | { type: 'toggle-pause' };
