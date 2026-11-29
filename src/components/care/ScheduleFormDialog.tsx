import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createCareSchedule,
  getLocalYmd,
  updateCareSchedule,
  type CareSchedulePayload,
} from '../../services/api';
import type { CareCategory, CareSchedule, RecurrenceType, UserBird } from '../../types/birdcare';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Select, Textarea } from '../ui/fields';
import { CARE_CATEGORY_OPTIONS, DAY_OF_WEEK_OPTIONS } from './careConstants';

const scheduleFormSchema = z.object({
  birdId: z.string().min(1, 'Pilih burung terlebih dahulu'),
  activityName: z
    .string()
    .trim()
    .min(2, 'Nama aktivitas minimal 2 karakter')
    .max(100, 'Maksimal 100 karakter'),
  category: z.enum([
    'Pengembunan',
    'Pakan',
    'Air Minum',
    'Mandi',
    'Penjemuran',
    'Kebersihan',
    'Istirahat',
    'Pemasteran',
    'Observasi',
  ]),
  scheduledTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Gunakan format jam HH:MM'),
  durationMinutes: z
    .string()
    .trim()
    .refine(
      (v) => !Number.isNaN(Number(v)) && Number(v) >= 1 && Number(v) <= 480,
      { message: 'Durasi harus antara 1 - 480 menit' }
    ),
  recurrenceType: z.enum(['daily', 'every_2_days', 'weekly', 'custom_days', 'once']),
  recurrenceDays: z.array(z.number()),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal mulai tidak valid'),
  endDate: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
      message: 'Format tanggal YYYY-MM-DD',
    }),
  description: z.string().trim().max(400, 'Maksimal 400 karakter').optional(),
  notesAndWarnings: z.string().trim().max(400, 'Maksimal 400 karakter').optional(),
  isActive: z.boolean(),
});

type ScheduleFormValues = z.infer<typeof scheduleFormSchema>;

interface ScheduleFormDialogProps {
  open: boolean;
  onClose: () => void;
  birds: UserBird[];
  defaultBirdId?: number;
  editingSchedule?: CareSchedule | null;
}

