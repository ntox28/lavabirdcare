import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Copy, Save } from 'lucide-react';
import { toast } from 'sonner';
import { saveBirdCareProfile, type CareProfilePayload } from '../services/api';
import type { BirdCareProfile, BirdSpecies } from '../types/birdcare';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input, Select, Textarea } from './ui/fields';

const careConfigSchema = z.object({
  feedType: z.string().trim().max(200, 'Maksimal 200 karakter').optional(),
  feedFrequency: z.string().trim().max(120, 'Maksimal 120 karakter').optional(),
  extraFoodSchedule: z.string().trim().max(250, 'Maksimal 250 karakter').optional(),
  bathingPattern: z.string().trim().max(200, 'Maksimal 200 karakter').optional(),
  bathingPreferredTime: z.string().trim().max(40, 'Maksimal 40 karakter').optional(),
  sunbathingMinutes: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) =>
        !v || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 180),
      { message: 'Durasi jemur harus 0 - 180 menit' }
    ),
  sunbathingWindow: z.string().trim().max(60, 'Maksimal 60 karakter').optional(),
  restStartTime: z.string().trim().max(20, 'Maksimal 20 karakter').optional(),
  restEndTime: z.string().trim().max(20, 'Maksimal 20 karakter').optional(),
  masteringHabit: z.string().trim().max(300, 'Maksimal 300 karakter').optional(),
  careNotes: z.string().trim().max(600, 'Maksimal 600 karakter').optional(),
  weatherSensitivity: z.enum(['Rendah', 'Normal', 'Tinggi']),
  competitionTargetNote: z.string().trim().max(300, 'Maksimal 300 karakter').optional(),
});

type CareConfigValues = z.infer<typeof careConfigSchema>;

interface BirdCareConfigFormProps {
  birdId: number;
  birdName: string;
  species: BirdSpecies;
  careProfile: BirdCareProfile | null;
}

