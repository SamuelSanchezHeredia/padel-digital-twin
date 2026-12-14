import type { OutdoorWeather } from '../types/twin';

export function calculateDewPointC(temperatureC: number, humidityPct: number): number {
  const safeHumidity = Math.max(1, Math.min(100, humidityPct));
  const a = 17.625;
  const b = 243.04;
  const gamma = Math.log(safeHumidity / 100) + (a * temperatureC) / (b + temperatureC);
  return (b * gamma) / (a - gamma);
}

export function describeWeatherCode(code: number): string {
  if (code === 0) return 'Despejado';
  if (code === 1) return 'Mayormente despejado';
  if (code === 2) return 'Parcialmente nuboso';
  if (code === 3) return 'Cubierto';
  if (code === 45 || code === 48) return 'Niebla';
  if (code >= 51 && code <= 57) return 'Llovizna';
  if (code >= 61 && code <= 67) return 'Lluvia';
  if (code >= 71 && code <= 77) return 'Nevada';
  if (code >= 80 && code <= 82) return 'Chubascos';
  if (code === 85 || code === 86) return 'Nieve';
  if (code >= 95) return 'Tormenta';
  return 'Condición variable';
}

export function getWindDirection(degrees: number): string {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const normalized = ((degrees % 360) + 360) % 360;
  return directions[Math.round(normalized / 45) % directions.length];
}

export const initialOutdoorWeather: OutdoorWeather = {
  temperatureC: 14,
  relativeHumidityPct: 58,
  apparentTemperatureC: 14,
  dewPointC: 5.5,
  precipitationMm: 0,
  windSpeedKmh: 7,
  windDirectionDeg: 0,
  cloudCoverPct: 20,
  pressureHpa: 1013,
  weatherCode: 1,
  location: {
    name: 'Madrid',
    region: 'Comunidad de Madrid',
    country: 'España',
    latitude: 40.4168,
    longitude: -3.7038,
    timezone: 'Europe/Madrid',
  },
  observedAt: null,
  source: 'simulated',
};
