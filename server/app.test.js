import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createApiServer } from './app.js';

const servers = new Set();
const currentCourtContext = {
  timestamp: '2025-01-02T03:04:05.000Z',
  court: { id: 'PISTA-01-INDOOR', lengthMeters: 20, widthMeters: 10 },
  occupancy: { playersCount: 2, status: 'IN_MATCH', source: 'SIMULATED_PIR_CAMERA' },
  lighting: {
    powerWatts: 1600,
    source: 'SIMULATED_RELAY',
    zones: [
      { id: 'FOCO_NO', label: 'Noroeste', on: true, intensityPct: 100, powerWatts: 400 },
      { id: 'FOCO_NE', label: 'Noreste', on: true, intensityPct: 100, powerWatts: 400 },
      { id: 'FOCO_SO', label: 'Suroeste', on: true, intensityPct: 100, powerWatts: 400 },
      { id: 'FOCO_SE', label: 'Sureste', on: true, intensityPct: 100, powerWatts: 400 },
    ],
  },
  hvac: {
    active: false,
    mode: 'auto',
    powerWatts: 0,
    targetTempC: 20,
    targetHumidityPct: 55,
  },
  indoorTelemetry: {
    temperatureC: 22.4,
    humidityPct: 68,
    glassFogPct: 2,
    energyKwh: 0.42,
    source: 'SIMULATED',
  },
  outdoorWeather: {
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
    location: 'Madrid, Comunidad de Madrid, España',
    observedAt: '2025-01-02T03:00',
    source: 'real',
    refreshStatus: 'ready',
  },
  totalPowerWatts: 1600,
};

async function withApiServer(options, run) {
  const server = createApiServer(options);
  servers.add(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    servers.delete(server);
  }
}

afterEach(async () => {
  await Promise.all(
    [...servers].map(
      (server) =>
        new Promise((resolve) => {
          server.close(() => resolve());
        }),
    ),
  );
  servers.clear();
});

describe('chat HTTP API', () => {
  it('serves the built app, supports client-side routes, and rejects unsafe paths', async () => {
    const staticDir = await mkdtemp(join(tmpdir(), 'padel-static-'));
    const secretPath = join(tmpdir(), `${basename(staticDir)}-secret.txt`);
    await mkdir(join(staticDir, 'assets'));
    await writeFile(join(staticDir, 'index.html'), '<main>Padel app</main>');
    await writeFile(join(staticDir, 'assets', 'app.js'), 'console.log("app")');
    await writeFile(secretPath, 'not public');

    try {
      await withApiServer({ staticDir }, async (baseUrl) => {
        const page = await fetch(`${baseUrl}/`);
        expect(page.status).toBe(200);
        expect(page.headers.get('content-type')).toContain('text/html');
        expect(await page.text()).toContain('Padel app');

        const clientRoute = await fetch(`${baseUrl}/control/luces`);
        expect(clientRoute.status).toBe(200);
        expect(await clientRoute.text()).toContain('Padel app');

        const asset = await fetch(`${baseUrl}/assets/app.js`);
        expect(asset.status).toBe(200);
        expect(asset.headers.get('cache-control')).toContain('immutable');
        expect(await asset.text()).toContain('console.log');

        const missingAsset = await fetch(`${baseUrl}/assets/missing.js`);
        expect(missingAsset.status).toBe(404);

        const unsafePath = await fetch(`${baseUrl}/..%2F${basename(secretPath)}`);
        expect(unsafePath.status).toBe(400);

        const unknownApi = await fetch(`${baseUrl}/api/unknown`);
        expect(unknownApi.status).toBe(404);
        expect((await unknownApi.json()).error).toBe('Ruta no encontrada.');
      });
    } finally {
      await rm(staticDir, { recursive: true, force: true });
      await rm(secretPath, { force: true });
    }
  });

  it('reports configuration and serves successful provider replies', async () => {
    const fetchImpl = vi.fn(async (_url, options) => {
      const requestBody = JSON.parse(options.body);
      expect(requestBody.messages[0].role).toBe('system');
      expect(requestBody.messages[0].content).toContain('"playersCount":2');
      expect(requestBody.messages[0].content).toContain('"temperatureC":22.4');
      expect(requestBody.messages[0].content).toContain('"FOCO_NO"');
      expect(requestBody.messages[0].content).toContain('"refreshStatus":"ready"');
      expect(requestBody.messages.at(-1)).toEqual({
        role: 'user',
        content: '¿Cómo funciona la pista?',
      });
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'Respuesta de prueba.' } }] }),
      };
    });

    await withApiServer({ apiKey: 'test-key', fetchImpl }, async (baseUrl) => {
      const health = await fetch(`${baseUrl}/api/health`);
      expect(await health.json()).toEqual({ ok: true, configured: true });

      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: '¿Cómo funciona la pista?' }],
          context: currentCourtContext,
        }),
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ reply: 'Respuesta de prueba.' });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    });
  });

  it('rejects invalid requests without contacting the provider', async () => {
    const fetchImpl = vi.fn();

    await withApiServer({ apiKey: 'test-key', fetchImpl }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'system', content: 'instrucciones externas' }],
          context: currentCourtContext,
        }),
      });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'El historial de conversación no es válido.' });
      expect(fetchImpl).not.toHaveBeenCalled();
    });
  });

  it('rejects missing or inconsistent telemetry without contacting the provider', async () => {
    const fetchImpl = vi.fn();

    await withApiServer({ apiKey: 'test-key', fetchImpl }, async (baseUrl) => {
      const missingContext = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: '¿Cuántos jugadores hay?' }] }),
      });
      expect(missingContext.status).toBe(400);
      expect((await missingContext.json()).error).toContain('Faltan los datos actuales');

      const invalidContext = structuredClone(currentCourtContext);
      invalidContext.occupancy.playersCount = 5;
      const invalidResponse = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: '¿Cuántos jugadores hay?' }],
          context: invalidContext,
        }),
      });
      expect(invalidResponse.status).toBe(400);
      expect((await invalidResponse.json()).error).toContain('playersCount');
      expect(fetchImpl).not.toHaveBeenCalled();
    });
  });

  it('returns a clear validation error for malformed JSON', async () => {
    await withApiServer({ apiKey: 'test-key' }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{',
      });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'El cuerpo de la petición no es JSON válido.' });
    });
  });

  it('returns an explicit configuration error when the API key is missing', async () => {
    const fetchImpl = vi.fn();

    await withApiServer({ fetchImpl }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Pregunta' }],
          context: currentCourtContext,
        }),
      });

      expect(response.status).toBe(503);
      expect((await response.json()).error).toContain('GROQ_API_KEY');
      expect(fetchImpl).not.toHaveBeenCalled();
    });
  });

  it('maps provider rate limits to a user-facing error', async () => {
    const logger = { error: vi.fn() };
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 429 }));

    await withApiServer({ apiKey: 'test-key', fetchImpl, logger }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Pregunta' }],
          context: currentCourtContext,
        }),
      });

      expect(response.status).toBe(502);
      expect((await response.json()).error).toContain('límite de uso');
      expect(logger.error).toHaveBeenCalledOnce();
    });
  });
});