export const BirdCareConfigForm: React.FC<BirdCareConfigFormProps> = ({
  birdId,
  birdName,
  species,
  careProfile,
}) => {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<CareConfigValues>({
    resolver: zodResolver(careConfigSchema),
    defaultValues: {
      feedType: careProfile?.feedType ?? '',
      feedFrequency: careProfile?.feedFrequency ?? '',
      extraFoodSchedule: careProfile?.extraFoodSchedule ?? '',
      bathingPattern: careProfile?.bathingPattern ?? '',
      bathingPreferredTime: careProfile?.bathingPreferredTime ?? '',
      sunbathingMinutes:
        careProfile?.sunbathingMinutes !== null &&
        careProfile?.sunbathingMinutes !== undefined
          ? String(careProfile.sunbathingMinutes)
          : '',
      sunbathingWindow: careProfile?.sunbathingWindow ?? '',
      restStartTime: careProfile?.restStartTime ?? '',
      restEndTime: careProfile?.restEndTime ?? '',
      masteringHabit: careProfile?.masteringHabit ?? '',
      careNotes: careProfile?.careNotes ?? '',
      weatherSensitivity:
        (careProfile?.weatherSensitivity as CareConfigValues['weatherSensitivity']) ||
        'Normal',
      competitionTargetNote: careProfile?.competitionTargetNote ?? '',
    },
  });

  useEffect(() => {
    reset({
      feedType: careProfile?.feedType ?? '',
      feedFrequency: careProfile?.feedFrequency ?? '',
      extraFoodSchedule: careProfile?.extraFoodSchedule ?? '',
      bathingPattern: careProfile?.bathingPattern ?? '',
      bathingPreferredTime: careProfile?.bathingPreferredTime ?? '',
      sunbathingMinutes:
        careProfile?.sunbathingMinutes !== null &&
        careProfile?.sunbathingMinutes !== undefined
          ? String(careProfile.sunbathingMinutes)
          : '',
      sunbathingWindow: careProfile?.sunbathingWindow ?? '',
      restStartTime: careProfile?.restStartTime ?? '',
      restEndTime: careProfile?.restEndTime ?? '',
      masteringHabit: careProfile?.masteringHabit ?? '',
      careNotes: careProfile?.careNotes ?? '',
      weatherSensitivity:
        (careProfile?.weatherSensitivity as CareConfigValues['weatherSensitivity']) ||
        'Normal',
      competitionTargetNote: careProfile?.competitionTargetNote ?? '',
    });
  }, [careProfile, reset]);

  const mutation = useMutation({
    mutationFn: (payload: CareProfilePayload) => saveBirdCareProfile(birdId, payload),
    onSuccess: () => {
      toast.success(`Konfigurasi perawatan ${birdName} tersimpan.`);
      queryClient.invalidateQueries({ queryKey: ['bird-detail', birdId] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan konfigurasi perawatan.');
    },
  });

  const handleCopySpeciesDefaults = () => {
    const current = getValues();
    reset({
      ...current,
      feedType: current.feedType || species.feedingGuide.slice(0, 140),
      bathingPattern: current.bathingPattern || species.recommendedBathFrequency,
      sunbathingMinutes:
        current.sunbathingMinutes || String(species.recommendedSunMinutes),
      sunbathingWindow: current.sunbathingWindow || '07.00 - 08.30',
      restStartTime: current.restStartTime || '17:30',
      restEndTime: current.restEndTime || '05:30',
      masteringHabit: current.masteringHabit || species.masteringGuide.slice(0, 180),
    });
    toast.success('Acuan spesies disalin ke form pribadi (belum disimpan).');
  };

  const onSubmit = (values: CareConfigValues) => {
    mutation.mutate({
      feedType: values.feedType || null,
      feedFrequency: values.feedFrequency || null,
      extraFoodSchedule: values.extraFoodSchedule || null,
      bathingPattern: values.bathingPattern || null,
      bathingPreferredTime: values.bathingPreferredTime || null,
      sunbathingMinutes: values.sunbathingMinutes
        ? Number(values.sunbathingMinutes)
        : null,
      sunbathingWindow: values.sunbathingWindow || null,
      restStartTime: values.restStartTime || null,
      restEndTime: values.restEndTime || null,
      masteringHabit: values.masteringHabit || null,
      careNotes: values.careNotes || null,
      weatherSensitivity: values.weatherSensitivity,
      competitionTargetNote: values.competitionTargetNote || null,
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Personal Care Configuration Form */}
      <Card className="p-6 lg:col-span-8">
        <div className="flex flex-col gap-3 border-b border-[#DDE5DC] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B2F]">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Konfigurasi Perawatan Individu
            </h3>
            <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              Disimpan khusus untuk {birdName} tanpa mengubah panduan global spesies{' '}
              {species.commonName}.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopySpeciesDefaults}
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Salin Acuan Spesies</span>
          </Button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Jenis Pakan Utama
              </label>
              <Input
                placeholder="Contoh: Voer protein 18% + pisang kepok"
                {...register('feedType')}
              />
              {errors.feedType && (
                <p className="mt-1 text-xs text-[#B91C1C]">{errors.feedType.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Frekuensi Pemberian Pakan
              </label>
              <Input
                placeholder="Contoh: 2x sehari (06.00 & 16.00)"
                {...register('feedFrequency')}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Jadwal Ekstra Fooding (EF)
            </label>
            <Input
              placeholder="Contoh: Jangkrik 5/5, kroto Selasa & Jumat 1 sdt"
              {...register('extraFoodSchedule')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Pola Mandi
              </label>
              <Input
                placeholder={species.recommendedBathFrequency}
                {...register('bathingPattern')}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Jam Mandi Pilihan
              </label>
              <Input placeholder="Contoh: 07:00 WIB" {...register('bathingPreferredTime')} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Durasi Jemur (Menit)
              </label>
              <Input
                type="number"
                min={0}
                max={180}
                placeholder={String(species.recommendedSunMinutes)}
                {...register('sunbathingMinutes')}
              />
              {errors.sunbathingMinutes && (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {errors.sunbathingMinutes.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Rentang Waktu Jemur
              </label>
              <Input placeholder="Contoh: 07.15 - 08.00" {...register('sunbathingWindow')} />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Sensitivitas Cuaca
              </label>
              <Select {...register('weatherSensitivity')}>
                <option value="Rendah">Rendah (Tahan perubahan)</option>
                <option value="Normal">Normal</option>
                <option value="Tinggi">Tinggi (Sensitif dingin/hujan)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Jam Mulai Istirahat / Krodong
              </label>
              <Input placeholder="Contoh: 17:30" {...register('restStartTime')} />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Jam Buka Krodong / Embun
              </label>
              <Input placeholder="Contoh: 05:30" {...register('restEndTime')} />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kebiasaan Pemasteran
            </label>
            <Textarea
              placeholder="Contoh: Audio Cililin & Kapas Tembak volume pelan 13.00 - 15.00 saat krodong"
              {...register('masteringHabit')}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Catatan Target Lomba / Persiapan (Opsional)
            </label>
            <Input
              placeholder="Contoh: Stabilkan birahi sebelum latpres akhir bulan"
              {...register('competitionTargetNote')}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Catatan Perawatan Pribadi
            </label>
            <Textarea
              placeholder="Catatan perlakuan khusus agar performa burung tetap konsisten..."
              {...register('careNotes')}
            />
          </div>

          <div className="flex justify-end border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
            <Button type="submit" disabled={mutation.isPending}>
              <Save className="h-4 w-4" />
              <span>
                {mutation.isPending ? 'Menyimpan...' : 'Simpan Konfigurasi Individu'}
              </span>
            </Button>
          </div>
        </form>
      </Card>

      {/* Read-Only Global Species Reference */}
      <Card className="p-6 lg:col-span-4 bg-[#F1F5F0]/70 dark:bg-[#1A2D23]/60">
        <div className="flex items-center gap-2 text-[#1B4332] dark:text-[#52B788]">
          <BookOpen className="h-4 w-4" />
          <h4 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Panduan Umum {species.commonName}
          </h4>
        </div>
        <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
          Referensi global spesies (tidak berubah oleh pengaturan pribadi Anda).
        </p>

        <div className="mt-5 space-y-4 border-t border-[#DDE5DC] pt-4 text-xs leading-relaxed text-[#52665A] dark:border-[#243B2F] dark:text-[#9EB3A6]">
          <div>
            <p className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Pakan Umum
            </p>
            <p className="mt-1">{species.feedingGuide}</p>
          </div>
          <div>
            <p className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Jemur &amp; Mandi Standar
            </p>
            <p className="mt-1">
              Jemur standar{' '}
              <span className="font-mono tabular-nums">
                {species.recommendedSunMinutes}
              </span>{' '}
              menit · {species.recommendedBathFrequency}
            </p>
            <p className="mt-1">{species.sunbathingGuide}</p>
          </div>
          <div>
            <p className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Istirahat
            </p>
            <p className="mt-1">{species.restGuide}</p>
          </div>
          <div>
            <p className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Pemasteran
            </p>
            <p className="mt-1">{species.masteringGuide}</p>
          </div>
        </div>
      </Card>
    </div>
  );
};
