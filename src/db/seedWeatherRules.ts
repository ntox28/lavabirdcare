import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { weatherRules } from './schema.ts';

export interface WeatherRuleSeed {
  slug: string;
  title: string;
  description: string;
  category: 'Penjemuran' | 'Mandi' | 'Pengembunan' | 'Pakan' | 'Istirahat' | 'Lingkungan';
  severity: 'optimal' | 'caution' | 'warning';
  priority: number;
  matchMode: 'ALL' | 'ANY';
  minTempC?: number | null;
  maxTempC?: number | null;
  minHumidity?: number | null;
  maxHumidity?: number | null;
  minWindKmh?: number | null;
  maxWindKmh?: number | null;
  minPrecipitationMm?: number | null;
  minPrecipitationProb?: number | null;
  minUvIndex?: number | null;
  weatherCodes?: number[];
  targetSpeciesSlugs?: string[];
  appliesToConditions?: string[];
  appliesToSensitivities?: string[];
  sunbathingAction: string;
  bathingAction: string;
  kerodongAction: string;
  recommendationText: string;
  feedingAdjustment?: string | null;
}

export const INITIAL_WEATHER_RULES: WeatherRuleSeed[] = [
  {
    slug: 'hujan-dan-badai',
    title: 'Hujan & Peluang Hujan Tinggi — Tunda Penjemuran',
    description:
      'Aktif ketika curah hujan terdeteksi, peluang hujan ≥ 60%, atau kode cuaca hujan/badai petir.',
    category: 'Penjemuran',
    severity: 'warning',
    priority: 100,
    matchMode: 'ANY',
    minPrecipitationMm: 0.2,
    minPrecipitationProb: 60,
    weatherCodes: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99],
    sunbathingAction: 'Tunda / Batalkan',
    bathingAction: 'Tunda Mandi',
    kerodongAction: 'Kerodong Penuh / Hangatkan',
    recommendationText:
      'Hujan atau mendung basah berisiko membuat burung menggigil dan serak. Batalkan penjemuran luar ruang, tunda mandi, dan gantung sangkar di area kering dengan kerodong sebagian atau penuh.',
    feedingAdjustment:
      'Tambah porsi ekstra fooding hangat (jangkrik +1–2 ekor atau kroto secukupnya) untuk menjaga metabolisme.',
  },
  {
    slug: 'angin-kencang',
    title: 'Angin Kencang (> 22 km/j) — Lindungi Sangkar',
    description:
      'Aktif ketika kecepatan angin mencapai 22 km/j atau lebih sehingga berisiko memicu stres atau masuk angin.',
    category: 'Lingkungan',
    severity: 'warning',
    priority: 95,
    matchMode: 'ALL',
    minWindKmh: 22,
    sunbathingAction: 'Pindah ke Teras Teduh',
    bathingAction: 'Tunda Mandi',
    kerodongAction: 'Lindungi dari Angin',
    recommendationText:
      'Terpaan angin kencang dapat membuat bulu rusak, kandang terguncang, dan burung masuk angin. Pindahkan gantangan ke teras terlindung atau pasang kerodong penahan angin.',
    feedingAdjustment: 'Pastikan air minum bersih dan hindari mandi basah kuyup.',
  },
  {
    slug: 'mabung-perlindungan-cuaca',
    title: 'Proteksi Burung Mabung Terhadap Perubahan Cuaca',
    description:
      'Aturan khusus untuk burung yang sedang mabung saat kelembapan tinggi, angin ≥ 15 km/j, suhu terlalu dingin, atau panas terik.',
    category: 'Istirahat',
    severity: 'warning',
    priority: 92,
    matchMode: 'ANY',
    minTempC: 31.5,
    maxTempC: 23.5,
    minHumidity: 78,
    minWindKmh: 15,
    minPrecipitationProb: 50,
    appliesToConditions: ['Mabung'],
    sunbathingAction: 'Tunda / Batalkan',
    bathingAction: 'Tunda Mandi',
    kerodongAction: 'Kerodong Penuh / Hangatkan',
    recommendationText:
      'Burung fase mabung sangat sensitif terhadap fluktuasi suhu dan kelembapan. Pertahankan full kerodong di ruangan tenang bersirkulasi stabil untuk mendukung rontok dan pertumbuhan bulu jarum.',
    feedingAdjustment:
      'Berikan nutrisi tinggi protein/kalsium (jangkrik, kroto, atau tulang sotong) di dalam kandang.',
  },
  {
    slug: 'uv-ekstrem-dan-panas',
    title: 'Suhu Terik / Indeks UV Tinggi — Pangkas Durasi Jemur',
    description:
      'Aktif saat suhu udara ≥ 32.5°C atau indeks UV ≥ 8 untuk mencegah heatstroke, mangap, dan over-birahi.',
    category: 'Penjemuran',
    severity: 'warning',
    priority: 90,
    matchMode: 'ANY',
    minTempC: 32.5,
    minUvIndex: 8,
    sunbathingAction: 'Persingkat 50%',
    bathingAction: 'Mandi Semprot Ringan',
    kerodongAction: 'Buka Penuh',
    recommendationText:
      'Radiasi UV tinggi dan udara sangat terik cepat membuat burung dehidrasi atau mangap. Selesaikan jemur sebelum pukul 09:00, pangkas durasi 50%, dan segera teduhkan dengan air minum segar.',
    feedingAdjustment:
      'Kurangi porsi ulat hongkong/EF bersifat panas; tambah buah segar untuk spesies pemakan buah.',
  },
  {
    slug: 'burung-sensitif-cuaca',
    title: 'Peringatan Khusus Burung Sensitif Cuaca',
    description:
      'Berlaku untuk burung dengan tingkat sensitivitas cuaca Tinggi ketika suhu < 24°C, panas ≥ 32°C, lembap ≥ 80%, atau berangin.',
    category: 'Lingkungan',
    severity: 'caution',
    priority: 85,
    matchMode: 'ANY',
    minTempC: 32,
    maxTempC: 24,
    minHumidity: 80,
    minWindKmh: 15,
    minPrecipitationProb: 45,
    appliesToSensitivities: ['Tinggi'],
    sunbathingAction: 'Persingkat 50%',
    bathingAction: 'Mandi Semprot Ringan',
    kerodongAction: 'Setengah Kerodong',
    recommendationText:
      'Profil individu burung ini ditandai sensitif terhadap cuaca. Pantau respons napas dan aktivitasnya; sesuaikan jam jemur dan hindari perubahan suhu mendadak.',
    feedingAdjustment: null,
  },
  {
    slug: 'kelembapan-tinggi-mendung',
    title: 'Kelembapan Tinggi (≥ 82%) — Jaga Kebersihan & Keringkan Sangkar',
    description:
      'Udara lembap dan mendung berpotensi memicu jamur, kutu, serta memperlambat pengeringan bulu pasca-mandi.',
    category: 'Mandi',
    severity: 'caution',
    priority: 75,
    matchMode: 'ALL',
    minHumidity: 82,
    maxTempC: 29.5,
    sunbathingAction: 'Pindah ke Teras Teduh',
    bathingAction: 'Tunda Mandi',
    kerodongAction: 'Setengah Kerodong',
    recommendationText:
      'Kelembapan di atas 82% membuat bulu sulit kering alami. Hindari memandikan burung secara basah kuyup dan pastikan karpet kotoran tetap kering.',
    feedingAdjustment: 'Pastikan voer tidak lembap dan ganti air minum lebih sering.',
  },
  {
    slug: 'suhu-dingin-pagi',
    title: 'Udara Dingin (≤ 22.5°C) — Utamakan Kehangatan',
    description:
      'Suhu udara rendah membuat burung lebih cepat kehilangan energi saat dimandikan atau terkena angin terbuka.',
    category: 'Pengembunan',
    severity: 'caution',
    priority: 70,
    matchMode: 'ALL',
    maxTempC: 22.5,
    sunbathingAction: 'Pindah ke Teras Teduh',
    bathingAction: 'Tunda Mandi',
    kerodongAction: 'Kerodong Penuh / Hangatkan',
    recommendationText:
      'Suhu udara tergolong dingin. Tunda mandi pagi hingga matahari cukup hangat dan lindungi sangkar dari hembusan udara luar.',
    feedingAdjustment: 'Tambahkan sedikit ekstra fooding penghangat jika burung tampak kurang aktif.',
  },
  {
    slug: 'kolibri-kenari-uv-sensitif',
    title: 'Perhatian Suhu Panas untuk Burung Bertubuh Kecil',
    description:
      'Spesies bertubuh mungil (Kolibri, Kenari, Pleci, Prenjak) cepat mengalami dehidrasi saat suhu ≥ 30.5°C atau UV ≥ 6.5.',
    category: 'Penjemuran',
    severity: 'caution',
    priority: 65,
    matchMode: 'ANY',
    minTempC: 30.5,
    minUvIndex: 6.5,
    targetSpeciesSlugs: ['kolibri', 'kenari', 'pleci', 'prenjak'],
    sunbathingAction: 'Persingkat 50%',
    bathingAction: 'Normal',
    kerodongAction: 'Buka Penuh',
    recommendationText:
      'Spesies bertubuh kecil cepat kehilangan cairan saat cuaca hangat dan UV meningkat. Gunakan penjemuran singkat 15–20 menit di sinar pagi lembut.',
    feedingAdjustment: 'Pastikan nektar/air minum segar selalu tersedia di tempat teduh.',
  },
  {
    slug: 'sinar-pagi-optimal',
    title: 'Cuaca Cerah & Ideal untuk Jemur & Mandi',
    description:
      'Suhu 24–31.5°C, kelembapan ≤ 78%, angin tenang (≤ 18 km/j), dan langit cerah/cerah berawan.',
    category: 'Penjemuran',
    severity: 'optimal',
    priority: 50,
    matchMode: 'ALL',
    minTempC: 24,
    maxTempC: 31.5,
    maxHumidity: 78,
    maxWindKmh: 18,
    weatherCodes: [0, 1, 2],
    sunbathingAction: 'Lakukan Normal',
    bathingAction: 'Normal',
    kerodongAction: 'Buka Penuh',
    recommendationText:
      'Kondisi cuaca sangat mendukung penjemuran terjadwal dan pengeringan bulu alami setelah mandi keramba atau cepuk.',
    feedingAdjustment: 'Jalankan pola pakan dan ekstra fooding harian seperti biasa.',
  },
  {
    slug: 'cuaca-sejuk-cerah-berawan',
    title: 'Cuaca Stabil — Baik untuk Pengembunan & Pemasteran',
    description:
      'Kondisi berawan ringan hingga cerah dengan suhu nyaman (22.5–32°C) dan angin bersahabat.',
    category: 'Pengembunan',
    severity: 'optimal',
    priority: 40,
    matchMode: 'ALL',
    minTempC: 22.5,
    maxTempC: 32,
    maxWindKmh: 20,
    weatherCodes: [0, 1, 2, 3],
    sunbathingAction: 'Lakukan Normal',
    bathingAction: 'Normal',
    kerodongAction: 'Buka Penuh',
    recommendationText:
      'Sirkulasi udara nyaman untuk membuka kerodong di teras, menjalankan pengembunan pagi, atau sesi pemasteran dengan tingkat kebisingan rendah.',
    feedingAdjustment: null,
  },
];

