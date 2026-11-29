import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createCompetitionLog,
  getLocalYmd,
  updateCompetitionLog,
} from '../../services/api';
import type {
  BirdCompetition,
  CompetitionFieldBehavior,
  CompetitionLog,
  UserBird,
} from '../../types/birdcare';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { Input, Select, Textarea } from '../ui/fields';

const FIELD_BEHAVIORS: CompetitionFieldBehavior[] = [
  'Nagen Satu Titik',
  'Bongkar Isian',
  'Sujud / Gaya Tarung',
  'Ngeruji / Turun Tangkringan',
  'Kurang Bongkar',
  'Stabil Konstan',
];

const logSchema = z.object({
  birdId: z.string().min(1, 'Pilih burung terlebih dahulu'),
  competitionId: z.string().optional(),
  logDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  eventName: z
    .string()
    .trim()
    .min(2, 'Nama gelaran minimal 2 karakter')
    .max(120, 'Maksimal 120 karakter'),
  classCategory: z
    .string()
    .trim()
    .min(2, 'Kelas lomba minimal 2 karakter')
    .max(80, 'Maksimal 80 karakter'),
  gantanganNumber: z.string().trim().max(30).optional(),
  placement: z.string().trim().max(60).optional(),
  staminaScore: z.number().int().min(1).max(5),
  mentalScore: z.number().int().min(1).max(5),
  vocalOutputScore: z.number().int().min(1).max(5),
  fieldBehavior: z.enum([
    'Nagen Satu Titik',
    'Bongkar Isian',
    'Sujud / Gaya Tarung',
    'Ngeruji / Turun Tangkringan',
    'Kurang Bongkar',
    'Stabil Konstan',
  ]),
  weatherCondition: z.string().trim().max(80).optional(),
  efSettingUsed: z.string().trim().max(200).optional(),
  evaluationNotes: z.string().trim().max(600).optional(),
});

type LogFormValues = z.infer<typeof logSchema>;

interface CompetitionLogDialogProps {
  open: boolean;
  onClose: () => void;
  birds: UserBird[];
  competitions?: BirdCompetition[];
  defaultBirdId?: number;
  prefillCompetition?: BirdCompetition | null;
  editingLog?: CompetitionLog | null;
}

