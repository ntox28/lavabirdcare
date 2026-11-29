import { z } from 'zod';

export const BIRD_GENDERS = ['Jantan', 'Betina', 'Belum Diketahui'] as const;
export const BIRD_CONDITIONS = [
  'Prima',
  'Mabung',
  'Birahi',
  'Kurang Fit',
  'Siap Lomba',
] as const;
export const BIRD_TEMPERAMENTS = [
  'Jinak',
  'Stabil',
  'Agresif',
  'Giras',
] as const;
export const BIRD_OWNERSHIP_STATUSES = [
  'Dimiliki',
  'Dititipkan',
  'Terjual',
  'Almarhum',
] as const;
export const BIRD_ACTIVITY_LEVELS = [
  'Sangat Aktif',
  'Aktif',
  'Tenang',
  'Pasif',
] as const;
export const WEATHER_SENSITIVITIES = ['Rendah', 'Normal', 'Tinggi'] as const;

const optionalTrimmedText = (maxLen: number, label: string) =>
  z
    .union([
      z.string().trim().max(maxLen, `${label} maksimal ${maxLen} karakter`),
      z.null(),
    ])
    .optional()
    .transform((val) =>
      val === undefined ? undefined : val === '' ? null : val
    );

const optionalDateString = (label: string) =>
  z
    .union([
      z
        .string()
        .trim()
        .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), {
          message: `${label} harus berformat YYYY-MM-DD`,
        }),
      z.null(),
    ])
    .optional()
    .transform((val) =>
      val === undefined ? undefined : val === '' ? null : val
    );

