import { describe, expect, it } from 'vitest';
import { initialTwinState, twinReducer } from './simulation';
import { parseSavedSetup, serializeSavedSetup } from './savedSetup';

describe('saved court setup', () => {
  it('round-trips an occupancy, light, and HVAC configuration', () => {
    const configuredState = {
      ...initialTwinState,
      occupancy: { ...initialTwinState.occupancy, playersCount: 2, status: 'IN_MATCH' as const },
      lighting: {
        ...initialTwinState.lighting,
        zones: initialTwinState.lighting.zones.map((zone, index) =>
          index === 0 ? { ...zone, on: false, intensity: 0 } : zone,
        ),
      },
      metadata: { ...initialTwinState.metadata, autoEnergySaving: false },
      climate: {
        ...initialTwinState.climate,
        hvacActive: true,
        hvacMode: 'dry' as const,
        targetTempC: 19.5,
        targetHumidityPct: 48,
      },
    };

    expect(parseSavedSetup(serializeSavedSetup(configuredState))).toEqual({
      version: 1,
      scenario: 'singles',
      lights: configuredState.lighting.zones.map(({ id, on, intensity }) => ({ id, on, intensity })),
      autoEnergySaving: false,
      hvacActive: true,
      hvacMode: 'dry',
      targetTempC: 19.5,
      targetHumidityPct: 48,
    });
  });

  it('rejects malformed or out-of-range stored configurations', () => {
    expect(() => parseSavedSetup('{')).toThrow('no contiene JSON válido');
    expect(() => parseSavedSetup(JSON.stringify({
      version: 1,
      scenario: 'doubles',
      lights: [],
      autoEnergySaving: true,
      hvacActive: false,
      hvacMode: 'auto',
      targetTempC: 40,
      targetHumidityPct: 55,
    }))).toThrow('incompleta o no es compatible');
  });

  it('restores saved controls while retaining the current live weather and history', () => {
    const setup = parseSavedSetup(serializeSavedSetup({
      ...initialTwinState,
      occupancy: { ...initialTwinState.occupancy, playersCount: 0, status: 'EMPTY' },
      lighting: {
        ...initialTwinState.lighting,
        zones: initialTwinState.lighting.zones.map((zone) => ({ ...zone, on: false, intensity: 0 })),
      },
      climate: {
        ...initialTwinState.climate,
        hvacActive: true,
        hvacMode: 'cool',
        targetTempC: 18,
        targetHumidityPct: 50,
      },
    }));
    const liveState = {
      ...initialTwinState,
      history: [{ time: '12:00:00', temperature: 20, humidity: 50, power: 1 }],
    };
    const restored = twinReducer(liveState, {
      type: 'restore-setup',
      setup,
      now: new Date('2026-12-10T12:00:00Z'),
    });

    expect(restored.occupancy.playersCount).toBe(0);
    expect(restored.lighting.powerWatts).toBe(0);
    expect(restored.climate.hvacPowerWatts).toBe(1400);
    expect(restored.climate.outdoorWeather).toBe(liveState.climate.outdoorWeather);
    expect(restored.history).toBe(liveState.history);
  });
});
