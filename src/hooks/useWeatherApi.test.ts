import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchWeather } from './useWeatherApi';
import type { WeatherLocation } from '../types/twin';

const location: WeatherLocation = {
  name: 'Madrid',
  region: 'Comunidad de Madrid',
  country: 'España',
  latitude: 40.4168,
  longitude: -3.7038,
  timezone: 'Europe/Madrid',
};

const current = {
  time: '2026-12-10T17:00',
  temperature_2m: 12.4,
  relative_humidity_2m: 62,
  apparent_temperature: 11.8,
  dew_point_2m: 5.2,
  precipitation: 0,
  wind_speed_10m: 8.5,
  wind_direction_10m: 180,
  cloud_cover: 20,
  pressure_msl: 1015,
  weather_code: 1,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Open-Meteo weather request', () => {
  it('maps current observations and identifies them as real data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ current }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const weather = await fetchWeather(location, new AbortController().signal);
    const requestUrl = new URL(fetchMock.mock.calls[0][0]);

    expect(weather).toMatchObject({
      temperatureC: 12.4,
      relativeHumidityPct: 62,
      dewPointC: 5.2,
      observedAt: current.time,
      source: 'real',
      location,
    });
    expect(requestUrl.searchParams.get('timezone')).toBe('Europe/Madrid');
    expect(requestUrl.searchParams.get('current')).toContain('temperature_2m');
  });

  it('surfaces HTTP failures instead of returning simulated-looking data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));

    await expect(fetchWeather(location, new AbortController().signal))
      .rejects.toThrow('Open-Meteo respondió con HTTP 503');
  });

  it('rejects incomplete or invalid observations', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ current: { ...current, temperature_2m: null } }),
    }));

    await expect(fetchWeather(location, new AbortController().signal))
      .rejects.toThrow('Open-Meteo no devolvió una medida válida para «temperature_2m»');
  });
});
