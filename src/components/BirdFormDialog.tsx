import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Dialog } from './ui/dialog';
import { Button } from './ui/button';
import { Input, Select, Textarea } from './ui/fields';
import type { BirdSpecies, UserBird } from '../types/birdcare';
import type { BirdMutationPayload } from '../services/api';

const birdFormSchema = z.object({
  speciesId: z.string().min(1, 'Pilih jenis burung terlebih dahulu'),
  name: z
    .string()
    .trim()
    .min(2, 'Nama burung minimal 2 karakter')
    .max(60, 'Nama burung maksimal 60 karakter'),
  ringNumber: z.string().trim().max(30, 'Maksimal 30 karakter').optional(),
  gender: z.enum(['Jantan', 'Betina', 'Belum Diketahui']),
  ageMonths: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 360), {
      message: 'Usia harus antara 0 - 360 bulan',
    }),
  conditionStatus: z.enum(['Prima', 'Mabung', 'Birahi', 'Kurang Fit', 'Siap Lomba']),
  temperament: z.enum(['Jinak', 'Stabil', 'Agresif', 'Giras']),
  sunbathingMinutes: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 180), {
      message: 'Durasi jemur harus 0 - 180 menit',
    }),
  dailyFeedingPlan: z.string().trim().max(300, 'Maksimal 300 karakter').optional(),
  customCareNotes: z.string().trim().max(500, 'Maksimal 500 karakter').optional(),
  isCompetitionReady: z.boolean(),
});

type BirdFormValues = z.infer<typeof birdFormSchema>;

interface BirdFormDialogProps {
  open: boolean;
  onClose: () => void;
  speciesList: BirdSpecies[];
  editingBird?: UserBird | null;
  isSubmitting: boolean;
  onSubmitForm: (payload: BirdMutationPayload) => Promise<void>;
}

