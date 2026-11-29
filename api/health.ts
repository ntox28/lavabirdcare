import type { IncomingMessage, ServerResponse } from 'node:http';
import { isGeminiConfigured } from '../src/lib/geminiProxy.ts';

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  sendJson(res, 200, {
    status: 'ok',
    service: 'lava-birdcare',
    phase: 8,
    backend: 'firebase',
    geminiConfigured: isGeminiConfigured(),
  });
}
