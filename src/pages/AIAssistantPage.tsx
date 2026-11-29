import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Clock,
  LogIn,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import {
  deleteAiConsultationRecord,
  fetchAiConsultations,
  fetchUserBirds,
} from '../services/api';
import type { AiTopic } from '../types/birdcare';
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

const QUICK_PROMPTS: Array<{ topic: AiTopic; label: string }> = [
  {
    topic: 'Rawatan Harian',
    label: 'Evaluasi settingan pakan & jemur',
  },
  {
    topic: 'Setting Lomba',
    label: 'Persiapan H-3 menuju lomba',
  },
  {
    topic: 'Kesehatan & Mabung',
    label: 'Rawatan saat fase mabung',
  },
  {
    topic: 'Pemasteran',
    label: 'Strategi pemasteran efektif',
  },
];

export const AIAssistantPage: React.FC = () => {
  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const queryClient = useQueryClient();

  const [selectedBirdId, setSelectedBirdId] = useState<string>('');
  const [topic, setTopic] = useState<AiTopic>('Rawatan Harian');
  const [question, setQuestion] = useState('');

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

  const deleteMutation = useMutation({
    mutationFn: deleteAiConsultationRecord,
    onSuccess: () => {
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

  const DevelopmentNotice = () => (
    <Card className="border-[#B58328]/40 bg-[#FAF9F5] p-5 dark:border-[#D4A64A]/40 dark:bg-[#1A2D23]">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B58328]/15 text-[#B58328] dark:bg-[#D4A64A]/15 dark:text-[#D4A64A]">
          <Clock className="h-5 w-5" />
        </div>
        <div className="space-y-1 text-sm leading-relaxed text-[#14241B] dark:text-[#F2F5F0]">
          <p className="font-display text-base font-semibold">
            Fitur Asisten AI Sedang Dalam Pengembangan
          </p>
          <p className="text-xs leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
            Layanan konsultasi pintar saat ini dinonaktifkan sementara untuk proses
            penyempurnaan sistem. Seluruh fitur utama seperti koleksi burung, rawatan
            harian, pemantauan kesehatan, analisis cuaca, mastering audio, dan agenda
            lomba tetap dapat digunakan seperti biasa.
          </p>
        </div>
      </div>
    </Card>
  );

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <DevelopmentNotice />

        <Card className="p-8 text-center">
          <Bot className="mx-auto h-10 w-10 text-[#1B4332] dark:text-[#52B788]" />
          <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Asisten AI BirdCare
          </h2>
          <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Fitur ini akan segera hadir untuk membantu menganalisis rawatan harian,
            kesehatan, cuaca, dan persiapan lomba burung Anda.
          </p>
          <div className="mt-6 flex justify-center">
            <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
              <LogIn className="h-4 w-4" />
              <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const consultations = consultData?.consultations ?? [];

  const handleDisabledSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast.info('Fitur Asisten AI sedang dalam pengembangan.');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
          Konsultasi Perawatan Burung
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
          Asisten AI Perawatan Burung
        </h2>
        <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Pendamping konsultasi rawatan harian, kondisi kesehatan/mabung, histori
          gantangan, dan penyesuaian cuaca lokal.
        </p>
      </div>

      <DevelopmentNotice />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Consultation Composer (Disabled during development) */}
        <Card className="p-5 sm:p-6 lg:col-span-5 space-y-4 opacity-75">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#1B4332] dark:text-[#52B788]" />
              <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Mulai Konsultasi Baru
              </h3>
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
              Segera Hadir
            </span>
          </div>

          <form onSubmit={handleDisabledSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Konteks Burung (Opsional)
              </label>
              <Select
                value={selectedBirdId}
                onChange={(e) => setSelectedBirdId(e.target.value)}
                disabled
              >
                <option value="">Umum / Ringkasan Seluruh Koleksi</option>
                {birds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} — {b.species.commonName} ({b.conditionStatus})
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Topik Konsultasi
              </label>
              <Select
                value={topic}
                onChange={(e) => setTopic(e.target.value as AiTopic)}
                disabled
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
                    disabled
                    className="cursor-not-allowed rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/70 px-2.5 py-1.5 text-left text-[11px] font-medium text-[#52665A] dark:border-[#243B2F] dark:bg-[#1A2D23] dark:text-[#9EB3A6]"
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
                disabled
                placeholder="Fitur konsultasi AI sedang dalam tahap pengembangan dan akan segera aktif kembali."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </div>

            <Button type="submit" disabled className="w-full justify-center">
              <Clock className="h-4 w-4" />
              <span>Sedang Dalam Pengembangan</span>
            </Button>
          </form>
        </Card>

        {/* History */}
        <div className="space-y-4 lg:col-span-7">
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
                  Asisten AI Sedang Dalam Pengembangan
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Riwayat konsultasi akan tampil di sini setelah layanan Asisten AI
                  diaktifkan kembali.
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
