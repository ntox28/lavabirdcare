import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createMoultingCycle,
  getLocalYmd,
  updateMoultingCycle,
} from '../../services/api';
import type {
  BirdMoultingCycle,
  MoultingPhase,
  UserBird,
} from '../../types/birdcare';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Select, Textarea } from '../ui/fields';
import { FEATHER_DROP_OPTIONS, MOULTING_PHASE_OPTIONS } from './healthConstants';

const moultingFormSchema = z.object({
  birdId: z.string().min(1, 'Pilih burung terlebih dahulu'),
  cycleName: z
    .string()
    .trim()
    .min(2, 'Nama siklus minimal 2 karakter')
    .max(100, 'Maksimal 100 karakter'),
  phase: z.enum([
    'Pra-Mabung',
    'Rontok Bulu',
    'Tumbuh Bulu Jarum',
    'Pengeringan & Dokor',
    'Selesai / Tuntas',
  ]),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal mulai harus berformat YYYY-MM-DD'),
  endDate: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), {
      message: 'Tanggal selesai harus berformat YYYY-MM-DD',
    }),
  featherDropIntensity: z.enum(['Ringan', 'Sedang', 'Ambrol Total']),
  wingTailProgressPercent: z
    .string()
    .refine(
      (v) => !Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100,
      { message: 'Progres bulu harus 0 - 100%' }
    ),
  masteringFocus: z.string().trim().max(300, 'Maksimal 300 karakter'),
  careAdjustmentsNote: z.string().trim().max(400, 'Maksimal 400 karakter'),
  isActive: z.boolean(),
  syncBirdCondition: z.boolean(),
});

type MoultingFormValues = z.infer<typeof moultingFormSchema>;

interface MoultingCycleDialogProps {
  open: boolean;
  onClose: () => void;
  birds: UserBird[];
  defaultBirdId?: number;
  editingCycle?: BirdMoultingCycle | null;
}

