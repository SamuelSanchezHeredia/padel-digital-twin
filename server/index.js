import { createApiServer } from './app.js';

try {
  process.loadEnvFile();
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3001);
const server = createApiServer({ apiKey: process.env.GROQ_API_KEY });

server.listen(PORT, HOST, () => {
  console.log(`Chat API listening on http://${HOST}:${PORT}`);
  if (!process.env.GROQ_API_KEY) {
    console.warn('GROQ_API_KEY is not configured; add it to .env to enable the chat.');
  }
});
