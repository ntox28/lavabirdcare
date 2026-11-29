import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createHealthLog,
  getLocalHHMM,
  getLocalYmd,
  updateHealthLog,
} from '../../services/api';
import type {
  BirdHealthLogWithBird,
  BreathingCondition,
  DroppingsCondition,
  FeatherCondition,
  HealthOverallStatus,
  UserBird,
} from '../../types/birdcare';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Select, Textarea } from '../ui/fields';
import {
  BREATHING_OPTIONS,
  DROPPINGS_OPTIONS,
  FEATHER_OPTIONS,
  HEALTH_STATUS_OPTIONS,
  SYMPTOM_PRESETS,
} from './healthConstants';

const healthFormSchema = z.object({
  birdId: z.string().min(1, 'Pilih burung terlebih dahulu'),
  recordedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal harus berformat YYYY-MM-DD'),
  recordedTime: z
    .string()
    .trim()
    .refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), {
      message: 'Format jam harus HH:MM',
    }),
  overallStatus: z.enum([
    'Prima',
    'Sehat',
    'Kurang Fit',
    'Sakit',
    'Pemulihan',
    'Mabung',
  ]),
  weightGrams: z
    .string()
    .trim()
    .refine(
      (v) =>
        v === '' ||
        (!Number.isNaN(Number(v)) && Number(v) >= 3 && Number(v) <= 2000),
      { message: 'Bobot harus antara 3 - 2000 gram' }
    ),
  appetiteLevel: z.string(),
  droppingsCondition: z.enum([
    'Normal',
    'Agak Encer',
    'Encer / Diare',
    'Kapur Berlebih',
    'Hijau Pekat',
    'Berdarah / Gelap',
  ]),
  activityEnergy: z.string(),
  vocalQuality: z.string(),
  breathingCondition: z.enum(['Normal', 'Ngorok Ringan', 'Sesak / Cekik', 'Serak']),
  featherCondition: z.enum([
    'Rapi',
    'Agak Kusam',
    'Rontok Ringan',
    'Mabung Aktif',
    'Tumbuh Jarum',
  ]),
  symptoms: z.array(z.string()),
  treatmentGiven: z.string().trim().max(400, 'Maksimal 400 karakter'),
  notes: z.string().trim().max(600, 'Maksimal 600 karakter'),
  syncBirdCondition: z.boolean(),
});

type HealthFormValues = z.infer<typeof healthFormSchema>;

interface HealthLogFormDialogProps {
  open: boolean;
  onClose: () => void;
  birds: UserBird[];
  defaultBirdId?: number;
  editingLog?: BirdHealthLogWithBird | null;
}

