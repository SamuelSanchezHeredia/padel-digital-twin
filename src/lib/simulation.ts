import type {
  CourtDigitalTwinState,
  HistoryPoint,
  LightZone,
  SavedCourtSetup,
  TwinAction,
} from '../types/twin';
import { calculateDewPointC, initialOutdoorWeather } from './climate';

const initialLights: LightZone[] = [
  { id: 'FOCO_NO', label: 'Noroeste', position: [-10.8, 4.2, -5.8], on: true, intensity: 100 },
  { id: 'FOCO_NE', label: 'Noreste', position: [10.8, 4.2, -5.8], on: true, intensity: 100 },
  { id: 'FOCO_SO', label: 'Suroeste', position: [-10.8, 4.2, 5.8], on: true, intensity: 100 },
  { id: 'FOCO_SE', label: 'Sureste', position: [10.8, 4.2, 5.8], on: true, intensity: 100 },
];

export const initialTwinState: CourtDigitalTwinState = {
  metadata: {
    courtId: 'PISTA-01-INDOOR',
    timestamp: new Date().toISOString(),
    simulationMode: true,
    autoEnergySaving: true,
    paused: false,
  },
  occupancy: {
    playersCount: 4,
    status: 'IN_MATCH',
    source: 'SIMULATED_PIR_CAMERA',
    emptySeconds: 0,
  },
  lighting: {
    zones: initialLights,
    nominalPowerPerLightWatts: 400,
    powerWatts: 1600,
    source: 'SIMULATED_RELAY',
  },
  climate: {
    indoorTempC: 22.4,
    indoorHumidityPct: 68,
    outdoorWeather: initialOutdoorWeather,
    indoorSource: 'SIMULATED_THERMO_HYGROMETER',
    hvacActive: false,
    hvacMode: 'auto',
    hvacPowerWatts: 0,
    targetTempC: 20,
    targetHumidityPct: 55,
    glassFogLevel: 0.02,
    energyKwh: 0.42,
  },
  selectedElement: 'court',
  history: [],
};

function calculatePower(zones: LightZone[], nominalWatts: number): number {
  return Math.round(
    zones.reduce((total, zone) => total + (zone.on ? nominalWatts * zone.intensity / 100 : 0), 0),
  );
}

function getHvacPowerWatts(mode: CourtDigitalTwinState['climate']['hvacMode']): number {
  if (mode === 'dry') return 900;
  return mode === 'cool' ? 1400 : 1250;
}

function applyScenario(
  state: CourtDigitalTwinState,
  playersCount: number,
  now: Date,
): CourtDigitalTwinState {
  const zones = state.lighting.zones.map((zone) =>
    state.metadata.autoEnergySaving && playersCount > 0
      ? { ...zone, on: true, intensity: 100 }
      : zone,
  );

  return {
    ...state,
    metadata: { ...state.metadata, timestamp: now.toISOString() },
    occupancy: {
      ...state.occupancy,
      playersCount,
      status: playersCount > 0 ? 'IN_MATCH' : 'EMPTY',
      emptySeconds: playersCount > 0 ? 0 : state.occupancy.emptySeconds,
    },
    lighting: {
      ...state.lighting,
      zones,
      powerWatts: calculatePower(zones, state.lighting.nominalPowerPerLightWatts),
    },
  };
}