export const createBirdSchema = z.object({
  speciesId: z.coerce.number().int().positive('Pilih jenis burung yang valid'),
  name: z
    .string()
    .trim()
    .min(2, 'Nama burung minimal 2 karakter')
    .max(60, 'Nama burung maksimal 60 karakter'),
  ringNumber: optionalTrimmedText(30, 'Nomor ring'),
  gender: z.enum(BIRD_GENDERS).default('Jantan'),
  ageMonths: z
    .union([z.coerce.number().int().min(0).max(360), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  acquiredDate: optionalDateString('Tanggal diperoleh'),
  birthDate: optionalDateString('Tanggal lahir'),
  originSource: optionalTrimmedText(80, 'Asal burung'),
  ownershipStatus: z.enum(BIRD_OWNERSHIP_STATUSES).default('Dimiliki'),
  conditionStatus: z.enum(BIRD_CONDITIONS).default('Prima'),
  temperament: z.enum(BIRD_TEMPERAMENTS).default('Stabil'),
  activityLevel: z
    .union([z.enum(BIRD_ACTIVITY_LEVELS), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  voiceCharacter: optionalTrimmedText(200, 'Karakter suara'),
  habits: optionalTrimmedText(300, 'Kebiasaan'),
  strengths: optionalTrimmedText(300, 'Kelebihan'),
  weaknesses: optionalTrimmedText(300, 'Kekurangan'),
  cageEnvironment: optionalTrimmedText(200, 'Lingkungan kandang'),
  restPattern: optionalTrimmedText(200, 'Pola istirahat'),
  primaryFeedType: optionalTrimmedText(150, 'Jenis pakan utama'),
  extraFeedType: optionalTrimmedText(200, 'Pakan tambahan'),
  bathingHabit: optionalTrimmedText(200, 'Kebiasaan mandi'),
  sunbathingHabit: optionalTrimmedText(200, 'Kebiasaan penjemuran'),
  customCareNotes: optionalTrimmedText(500, 'Catatan khusus'),
  dailyFeedingPlan: optionalTrimmedText(300, 'Pola pakan harian'),
  sunbathingMinutes: z
    .union([z.coerce.number().int().min(0).max(180), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  isCompetitionReady: z.boolean().default(false),
});

export const updateBirdSchema = createBirdSchema.partial();

export const upsertCareProfileSchema = z.object({
  feedType: optionalTrimmedText(200, 'Jenis pakan'),
  feedFrequency: optionalTrimmedText(120, 'Frekuensi pakan'),
  extraFoodSchedule: optionalTrimmedText(250, 'Jadwal ekstra fooding'),
  bathingPattern: optionalTrimmedText(200, 'Pola mandi'),
  bathingPreferredTime: optionalTrimmedText(40, 'Waktu mandi'),
  sunbathingMinutes: z
    .union([z.coerce.number().int().min(0).max(180), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  sunbathingWindow: optionalTrimmedText(60, 'Rentang waktu jemur'),
  restStartTime: optionalTrimmedText(20, 'Jam mulai istirahat'),
  restEndTime: optionalTrimmedText(20, 'Jam selesai istirahat'),
  masteringHabit: optionalTrimmedText(300, 'Kebiasaan pemasteran'),
  careNotes: optionalTrimmedText(600, 'Catatan perawatan'),
  weatherSensitivity: z.enum(WEATHER_SENSITIVITIES).default('Normal'),
  competitionTargetNote: optionalTrimmedText(300, 'Catatan target lomba'),
});

export const updatePhotoMetadataSchema = z.object({
  caption: optionalTrimmedText(160, 'Keterangan foto'),
  isPrimary: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
});

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Nama tampilan minimal 2 karakter')
    .max(60, 'Nama tampilan maksimal 60 karakter')
    .optional(),
  city: z
    .string()
    .trim()
    .min(2, 'Nama kota minimal 2 karakter')
    .max(60, 'Nama kota maksimal 60 karakter')
    .optional(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  preferredTheme: z.enum(['light', 'dark']).optional(),
});

// Phase 3: Daily Care & Scheduling Validation
export const CARE_CATEGORIES = [
  'Pengembunan',
  'Pakan',
  'Air Minum',
  'Mandi',
  'Penjemuran',
  'Kebersihan',
  'Istirahat',
  'Pemasteran',
  'Observasi',
] as const;

export const RECURRENCE_TYPES = [
  'daily',
  'every_2_days',
  'weekly',
  'custom_days',
  'once',
] as const;

export const CARE_LOG_STATUSES = ['completed', 'skipped', 'postponed'] as const;

const timeHHMM = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${label} harus berformat HH:MM (00:00 - 23:59)`);

const requiredDateYmd = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} harus berformat YYYY-MM-DD`);

export const createScheduleSchema = z.object({
  birdId: z.coerce.number().int().positive('Pilih burung terlebih dahulu'),
  templateItemId: z.coerce.number().int().positive().optional().nullable(),
  activityName: z
    .string()
    .trim()
    .min(2, 'Nama aktivitas minimal 2 karakter')
    .max(100, 'Nama aktivitas maksimal 100 karakter'),
  description: optionalTrimmedText(400, 'Deskripsi aktivitas'),
  category: z.enum(CARE_CATEGORIES),
  scheduledTime: timeHHMM('Jam jadwal'),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(1, 'Durasi minimal 1 menit')
    .max(480, 'Durasi maksimal 480 menit')
    .default(15),
  recurrenceType: z.enum(RECURRENCE_TYPES).default('daily'),
  recurrenceDays: z
    .array(z.number().int().min(0).max(6))
    .max(7)
    .default([]),
  startDate: requiredDateYmd('Tanggal mulai'),
  endDate: optionalDateString('Tanggal selesai'),
  notesAndWarnings: optionalTrimmedText(400, 'Catatan & peringatan'),
  isActive: z.boolean().default(true),
});

export const updateScheduleSchema = z.object({
  templateItemId: z.coerce.number().int().positive().optional().nullable(),
  activityName: z
    .string()
    .trim()
    .min(2, 'Nama aktivitas minimal 2 karakter')
    .max(100, 'Nama aktivitas maksimal 100 karakter')
    .optional(),
  description: optionalTrimmedText(400, 'Deskripsi aktivitas'),
  category: z.enum(CARE_CATEGORIES).optional(),
  scheduledTime: timeHHMM('Jam jadwal').optional(),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(1, 'Durasi minimal 1 menit')
    .max(480, 'Durasi maksimal 480 menit')
    .optional(),
  recurrenceType: z.enum(RECURRENCE_TYPES).optional(),
  recurrenceDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  startDate: requiredDateYmd('Tanggal mulai').optional(),
  endDate: optionalDateString('Tanggal selesai'),
  notesAndWarnings: optionalTrimmedText(400, 'Catatan & peringatan'),
  isActive: z.boolean().optional(),
});

export const applyCareTemplateSchema = z.object({
  birdId: z.coerce.number().int().positive('Pilih burung terlebih dahulu'),
  templateId: z.coerce.number().int().positive('Pilih template perawatan'),
  selectedItemIds: z.array(z.number().int().positive()).optional(),
  startDate: requiredDateYmd('Tanggal mulai'),
});

export const upsertAdjustmentSchema = z.object({
  targetDate: requiredDateYmd('Tanggal penyesuaian'),
  adjustmentType: z
    .enum(['reschedule', 'skip', 'duration_override', 'custom_note'])
    .default('reschedule'),
  adjustedTime: z
    .union([timeHHMM('Jam penyesuaian'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  adjustedDurationMinutes: z
    .union([z.coerce.number().int().min(1).max(480), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  reason: optionalTrimmedText(250, 'Alasan penyesuaian'),
  isSkipped: z.boolean().default(false),
});

export const createCareLogSchema = z.object({
  birdId: z.coerce.number().int().positive('Pilih burung terlebih dahulu'),
  scheduleId: z.coerce.number().int().positive().optional().nullable(),
  activityDate: requiredDateYmd('Tanggal aktivitas'),
  scheduledTime: z
    .union([timeHHMM('Jam aktivitas'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  activityName: z
    .string()
    .trim()
    .min(2, 'Nama aktivitas minimal 2 karakter')
    .max(100, 'Nama aktivitas maksimal 100 karakter')
    .optional(),
  category: z.enum(CARE_CATEGORIES).optional(),
  durationMinutes: z
    .union([z.coerce.number().int().min(1).max(480), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  status: z.enum(CARE_LOG_STATUSES).default('completed'),
  userNotes: optionalTrimmedText(500, 'Catatan aktivitas'),
});

// Phase 4: Health Monitoring & Moulting Cycle Validation
export const HEALTH_OVERALL_STATUSES = [
  'Prima',
  'Sehat',
  'Kurang Fit',
  'Sakit',
  'Pemulihan',
  'Mabung',
] as const;

export const DROPPINGS_CONDITIONS = [
  'Normal',
  'Agak Encer',
  'Encer / Diare',
  'Kapur Berlebih',
  'Hijau Pekat',
  'Berdarah / Gelap',
] as const;

export const BREATHING_CONDITIONS = [
  'Normal',
  'Ngorok Ringan',
  'Sesak / Cekik',
  'Serak',
] as const;

export const FEATHER_CONDITIONS = [
  'Rapi',
  'Agak Kusam',
  'Rontok Ringan',
  'Mabung Aktif',
  'Tumbuh Jarum',
] as const;

export const HEALTH_SYMPTOMS = [
  'Bulu Mengembang',
  'Sering Merem / Lesu',
  'Nafsu Makan Turun',
  'Kaki Diangkat',
  'Napas Berbunyi',
  'Mata Berair',
  'Diare / Basah',
  'Suara Serak / Macet',
] as const;

export const MOULTING_PHASES = [
  'Pra-Mabung',
  'Rontok Bulu',
  'Tumbuh Bulu Jarum',
  'Pengeringan & Dokor',
  'Selesai / Tuntas',
] as const;

export const FEATHER_DROP_INTENSITIES = [
  'Ringan',
  'Sedang',
  'Ambrol Total',
] as const;

export const createHealthLogSchema = z.object({
  birdId: z.coerce.number().int().positive('Pilih burung terlebih dahulu'),
  recordedDate: requiredDateYmd('Tanggal pemeriksaan'),
  recordedTime: z
    .union([timeHHMM('Jam pemeriksaan'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  overallStatus: z.enum(HEALTH_OVERALL_STATUSES).default('Sehat'),
  weightGrams: z
    .union([
      z.coerce
        .number()
        .min(3, 'Bobot badan minimal 3 gram')
        .max(2000, 'Bobot badan maksimal 2000 gram'),
      z.literal(''),
      z.null(),
    ])
    .optional()
    .transform((val) =>
      val === '' || val === undefined || val === null ? null : Math.round(val * 10) / 10
    ),
  appetiteLevel: z.coerce.number().int().min(1).max(5).default(4),
  droppingsCondition: z.enum(DROPPINGS_CONDITIONS).default('Normal'),
  activityEnergy: z.coerce.number().int().min(1).max(5).default(4),
  vocalQuality: z.coerce.number().int().min(1).max(5).default(4),
  breathingCondition: z.enum(BREATHING_CONDITIONS).default('Normal'),
  featherCondition: z.enum(FEATHER_CONDITIONS).default('Rapi'),
  symptoms: z
    .array(z.string().trim().min(1).max(60))
    .max(12)
    .default([]),
  treatmentGiven: optionalTrimmedText(400, 'Tindakan / pengobatan'),
  notes: optionalTrimmedText(600, 'Catatan pemeriksaan'),
  syncBirdCondition: z.boolean().optional().default(false),
});

export const updateHealthLogSchema = z.object({
  recordedDate: requiredDateYmd('Tanggal pemeriksaan').optional(),
  recordedTime: z
    .union([timeHHMM('Jam pemeriksaan'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' ? null : val)),
  overallStatus: z.enum(HEALTH_OVERALL_STATUSES).optional(),
  weightGrams: z
    .union([
      z.coerce
        .number()
        .min(3, 'Bobot badan minimal 3 gram')
        .max(2000, 'Bobot badan maksimal 2000 gram'),
      z.literal(''),
      z.null(),
    ])
    .optional()
    .transform((val) =>
      val === undefined
        ? undefined
        : val === '' || val === null
          ? null
          : Math.round(val * 10) / 10
    ),
  appetiteLevel: z.coerce.number().int().min(1).max(5).optional(),
  droppingsCondition: z.enum(DROPPINGS_CONDITIONS).optional(),
  activityEnergy: z.coerce.number().int().min(1).max(5).optional(),
  vocalQuality: z.coerce.number().int().min(1).max(5).optional(),
  breathingCondition: z.enum(BREATHING_CONDITIONS).optional(),
  featherCondition: z.enum(FEATHER_CONDITIONS).optional(),
  symptoms: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  treatmentGiven: optionalTrimmedText(400, 'Tindakan / pengobatan'),
  notes: optionalTrimmedText(600, 'Catatan pemeriksaan'),
  syncBirdCondition: z.boolean().optional(),
});

export const createMoultingCycleSchema = z.object({
  birdId: z.coerce.number().int().positive('Pilih burung terlebih dahulu'),
  cycleName: z
    .string()
    .trim()
    .min(2, 'Nama siklus mabung minimal 2 karakter')
    .max(100, 'Nama siklus mabung maksimal 100 karakter'),
  phase: z.enum(MOULTING_PHASES).default('Rontok Bulu'),
  startDate: requiredDateYmd('Tanggal mulai mabung'),
  endDate: optionalDateString('Tanggal selesai mabung'),
  featherDropIntensity: z.enum(FEATHER_DROP_INTENSITIES).default('Sedang'),
  wingTailProgressPercent: z.coerce.number().int().min(0).max(100).default(0),
  masteringFocus: optionalTrimmedText(300, 'Fokus pemasteran'),
  careAdjustmentsNote: optionalTrimmedText(400, 'Penyesuaian rawatan mabung'),
  isActive: z.boolean().default(true),
  syncBirdCondition: z.boolean().optional().default(false),
});

export const updateMoultingCycleSchema = z.object({
  cycleName: z
    .string()
    .trim()
    .min(2, 'Nama siklus mabung minimal 2 karakter')
    .max(100, 'Nama siklus mabung maksimal 100 karakter')
    .optional(),
  phase: z.enum(MOULTING_PHASES).optional(),
  startDate: requiredDateYmd('Tanggal mulai mabung').optional(),
  endDate: optionalDateString('Tanggal selesai mabung'),
  featherDropIntensity: z.enum(FEATHER_DROP_INTENSITIES).optional(),
  wingTailProgressPercent: z.coerce.number().int().min(0).max(100).optional(),
  masteringFocus: optionalTrimmedText(300, 'Fokus pemasteran'),
  careAdjustmentsNote: optionalTrimmedText(400, 'Penyesuaian rawatan mabung'),
  isActive: z.boolean().optional(),
  syncBirdCondition: z.boolean().optional(),
});

// Phase 5: Weather Intelligence Validation
export const applyWeatherAdjustmentSchema = z.object({
  scheduleId: z.coerce.number().int().positive('ID jadwal tidak valid'),
  targetDate: requiredDateYmd('Tanggal penyesuaian'),
  mode: z.enum(['skip', 'shorten', 'reschedule']),
  adjustedTime: z
    .union([timeHHMM('Jam penyesuaian'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  adjustedDurationMinutes: z
    .union([z.coerce.number().int().min(1).max(480), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  reason: z
    .string()
    .trim()
    .min(3, 'Alasan penyesuaian cuaca minimal 3 karakter')
    .max(250, 'Alasan maksimal 250 karakter'),
});

// Phase 6: Mastering Studio Validation
export const MASTERING_CATEGORIES = [
  'Tembakan',
  'Roll Speed',
  'Isian Variasi',
  'Terapi & Relaksasi',
] as const;

export const MASTERING_PHASES = [
  'Harian',
  'Mabung',
  'Pra-Lomba',
  'Pemulihan',
  'Semua',
] as const;

export const MASTERING_LOOP_MODES = ['repeat_all', 'repeat_one', 'once'] as const;

export const BIRD_MASTERING_RESPONSES = [
  'Tenang Menyimak',
  'Aktif Menirukan',
  'Gacor Menyahut',
  'Kurang Fokus',
] as const;

export const createMasteringTrackMetaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Judul audio minimal 2 karakter')
    .max(100, 'Judul audio maksimal 100 karakter'),
  sourceBirdName: z
    .string()
    .trim()
    .min(2, 'Sumber suara burung minimal 2 karakter')
    .max(60, 'Sumber suara maksimal 60 karakter'),
  category: z.enum(MASTERING_CATEGORIES).default('Isian Variasi'),
  recommendedPhase: z.enum(MASTERING_PHASES).default('Semua'),
  recommendedSpeciesSlugs: z
    .array(z.string().trim().min(1).max(60))
    .max(20)
    .default([]),
  durationSeconds: z.coerce.number().int().min(1).max(7200).default(16),
  notes: optionalTrimmedText(400, 'Catatan audio'),
});

const playlistTrackItemSchema = z.object({
  trackId: z.coerce.number().int().positive(),
  repeatCount: z.coerce.number().int().min(1).max(20).default(1),
  customNotes: optionalTrimmedText(200, 'Catatan trek'),
});

export const createMasteringPlaylistSchema = z.object({
  birdId: z
    .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined || val === null ? null : val)),
  name: z
    .string()
    .trim()
    .min(2, 'Nama playlist minimal 2 karakter')
    .max(80, 'Nama playlist maksimal 80 karakter'),
  description: optionalTrimmedText(300, 'Deskripsi playlist'),
  targetPhase: z.enum(MASTERING_PHASES).default('Harian'),
  defaultVolumePercent: z.coerce.number().int().min(5).max(100).default(45),
  defaultTimerMinutes: z.coerce.number().int().min(5).max(240).default(30),
  gapSeconds: z.coerce.number().int().min(0).max(60).default(5),
  loopMode: z.enum(MASTERING_LOOP_MODES).default('repeat_all'),
  trackItems: z.array(playlistTrackItemSchema).max(50).default([]),
});

export const updateMasteringPlaylistSchema = z.object({
  birdId: z
    .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
    .optional()
    .transform((val) =>
      val === undefined ? undefined : val === '' || val === null ? null : val
    ),
  name: z
    .string()
    .trim()
    .min(2, 'Nama playlist minimal 2 karakter')
    .max(80, 'Nama playlist maksimal 80 karakter')
    .optional(),
  description: optionalTrimmedText(300, 'Deskripsi playlist'),
  targetPhase: z.enum(MASTERING_PHASES).optional(),
  defaultVolumePercent: z.coerce.number().int().min(5).max(100).optional(),
  defaultTimerMinutes: z.coerce.number().int().min(5).max(240).optional(),
  gapSeconds: z.coerce.number().int().min(0).max(60).optional(),
  loopMode: z.enum(MASTERING_LOOP_MODES).optional(),
  isActive: z.boolean().optional(),
  trackItems: z.array(playlistTrackItemSchema).max(50).optional(),
});

export const createMasteringSessionSchema = z.object({
  birdId: z
    .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined || val === null ? null : val)),
  playlistId: z
    .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined || val === null ? null : val)),
  playlistName: z
    .string()
    .trim()
    .min(2, 'Nama sesi minimal 2 karakter')
    .max(100, 'Nama sesi maksimal 100 karakter'),
  trackTitles: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
  sessionDate: requiredDateYmd('Tanggal sesi'),
  plannedMinutes: z.coerce.number().int().min(1).max(240).default(30),
  actualDurationSeconds: z.coerce.number().int().min(1).max(86400),
  volumePercent: z.coerce.number().int().min(5).max(100).default(45),
  birdResponse: z.enum(BIRD_MASTERING_RESPONSES).default('Tenang Menyimak'),
  notes: optionalTrimmedText(400, 'Catatan sesi'),
});

// Phase 7: Competition Management & Notifications Validation
export const COMPETITION_STATUSES = [
  'Terjadwal',
  'Persiapan',
  'Selesai',
  'Batal',
] as const;

export const COMPETITION_FIELD_BEHAVIORS = [
  'Nagen Satu Titik',
  'Bongkar Isian',
  'Sujud / Gaya Tarung',
  'Ngeruji / Turun Tangkringan',
  'Kurang Bongkar',
  'Stabil Konstan',
] as const;

export const prepChecklistItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  dayOffset: z.coerce.number().int().min(-30).max(0),
  label: z.string().trim().min(2).max(160),
  category: z.string().trim().min(1).max(40),
  done: z.boolean().default(false),
  notes: z.string().trim().max(240).optional(),
});

export const createCompetitionSchema = z.object({
  birdId: z.coerce.number().int().positive('Pilih burung terlebih dahulu'),
  eventName: z
    .string()
    .trim()
    .min(2, 'Nama lomba minimal 2 karakter')
    .max(120, 'Nama lomba maksimal 120 karakter'),
  organizer: optionalTrimmedText(100, 'Penyelenggara'),
  location: optionalTrimmedText(140, 'Lokasi gantangan'),
  eventDate: requiredDateYmd('Tanggal lomba'),
  eventTime: z
    .union([timeHHMM('Jam mulai lomba'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  classCategory: z
    .string()
    .trim()
    .min(2, 'Kelas lomba minimal 2 karakter')
    .max(80, 'Kelas lomba maksimal 80 karakter'),
  ticketPrice: z
    .union([z.coerce.number().int().min(0).max(100000000), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  gantanganNumber: optionalTrimmedText(30, 'Nomor gantangan'),
  status: z.enum(COMPETITION_STATUSES).default('Terjadwal'),
  placement: optionalTrimmedText(60, 'Peringkat / Koncer'),
  scoreNotes: optionalTrimmedText(400, 'Catatan hasil lomba'),
  preCompNotes: optionalTrimmedText(500, 'Catatan settingan pra-lomba'),
  prepChecklist: z.array(prepChecklistItemSchema).max(30).optional(),
});

export const updateCompetitionSchema = z.object({
  birdId: z.coerce.number().int().positive().optional(),
  eventName: z
    .string()
    .trim()
    .min(2, 'Nama lomba minimal 2 karakter')
    .max(120, 'Nama lomba maksimal 120 karakter')
    .optional(),
  organizer: optionalTrimmedText(100, 'Penyelenggara'),
  location: optionalTrimmedText(140, 'Lokasi gantangan'),
  eventDate: requiredDateYmd('Tanggal lomba').optional(),
  eventTime: z
    .union([timeHHMM('Jam mulai lomba'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' ? null : val)),
  classCategory: z
    .string()
    .trim()
    .min(2, 'Kelas lomba minimal 2 karakter')
    .max(80, 'Kelas lomba maksimal 80 karakter')
    .optional(),
  ticketPrice: z
    .union([z.coerce.number().int().min(0).max(100000000), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === '' ? null : val)),
  gantanganNumber: optionalTrimmedText(30, 'Nomor gantangan'),
  status: z.enum(COMPETITION_STATUSES).optional(),
  placement: optionalTrimmedText(60, 'Peringkat / Koncer'),
  scoreNotes: optionalTrimmedText(400, 'Catatan hasil lomba'),
  preCompNotes: optionalTrimmedText(500, 'Catatan settingan pra-lomba'),
  prepChecklist: z.array(prepChecklistItemSchema).max(30).optional(),
});

export const createCompetitionLogSchema = z.object({
  birdId: z.coerce.number().int().positive('Pilih burung terlebih dahulu'),
  competitionId: z
    .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  logDate: requiredDateYmd('Tanggal gantangan'),
  eventName: z
    .string()
    .trim()
    .min(2, 'Nama gelaran minimal 2 karakter')
    .max(120, 'Nama gelaran maksimal 120 karakter'),
  classCategory: z
    .string()
    .trim()
    .min(2, 'Kelas lomba minimal 2 karakter')
    .max(80, 'Kelas lomba maksimal 80 karakter'),
  gantanganNumber: optionalTrimmedText(30, 'Nomor gantangan'),
  placement: optionalTrimmedText(60, 'Hasil / Juara'),
  staminaScore: z.coerce.number().int().min(1).max(5).default(4),
  mentalScore: z.coerce.number().int().min(1).max(5).default(4),
  vocalOutputScore: z.coerce.number().int().min(1).max(5).default(4),
  fieldBehavior: z.enum(COMPETITION_FIELD_BEHAVIORS).default('Nagen Satu Titik'),
  weatherCondition: optionalTrimmedText(80, 'Kondisi cuaca lapangan'),
  efSettingUsed: optionalTrimmedText(200, 'Settingan EF saat lomba'),
  evaluationNotes: optionalTrimmedText(600, 'Catatan evaluasi lapangan'),
});

export const updateCompetitionLogSchema = createCompetitionLogSchema.partial();

export const updateNotificationPrefsSchema = z.object({
  enableCareReminders: z.boolean().optional(),
  enableWeatherAlerts: z.boolean().optional(),
  enableCompetitionReminders: z.boolean().optional(),
  enableHealthAlerts: z.boolean().optional(),
  browserPushEnabled: z.boolean().optional(),
  quietHoursStart: timeHHMM('Jam mulai mode tenang').optional(),
  quietHoursEnd: timeHHMM('Jam selesai mode tenang').optional(),
});

// Phase 8: AI Bird Assistant & Admin CMS Validation
export const AI_TOPICS = [
  'Rawatan Harian',
  'Kesehatan & Mabung',
  'Setting Lomba',
  'Cuaca & Penjemuran',
  'Pemasteran',
  'Umum',
] as const;

export const askAiAssistantSchema = z.object({
  birdId: z
    .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  topic: z.enum(AI_TOPICS).default('Umum'),
  question: z
    .string()
    .trim()
    .min(5, 'Pertanyaan minimal 5 karakter')
    .max(800, 'Pertanyaan maksimal 800 karakter'),
});

export const SPECIES_CATEGORIES = [
  'Kicau Petarung',
  'Kicau Ocehan',
  'Paruh Bengkok',
  'Perkutut & Anggungan',
] as const;

export const SPECIES_DIFFICULTY_LEVELS = [
  'Pemula',
  'Menengah',
  'Mahir',
] as const;

export const adminCreateSpeciesSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung'),
  commonName: z.string().trim().min(2).max(80),
  scientificName: z.string().trim().min(2).max(100),
  aliases: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  category: z.string().trim().min(2).max(60),
  difficultyLevel: z.enum(SPECIES_DIFFICULTY_LEVELS).default('Menengah'),
  accentTone: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Warna aksen harus berformat hex #RRGGBB')
    .default('#2D5A3C'),
  characteristics: z.string().trim().min(10).max(1500),
  careGuide: z.string().trim().min(10).max(1500),
  feedingGuide: z.string().trim().min(10).max(1500),
  healthGuide: z.string().trim().min(10).max(1500),
  sunbathingGuide: z.string().trim().min(5).max(1000),
  bathingGuide: z.string().trim().min(5).max(1000),
  restGuide: z.string().trim().min(5).max(1000),
  masteringGuide: z.string().trim().min(5).max(1000),
  competitionGuide: z.string().trim().min(5).max(1000),
  recommendedSunMinutes: z.coerce.number().int().min(0).max(180).default(45),
  recommendedBathFrequency: z.string().trim().min(2).max(80).default('Setiap pagi'),
  isActive: z.boolean().default(true),
});

export const adminUpdateSpeciesSchema = adminCreateSpeciesSchema.partial();

export const adminCreateWeatherRuleSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung'),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(600),
  category: z.string().trim().min(2).max(60),
  severity: z.enum(['optimal', 'caution', 'warning']).default('caution'),
  priority: z.coerce.number().int().min(1).max(100).default(50),
  matchMode: z.enum(['ALL', 'ANY']).default('ALL'),
  minTempC: z.number().min(-20).max(60).nullable().optional(),
  maxTempC: z.number().min(-20).max(60).nullable().optional(),
  minHumidity: z.number().int().min(0).max(100).nullable().optional(),
  maxHumidity: z.number().int().min(0).max(100).nullable().optional(),
  minWindKmh: z.number().min(0).max(200).nullable().optional(),
  maxWindKmh: z.number().min(0).max(200).nullable().optional(),
  minPrecipitationMm: z.number().min(0).max(500).nullable().optional(),
  minPrecipitationProb: z.number().int().min(0).max(100).nullable().optional(),
  minUvIndex: z.number().min(0).max(20).nullable().optional(),
  sunbathingAction: z.string().trim().min(2).max(80).default('Lakukan Normal'),
  bathingAction: z.string().trim().min(2).max(80).default('Normal'),
  kerodongAction: z.string().trim().min(2).max(80).default('Buka Penuh'),
  recommendationText: z.string().trim().min(5).max(600),
  feedingAdjustment: optionalTrimmedText(300, 'Penyesuaian pakan'),
  isActive: z.boolean().default(true),
});

export const adminUpdateWeatherRuleSchema = adminCreateWeatherRuleSchema.partial();

export const adminUpdateUserRoleSchema = z.object({
  role: z.enum(['user', 'admin']),
});



