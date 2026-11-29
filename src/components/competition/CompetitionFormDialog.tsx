import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createCompetition,
  getLocalYmd,
  updateCompetition,
} from '../../services/api';
import type {
  BirdCompetition,
  CompetitionStatus,
  UserBird,
} from '../../types/birdcare';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { Input, Select, Textarea } from '../ui/fields';

const competitionFormSchema = z.object({
  birdId: z.string().min(1, 'Pilih burung terlebih dahulu'),
  eventName: z
    .string()
    .trim()
    .min(2, 'Nama lomba minimal 2 karakter')
    .max(120, 'Maksimal 120 karakter'),
  organizer: z.string().trim().max(100, 'Maksimal 100 karakter').optional(),
  location: z.string().trim().max(140, 'Maksimal 140 karakter').optional(),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  eventTime: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), {
      message: 'Format jam harus HH:MM',
    }),
  classCategory: z
    .string()
    .trim()
    .min(2, 'Kelas lomba minimal 2 karakter')
    .max(80, 'Maksimal 80 karakter'),
  ticketPrice: z.string().trim().optional(),
  gantanganNumber: z.string().trim().max(30, 'Maksimal 30 karakter').optional(),
  status: z.enum(['Terjadwal', 'Persiapan', 'Selesai', 'Batal']),
  placement: z.string().trim().max(60, 'Maksimal 60 karakter').optional(),
  preCompNotes: z.string().trim().max(500, 'Maksimal 500 karakter').optional(),
  scoreNotes: z.string().trim().max(400, 'Maksimal 400 karakter').optional(),
});

type CompetitionFormValues = z.infer<typeof competitionFormSchema>;

interface CompetitionFormDialogProps {
  open: boolean;
  onClose: () => void;
  birds: UserBird[];
  defaultBirdId?: number;
  editingCompetition?: BirdCompetition | null;
}