function tick(state: CourtDigitalTwinState, now: Date): CourtDigitalTwinState {
  if (state.metadata.paused) return state;

  const isOccupied = state.occupancy.playersCount > 0;
  const emptySeconds = isOccupied ? 0 : state.occupancy.emptySeconds + 1;
  let zones = state.lighting.zones;

  if (state.metadata.autoEnergySaving) {
    if (isOccupied) {
      zones = zones.map((zone) => ({ ...zone, on: true, intensity: 100 }));
    } else if (emptySeconds >= 20) {
      zones = zones.map((zone) => ({ ...zone, on: false, intensity: 0 }));
    } else if (emptySeconds >= 10) {
      zones = zones.map((zone) => ({ ...zone, on: true, intensity: 20 }));
    }
  }

  const powerWatts = calculatePower(zones, state.lighting.nominalPowerPerLightWatts);
  const { climate } = state;
  const outdoor = climate.outdoorWeather;
  const hvac = climate.hvacActive;
  const playerHeat = state.occupancy.playersCount * 0.0032;
  const lightingHeat = powerWatts * 0.0000006;
  const outdoorHeatExchange = (outdoor.temperatureC - climate.indoorTempC) * 0.00025;
  const temperatureError = Math.max(0, climate.indoorTempC - climate.targetTempC);
  const cooling = hvac && climate.hvacMode !== 'dry'
    ? Math.min(0.07, temperatureError * (climate.hvacMode === 'cool' ? 0.035 : 0.025))
    : hvac && climate.hvacMode === 'dry'
      ? 0.004
      : 0;
  const indoorTempC = Math.max(
    12,
    Math.min(
      34,
      climate.indoorTempC + playerHeat + lightingHeat + outdoorHeatExchange - cooling,
    ),
  );
  const outdoorHumidityExchange =
    (outdoor.relativeHumidityPct - climate.indoorHumidityPct) * 0.00025;
  const humidityExcess = Math.max(0, climate.indoorHumidityPct - climate.targetHumidityPct);
  const dehumidification = hvac
    ? climate.hvacMode === 'dry'
      ? Math.min(0.24, 0.045 + humidityExcess * 0.02)
      : climate.hvacMode === 'auto'
        ? Math.min(0.16, 0.02 + humidityExcess * 0.012)
        : 0.012
    : 0;
  const indoorHumidityPct = Math.max(
    30,
    Math.min(
      95,
      climate.indoorHumidityPct +
        state.occupancy.playersCount * 0.025 +
        outdoorHumidityExchange -
        0.01 -
        dehumidification,
    ),
  );
  const temperatureDifference = Math.max(0, indoorTempC - outdoor.temperatureC);
  const windExposure = Math.min(0.15, outdoor.windSpeedKmh / 200);
  const glassSurfaceTempC = indoorTempC - temperatureDifference * (0.65 + windExposure);
  const indoorDewPointC = calculateDewPointC(indoorTempC, indoorHumidityPct);
  const condensationExcess = indoorDewPointC - glassSurfaceTempC;
  const condensationRate = Math.max(0, condensationExcess) * 0.018;
  const fogEvaporation = hvac
    ? climate.hvacMode === 'dry'
      ? 0.035
      : climate.hvacMode === 'auto'
        ? 0.025
        : 0.014
    : 0.004;
  const glassFogLevel = Math.max(
    0,
    Math.min(1, climate.glassFogLevel + condensationRate - fogEvaporation),
  );
  const hvacPowerWatts = hvac ? getHvacPowerWatts(climate.hvacMode) : 0;
  const totalPowerWatts = powerWatts + hvacPowerWatts;
  const energyKwh = climate.energyKwh + totalPowerWatts / 3_600_000;

  const point: HistoryPoint = {
    time: now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    temperature: Number(indoorTempC.toFixed(1)),
    humidity: Number(indoorHumidityPct.toFixed(1)),
    power: Number((totalPowerWatts / 1000).toFixed(2)),
  };

  return {
    ...state,
    metadata: { ...state.metadata, timestamp: now.toISOString() },
    occupancy: { ...state.occupancy, emptySeconds },
    lighting: { ...state.lighting, zones, powerWatts },
    climate: {
      ...state.climate,
      indoorTempC,
      indoorHumidityPct,
      hvacPowerWatts,
      glassFogLevel,
      energyKwh,
    },
    history: [...state.history, point].slice(-30),
  };
}

