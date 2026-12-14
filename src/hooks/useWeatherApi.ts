import { useEffect, useRef, useState } from 'react';
import type { Dispatch } from 'react';
import type { OutdoorWeather, TwinAction, WeatherLocation } from '../types/twin';

const WEATHER_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const CURRENT_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'dew_point_2m',
  'precipitation',
  'wind_speed_10m',
  'wind_direction_10m',
  'cloud_cover',
  'pressure_msl',
  'weather_code',
].join(',');

export type WeatherStatus = 'loading' | 'ready' | 'refreshing' | 'stale' | 'error';
type ApiRecord = Record<string, unknown>;

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readNumber(record: ApiRecord, field: string): number {
  const value = record[field];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Open-Meteo no devolvió una medida válida para «${field}»`);
  }
  return value;
}

function readLocation(value: unknown): WeatherLocation | null {
  if (!isRecord(value)) return null;
  const { name, admin1, country, latitude, longitude, timezone } = value;
  if (
    typeof name !== 'string' ||
    typeof country !== 'string' ||
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  return {
    name,
    region: typeof admin1 === 'string' && admin1 !== name ? admin1 : null,
    country,
    latitude,
    longitude,
    timezone: typeof timezone === 'string' ? timezone : 'auto',
  };
}

function createWeatherUrl(location: WeatherLocation): string {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: CURRENT_FIELDS,
    timezone: location.timezone,
  });
  return `${WEATHER_ENDPOINT}?${params.toString()}`;
}

export async function fetchWeather(
  location: WeatherLocation,
  signal: AbortSignal,
): Promise<OutdoorWeather> {
  const response = await fetch(createWeatherUrl(location), { signal });
  if (!response.ok) {
    throw new Error(`Open-Meteo respondió con HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !isRecord(payload.current)) {
    throw new Error('Open-Meteo no devolvió observaciones meteorológicas actuales');
  }

  const current = payload.current;
  if (typeof current.time !== 'string') {
    throw new Error('Open-Meteo no incluyó la hora de observación');
  }

  return {
    temperatureC: readNumber(current, 'temperature_2m'),
    relativeHumidityPct: readNumber(current, 'relative_humidity_2m'),
    apparentTemperatureC: readNumber(current, 'apparent_temperature'),
    dewPointC: readNumber(current, 'dew_point_2m'),
    precipitationMm: readNumber(current, 'precipitation'),
    windSpeedKmh: readNumber(current, 'wind_speed_10m'),
    windDirectionDeg: readNumber(current, 'wind_direction_10m'),
    cloudCoverPct: readNumber(current, 'cloud_cover'),
    pressureHpa: readNumber(current, 'pressure_msl'),
    weatherCode: readNumber(current, 'weather_code'),
    location,
    observedAt: current.time,
    source: 'real',
  };
}

export function useWeatherApi(dispatch: Dispatch<TwinAction>) {
  const [location, setLocation] = useState<WeatherLocation>({
    name: 'Madrid',
    region: 'Comunidad de Madrid',
    country: 'España',
    latitude: 40.4168,
    longitude: -3.7038,
    timezone: 'Europe/Madrid',
  });
  const [status, setStatus] = useState<WeatherStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const searchController = useRef<AbortController | null>(null);
  const hasSuccessfulWeather = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let requestInFlight = false;

    const refresh = async () => {
      if (requestInFlight) return;
      requestInFlight = true;
      setStatus(hasSuccessfulWeather.current ? 'refreshing' : 'loading');

      try {
        const weather = await fetchWeather(location, controller.signal);
        if (!active) return;
        dispatch({ type: 'set-outdoor-weather', weather });
        hasSuccessfulWeather.current = true;
        setStatus('ready');
        setError(null);
      } catch (requestError) {
        if (!active || controller.signal.aborted) return;
        const message =
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron consultar las condiciones meteorológicas';
        setStatus(hasSuccessfulWeather.current ? 'stale' : 'error');
        setError(message);
      } finally {
        requestInFlight = false;
      }
    };

    void refresh();
    const timerId = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timerId);
    };
  }, [dispatch, location]);

  useEffect(
    () => () => {
      searchController.current?.abort();
    },
    [],
  );

  const searchLocation = async (query: string) => {
    const name = query.trim();
    if (name.length < 2) {
      setError('Escribe al menos dos caracteres para buscar una ubicación');
      setStatus((current) => (hasSuccessfulWeather.current ? current : 'error'));
      return;
    }

    searchController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    setIsSearching(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        name,
        count: '5',
        language: 'es',
        format: 'json',
      });
      const response = await fetch(`${GEOCODING_ENDPOINT}?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`El servicio de ubicaciones respondió con HTTP ${response.status}`);
      }

      const payload: unknown = await response.json();
      const results =
        isRecord(payload) && Array.isArray(payload.results) ? payload.results : [];
      const match = results.map(readLocation).find((result) => result !== null);
      if (!match) {
        throw new Error(`No se encontró una ubicación para «${name}»`);
      }

      setLocation(match);
      setStatus('loading');
    } catch (searchError) {
      if (controller.signal.aborted) return;
      const message =
        searchError instanceof Error
          ? searchError.message
          : 'No se pudo buscar la ubicación';
      setError(message);
      setStatus((current) => (hasSuccessfulWeather.current ? current : 'error'));
    } finally {
      if (!controller.signal.aborted) setIsSearching(false);
    }
  };

  return { status, error, isSearching, searchLocation };
}
