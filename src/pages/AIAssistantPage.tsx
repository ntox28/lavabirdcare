import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bot,
  LogIn,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import {
  askAiBirdAssistant,
  deleteAiConsultationRecord,
  fetchAiConsultations,
  fetchUserBirds,
} from '../services/api';
import type { AiConsultation, AiTopic } from '../types/birdcare';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Skeleton } from '../components/ui/dialog';
import { Select, Textarea } from '../components/ui/fields';

const AI_TOPICS: AiTopic[] = [
  'Rawatan Harian',
  'Kesehatan & Mabung',
  'Setting Lomba',
  'Cuaca & Penjemuran',
  'Pemasteran',
  'Umum',
];

const QUICK_PROMPTS: Array<{ topic: AiTopic; label: string; prompt: string }> = [
  {
    topic: 'Rawatan Harian',
    label: 'Evaluasi settingan pakan & jemur',
    prompt:
      'Berdasarkan profil individu burung dan kondisi cuaca saat ini, bagaimana rekomendasi penyesuaian durasi jemur dan porsi Extra Fooding hari ini?',
  },
  {
    topic: 'Setting Lomba',
    label: 'Persiapan H-3 menuju lomba',
    prompt:
      'Burung akan turun lomba akhir pekan ini. Susunkan panduan bertahap H-3 sampai Hari-H sesuai karakter dan riwayat gantangan terakhir.',
  },
  {
    topic: 'Kesehatan & Mabung',
    label: 'Rawatan saat fase mabung',
    prompt:
      'Apa langkah perawatan aman untuk pola mandi, penjemuran, kerodong, dan pemasteran berdasarkan kondisi kesehatan serta fase mabung burung ini?',
  },
  {
    topic: 'Pemasteran',
    label: 'Strategi pemasteran efektif',
    prompt:
      'Rekomendasikan durasi, volume, dan kombinasi materi suara masteran yang cocok untuk karakter dan kondisi burung ini.',
  },
];