export async function ensureWeatherRulesSeeded() {
  const [{ value }] = await db.select({ value: count() }).from(weatherRules);
  if (Number(value) > 0) {
    return;
  }

  for (const rule of INITIAL_WEATHER_RULES) {
    await db
      .insert(weatherRules)
      .values({
        slug: rule.slug,
        title: rule.title,
        description: rule.description,
        category: rule.category,
        severity: rule.severity,
        priority: rule.priority,
        matchMode: rule.matchMode,
        minTempC: rule.minTempC ?? null,
        maxTempC: rule.maxTempC ?? null,
        minHumidity: rule.minHumidity ?? null,
        maxHumidity: rule.maxHumidity ?? null,
        minWindKmh: rule.minWindKmh ?? null,
        maxWindKmh: rule.maxWindKmh ?? null,
        minPrecipitationMm: rule.minPrecipitationMm ?? null,
        minPrecipitationProb: rule.minPrecipitationProb ?? null,
        minUvIndex: rule.minUvIndex ?? null,
        weatherCodes: rule.weatherCodes ?? [],
        targetSpeciesSlugs: rule.targetSpeciesSlugs ?? [],
        appliesToConditions: rule.appliesToConditions ?? [],
        appliesToSensitivities: rule.appliesToSensitivities ?? [],
        sunbathingAction: rule.sunbathingAction,
        bathingAction: rule.bathingAction,
        kerodongAction: rule.kerodongAction,
        recommendationText: rule.recommendationText,
        feedingAdjustment: rule.feedingAdjustment ?? null,
        isActive: true,
      })
      .onConflictDoNothing({ target: weatherRules.slug });
  }
}
