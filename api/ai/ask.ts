import type { IncomingMessage, ServerResponse } from 'node:http';
import { adminAuth } from '../../src/lib/firebase-admin.ts';
import {
  AiConfigError,
  askAiProxySchema,
  askGeminiBirdAssistant,
} from '../../src/lib/geminiProxy.ts';

interface VercelRequestLike extends IncomingMessage {
  body?: unknown;
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: VercelRequestLike): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return req.body ? JSON.parse(req.body) : {};
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req: VercelRequestLike, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendJson(res, 401, {
      error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.',
    });
    return;
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    sendJson(res, 401, { error: 'Token autentikasi tidak valid.' });
    return;
  }

  try {
    await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token on Vercel:', error);
    sendJson(res, 401, {
      error: 'Sesi Anda telah berakhir atau tidak valid. Silakan masuk ulang.',
    });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Body JSON tidak valid.' });
    return;
  }

  const parsed = askAiProxySchema.safeParse(body);
  if (!parsed.success) {
    sendJson(res, 400, {
      error: parsed.error.issues[0]?.message || 'Payload konsultasi AI tidak valid.',
    });
    return;
  }

  try {
    const result = await askGeminiBirdAssistant({
      topic: parsed.data.topic,
      question: parsed.data.question,
      promptContextText: parsed.data.promptContextText,
    });
    sendJson(res, 200, result);
  } catch (error: unknown) {
    if (error instanceof AiConfigError) {
      sendJson(res, error.statusCode, { error: error.message });
      return;
    }
    console.error('Error in Vercel /api/ai/ask:', error);
    sendJson(res, 500, { error: 'Gagal memproses konsultasi Asisten AI.' });
  }
}