export const CompetitionLogDialog: React.FC<CompetitionLogDialogProps> = ({
  open,
  onClose,
  birds,
  competitions = [],
  defaultBirdId,
  prefillCompetition,
  editingLog,
}) => {
  const queryClient = useQueryClient();

  const form = useForm<LogFormValues>({
    resolver: zodResolver(logSchema),
    defaultValues: {
      birdId: defaultBirdId ? String(defaultBirdId) : birds[0] ? String(birds[0].id) : '',
      competitionId: '',
      logDate: getLocalYmd(),
      eventName: '',
      classCategory: '',
      gantanganNumber: '',
      placement: '',
      staminaScore: 4,
      mentalScore: 4,
      vocalOutputScore: 4,
      fieldBehavior: 'Nagen Satu Titik',
      weatherCondition: '',
      efSettingUsed: '',
      evaluationNotes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingLog) {
      form.reset({
        birdId: String(editingLog.birdId),
        competitionId: editingLog.competitionId ? String(editingLog.competitionId) : '',
        logDate: editingLog.logDate,
        eventName: editingLog.eventName,
        classCategory: editingLog.classCategory,
        gantanganNumber: editingLog.gantanganNumber ?? '',
        placement: editingLog.placement ?? '',
        staminaScore: editingLog.staminaScore,
        mentalScore: editingLog.mentalScore,
        vocalOutputScore: editingLog.vocalOutputScore,
        fieldBehavior:
          (editingLog.fieldBehavior as CompetitionFieldBehavior) || 'Nagen Satu Titik',
        weatherCondition: editingLog.weatherCondition ?? '',
        efSettingUsed: editingLog.efSettingUsed ?? '',
        evaluationNotes: editingLog.evaluationNotes ?? '',
      });
    } else if (prefillCompetition) {
      form.reset({
        birdId: String(prefillCompetition.birdId),
        competitionId: String(prefillCompetition.id),
        logDate: prefillCompetition.eventDate,
        eventName: prefillCompetition.eventName,
        classCategory: prefillCompetition.classCategory,
        gantanganNumber: prefillCompetition.gantanganNumber ?? '',
        placement: prefillCompetition.placement ?? '',
        staminaScore: 4,
        mentalScore: 4,
        vocalOutputScore: 4,
        fieldBehavior: 'Nagen Satu Titik',
        weatherCondition: '',
        efSettingUsed: prefillCompetition.preCompNotes ?? '',
        evaluationNotes: '',
      });
    } else {
      form.reset({
        birdId: defaultBirdId ? String(defaultBirdId) : birds[0] ? String(birds[0].id) : '',
        competitionId: '',
        logDate: getLocalYmd(),
        eventName: '',
        classCategory: '',
        gantanganNumber: '',
        placement: '',
        staminaScore: 4,
        mentalScore: 4,
        vocalOutputScore: 4,
        fieldBehavior: 'Nagen Satu Titik',
        weatherCondition: '',
        efSettingUsed: '',
        evaluationNotes: '',
      });
    }
  }, [open, editingLog, prefillCompetition, defaultBirdId, birds, form]);

  const mutation = useMutation({
    mutationFn: async (values: LogFormValues) => {
      const payload = {
        birdId: Number(values.birdId),
        competitionId: values.competitionId ? Number(values.competitionId) : null,
        logDate: values.logDate,
        eventName: values.eventName,
        classCategory: values.classCategory,
        gantanganNumber: values.gantanganNumber || null,
        placement: values.placement || null,
        staminaScore: values.staminaScore,
        mentalScore: values.mentalScore,
        vocalOutputScore: values.vocalOutputScore,
        fieldBehavior: values.fieldBehavior,
        weatherCondition: values.weatherCondition || null,
        efSettingUsed: values.efSettingUsed || null,
        evaluationNotes: values.evaluationNotes || null,
      };
      if (editingLog) {
        return updateCompetitionLog(editingLog.id, payload);
      }
      return createCompetitionLog(payload);
    },
    onSuccess: () => {
      toast.success(
        editingLog
          ? 'Catatan gantangan diperbarui.'
          : 'Evaluasi gantangan berhasil disimpan.'
      );
      queryClient.invalidateQueries({ queryKey: ['competition-logs'] });
      queryClient.invalidateQueries({ queryKey: ['competition-summary'] });
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan catatan gantangan.');
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingLog ? 'Ubah Catatan Gantangan' : 'Catat Evaluasi Gantangan'}
      description="Rekam performa stamina, mental tarung, output suara, dan settingan EF yang dipakai di lapangan."
      maxWidthClass="max-w-2xl"
    >
      <form
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Burung
            </label>
            <Select {...form.register('birdId')}>
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.species.commonName})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tautkan Agenda Lomba (Opsional)
            </label>
            <Select {...form.register('competitionId')}>
              <option value="">Latber / Gantangan Lepas</option>
              {competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.eventDate} · {c.eventName} ({c.classCategory})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Nama Gelaran / Latber
            </label>
            <Input
              placeholder="Contoh: Latpres Gantangan Mandiri"
              {...form.register('eventName')}
            />
            {form.formState.errors.eventName && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {form.formState.errors.eventName.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kelas Lomba
            </label>
            <Input
              placeholder="Contoh: Murai Batu A / Kacer B"
              {...form.register('classCategory')}
            />
            {form.formState.errors.classCategory && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {form.formState.errors.classCategory.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tanggal Gantangan
            </label>
            <Input type="date" {...form.register('logDate')} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                No. Gantangan
              </label>
              <Input placeholder="Contoh: 17" {...form.register('gantanganNumber')} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Hasil / Juara
              </label>
              <Input placeholder="Juara 2 / Koncer" {...form.register('placement')} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[#DDE5DC] pt-4 sm:grid-cols-3 dark:border-[#243B2F]">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Skor Stamina (1-5)
            </label>
            <Select {...form.register('staminaScore', { valueAsNumber: true })}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5 {n === 5 ? '(Prima Penuh)' : n === 1 ? '(Drop)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Skor Mental Tarung (1-5)
            </label>
            <Select {...form.register('mentalScore', { valueAsNumber: true })}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5 {n === 5 ? '(Berani Tampil)' : n === 1 ? '(Down)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Skor Output Vokal (1-5)
            </label>
            <Select {...form.register('vocalOutputScore', { valueAsNumber: true })}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5 {n === 5 ? '(Bongkar Maksimal)' : n === 1 ? '(Bisu)' : ''}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Gaya / Perilaku Lapangan
            </label>
            <Select {...form.register('fieldBehavior')}>
              {FIELD_BEHAVIORS.map((fb) => (
                <option key={fb} value={fb}>
                  {fb}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kondisi Cuaca Lapangan
            </label>
            <Input
              placeholder="Contoh: Cerah berangin / Mendung sejuk"
              {...form.register('weatherCondition')}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Settingan EF yang Digunakan
            </label>
            <Input
              placeholder="Contoh: H-1 Jangkrik 7/7, Hari-H pagi 3 ekor + kroto 1/2 sendok"
              {...form.register('efSettingUsed')}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Catatan Evaluasi Lapangan
            </label>
            <Textarea
              placeholder="Contoh: Awal sesi langsung bongkar cililin, menit ke-7 sempat turun tangkringan karena angin kencang..."
              {...form.register('evaluationNotes')}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Menyimpan...' : 'Simpan Evaluasi'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
