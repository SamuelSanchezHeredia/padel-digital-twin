import { describe, expect, it } from 'vitest';
import { createCourtChatContext } from './courtChatContext';
import { initialTwinState, twinReducer } from './simulation';

describe('createCourtChatContext', () => {
  it('creates a current snapshot of occupancy, object states and telemetry', () => {
    let state = twinReducer(initialTwinState, { type: 'set-scenario', scenario: 'empty' });
    state = twinReducer(state, {
      type: 'set-light-intensity',
      lightId: 'FOCO_NO',
      intensity: 50,
    });
    state = twinReducer(state, { type: 'set-hvac-mode', mode: 'dry' });
    state = twinReducer(state, { type: 'toggle-hvac' });

    const context = createCourtChatContext(state, 'stale');

    expect(context).toMatchObject({
      court: { id: 'PISTA-01-INDOOR', lengthMeters: 20, widthMeters: 10 },
      occupancy: { playersCount: 0, status: 'EMPTY', source: 'SIMULATED_PIR_CAMERA' },
      lighting: { powerWatts: 1400 },
      hvac: { active: true, mode: 'dry', powerWatts: 900 },
      indoorTelemetry: {
        temperatureC: state.climate.indoorTempC,
        humidityPct: state.climate.indoorHumidityPct,
        source: 'SIMULATED',
      },
      outdoorWeather: {
        location: 'Madrid, Comunidad de Madrid, España',
        source: 'simulated',
        refreshStatus: 'stale',
      },
      totalPowerWatts: 2300,
    });
    expect(context.lighting.zones[0]).toMatchObject({
      id: 'FOCO_NO',
      on: true,
      intensityPct: 50,
      powerWatts: 200,
    });
  });
});
