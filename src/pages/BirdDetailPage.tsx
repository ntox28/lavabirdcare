import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Camera,
  LogIn,
  Save,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import {
  fetchBirdDetail,
  fetchSpeciesList,
  updateBird,
  type BirdMutationPayload,
} from '../services/api';
import { BirdCareConfigForm } from '../components/BirdCareConfigForm';
import { BirdCareDetailTab } from '../components/care/BirdCareDetailTab';
import { BirdHealthDetailTab } from '../components/health/BirdHealthDetailTab';
import { BirdMasteringDetailTab } from '../components/mastering/BirdMasteringDetailTab';
import { BirdCompetitionDetailTab } from '../components/competition/BirdCompetitionDetailTab';
import { BirdPhotoGallery } from '../components/BirdPhotoGallery';
import { ProtectedBirdPhoto } from '../components/ProtectedBirdPhoto';
import { SpeciesVisual } from '../components/SpeciesVisual';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input, Select, Textarea } from '../components/ui/fields';
import { Skeleton } from '../components/ui/dialog';

const DETAIL_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'jadwal', label: 'Jadwal & Rawatan' },
  { key: 'kesehatan', label: 'Kesehatan & Grafik' },
  { key: 'mastering', label: 'Pemasteran' },
  { key: 'lomba', label: 'Lomba' },
  { key: 'identitas', label: 'Identitas' },
  { key: 'karakteristik', label: 'Karakteristik' },
  { key: 'perawatan', label: 'Perawatan Individu' },
  { key: 'galeri', label: 'Galeri Foto' },
] as const;

type DetailTabKey = (typeof DETAIL_TABS)[number]['key'];

const identitySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama panggilan minimal 2 karakter')
    .max(60, 'Maksimal 60 karakter'),
  speciesId: z.string().min(1, 'Pilih spesies burung'),
  gender: z.enum(['Jantan', 'Betina', 'Belum Diketahui']),
  ringNumber: z.string().trim().max(30, 'Maksimal 30 karakter').optional(),
  acquiredDate: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
      message: 'Format tanggal YYYY-MM-DD',
    }),
  birthDate: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
      message: 'Format tanggal YYYY-MM-DD',
    }),
  ageMonths: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) =>
        !v || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 360),
      { message: 'Usia harus antara 0 - 360 bulan' }
    ),
  originSource: z.string().trim().max(80, 'Maksimal 80 karakter').optional(),
  ownershipStatus: z.enum(['Dimiliki', 'Dititipkan', 'Terjual', 'Almarhum']),
});

type IdentityValues = z.infer<typeof identitySchema>;

const characteristicsSchema = z.object({
  conditionStatus: z.enum(['Prima', 'Mabung', 'Birahi', 'Kurang Fit', 'Siap Lomba']),
  temperament: z.enum(['Jinak', 'Stabil', 'Agresif', 'Giras']),
  activityLevel: z.enum(['', 'Sangat Aktif', 'Aktif', 'Tenang', 'Pasif']),
  voiceCharacter: z.string().trim().max(200, 'Maksimal 200 karakter').optional(),
  habits: z.string().trim().max(300, 'Maksimal 300 karakter').optional(),
  strengths: z.string().trim().max(300, 'Maksimal 300 karakter').optional(),
  weaknesses: z.string().trim().max(300, 'Maksimal 300 karakter').optional(),
  cageEnvironment: z.string().trim().max(200, 'Maksimal 200 karakter').optional(),
  restPattern: z.string().trim().max(200, 'Maksimal 200 karakter').optional(),
  primaryFeedType: z.string().trim().max(150, 'Maksimal 150 karakter').optional(),
  extraFeedType: z.string().trim().max(200, 'Maksimal 200 karakter').optional(),
  bathingHabit: z.string().trim().max(200, 'Maksimal 200 karakter').optional(),
  sunbathingHabit: z.string().trim().max(200, 'Maksimal 200 karakter').optional(),
  customCareNotes: z.string().trim().max(500, 'Maksimal 500 karakter').optional(),
  isCompetitionReady: z.boolean(),
});