export const AIAssistantPage: React.FC = () => {
  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const queryClient = useQueryClient();

  const [selectedBirdId, setSelectedBirdId] = useState<string>('');
  const [topic, setTopic] = useState<AiTopic>('Rawatan Harian');
  const [question, setQuestion] = useState('');
  const [latestAnswer, setLatestAnswer] = useState<AiConsultation | null>(null);

  const numericBirdId = selectedBirdId
    ? Number.parseInt(selectedBirdId, 10)
    : undefined;

  const { data: birdsData } = useQuery({
    queryKey: ['my-birds', firebaseUser?.uid, 'for-ai'],
    queryFn: () => fetchUserBirds({ page: 1, pageSize: 50 }),
    enabled: Boolean(firebaseUser),
  });

  const birds = birdsData?.items ?? [];

  const { data: consultData, isLoading: consultLoading } = useQuery({
    queryKey: ['ai-consultations', numericBirdId ?? 'all'],
    queryFn: () => fetchAiConsultations(numericBirdId),
    enabled: Boolean(firebaseUser),
  });

  const askMutation = useMutation({
    mutationFn: () =>
      askAiBirdAssistant({
        birdId: numericBirdId ?? null,
        topic,
        question: question.trim(),
      }),
    onSuccess: (created) => {
      setLatestAnswer(created);
      setQuestion('');
      toast.success('Analisis Asisten AI berhasil dibuat.');
      queryClient.invalidateQueries({ queryKey: ['ai-consultations'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghubungi Asisten AI.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAiConsultationRecord,
    onSuccess: (_res, deletedId) => {
      if (latestAnswer?.id === deletedId) {
        setLatestAnswer(null);
      }
      toast.success('Riwayat konsultasi dihapus.');
      queryClient.invalidateQueries({ queryKey: ['ai-consultations'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!isAuthReady || consultLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <Bot className="mx-auto h-10 w-10 text-[#1B4332] dark:text-[#52B788]" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Asisten AI BirdCare
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Masuk untuk berkonsultasi mengenai rawatan harian, kesehatan, cuaca, dan setting
          lomba berdasarkan data profil burung Anda di database.
        </p>
        <div className="mt-6 flex justify-center">
          <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
            <LogIn className="h-4 w-4" />
            <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
          </Button>
        </div>
      </Card>
    );
  }

  const consultations = consultData?.consultations ?? [];
  const geminiConfigured = consultData?.geminiConfigured ?? false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (question.trim().length < 5) {
      toast.error('Tulis pertanyaan minimal 5 karakter.');
      return;
    }
    askMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
          Server-Side Gemini AI Consultation
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
          Asisten AI Perawatan Burung
        </h2>
        <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Menyusun saran berbasis data profil individu, catatan kesehatan/mabung, histori
          gantangan, dan cuaca lokal Anda secara aman di server.
        </p>
      </div>

      {!geminiConfigured && (
        <Card className="border-[#B58328]/40 bg-[#FAF9F5] p-4 dark:border-[#D4A64A]/40 dark:bg-[#1A2D23]">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B58328] dark:text-[#D4A64A]" />
            <div className="text-xs leading-relaxed text-[#14241B] dark:text-[#F2F5F0]">
              <p className="font-semibold">
                Kunci GEMINI_API_KEY belum aktif di Secrets lingkungan server
              </p>
              <p className="mt-1 text-[#52665A] dark:text-[#9EB3A6]">
                Untuk menjaga keamanan, pemanggilan Gemini API hanya dilakukan di server dan
                tidak meminta API key melalui form antarmuka. Tambahkan variabel{' '}
                <code className="font-mono">GEMINI_API_KEY</code> pada Settings &gt; Secrets
                untuk mengaktifkan konsultasi AI langsung.
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Consultation Composer */}
        <Card className="p-5 sm:p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#1B4332] dark:text-[#52B788]" />
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Mulai Konsultasi Baru
            </h3>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Konteks Burung (Opsional)
              </label>
              <Select
                value={selectedBirdId}
                onChange={(e) => setSelectedBirdId(e.target.value)}
              >
                <option value="">Umum / Ringkasan Seluruh Koleksi</option>
                {birds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} — {b.species.commonName} ({b.conditionStatus})
                  </option>
                ))}
              </Select>
              <p className="mt-1 text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                Memilih burung akan melampirkan profil rawatan, kesehatan, mabung, lomba, dan
                cuaca kota Anda secara otomatis.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Topik Konsultasi
              </label>
              <Select
                value={topic}
                onChange={(e) => setTopic(e.target.value as AiTopic)}
              >
                {AI_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Pertanyaan Cepat
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    onClick={() => {
                      setTopic(qp.topic);
                      setQuestion(qp.prompt);
                    }}
                    className="rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/70 px-2.5 py-1.5 text-left text-[11px] font-medium text-[#14241B] transition-colors hover:border-[#1B4332] dark:border-[#243B2F] dark:bg-[#1A2D23] dark:text-[#F2F5F0] dark:hover:border-[#52B788]"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Pertanyaan Anda
              </label>
              <Textarea
                rows={4}
                placeholder="Contoh: Murai saya habis mabung 85%, apakah sudah aman dijemur 20 menit dan dinaikkan jangkriknya?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              disabled={askMutation.isPending}
              className="w-full justify-center"
            >
              <Send className="h-4 w-4" />
              <span>
                {askMutation.isPending ? 'Menganalisis Data...' : 'Kirim Konsultasi'}
              </span>
            </Button>
          </form>
        </Card>

        {/* Latest Answer + History */}
        <div className="space-y-4 lg:col-span-7">
          {latestAnswer && (
            <Card className="border-[#1B4332]/40 p-5 sm:p-6 space-y-3 dark:border-[#52B788]/40">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4332] dark:text-[#52B788]">
                  Jawaban Terbaru · {latestAnswer.topic}
                  {latestAnswer.birdName ? ` · ${latestAnswer.birdName}` : ''}
                </p>
                <span className="font-mono text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                  {latestAnswer.modelUsed}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                {latestAnswer.userQuestion}
              </p>
              <div className="border-t border-[#DDE5DC] pt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#14241B] dark:border-[#243B2F] dark:text-[#F2F5F0]">
                {latestAnswer.aiAnswer}
              </div>
            </Card>
          )}

          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Riwayat Konsultasi
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                {consultations.length} tersimpan
              </span>
            </div>

            {consultations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DDE5DC] p-6 text-center dark:border-[#243B2F]">
                <Bot className="mx-auto h-8 w-8 text-[#52665A] dark:text-[#9EB3A6]" />
                <p className="mt-2 text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  Belum ada riwayat konsultasi AI
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Pilih burung dan ajukan pertanyaan untuk menyimpan rekomendasi terpersonalisasi.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {consultations.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#DDE5DC] p-4 space-y-2.5 dark:border-[#243B2F]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
                          {item.topic}
                          {item.birdName ? ` · ${item.birdName}` : ' · Umum'} ·{' '}
                          <span className="font-mono font-normal text-[#52665A] dark:text-[#9EB3A6]">
                            {new Date(item.createdAt).toLocaleDateString('id-ID')}
                          </span>
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                          {item.userQuestion}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteMutation.mutate(item.id)}
                        aria-label="Hapus riwayat konsultasi"
                      >
                        <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                      </Button>
                    </div>

                    <div className="border-t border-[#DDE5DC] pt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-[#52665A] dark:border-[#243B2F] dark:text-[#9EB3A6]">
                      {item.aiAnswer}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