export const HealthLogFormDialog: React.FC<HealthLogFormDialogProps> = ({
  open,
  onClose,
  birds,
  defaultBirdId,
  editingLog,
}) => {
  const queryClient = useQueryClient();
  const isEditing = Boolean(editingLog);

  const form = useForm<HealthFormValues>({
    resolver: zodResolver(healthFormSchema),
    defaultValues: {
      birdId: defaultBirdId ? String(defaultBirdId) : String(birds[0]?.id ?? ''),
      recordedDate: getLocalYmd(),
      recordedTime: getLocalHHMM(),
      overallStatus: 'Sehat',
      weightGrams: '',
      appetiteLevel: '4',
      droppingsCondition: 'Normal',
      activityEnergy: '4',
      vocalQuality: '4',
      breathingCondition: 'Normal',
      featherCondition: 'Rapi',
      symptoms: [],
      treatmentGiven: '',
      notes: '',
      syncBirdCondition: false,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingLog) {
      form.reset({
        birdId: String(editingLog.birdId),
        recordedDate: editingLog.recordedDate,
        recordedTime: editingLog.recordedTime || '',
        overallStatus: editingLog.overallStatus as HealthOverallStatus,
        weightGrams:
          editingLog.weightGrams !== null && editingLog.weightGrams !== undefined
            ? String(editingLog.weightGrams)
            : '',
        appetiteLevel: String(editingLog.appetiteLevel),
        droppingsCondition: editingLog.droppingsCondition as DroppingsCondition,
        activityEnergy: String(editingLog.activityEnergy),
        vocalQuality: String(editingLog.vocalQuality),
        breathingCondition: editingLog.breathingCondition as BreathingCondition,
        featherCondition: editingLog.featherCondition as FeatherCondition,
        symptoms: editingLog.symptoms ?? [],
        treatmentGiven: editingLog.treatmentGiven || '',
        notes: editingLog.notes || '',
        syncBirdCondition: false,
      });
    } else {
      form.reset({
        birdId: defaultBirdId ? String(defaultBirdId) : String(birds[0]?.id ?? ''),
        recordedDate: getLocalYmd(),
        recordedTime: getLocalHHMM(),
        overallStatus: 'Sehat',
        weightGrams: '',
        appetiteLevel: '4',
        droppingsCondition: 'Normal',
        activityEnergy: '4',
        vocalQuality: '4',
        breathingCondition: 'Normal',
        featherCondition: 'Rapi',
        symptoms: [],
        treatmentGiven: '',
        notes: '',
        syncBirdCondition: false,
      });
    }
  }, [open, editingLog, defaultBirdId, birds, form]);

  const mutation = useMutation({
    mutationFn: async (values: HealthFormValues) => {
      const payload = {
        recordedDate: values.recordedDate,
        recordedTime: values.recordedTime || null,
        overallStatus: values.overallStatus,
        weightGrams: values.weightGrams ? Number(values.weightGrams) : null,
        appetiteLevel: Number(values.appetiteLevel),
        droppingsCondition: values.droppingsCondition,
        activityEnergy: Number(values.activityEnergy),
        vocalQuality: Number(values.vocalQuality),
        breathingCondition: values.breathingCondition,
        featherCondition: values.featherCondition,
        symptoms: values.symptoms,
        treatmentGiven: values.treatmentGiven || null,
        notes: values.notes || null,
        syncBirdCondition: values.syncBirdCondition,
      };
      if (editingLog) {
        return updateHealthLog(editingLog.id, payload);
      }
      return createHealthLog({
        birdId: Number(values.birdId),
        ...payload,
      });
    },
    onSuccess: () => {
      toast.success(
        isEditing
          ? 'Catatan pemeriksaan kesehatan diperbarui.'
          : 'Pemeriksaan kesehatan berhasil dicatat.'
      );
      queryClient.invalidateQueries({ queryKey: ['health-summary'] });
      queryClient.invalidateQueries({ queryKey: ['health-logs'] });
      queryClient.invalidateQueries({ queryKey: ['my-birds'] });
      queryClient.invalidateQueries({ queryKey: ['bird-detail'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan catatan kesehatan.');
    },
  });

  const selectedSymptoms = form.watch('symptoms');

  const toggleSymptom = (symptom: string) => {
    const exists = selectedSymptoms.includes(symptom);
    form.setValue(
      'symptoms',
      exists
        ? selectedSymptoms.filter((s) => s !== symptom)
        : [...selectedSymptoms, symptom]
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Pemeriksaan Kesehatan' : 'Catat Pemeriksaan Kesehatan'}
      description="Pantau bobot badan, kondisi kotoran, nafsu makan, pernapasan, dan vitalitas harian."
      maxWidthClass="max-w-2xl"
    >
      <form
        onSubmit={form.handleSubmit((vals) => mutation.mutate(vals))}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Burung
            </label>
            <Select
              {...form.register('birdId')}
              disabled={isEditing || Boolean(defaultBirdId)}
            >
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.species.commonName})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tanggal
            </label>
            <Input type="date" {...form.register('recordedDate')} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Jam (Opsional)
            </label>
            <Input type="time" {...form.register('recordedTime')} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Status Kondisi Umum
            </label>
            <Select {...form.register('overallStatus')}>
              {HEALTH_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Bobot Badan (gram, opsional)
            </label>
            <Input
              type="number"
              step="0.1"
              min={3}
              max={2000}
              placeholder="Contoh: 32.5"
              {...form.register('weightGrams')}
            />
            {form.formState.errors.weightGrams && (
              <p className="mt-1 text-xs text-[#DC2626]">
                {form.formState.errors.weightGrams.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kondisi Kotoran
            </label>
            <Select {...form.register('droppingsCondition')}>
              {DROPPINGS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Pernapasan
            </label>
            <Select {...form.register('breathingCondition')}>
              {BREATHING_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kondisi Bulu
            </label>
            <Select {...form.register('featherCondition')}>
              {FEATHER_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* 1-5 Vitality Scores */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {(
            [
              { key: 'appetiteLevel', label: 'Nafsu Makan (1–5)' },
              { key: 'activityEnergy', label: 'Energi & Gerak (1–5)' },
              { key: 'vocalQuality', label: 'Kualitas Suara (1–5)' },
            ] as const
          ).map((metric) => {
            const currentVal = form.watch(metric.key);
            return (
              <div key={metric.key}>
                <p className="mb-1.5 text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  {metric.label}
                </p>
                <div className="grid grid-cols-5 gap-1">
                  {['1', '2', '3', '4', '5'].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => form.setValue(metric.key, n)}
                      className={`min-h-[40px] rounded-lg border font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        currentVal === n
                          ? 'border-[#1B4332] bg-[#1B4332] text-[#FAF9F5] dark:border-[#52B788] dark:bg-[#3B825E] dark:text-[#0C1611]'
                          : 'border-[#DDE5DC] bg-white text-[#52665A] hover:text-[#14241B] dark:border-[#243B2F] dark:bg-[#13211A] dark:text-[#9EB3A6]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Gejala yang Teramati (Opsional)
          </p>
          <div className="flex flex-wrap gap-2">
            {SYMPTOM_PRESETS.map((symptom) => {
              const active = selectedSymptoms.includes(symptom);
              return (
                <button
                  key={symptom}
                  type="button"
                  onClick={() => toggleSymptom(symptom)}
                  className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#B58328] bg-[#B58328]/10 text-[#14241B] dark:border-[#D4A64A] dark:bg-[#D4A64A]/15 dark:text-[#F2F5F0]'
                      : 'border-[#DDE5DC] bg-white text-[#52665A] hover:text-[#14241B] dark:border-[#243B2F] dark:bg-[#13211A] dark:text-[#9EB3A6]'
                  }`}
                >
                  {symptom}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tindakan / Obat / Vitamin (Opsional)
            </label>
            <Input
              placeholder="Contoh: Beri multivitamin + karantina hangat"
              {...form.register('treatmentGiven')}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Catatan Observasi (Opsional)
            </label>
            <Textarea
              rows={2}
              placeholder="Catatan perilaku atau perkembangan fisik..."
              {...form.register('notes')}
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/60 px-3.5 py-2.5 dark:border-[#243B2F] dark:bg-[#1A2D23]/60">
          <input
            type="checkbox"
            className="h-4 w-4 rounded accent-[#1B4332]"
            {...form.register('syncBirdCondition')}
          />
          <span className="text-xs font-medium text-[#14241B] dark:text-[#F2F5F0]">
            Perbarui status kondisi burung di profil utama sesuai hasil pemeriksaan ini
          </span>
        </label>

        <div className="flex justify-end gap-3 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending
              ? 'Menyimpan...'
              : isEditing
                ? 'Simpan Perubahan'
                : 'Simpan Pemeriksaan'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
