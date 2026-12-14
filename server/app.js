import { createServer } from 'node:http';
import {
  ChatRequestError,
  COURT_CHAT_SYSTEM_PROMPT,
  createCourtContextPrompt,
  normalizeCourtContext,
  normalizeMessages,
} from './chat.js';

const MAX_BODY_BYTES = 16 * 1024;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_REQUESTS = 20;

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(payload));
}

function createRateLimiter() {
  const requestCounts = new Map();

  return (request) => {
    const address = request.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const current = requestCounts.get(address);

    if (!current || now - current.startedAt >= RATE_LIMIT_WINDOW_MS) {
      requestCounts.set(address, { startedAt: now, count: 1 });
      return false;
    }

    current.count += 1;
    return current.count > RATE_LIMIT_REQUESTS;
  };
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new ChatRequestError('La conversación es demasiado larga.', 413);
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ChatRequestError('El cuerpo de la petición no es JSON válido.');
  }
}

async function handleChat(request, response, { apiKey, fetchImpl, isRateLimited, logger }) {
  if (!apiKey) {
    sendJson(response, 503, {
      error: 'El asistente no está configurado. Añade GROQ_API_KEY al archivo .env del servidor.',
    });
    return;
  }

  if (Number(request.headers['content-length']) > MAX_BODY_BYTES) {
    sendJson(response, 413, { error: 'La conversación es demasiado larga.' });
    return;
  }

  if (isRateLimited(request)) {
    sendJson(response, 429, { error: 'Has enviado muchas preguntas seguidas. Prueba de nuevo en un minuto.' });
    return;
  }

  try {
    const body = await readJsonBody(request);
    const messages = normalizeMessages(body?.messages);
    const courtContext = normalizeCourtContext(body?.context);
    const groqResponse = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        temperature: 0.2,
        max_tokens: 500,
        messages: [
          {
            role: 'system',
            content: `${COURT_CHAT_SYSTEM_PROMPT}\n\n${createCourtContextPrompt(courtContext)}`,
          },
          ...messages,
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!groqResponse.ok) {
      logger.error(`Groq chat request failed with status ${groqResponse.status}`);
      const errorMessage =
        groqResponse.status === 401
          ? 'Groq rechazó la clave. Comprueba que GROQ_API_KEY sea válida.'
          : groqResponse.status === 403
            ? 'La cuenta de Groq no tiene permiso para usar este modelo.'
            : groqResponse.status === 404
              ? 'El modelo de Groq no está disponible. Comprueba el modelo configurado en el servidor.'
              : groqResponse.status === 429
                ? 'Groq ha alcanzado su límite de uso. Inténtalo de nuevo más tarde.'
                : 'Groq no pudo responder. Inténtalo de nuevo más tarde.';
      sendJson(response, 502, { error: errorMessage });
      return;
    }

    const result = await groqResponse.json();
    const reply = result?.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      sendJson(response, 502, { error: 'Groq devolvió una respuesta vacía. Inténtalo de nuevo.' });
      return;
    }

    sendJson(response, 200, { reply: reply.trim() });
  } catch (error) {
    if (error instanceof ChatRequestError) {
      sendJson(response, error.statusCode, { error: error.message });
      return;
    }

    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      sendJson(response, 504, { error: 'La respuesta tardó demasiado. Inténtalo de nuevo.' });
      return;
    }

    logger.error('Unable to complete Groq chat request:', error);
    sendJson(response, 502, { error: 'No se pudo conectar con Groq. Comprueba la conexión e inténtalo de nuevo.' });
  }
}

export function createApiServer({ apiKey = '', fetchImpl = fetch, logger = console } = {}) {
  const isRateLimited = createRateLimiter();

  return createServer((request, response) => {
    const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);

    if (url.pathname === '/api/chat' && request.method === 'POST') {
      void handleChat(request, response, { apiKey, fetchImpl, isRateLimited, logger });
      return;
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      sendJson(response, 200, { ok: true, configured: Boolean(apiKey) });
      return;
    }

    sendJson(response, 404, { error: 'Ruta no encontrada.' });
  });
}