export const BirdFormDialog: React.FC<BirdFormDialogProps> = ({
  open,
  onClose,
  speciesList,
  editingBird,
  isSubmitting,
  onSubmitForm,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BirdFormValues>({
    resolver: zodResolver(birdFormSchema),
    defaultValues: {
      speciesId: String(speciesList[0]?.id ?? 1),
      name: '',
      ringNumber: '',
      gender: 'Jantan',
      ageMonths: '',
      conditionStatus: 'Prima',
      temperament: 'Stabil',
      sunbathingMinutes: '45',
      dailyFeedingPlan: '',
      customCareNotes: '',
      isCompetitionReady: false,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingBird) {
      reset({
        speciesId: String(editingBird.speciesId),
        name: editingBird.name,
        ringNumber: editingBird.ringNumber ?? '',
        gender: (editingBird.gender as BirdFormValues['gender']) || 'Jantan',
        ageMonths:
          editingBird.ageMonths !== null && editingBird.ageMonths !== undefined
            ? String(editingBird.ageMonths)
            : '',
        conditionStatus:
          (editingBird.conditionStatus as BirdFormValues['conditionStatus']) || 'Prima',
        temperament:
          (editingBird.temperament as BirdFormValues['temperament']) || 'Stabil',
        sunbathingMinutes:
          editingBird.sunbathingMinutes !== null &&
          editingBird.sunbathingMinutes !== undefined
            ? String(editingBird.sunbathingMinutes)
            : '',
        dailyFeedingPlan: editingBird.dailyFeedingPlan ?? '',
        customCareNotes: editingBird.customCareNotes ?? '',
        isCompetitionReady: editingBird.isCompetitionReady,
      });
    } else {
      const defaultSpecies = speciesList[0];
      reset({
        speciesId: String(defaultSpecies?.id ?? 1),
        name: '',
        ringNumber: '',
        gender: 'Jantan',
        ageMonths: '',
        conditionStatus: 'Prima',
        temperament: 'Stabil',
        sunbathingMinutes: defaultSpecies
          ? String(defaultSpecies.recommendedSunMinutes)
          : '45',
        dailyFeedingPlan: '',
        customCareNotes: '',
        isCompetitionReady: false,
      });
    }
  }, [open, editingBird, speciesList, reset]);

  const selectedSpeciesId = watch('speciesId');

  useEffect(() => {
    if (!editingBird && selectedSpeciesId) {
      const sp = speciesList.find((s) => s.id === Number(selectedSpeciesId));
      if (sp) {
        setValue('sunbathingMinutes', String(sp.recommendedSunMinutes));
      }
    }
  }, [selectedSpeciesId, editingBird, speciesList, setValue]);

  const handleValidSubmit = async (values: BirdFormValues) => {
    await onSubmitForm({
      speciesId: Number(values.speciesId),
      name: values.name,
      ringNumber: values.ringNumber || null,
      gender: values.gender,
      ageMonths: values.ageMonths ? Number(values.ageMonths) : null,
      conditionStatus: values.conditionStatus,
      temperament: values.temperament,
      sunbathingMinutes: values.sunbathingMinutes ? Number(values.sunbathingMinutes) : null,
      dailyFeedingPlan: values.dailyFeedingPlan || null,
      customCareNotes: values.customCareNotes || null,
      isCompetitionReady: values.isCompetitionReady,
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingBird ? `Edit ${editingBird.name}` : 'Tambah Burung ke Koleksi'}
      description="Catat identitas, kondisi terkini, dan penyesuaian rawatan harian burung Anda."
    >
      <form onSubmit={handleSubmit(handleValidSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Jenis / Spesies Burung
            </label>
            <Select {...register('speciesId')}>
              {speciesList.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.commonName} ({sp.category})
                </option>
              ))}
            </Select>
            {errors.speciesId && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.speciesId.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Nama Panggilan Burung
            </label>
            <Input
              placeholder="Contoh: Jaka Tarub"
              {...register('name')}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.name.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Nomor Ring (Opsional)
            </label>
            <Input placeholder="Contoh: LAVA-014" {...register('ringNumber')} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Jenis Kelamin
            </label>
            <Select {...register('gender')}>
              <option value="Jantan">Jantan</option>
              <option value="Betina">Betina</option>
              <option value="Belum Diketahui">Belum Diketahui</option>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Usia (Bulan)
            </label>
            <Input
              type="number"
              min={0}
              max={360}
              placeholder="Contoh: 18"
              {...register('ageMonths')}
            />
            {errors.ageMonths && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.ageMonths.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kondisi Saat Ini
            </label>
            <Select {...register('conditionStatus')}>
              <option value="Prima">Prima</option>
              <option value="Siap Lomba">Siap Lomba</option>
              <option value="Birahi">Birahi</option>
              <option value="Mabung">Mabung</option>
              <option value="Kurang Fit">Kurang Fit</option>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Karakter / Temperamen
            </label>
            <Select {...register('temperament')}>
              <option value="Stabil">Stabil</option>
              <option value="Jinak">Jinak</option>
              <option value="Agresif">Agresif</option>
              <option value="Giras">Giras</option>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Target Jemur (Menit)
            </label>
            <Input
              type="number"
              min={0}
              max={180}
              placeholder="45"
              {...register('sunbathingMinutes')}
            />
            {errors.sunbathingMinutes && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {errors.sunbathingMinutes.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Setelan Pakan Harian (Opsional)
          </label>
          <Input
            placeholder="Contoh: Jangkrik 5 pagi / 5 sore, kroto Rabu & Sabtu"
            {...register('dailyFeedingPlan')}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Catatan Perawatan Individu
          </label>
          <Textarea
            placeholder="Catatan karakter suara, pemicu birahi, atau perlakuan khusus saat mandi/jemur..."
            {...register('customCareNotes')}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/60 px-3.5 py-2.5 dark:border-[#243B2F] dark:bg-[#1A2D23]/60">
          <input
            type="checkbox"
            className="h-4 w-4 rounded accent-[#1B4332]"
            {...register('isCompetitionReady')}
          />
          <span className="text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
            Tandai sebagai burung siap turun gantangan / lomba
          </span>
        </label>

        <div className="flex items-center justify-end gap-3 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? 'Menyimpan...'
              : editingBird
                ? 'Simpan Perubahan'
                : 'Simpan Burung'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