function restoreSetup(
  state: CourtDigitalTwinState,
  setup: SavedCourtSetup,
  now: Date,
): CourtDigitalTwinState {
  const playersCount = setup.scenario === 'empty' ? 0 : setup.scenario === 'singles' ? 2 : 4;
  const lightsById = new Map(setup.lights.map((light) => [light.id, light]));
  const zones = state.lighting.zones.map((zone) => ({
    ...zone,
    ...lightsById.get(zone.id),
  }));

  return {
    ...state,
    metadata: {
      ...state.metadata,
      timestamp: now.toISOString(),
      autoEnergySaving: setup.autoEnergySaving,
    },
    occupancy: {
      ...state.occupancy,
      playersCount,
      status: playersCount > 0 ? 'IN_MATCH' : 'EMPTY',
      emptySeconds: 0,
    },
    lighting: {
      ...state.lighting,
      zones,
      powerWatts: calculatePower(zones, state.lighting.nominalPowerPerLightWatts),
    },
    climate: {
      ...state.climate,
      hvacActive: setup.hvacActive,
      hvacMode: setup.hvacMode,
      hvacPowerWatts: setup.hvacActive ? getHvacPowerWatts(setup.hvacMode) : 0,
      targetTempC: setup.targetTempC,
      targetHumidityPct: setup.targetHumidityPct,
    },
  };
}

export function twinReducer(
  state: CourtDigitalTwinState,
  action: TwinAction,
): CourtDigitalTwinState {
  switch (action.type) {
    case 'tick':
      return tick(state, action.now);
    case 'set-scenario':
      return applyScenario(
        state,
        action.scenario === 'empty' ? 0 : action.scenario === 'singles' ? 2 : 4,
        new Date(),
      );
    case 'toggle-light': {
      const zones = state.lighting.zones.map((zone) =>
        zone.id === action.lightId
          ? { ...zone, on: !zone.on, intensity: zone.on ? 0 : 100 }
          : zone,
      );
      return {
        ...state,
        lighting: {
          ...state.lighting,
          zones,
          powerWatts: calculatePower(zones, state.lighting.nominalPowerPerLightWatts),
        },
      };
    }
    case 'set-light-intensity': {
      const zones = state.lighting.zones.map((zone) =>
        zone.id === action.lightId
          ? { ...zone, on: action.intensity > 0, intensity: action.intensity }
          : zone,
      );
      return {
        ...state,
        lighting: {
          ...state.lighting,
          zones,
          powerWatts: calculatePower(zones, state.lighting.nominalPowerPerLightWatts),
        },
      };
    }
    case 'toggle-hvac': {
      const hvacActive = !state.climate.hvacActive;
      return {
        ...state,
        climate: {
          ...state.climate,
          hvacActive,
          hvacPowerWatts: hvacActive ? getHvacPowerWatts(state.climate.hvacMode) : 0,
        },
      };
    }
    case 'toggle-energy-saving':
      return {
        ...state,
        metadata: { ...state.metadata, autoEnergySaving: !state.metadata.autoEnergySaving },
      };
    case 'select-element':
      return { ...state, selectedElement: action.element };
    case 'set-outdoor-weather':
      return {
        ...state,
        climate: { ...state.climate, outdoorWeather: action.weather },
      };
    case 'set-hvac-mode':
      return {
        ...state,
        climate: {
          ...state.climate,
          hvacMode: action.mode,
          hvacPowerWatts: state.climate.hvacActive ? getHvacPowerWatts(action.mode) : 0,
        },
      };
    case 'set-target-temperature':
      return {
        ...state,
        climate: {
          ...state.climate,
          targetTempC: Math.max(16, Math.min(28, action.temperature)),
        },
      };
    case 'set-target-humidity':
      return {
        ...state,
        climate: {
          ...state.climate,
          targetHumidityPct: Math.max(35, Math.min(65, action.humidity)),
        },
      };
    case 'restore-setup':
      return restoreSetup(state, action.setup, action.now);
    case 'toggle-pause':
      return { ...state, metadata: { ...state.metadata, paused: !state.metadata.paused } };
    default: {
      const exhaustiveAction: never = action;
      return exhaustiveAction;
    }
  }
}
