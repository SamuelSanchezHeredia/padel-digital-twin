import { describe, expect, it } from 'vitest';
import { getPlayerPositions } from './courtLayout';
import { initialOutdoorWeather } from './climate';
import { initialTwinState, twinReducer } from './simulation';
import type { OutdoorWeather } from '../types/twin';

describe('court player formation', () => {
  it('places singles on opposite sides and diagonally across the court', () => {
    const [first, second] = getPlayerPositions(2);

    expect(first[0]).toBeLessThan(0);
    expect(second[0]).toBeGreaterThan(0);
    expect(first[2]).toBeLessThan(0);
    expect(second[2]).toBeGreaterThan(0);
  });

  it('keeps two doubles players on each side of the net', () => {
    const positions = getPlayerPositions(4);

    expect(positions.filter(([x]) => x < 0)).toHaveLength(2);
    expect(positions.filter(([x]) => x > 0)).toHaveLength(2);
    expect(getPlayerPositions(0)).toHaveLength(0);
  });
});

describe('twinReducer', () => {
  it('updates occupancy and switches automatic lighting on when a match starts', () => {
    const emptyState = twinReducer(initialTwinState, { type: 'set-scenario', scenario: 'empty' });
    const matchState = twinReducer(emptyState, { type: 'set-scenario', scenario: 'singles' });

    expect(matchState.occupancy.playersCount).toBe(2);
    expect(matchState.lighting.zones.every((zone) => zone.on && zone.intensity === 100)).toBe(true);
    expect(matchState.lighting.powerWatts).toBe(1600);
  });

  it('dims lights after 10 empty seconds and switches them off after 20', () => {
    const emptyState = twinReducer(initialTwinState, { type: 'set-scenario', scenario: 'empty' });
    let state = emptyState;

    for (let second = 0; second < 10; second += 1) {
      state = twinReducer(state, { type: 'tick', now: new Date() });
    }
    expect(state.lighting.powerWatts).toBe(320);

    for (let second = 0; second < 10; second += 1) {
      state = twinReducer(state, { type: 'tick', now: new Date() });
    }
    expect(state.lighting.powerWatts).toBe(0);
  });

  it('keeps indoor measurements simulated and bounds the history to 30 points', () => {
    let state = initialTwinState;
    for (let second = 0; second < 35; second += 1) {
      state = twinReducer(state, { type: 'tick', now: new Date() });
    }

    expect(state.history).toHaveLength(30);
    expect(state.climate.indoorSource).toBe('SIMULATED_THERMO_HYGROMETER');
    expect(state.climate.indoorHumidityPct).toBeLessThanOrEqual(90);
  });

  it('scales light power with intensity and stores complete external weather observations', () => {
    const dimmed = twinReducer(initialTwinState, {
      type: 'set-light-intensity',
      lightId: 'FOCO_NO',
      intensity: 30,
    });
    const weather: OutdoorWeather = {
      ...initialOutdoorWeather,
      temperatureC: 8,
      relativeHumidityPct: 75,
      apparentTemperatureC: 6,
      dewPointC: 4,
      precipitationMm: 0.4,
      windSpeedKmh: 12,
      windDirectionDeg: 90,
      cloudCoverPct: 80,
      pressureHpa: 1007,
      weatherCode: 61,
      observedAt: '2025-01-15T12:00',
      source: 'real',
    };
    const withRealWeather = twinReducer(dimmed, {
      type: 'set-outdoor-weather',
      weather,
    });

    expect(dimmed.lighting.powerWatts).toBe(1320);
    expect(withRealWeather.climate.outdoorWeather).toEqual(weather);
  });

  it('clamps the target temperature and humidity to supported control ranges', () => {
    const tooHot = twinReducer(initialTwinState, {
      type: 'set-target-temperature',
      temperature: 40,
    });
    const tooDry = twinReducer(tooHot, {
      type: 'set-target-humidity',
      humidity: 10,
    });

    expect(tooDry.climate.targetTempC).toBe(28);
    expect(tooDry.climate.targetHumidityPct).toBe(35);
  });

  it('uses the dry HVAC mode to reduce indoor humidity and account for power', () => {
    const started = twinReducer(
      twinReducer(initialTwinState, { type: 'set-hvac-mode', mode: 'dry' }),
      { type: 'toggle-hvac' },
    );
    const next = twinReducer(started, { type: 'tick', now: new Date('2025-01-15T12:00:00Z') });
    const stopped = twinReducer(started, { type: 'toggle-hvac' });

    expect(started.climate.hvacPowerWatts).toBe(900);
    expect(next.climate.indoorHumidityPct).toBeLessThan(started.climate.indoorHumidityPct);
    expect(next.climate.hvacPowerWatts).toBe(900);
    expect(next.climate.energyKwh).toBeGreaterThan(started.climate.energyKwh);
    expect(stopped.climate.hvacPowerWatts).toBe(0);
  });

  it('increases glass condensation risk when indoor dew point exceeds the glass temperature', () => {
    const coldWeather: OutdoorWeather = {
      ...initialOutdoorWeather,
      temperatureC: 8,
      windSpeedKmh: 30,
    };
    const dryState = {
      ...initialTwinState,
      climate: {
        ...initialTwinState.climate,
        indoorHumidityPct: 35,
        outdoorWeather: coldWeather,
        glassFogLevel: 0.5,
      },
    };
    const humidState = {
      ...dryState,
      climate: { ...dryState.climate, indoorHumidityPct: 95 },
    };
    const now = new Date('2025-01-15T12:00:00Z');
    const dryResult = twinReducer(dryState, { type: 'tick', now });
    const humidResult = twinReducer(humidState, { type: 'tick', now });

    expect(dryResult.climate.glassFogLevel).toBeLessThan(0.5);
    expect(humidResult.climate.glassFogLevel).toBeGreaterThan(0.5);
    expect(humidResult.climate.glassFogLevel).toBeGreaterThan(dryResult.climate.glassFogLevel);
  });

  it('develops visible condensation under the default occupied indoor conditions', () => {
    let state = initialTwinState;

    for (let second = 0; second < 60; second += 1) {
      state = twinReducer(state, {
        type: 'tick',
        now: new Date(`2025-01-15T12:00:${second.toString().padStart(2, '0')}Z`),
      });
    }

    expect(state.climate.glassFogLevel).toBeGreaterThan(0.08);
    expect(state.climate.glassFogLevel).toBeGreaterThan(initialTwinState.climate.glassFogLevel);
  });
});
