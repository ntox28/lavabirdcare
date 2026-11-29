import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  AiConfigError,
  askAiProxySchema,
  askGeminiBirdAssistant,
  isGeminiConfigured,
} from './src/lib/geminiProxy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'lava-birdcare',
      phase: 8,
      backend: 'firebase',
      geminiConfigured: isGeminiConfigured(),
    });
  });

  app.post('/api/ai/ask', requireAuth, async (req: AuthRequest, res) => {
    const parsed = askAiProxySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Payload konsultasi AI tidak valid.',
      });
    }

    try {
      const result = await askGeminiBirdAssistant({
        topic: parsed.data.topic,
        question: parsed.data.question,
        promptContextText: parsed.data.promptContextText,
      });
      res.json(result);
    } catch (error: unknown) {
      if (error instanceof AiConfigError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      console.error('Error in POST /api/ai/ask:', error);
      res.status(500).json({ error: 'Gagal memproses konsultasi Asisten AI.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LaVa BirdCare server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
