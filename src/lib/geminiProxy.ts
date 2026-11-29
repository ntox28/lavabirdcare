import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { z } from 'zod';

export const GEMINI_ASSISTANT_MODEL = 'gemini-4-hydrogen';
export const AI_ASSISTANT_ENABLED = false;

export const AI_TOPICS = [
  'Rawatan Harian',
  'Kesehatan & Mabung',
  'Setting Lomba',
  'Cuaca & Penjemuran',
  'Pemasteran',
  'Umum',
] as const;

export const askAiProxySchema = z.object({
  birdId: z
    .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  topic: z.enum(AI_TOPICS).default('Umum'),
  question: z
    .string()
    .trim()
    .min(5, 'Pertanyaan minimal 5 karakter')
    .max(1000, 'Pertanyaan maksimal 1000 karakter'),
  promptContextText: z.string().trim().max(12000).optional().default(''),
});

export class AiConfigError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = 'AiConfigError';
    this.statusCode = statusCode;
  }
}

export function isGeminiConfigured(): boolean {
  if (!AI_ASSISTANT_ENABLED) return false;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export async function askGeminiBirdAssistant(params: {
  topic: string;
  question: string;
  promptContextText?: string;
}): Promise<{ answer: string; modelUsed: string }> {
  if (!AI_ASSISTANT_ENABLED) {
    throw new AiConfigError(
      'Fitur Asisten AI sedang dalam tahap pengembangan dan dinonaktifkan sementara.',
      503
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiConfigError(
      'Kunci GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan GEMINI_API_KEY pada Secrets / Environment Variables proyek untuk menggunakan Asisten AI.',
      503
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction = `Anda adalah Konsultan Ahli Perawatan Burung Kicau & Anggungan (BirdCare Specialist) berbahasa Indonesia yang berpengalaman, tenang, praktis, dan berbasis data.
Aturan jawaban:
1. Gunakan data konteks burung, perawatan individu, cuaca lokal, histori kesehatan/mabung, dan catatan lomba yang diberikan. Jika beberapa data belum tersedia, katakan dengan jujur tanpa mengarang fakta.
2. Berikan jawaban terstruktur dalam teks bersih yang mudah dibaca di layar mobile (gunakan subjudul singkat bernomor dan poin berbaris baru dengan tanda "-", hindari sintaks markdown rumit seperti tabel atau hashtag header ###).
3. Selalu pisahkan antara:
   - Analisis Singkat Kondisi Saat Ini
   - Langkah Tindakan Praktis (termasuk takaran/waktu/durasi bila relevan)
   - Hal yang Harus Dihindari / Peringatan Keamanan
4. Untuk topik kesehatan atau burung sakit, selalu sertakan catatan bahwa saran bersifat pendampingan perawatan dan sarankan pemeriksaan dokter hewan unggas jika gejala berat/menetap (seperti sesak parah, kotoran berdarah, atau tidak mau makan >24 jam).`;

  const contextBlock =
    params.promptContextText?.trim() ||
    'Konteks burung spesifik tidak dikirimkan; berikan panduan perawatan burung kicau yang aman dan praktis sesuai topik.';

  const contents = `Topik Konsultasi: ${params.topic}

${contextBlock}

Pertanyaan Pengguna:
${params.question}`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_ASSISTANT_MODEL,
      contents,
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      throw new Error('Model AI tidak mengembalikan teks jawaban.');
    }

    return {
      answer,
      modelUsed: GEMINI_ASSISTANT_MODEL,
    };
  } catch (error: unknown) {
    if (error instanceof AiConfigError) {
      throw error;
    }
    const msg =
      error instanceof Error ? error.message : 'Gagal menghubungi layanan Gemini AI.';
    throw new AiConfigError(`Layanan Gemini AI gagal merespons: ${msg}`, 502);
  }
}