export const MoultingCycleDialog: React.FC<MoultingCycleDialogProps> = ({
  open,
  onClose,
  birds,
  defaultBirdId,
  editingCycle,
}) => {
  const queryClient = useQueryClient();
  const isEditing = Boolean(editingCycle);

  const form = useForm<MoultingFormValues>({
    resolver: zodResolver(moultingFormSchema),
    defaultValues: {
      birdId: defaultBirdId ? String(defaultBirdId) : String(birds[0]?.id ?? ''),
      cycleName: 'Siklus Mabung 2026',
      phase: 'Rontok Bulu',
      startDate: getLocalYmd(),
      endDate: '',
      featherDropIntensity: 'Sedang',
      wingTailProgressPercent: '20',
      masteringFocus: '',
      careAdjustmentsNote: '',
      isActive: true,
      syncBirdCondition: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingCycle) {
      form.reset({
        birdId: String(editingCycle.birdId),
        cycleName: editingCycle.cycleName,
        phase: editingCycle.phase as MoultingPhase,
        startDate: editingCycle.startDate,
        endDate: editingCycle.endDate || '',
        featherDropIntensity:
          (editingCycle.featherDropIntensity as 'Ringan' | 'Sedang' | 'Ambrol Total') ||
          'Sedang',
        wingTailProgressPercent: String(editingCycle.wingTailProgressPercent),
        masteringFocus: editingCycle.masteringFocus || '',
        careAdjustmentsNote: editingCycle.careAdjustmentsNote || '',
        isActive: editingCycle.isActive,
        syncBirdCondition: false,
      });
    } else {
      form.reset({
        birdId: defaultBirdId ? String(defaultBirdId) : String(birds[0]?.id ?? ''),
        cycleName: `Siklus Mabung ${new Date().getFullYear()}`,
        phase: 'Rontok Bulu',
        startDate: getLocalYmd(),
        endDate: '',
        featherDropIntensity: 'Sedang',
        wingTailProgressPercent: '15',
        masteringFocus: '',
        careAdjustmentsNote: '',
        isActive: true,
        syncBirdCondition: true,
      });
    }
  }, [open, editingCycle, defaultBirdId, birds, form]);

  const mutation = useMutation({
    mutationFn: async (values: MoultingFormValues) => {
      const payload = {
        cycleName: values.cycleName,
        phase: values.phase,
        startDate: values.startDate,
        endDate: values.endDate || null,
        featherDropIntensity: values.featherDropIntensity,
        wingTailProgressPercent: Number(values.wingTailProgressPercent),
        masteringFocus: values.masteringFocus || null,
        careAdjustmentsNote: values.careAdjustmentsNote || null,
        isActive: values.phase === 'Selesai / Tuntas' ? false : values.isActive,
        syncBirdCondition: values.syncBirdCondition,
      };
      if (editingCycle) {
        return updateMoultingCycle(editingCycle.id, payload);
      }
      return createMoultingCycle({
        birdId: Number(values.birdId),
        ...payload,
      });
    },
    onSuccess: () => {
      toast.success(
        isEditing
          ? 'Perkembangan fase mabung berhasil diperbarui.'
          : 'Siklus mabung baru berhasil dicatat.'
      );
      queryClient.invalidateQueries({ queryKey: ['moulting-cycles'] });
      queryClient.invalidateQueries({ queryKey: ['health-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-birds'] });
      queryClient.invalidateQueries({ queryKey: ['bird-detail'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan data siklus mabung.');
    },
  });

  const progressVal = Number(form.watch('wingTailProgressPercent') || '0');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Perbarui Fase Mabung' : 'Catat Siklus Mabung Baru'}
      description="Pantau tahap rontok, pertumbuhan bulu jarum/dorong ekor, serta fokus pemasteran."
      maxWidthClass="max-w-2xl"
    >
      <form
        onSubmit={form.handleSubmit((vals) => mutation.mutate(vals))}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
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
              Nama Siklus
            </label>
            <Input
              placeholder="Contoh: Mabung ke-2 Akhir Tahun"
              {...form.register('cycleName')}
            />
            {form.formState.errors.cycleName && (
              <p className="mt-1 text-xs text-[#DC2626]">
                {form.formState.errors.cycleName.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tahap / Fase Mabung
            </label>
            <Select {...form.register('phase')}>
              {MOULTING_PHASE_OPTIONS.map((ph) => (
                <option key={ph} value={ph}>
                  {ph}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Intensitas Rontok Bulu
            </label>
            <Select {...form.register('featherDropIntensity')}>
              {FEATHER_DROP_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tanggal Mulai
            </label>
            <Input type="date" {...form.register('startDate')} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tanggal Tuntas (Opsional)
            </label>
            <Input type="date" {...form.register('endDate')} />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            <span>Progres Pertumbuhan Bulu Sayap &amp; Ekor</span>
            <span className="font-mono tabular-nums text-[#1B4332] dark:text-[#52B788]">
              {progressVal}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            className="w-full accent-[#1B4332] cursor-pointer"
            {...form.register('wingTailProgressPercent')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Fokus Pemasteran Selama Mabung
            </label>
            <Textarea
              rows={2}
              placeholder="Contoh: Cililin + kapas tembak volume pelan 15-20%..."
              {...form.register('masteringFocus')}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Penyesuaian Rawatan (Krodong / Mandi / EF)
            </label>
            <Textarea
              rows={2}
              placeholder="Contoh: Full krodong, stop jemur, naikkan kroto 2x seminggu..."
              {...form.register('careAdjustmentsNote')}
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/60 px-3.5 py-2.5 dark:border-[#243B2F] dark:bg-[#1A2D23]/60">
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-[#1B4332]"
              {...form.register('isActive')}
            />
            <span className="text-xs font-medium text-[#14241B] dark:text-[#F2F5F0]">
              Siklus mabung sedang aktif berlangsung
            </span>
          </label>

          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/60 px-3.5 py-2.5 dark:border-[#243B2F] dark:bg-[#1A2D23]/60">
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-[#1B4332]"
              {...form.register('syncBirdCondition')}
            />
            <span className="text-xs font-medium text-[#14241B] dark:text-[#F2F5F0]">
              Sinkronkan status kondisi burung di profil utama (Mabung / Prima)
            </span>
          </label>
        </div>

        <div className="flex justify-end gap-3 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending
              ? 'Menyimpan...'
              : isEditing
                ? 'Simpan Fase Mabung'
                : 'Mulai Pantau Mabung'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