export const CompetitionFormDialog: React.FC<CompetitionFormDialogProps> = ({
  open,
  onClose,
  birds,
  defaultBirdId,
  editingCompetition,
}) => {
  const queryClient = useQueryClient();

  const form = useForm<CompetitionFormValues>({
    resolver: zodResolver(competitionFormSchema),
    defaultValues: {
      birdId: defaultBirdId ? String(defaultBirdId) : birds[0] ? String(birds[0].id) : '',
      eventName: '',
      organizer: '',
      location: '',
      eventDate: getLocalYmd(),
      eventTime: '09:00',
      classCategory: '',
      ticketPrice: '',
      gantanganNumber: '',
      status: 'Terjadwal',
      placement: '',
      preCompNotes: '',
      scoreNotes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingCompetition) {
      form.reset({
        birdId: String(editingCompetition.birdId),
        eventName: editingCompetition.eventName,
        organizer: editingCompetition.organizer ?? '',
        location: editingCompetition.location ?? '',
        eventDate: editingCompetition.eventDate,
        eventTime: editingCompetition.eventTime ?? '',
        classCategory: editingCompetition.classCategory,
        ticketPrice:
          editingCompetition.ticketPrice !== null
            ? String(editingCompetition.ticketPrice)
            : '',
        gantanganNumber: editingCompetition.gantanganNumber ?? '',
        status: (editingCompetition.status as CompetitionStatus) || 'Terjadwal',
        placement: editingCompetition.placement ?? '',
        preCompNotes: editingCompetition.preCompNotes ?? '',
        scoreNotes: editingCompetition.scoreNotes ?? '',
      });
    } else {
      form.reset({
        birdId: defaultBirdId ? String(defaultBirdId) : birds[0] ? String(birds[0].id) : '',
        eventName: '',
        organizer: '',
        location: '',
        eventDate: getLocalYmd(),
        eventTime: '09:00',
        classCategory: '',
        ticketPrice: '',
        gantanganNumber: '',
        status: 'Terjadwal',
        placement: '',
        preCompNotes: '',
        scoreNotes: '',
      });
    }
  }, [open, editingCompetition, defaultBirdId, birds, form]);

  const mutation = useMutation({
    mutationFn: async (values: CompetitionFormValues) => {
      const parsedTicket =
        values.ticketPrice && !Number.isNaN(Number(values.ticketPrice))
          ? Number.parseInt(values.ticketPrice, 10)
          : null;

      const payload = {
        birdId: Number(values.birdId),
        eventName: values.eventName,
        organizer: values.organizer || null,
        location: values.location || null,
        eventDate: values.eventDate,
        eventTime: values.eventTime || null,
        classCategory: values.classCategory,
        ticketPrice: parsedTicket,
        gantanganNumber: values.gantanganNumber || null,
        status: values.status,
        placement: values.placement || null,
        preCompNotes: values.preCompNotes || null,
        scoreNotes: values.scoreNotes || null,
      };

      if (editingCompetition) {
        return updateCompetition(editingCompetition.id, payload);
      }
      return createCompetition(payload);
    },
    onSuccess: () => {
      toast.success(
        editingCompetition
          ? 'Agenda lomba berhasil diperbarui.'
          : 'Agenda lomba dan checklist H-7 berhasil dibuat.'
      );
      queryClient.invalidateQueries({ queryKey: ['competitions'] });
      queryClient.invalidateQueries({ queryKey: ['competition-summary'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan agenda lomba.');
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingCompetition ? 'Ubah Agenda Lomba' : 'Jadwalkan Lomba / Latber'}
      description={
        editingCompetition
          ? 'Perbarui detail kelas, nomor gantangan, atau hasil lomba.'
          : 'Checklist persiapan H-7 sampai Hari-H akan dibuat otomatis untuk burung terpilih.'
      }
      maxWidthClass="max-w-2xl"
    >
      <form
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Burung Gacoan
            </label>
            <Select {...form.register('birdId')}>
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.species.commonName})
                </option>
              ))}
            </Select>
            {form.formState.errors.birdId && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {form.formState.errors.birdId.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Status Agenda
            </label>
            <Select {...form.register('status')}>
              <option value="Terjadwal">Terjadwal</option>
              <option value="Persiapan">Persiapan H-7</option>
              <option value="Selesai">Selesai</option>
              <option value="Batal">Batal</option>
            </Select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Nama Gelaran / Event Lomba
            </label>
            <Input
              placeholder="Contoh: Piala Bupati Cup / Latpres Minggu Ceria"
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
              Kelas / Kategori Tiket
            </label>
            <Input
              placeholder="Contoh: Murai Batu Umum A / Cucak Ijo B"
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
              Penyelenggara / EO
            </label>
            <Input
              placeholder="Contoh: BnR / Ronggolawe / Oriq Jaya"
              {...form.register('organizer')}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tanggal Lomba
            </label>
            <Input type="date" {...form.register('eventDate')} />
            {form.formState.errors.eventDate && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {form.formState.errors.eventDate.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Jam Mulai Sesi (Opsional)
            </label>
            <Input type="time" {...form.register('eventTime')} />
            {form.formState.errors.eventTime && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {form.formState.errors.eventTime.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Lokasi Gantangan
            </label>
            <Input
              placeholder="Contoh: Lapangan Taman Wiladatika Cibubur"
              {...form.register('location')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                No. Gantangan
              </label>
              <Input placeholder="Contoh: 24" {...form.register('gantanganNumber')} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Harga Tiket (Rp)
              </label>
              <Input
                type="number"
                min={0}
                placeholder="100000"
                {...form.register('ticketPrice')}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Peringkat / Hasil (Jika Sudah Selesai)
            </label>
            <Input
              placeholder="Contoh: Juara 1 / Koncer A / Masuk 10 Besar"
              {...form.register('placement')}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Catatan Hasil Juri
            </label>
            <Input
              placeholder="Contoh: Bendera koncer A 3, B 1"
              {...form.register('scoreNotes')}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Catatan Settingan Pra-Lomba
            </label>
            <Textarea
              placeholder="Contoh: H-2 jangkrik naik 7/7, H-1 mandi sore jam 16.00, hari-H kroto 1 sendok sebelum naik..."
              {...form.register('preCompNotes')}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending
              ? 'Menyimpan...'
              : editingCompetition
                ? 'Simpan Perubahan'
                : 'Simpan Agenda'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
