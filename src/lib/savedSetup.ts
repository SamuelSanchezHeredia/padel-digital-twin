import type {
  CourtDigitalTwinState,
  HvacMode,
  LightZoneId,
  SavedCourtSetup,
  ScenarioId,
} from '../types/twin';

const lightIds: LightZoneId[] = ['FOCO_NO', 'FOCO_NE', 'FOCO_SO', 'FOCO_SE'];

function isScenarioId(value: unknown): value is ScenarioId {
  return value === 'empty' || value === 'singles' || value === 'doubles';
}

function isHvacMode(value: unknown): value is HvacMode {
  return value === 'auto' || value === 'cool' || value === 'dry';
}

function isLightId(value: unknown): value is LightZoneId {
  return value === 'FOCO_NO' || value === 'FOCO_NE' || value === 'FOCO_SO' || value === 'FOCO_SE';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function createSavedSetup(state: CourtDigitalTwinState): SavedCourtSetup {
  const scenario =
    state.occupancy.playersCount === 0
      ? 'empty'
      : state.occupancy.playersCount === 2
        ? 'singles'
        : state.occupancy.playersCount === 4
          ? 'doubles'
          : null;

  if (!scenario) {
    throw new Error('No se puede guardar una ocupación que no sea 0, 2 o 4 jugadores.');
  }

  return {
    version: 1,
    scenario,
    lights: state.lighting.zones.map(({ id, on, intensity }) => ({ id, on, intensity })),
    autoEnergySaving: state.metadata.autoEnergySaving,
    hvacActive: state.climate.hvacActive,
    hvacMode: state.climate.hvacMode,
    targetTempC: state.climate.targetTempC,
    targetHumidityPct: state.climate.targetHumidityPct,
  };
}

export function parseSavedSetup(value: string): SavedCourtSetup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('La configuración guardada no contiene JSON válido.');
  }

  if (
    !isRecord(parsed) ||
    parsed.version !== 1 ||
    !isScenarioId(parsed.scenario) ||
    typeof parsed.autoEnergySaving !== 'boolean' ||
    typeof parsed.hvacActive !== 'boolean' ||
    !isHvacMode(parsed.hvacMode) ||
    !isFiniteNumber(parsed.targetTempC) ||
    parsed.targetTempC < 16 ||
    parsed.targetTempC > 28 ||
    !isFiniteNumber(parsed.targetHumidityPct) ||
    parsed.targetHumidityPct < 35 ||
    parsed.targetHumidityPct > 65 ||
    !Array.isArray(parsed.lights) ||
    parsed.lights.length !== lightIds.length
  ) {
    throw new Error('La configuración guardada está incompleta o no es compatible.');
  }

  const seenLightIds = new Set<string>();
  const lights = parsed.lights.map((light) => {
    if (
      !isRecord(light) ||
      !isLightId(light.id) ||
      seenLightIds.has(light.id) ||
      typeof light.on !== 'boolean' ||
      !isFiniteNumber(light.intensity) ||
      light.intensity < 0 ||
      light.intensity > 100
    ) {
      throw new Error('La configuración guardada contiene datos de focos no válidos.');
    }

    seenLightIds.add(light.id);
    return {
      id: light.id,
      on: light.on,
      intensity: light.intensity,
    };
  });

  if (seenLightIds.size !== lightIds.length) {
    throw new Error('La configuración guardada no incluye los cuatro focos.');
  }

  return {
    version: 1,
    scenario: parsed.scenario,
    lights,
    autoEnergySaving: parsed.autoEnergySaving,
    hvacActive: parsed.hvacActive,
    hvacMode: parsed.hvacMode,
    targetTempC: parsed.targetTempC,
    targetHumidityPct: parsed.targetHumidityPct,
  };
}

export function serializeSavedSetup(state: CourtDigitalTwinState): string {
  return JSON.stringify(createSavedSetup(state));
}
