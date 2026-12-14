import type { HistoryPoint } from '../types/twin';

export type HistoryMetric = 'temperature' | 'humidity' | 'power';

export const historyMetrics: Record<
  HistoryMetric,
  { label: string; shortLabel: string; unit: string; color: string; title: string }
> = {
  temperature: {
    label: 'Temperatura',
    shortLabel: 'Temp.',
    unit: '°C',
    color: '#c4f06a',
    title: 'Historial de temperatura interior',
  },
  humidity: {
    label: 'Humedad',
    shortLabel: 'Humedad',
    unit: '%',
    color: '#8dc4ba',
    title: 'Historial de humedad interior',
  },
  power: {
    label: 'Potencia',
    shortLabel: 'Potencia',
    unit: 'kW',
    color: '#efc374',
    title: 'Historial de potencia total',
  },
};

function escapeCsvCell(value: string | number): string {
  const stringValue = String(value);
  return `"${stringValue.replaceAll('"', '""')}"`;
}

export function historyToCsv(history: HistoryPoint[]): string {
  const rows = [
    ['Hora', 'Temperatura interior (°C)', 'Humedad interior (%)', 'Potencia total (kW)'],
    ...history.map(({ time, temperature, humidity, power }) => [
      time,
      temperature,
      humidity,
      power,
    ]),
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