export const ScheduleFormDialog: React.FC<ScheduleFormDialogProps> = ({
  open,
  onClose,
  birds,
  defaultBirdId,
  editingSchedule,
}) => {
  const queryClient = useQueryClient();
  const isEditing = Boolean(editingSchedule);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ScheduleFormValues>({
    resolver: zodResolver(scheduleFormSchema),
    defaultValues: {
      birdId: defaultBirdId ? String(defaultBirdId) : String(birds[0]?.id ?? ''),
      activityName: '',
      category: 'Pakan',
      scheduledTime: '07:00',
      durationMinutes: '20',
      recurrenceType: 'daily',
      recurrenceDays: [1, 3, 5],
      startDate: getLocalYmd(),
      endDate: '',
      description: '',
      notesAndWarnings: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingSchedule) {
      reset({
        birdId: String(editingSchedule.birdId),
        activityName: editingSchedule.activityName,
        category: editingSchedule.category as CareCategory,
        scheduledTime: editingSchedule.scheduledTime,
        durationMinutes: String(editingSchedule.durationMinutes),
        recurrenceType: editingSchedule.recurrenceType as RecurrenceType,
        recurrenceDays: editingSchedule.recurrenceDays ?? [],
        startDate: editingSchedule.startDate,
        endDate: editingSchedule.endDate ?? '',
        description: editingSchedule.description ?? '',
        notesAndWarnings: editingSchedule.notesAndWarnings ?? '',
        isActive: editingSchedule.isActive,
      });
    } else {
      reset({
        birdId: defaultBirdId ? String(defaultBirdId) : String(birds[0]?.id ?? ''),
        activityName: '',
        category: 'Pakan',
        scheduledTime: '07:00',
        durationMinutes: '20',
        recurrenceType: 'daily',
        recurrenceDays: [1, 3, 5],
        startDate: getLocalYmd(),
        endDate: '',
        description: '',
        notesAndWarnings: '',
        isActive: true,
      });
    }
  }, [open, editingSchedule, defaultBirdId, birds, reset]);

  const recurrenceType = watch('recurrenceType');
  const recurrenceDays = watch('recurrenceDays');

  const toggleDay = (dayVal: number) => {
    const exists = recurrenceDays.includes(dayVal);
    if (exists) {
      setValue(
        'recurrenceDays',
        recurrenceDays.filter((d) => d !== dayVal),
        { shouldDirty: true }
      );
    } else {
      setValue('recurrenceDays', [...recurrenceDays, dayVal], { shouldDirty: true });
    }
  };

  const mutation = useMutation({
    mutationFn: async (values: ScheduleFormValues) => {
      const payload: CareSchedulePayload = {
        birdId: Number(values.birdId),
        activityName: values.activityName,
        category: values.category,
        scheduledTime: values.scheduledTime,
        durationMinutes: Number(values.durationMinutes),
        recurrenceType: values.recurrenceType,
        recurrenceDays:
          values.recurrenceType === 'weekly' || values.recurrenceType === 'custom_days'
            ? values.recurrenceDays
            : [],
        startDate: values.startDate,
        endDate: values.endDate || null,
        description: values.description || null,
        notesAndWarnings: values.notesAndWarnings || null,
        isActive: values.isActive,
      };

      if (editingSchedule) {
        const { birdId: _ignored, ...updatePatch } = payload;
        return updateCareSchedule(editingSchedule.id, updatePatch);
      }
      return createCareSchedule(payload);
    },
    onSuccess: () => {
      toast.success(
        isEditing
          ? 'Jadwal perawatan diperbarui (riwayat lama tetap aman).'
          : 'Jadwal perawatan baru berhasil dibuat.'
      );
      queryClient.invalidateQueries({ queryKey: ['care-schedules'] });
      queryClient.invalidateQueries({ queryKey: ['care-daily'] });
      queryClient.invalidateQueries({ queryKey: ['care-calendar'] });
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan jadwal perawatan.');
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Jadwal Perawatan' : 'Buat Jadwal Perawatan Baru'}
      description="Sesuaikan jadwal per burung tanpa memengaruhi template global maupun histori aktivitas sebelumnya."
      maxWidthClass="max-w-2xl"
    >
      <form
        onSubmit={handleSubmit((vals) => mutation.mutate(vals))}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Burung
            </label>
            <Select {...register('birdId')} disabled={isEditing}>
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.species.commonName})
                </option>
              ))}
            </Select>
            {errors.birdId && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.birdId.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kategori Aktivitas
            </label>
            <Select {...register('category')}>
              {CARE_CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Nama Aktivitas
          </label>
          <Input
            placeholder="Contoh: Penjemuran Pagi Terukur / Ganti Air & Cek Voer"
            {...register('activityName')}
          />
          {errors.activityName && (
            <p className="mt-1 text-xs text-[#B91C1C]">{errors.activityName.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Jam Terjadwal
            </label>
            <Input type="time" {...register('scheduledTime')} />
            {errors.scheduledTime && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.scheduledTime.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Durasi (Menit)
            </label>
            <Input
              type="number"
              min={1}
              max={480}
              {...register('durationMinutes')}
            />
            {errors.durationMinutes && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {errors.durationMinutes.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Pengulangan
            </label>
            <Select {...register('recurrenceType')}>
              <option value="daily">Setiap Hari</option>
              <option value="every_2_days">2 Hari Sekali</option>
              <option value="weekly">Mingguan</option>
              <option value="custom_days">Hari Tertentu</option>
              <option value="once">Sekali Saja</option>
            </Select>
          </div>
        </div>

        {(recurrenceType === 'weekly' || recurrenceType === 'custom_days') && (
          <div>
            <label className="mb-2 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Pilih Hari Pelaksanaan
            </label>
            <div className="flex flex-wrap gap-2">
              {DAY_OF_WEEK_OPTIONS.map((d) => {
                const selected = recurrenceDays.includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => toggleDay(d.value)}
                    className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1B4332] bg-[#1B4332] text-white dark:border-[#3B825E] dark:bg-[#3B825E] dark:text-[#0C1611]'
                        : 'border-[#DDE5DC] bg-white text-[#52665A] hover:border-[#1B4332] dark:border-[#243B2F] dark:bg-[#0C1611] dark:text-[#9EB3A6]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tanggal Mulai
            </label>
            <Input type="date" {...register('startDate')} />
            {errors.startDate && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.startDate.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tanggal Berakhir (Opsional)
            </label>
            <Input type="date" {...register('endDate')} />
            {errors.endDate && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.endDate.message}</p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Deskripsi Pelaksanaan
          </label>
          <Textarea
            placeholder="Langkah ringkas atau takaran spesifik untuk burung ini..."
            {...register('description')}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Catatan &amp; Peringatan Khusus
          </label>
          <Input
            placeholder="Contoh: Hentikan jemur jika burung membuka paruh"
            {...register('notesAndWarnings')}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/60 px-3.5 py-2.5 dark:border-[#243B2F] dark:bg-[#1A2D23]/60">
          <input
            type="checkbox"
            className="h-4 w-4 rounded accent-[#1B4332]"
            {...register('isActive')}
          />
          <span className="text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
            Jadwal aktif pada checklist harian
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
                : 'Buat Jadwal'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
