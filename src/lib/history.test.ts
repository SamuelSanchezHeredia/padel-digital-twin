import { describe, expect, it } from 'vitest';
import { historyToCsv } from './history';

describe('historyToCsv', () => {
  it('exports all tracked measurements with headers and escaped CSV values', () => {
    const csv = historyToCsv([
      { time: '12:00,"demo"', temperature: 21.3, humidity: 54.2, power: 1.6 },
    ]);

    expect(csv).toBe(
      '"Hora","Temperatura interior (°C)","Humedad interior (%)","Potencia total (kW)"\r\n' +
        '"12:00,""demo""","21.3","54.2","1.6"',
    );
  });
});