type CharacteristicsValues = z.infer<typeof characteristicsSchema>;

export const BirdDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const birdId = Number.parseInt(id || '', 10);
  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<DetailTabKey>('overview');

  const {
    data: bird,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['bird-detail', birdId],
    queryFn: () => fetchBirdDetail(birdId),
    enabled: Boolean(firebaseUser) && !Number.isNaN(birdId) && birdId > 0,
  });

  const { data: speciesData } = useQuery({
    queryKey: ['species', 'all-for-detail'],
    queryFn: () => fetchSpeciesList({ page: 1, pageSize: 50 }),
    staleTime: 1000 * 60 * 15,
  });

  const identityForm = useForm<IdentityValues>({
    resolver: zodResolver(identitySchema),
    defaultValues: {
      name: '',
      speciesId: '1',
      gender: 'Jantan',
      ringNumber: '',
      acquiredDate: '',
      birthDate: '',
      ageMonths: '',
      originSource: '',
      ownershipStatus: 'Dimiliki',
    },
  });

  const characteristicsForm = useForm<CharacteristicsValues>({
    resolver: zodResolver(characteristicsSchema),
    defaultValues: {
      conditionStatus: 'Prima',
      temperament: 'Stabil',
      activityLevel: '',
      voiceCharacter: '',
      habits: '',
      strengths: '',
      weaknesses: '',
      cageEnvironment: '',
      restPattern: '',
      primaryFeedType: '',
      extraFeedType: '',
      bathingHabit: '',
      sunbathingHabit: '',
      customCareNotes: '',
      isCompetitionReady: false,
    },
  });

  useEffect(() => {
    if (!bird) return;
    identityForm.reset({
      name: bird.name,
      speciesId: String(bird.speciesId),
      gender: (bird.gender as IdentityValues['gender']) || 'Jantan',
      ringNumber: bird.ringNumber ?? '',
      acquiredDate: bird.acquiredDate ?? '',
      birthDate: bird.birthDate ?? '',
      ageMonths:
        bird.ageMonths !== null && bird.ageMonths !== undefined
          ? String(bird.ageMonths)
          : '',
      originSource: bird.originSource ?? '',
      ownershipStatus:
        (bird.ownershipStatus as IdentityValues['ownershipStatus']) || 'Dimiliki',
    });

    characteristicsForm.reset({
      conditionStatus:
        (bird.conditionStatus as CharacteristicsValues['conditionStatus']) || 'Prima',
      temperament:
        (bird.temperament as CharacteristicsValues['temperament']) || 'Stabil',
      activityLevel:
        (bird.activityLevel as CharacteristicsValues['activityLevel']) || '',
      voiceCharacter: bird.voiceCharacter ?? '',
      habits: bird.habits ?? '',
      strengths: bird.strengths ?? '',
      weaknesses: bird.weaknesses ?? '',
      cageEnvironment: bird.cageEnvironment ?? '',
      restPattern: bird.restPattern ?? '',
      primaryFeedType: bird.primaryFeedType ?? '',
      extraFeedType: bird.extraFeedType ?? '',
      bathingHabit: bird.bathingHabit ?? '',
      sunbathingHabit: bird.sunbathingHabit ?? '',
      customCareNotes: bird.customCareNotes ?? '',
      isCompetitionReady: bird.isCompetitionReady,
    });
  }, [bird, identityForm, characteristicsForm]);

  const updateProfileMutation = useMutation({
    mutationFn: (payload: Partial<BirdMutationPayload>) => updateBird(birdId, payload),
    onSuccess: () => {
      toast.success('Profil burung berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['bird-detail', birdId] });
      queryClient.invalidateQueries({ queryKey: ['my-birds'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal memperbarui profil burung.');
    },
  });

  if (!isAuthReady || isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Masuk untuk Melihat Profil Burung
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Profil detail, galeri foto, dan konfigurasi perawatan pribadi hanya dapat
          diakses oleh pemilik burung.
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

  if (isError || !bird) {
    return (
      <Card className="p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Profil burung tidak ditemukan
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          {error instanceof Error
            ? error.message
            : 'Data burung tidak tersedia atau bukan milik akun Anda.'}
        </p>
        <Link to="/burung-saya" className="mt-5 inline-block">
          <Button variant="outline">Kembali ke Burung Saya</Button>
        </Link>
      </Card>
    );
  }

  const primaryPhoto = bird.photos.find((p) => p.isPrimary) ?? bird.photos[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/burung-saya"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Koleksi</span>
        </Link>

        <Link
          to={`/spesies/${bird.species.slug}`}
          className="text-xs font-medium text-[#1B4332] hover:underline dark:text-[#52B788]"
        >
          Lihat Panduan Spesies {bird.species.commonName}
        </Link>
      </div>

      {/* Bird Hero Summary */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 items-stretch md:grid-cols-12">
          <div className="relative min-h-[220px] md:col-span-4 bg-[#F1F5F0] dark:bg-[#1A2D23]">
            {primaryPhoto ? (
              <ProtectedBirdPhoto
                src={primaryPhoto.url}
                alt={`Foto utama ${bird.name}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <SpeciesVisual
                commonName={bird.species.commonName}
                scientificName={bird.species.scientificName}
                imageUrl={bird.species.imageUrl}
                accentTone={bird.species.accentTone}
                className="h-full min-h-[220px]"
              />
            )}
          </div>

          <div className="flex flex-col justify-between p-6 md:col-span-8 md:p-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                  {bird.species.commonName} · {bird.ownershipStatus}
                  {bird.ringNumber ? ` · Ring ${bird.ringNumber}` : ''}
                </p>
                {bird.isCompetitionReady && (
                  <span className="text-xs font-semibold text-[#B58328] dark:text-[#D4A64A]">
                    Siap Gantangan
                  </span>
                )}
              </div>

              <h2 className="mt-2 font-display text-3xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
                {bird.name}
              </h2>

              <p className="mt-2 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                {bird.gender}
                {bird.ageMonths !== null && (
                  <>
                    {' · '}
                    <span className="font-mono tabular-nums">{bird.ageMonths}</span> bulan
                  </>
                )}
                {' · '}Kondisi {bird.conditionStatus}
                {' · '}Karakter {bird.temperament}
                {bird.activityLevel ? ` · Aktivitas ${bird.activityLevel}` : ''}
              </p>

              {bird.voiceCharacter && (
                <p className="mt-4 text-sm leading-relaxed text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.voiceCharacter}
                </p>
              )}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#DDE5DC] pt-4 sm:grid-cols-3 dark:border-[#243B2F]">
              <div>
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Target Jemur Pribadi
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.careProfile?.sunbathingMinutes ??
                    bird.sunbathingMinutes ??
                    bird.species.recommendedSunMinutes}{' '}
                  menit
                </p>
              </div>
              <div>
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Galeri Foto
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.photos.length} foto
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Pakan Utama
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.careProfile?.feedType ||
                    bird.primaryFeedType ||
                    'Mengikuti acuan spesies'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 5-Tab Navigation */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1.5 dark:bg-[#1A2D23]">
        {DETAIL_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.key
                ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
            }`}
          >
            {tab.label}
            {tab.key === 'galeri' && bird.photos.length > 0 && (
              <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-75">
                ({bird.photos.length})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Ringkasan Identitas &amp; Karakter
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveTab('identitas')}
              >
                <UserCheck className="h-4 w-4" />
                <span>Lengkapi</span>
              </Button>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#DDE5DC] pt-4 text-xs dark:border-[#243B2F]">
              <div>
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Asal Burung</dt>
                <dd className="mt-0.5 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.originSource || 'Belum dicatat'}
                </dd>
              </div>
              <div>
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Tanggal Diperoleh</dt>
                <dd className="mt-0.5 font-mono tabular-nums font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.acquiredDate || 'Belum dicatat'}
                </dd>
              </div>
              <div>
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Kelebihan</dt>
                <dd className="mt-0.5 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.strengths || 'Belum dicatat'}
                </dd>
              </div>
              <div>
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Kekurangan</dt>
                <dd className="mt-0.5 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.weaknesses || 'Belum dicatat'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Lingkungan Kandang</dt>
                <dd className="mt-0.5 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.cageEnvironment || 'Belum dicatat'}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-6 lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Ringkasan Perawatan Individu
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveTab('perawatan')}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Atur</span>
              </Button>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#DDE5DC] pt-4 text-xs dark:border-[#243B2F]">
              <div>
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Pakan &amp; Frekuensi</dt>
                <dd className="mt-0.5 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.careProfile?.feedType ||
                    bird.primaryFeedType ||
                    'Belum diatur'}
                  {bird.careProfile?.feedFrequency
                    ? ` · ${bird.careProfile.feedFrequency}`
                    : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Pola Mandi</dt>
                <dd className="mt-0.5 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.careProfile?.bathingPattern ||
                    bird.bathingHabit ||
                    bird.species.recommendedBathFrequency}
                </dd>
              </div>
              <div>
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Jadwal Jemur</dt>
                <dd className="mt-0.5 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  <span className="font-mono tabular-nums">
                    {bird.careProfile?.sunbathingMinutes ??
                      bird.sunbathingMinutes ??
                      bird.species.recommendedSunMinutes}
                  </span>{' '}
                  menit
                  {bird.careProfile?.sunbathingWindow
                    ? ` (${bird.careProfile.sunbathingWindow})`
                    : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">Jam Istirahat</dt>
                <dd className="mt-0.5 font-mono tabular-nums font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.careProfile?.restStartTime && bird.careProfile?.restEndTime
                    ? `${bird.careProfile.restStartTime} - ${bird.careProfile.restEndTime}`
                    : bird.restPattern || 'Belum diatur'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#52665A] dark:text-[#9EB3A6]">
                  Kebiasaan Pemasteran
                </dt>
                <dd className="mt-0.5 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {bird.careProfile?.masteringHabit || 'Belum diatur'}
                </dd>
              </div>
            </dl>

            {bird.photos.length === 0 && (
              <div className="border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('galeri')}
                >
                  <Camera className="h-4 w-4" />
                  <span>Unggah Foto Pertama {bird.name}</span>
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 2: Identitas */}
      {activeTab === 'identitas' && (
        <Card className="p-6">
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Identitas Burung
          </h3>
          <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Anda tidak wajib mengisi semua kolom sekaligus. Simpan perubahan kapan saja.
          </p>

          <form
            onSubmit={identityForm.handleSubmit((values) => {
              updateProfileMutation.mutate({
                name: values.name,
                speciesId: Number(values.speciesId),
                gender: values.gender,
                ringNumber: values.ringNumber || null,
                acquiredDate: values.acquiredDate || null,
                birthDate: values.birthDate || null,
                ageMonths: values.ageMonths ? Number(values.ageMonths) : null,
                originSource: values.originSource || null,
                ownershipStatus: values.ownershipStatus,
              });
            })}
            className="mt-5 space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Nama Panggilan
                </label>
                <Input {...identityForm.register('name')} />
                {identityForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {identityForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Spesies
                </label>
                <Select {...identityForm.register('speciesId')}>
                  {(speciesData?.items ?? [bird.species]).map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.commonName}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Jenis Kelamin
                </label>
                <Select {...identityForm.register('gender')}>
                  <option value="Jantan">Jantan</option>
                  <option value="Betina">Betina</option>
                  <option value="Belum Diketahui">Belum Diketahui</option>
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Nomor Ring
                </label>
                <Input
                  placeholder="Contoh: LAVA-014"
                  {...identityForm.register('ringNumber')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Tanggal Diperoleh
                </label>
                <Input type="date" {...identityForm.register('acquiredDate')} />
                {identityForm.formState.errors.acquiredDate && (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {identityForm.formState.errors.acquiredDate.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Tanggal Lahir (Jika Diketahui)
                </label>
                <Input type="date" {...identityForm.register('birthDate')} />
                {identityForm.formState.errors.birthDate && (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {identityForm.formState.errors.birthDate.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Perkiraan Usia (Bulan)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={360}
                  placeholder="Contoh: 18"
                  {...identityForm.register('ageMonths')}
                />
                {identityForm.formState.errors.ageMonths && (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {identityForm.formState.errors.ageMonths.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Asal Burung
                </label>
                <Input
                  placeholder="Contoh: Ternakan Ring Bandung / Bahan"
                  {...identityForm.register('originSource')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Status Kepemilikan
                </label>
                <Select {...identityForm.register('ownershipStatus')}>
                  <option value="Dimiliki">Dimiliki</option>
                  <option value="Dititipkan">Dititipkan</option>
                  <option value="Terjual">Terjual</option>
                  <option value="Almarhum">Almarhum</option>
                </Select>
              </div>
            </div>

            <div className="flex justify-end border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
              <Button type="submit" disabled={updateProfileMutation.isPending}>
                <Save className="h-4 w-4" />
                <span>
                  {updateProfileMutation.isPending
                    ? 'Menyimpan...'
                    : 'Simpan Identitas'}
                </span>
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Tab 3: Karakteristik & Kondisi Pemeliharaan */}
      {activeTab === 'karakteristik' && (
        <Card className="p-6">
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Karakteristik &amp; Kondisi Pemeliharaan
          </h3>
          <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Catat perilaku alami, kualitas suara, lingkungan sangkar, serta kebiasaan harian
            burung.
          </p>

          <form
            onSubmit={characteristicsForm.handleSubmit((values) => {
              updateProfileMutation.mutate({
                conditionStatus: values.conditionStatus,
                temperament: values.temperament,
                activityLevel: values.activityLevel || null,
                voiceCharacter: values.voiceCharacter || null,
                habits: values.habits || null,
                strengths: values.strengths || null,
                weaknesses: values.weaknesses || null,
                cageEnvironment: values.cageEnvironment || null,
                restPattern: values.restPattern || null,
                primaryFeedType: values.primaryFeedType || null,
                extraFeedType: values.extraFeedType || null,
                bathingHabit: values.bathingHabit || null,
                sunbathingHabit: values.sunbathingHabit || null,
                customCareNotes: values.customCareNotes || null,
                isCompetitionReady: values.isCompetitionReady,
              });
            })}
            className="mt-5 space-y-5"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Kondisi Saat Ini
                </label>
                <Select {...characteristicsForm.register('conditionStatus')}>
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
                <Select {...characteristicsForm.register('temperament')}>
                  <option value="Stabil">Stabil</option>
                  <option value="Jinak">Jinak</option>
                  <option value="Agresif">Agresif</option>
                  <option value="Giras">Giras</option>
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Tingkat Aktivitas
                </label>
                <Select {...characteristicsForm.register('activityLevel')}>
                  <option value="">Belum dipilih</option>
                  <option value="Sangat Aktif">Sangat Aktif</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Tenang">Tenang</option>
                  <option value="Pasif">Pasif</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Karakter Suara
                </label>
                <Input
                  placeholder="Contoh: Volume kristal, dominan tembakan cililin & kapas tembak"
                  {...characteristicsForm.register('voiceCharacter')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Kebiasaan Unik
                </label>
                <Input
                  placeholder="Contoh: Suka mandi keramba pukul 07.00, aktif saat pengembunan"
                  {...characteristicsForm.register('habits')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Kelebihan
                </label>
                <Textarea
                  placeholder="Contoh: Mental fighter kuat, durasi kerja stabil 1 sesi"
                  {...characteristicsForm.register('strengths')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Kekurangan / Hal Diwaspadai
                </label>
                <Textarea
                  placeholder="Contoh: Mudah naik birahi jika jemur lewat pukul 09.00"
                  {...characteristicsForm.register('weaknesses')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#DDE5DC] pt-5 sm:grid-cols-2 dark:border-[#243B2F]">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Lingkungan Kandang
                </label>
                <Input
                  placeholder="Contoh: Teras timur teduh, sangkar harian No. 2"
                  {...characteristicsForm.register('cageEnvironment')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Pola Istirahat
                </label>
                <Input
                  placeholder="Contoh: Krodong penuh 17.30 - 05.30 di ruang tenang"
                  {...characteristicsForm.register('restPattern')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Jenis Pakan Utama
                </label>
                <Input
                  placeholder="Contoh: Voer halus protein 16%"
                  {...characteristicsForm.register('primaryFeedType')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Pakan Tambahan (EF)
                </label>
                <Input
                  placeholder="Contoh: Jangkrik alam 5/5, kroto 2x seminggu"
                  {...characteristicsForm.register('extraFeedType')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Kebiasaan Mandi
                </label>
                <Input
                  placeholder="Contoh: Keramba pagi setiap 2 hari"
                  {...characteristicsForm.register('bathingHabit')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Kebiasaan Penjemuran
                </label>
                <Input
                  placeholder="Contoh: Jemur santai 30-45 menit pukul 07.15"
                  {...characteristicsForm.register('sunbathingHabit')}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Catatan Khusus
              </label>
              <Textarea
                placeholder="Catatan tambahan mengenai kondisi fisik, bulu, atau reaksi lapangan..."
                {...characteristicsForm.register('customCareNotes')}
              />
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/60 px-3.5 py-2.5 dark:border-[#243B2F] dark:bg-[#1A2D23]/60">
              <input
                type="checkbox"
                className="h-4 w-4 rounded accent-[#1B4332]"
                {...characteristicsForm.register('isCompetitionReady')}
              />
              <span className="text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
                Tandai sebagai burung siap turun lomba / gantangan
              </span>
            </label>

            <div className="flex justify-end border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
              <Button type="submit" disabled={updateProfileMutation.isPending}>
                <Save className="h-4 w-4" />
                <span>
                  {updateProfileMutation.isPending
                    ? 'Menyimpan...'
                    : 'Simpan Karakteristik'}
                </span>
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Tab: Jadwal & Rawatan Harian */}
      {activeTab === 'jadwal' && <BirdCareDetailTab bird={bird} />}

      {/* Tab: Kesehatan & Grafik */}
      {activeTab === 'kesehatan' && <BirdHealthDetailTab bird={bird} />}

      {/* Tab: Pemasteran */}
      {activeTab === 'mastering' && <BirdMasteringDetailTab bird={bird} />}

      {/* Tab: Lomba & Catatan Gantangan */}
      {activeTab === 'lomba' && <BirdCompetitionDetailTab bird={bird} />}

      {/* Tab 4: Perawatan Individu */}
      {activeTab === 'perawatan' && (
        <BirdCareConfigForm
          birdId={bird.id}
          birdName={bird.name}
          species={bird.species}
          careProfile={bird.careProfile}
        />
      )}

      {/* Tab 5: Galeri Foto */}
      {activeTab === 'galeri' && (
        <BirdPhotoGallery
          birdId={bird.id}
          birdName={bird.name}
          photos={bird.photos}
        />
      )}
    </div>
  );
};
