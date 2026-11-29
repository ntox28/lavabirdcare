import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { masteringTracks } from './schema.ts';
import { getOrGenerateSynthWav, type SynthPresetKey } from '../server/masteringAudioSynth.ts';

export interface MasteringTrackSeed {
  slug: string;
  title: string;
  sourceBirdName: string;
  category: 'Tembakan' | 'Roll Speed' | 'Isian Variasi' | 'Terapi & Relaksasi';
  recommendedPhase: 'Harian' | 'Mabung' | 'Pra-Lomba' | 'Semua';
  recommendedSpeciesSlugs: string[];
  durationSeconds: number;
  synthPreset: SynthPresetKey;
  notes: string;
}

export const INITIAL_MASTERING_TRACKS: MasteringTrackSeed[] = [
  {
    slug: 'cililin-tembakan-rapat',
    title: 'Cililin Tembakan Rapat & Kristal',
    sourceBirdName: 'Cililin',
    category: 'Tembakan',
    recommendedPhase: 'Mabung',
    recommendedSpeciesSlugs: ['murai-batu', 'kacer', 'cucak-ijo'],
    durationSeconds: 16,
    synthPreset: 'cililin',
    notes:
      'Putar dengan volume lembut 35–45% saat burung full kerodong atau menjelang istirahat sore untuk membentuk tonjolan tembakan rapat.',
  },
  {
    slug: 'lovebird-ngekek-panjang',
    title: 'Lovebird Ngekek Panjang Konsisten',
    sourceBirdName: 'Lovebird',
    category: 'Roll Speed',
    recommendedPhase: 'Harian',
    recommendedSpeciesSlugs: ['murai-batu', 'kacer', 'lovebird', 'cucak-ijo'],
    durationSeconds: 18,
    synthPreset: 'lovebird',
    notes:
      'Cocok dipadukan dengan jeda 5–10 detik antar trek agar burung petarung menyerap durasi tarikan panjang.',
  },
  {
    slug: 'kenari-isian-roll-speed',
    title: 'Kenari Standar Cengkok Roll Speed',
    sourceBirdName: 'Kenari',
    category: 'Roll Speed',
    recommendedPhase: 'Semua',
    recommendedSpeciesSlugs: ['kenari', 'murai-batu', 'anis-merah', 'pleci'],
    durationSeconds: 18,
    synthPreset: 'kenari',
    notes:
      'Mengisi alunan irama sambung tanpa putus; ideal untuk pemasteran pagi maupun sore hari.',
  },
  {
    slug: 'ciblek-kristal-ngebren',
    title: 'Ciblek Kristal Ngebren Rapat',
    sourceBirdName: 'Ciblek',
    category: 'Tembakan',
    recommendedPhase: 'Pra-Lomba',
    recommendedSpeciesSlugs: ['ciblek', 'murai-batu', 'kacer', 'pleci', 'prenjak'],
    durationSeconds: 16,
    synthPreset: 'ciblek',
    notes:
      'Efektif menaikkan kecepatan tembakan dan memancing emosi tempur pada sesi pemanasan H-3 sebelum lomba.',
  },
  {
    slug: 'kapas-tembak-besetan',
    title: 'Kapas Tembak Besetan Tajam',
    sourceBirdName: 'Kapas Tembak',
    category: 'Tembakan',
    recommendedPhase: 'Mabung',
    recommendedSpeciesSlugs: ['murai-batu', 'cucak-ijo', 'kacer'],
    durationSeconds: 16,
    synthPreset: 'kapas_tembak',
    notes:
      'Variasi besetan khas yang sangat disukai juri lapangan untuk isian Cucak Ijo dan Murai Batu.',
  },
  {
    slug: 'cucak-jenggot-rapat',
    title: 'Cucak Jenggot Beset & Rapat',
    sourceBirdName: 'Cucak Jenggot',
    category: 'Isian Variasi',
    recommendedPhase: 'Harian',
    recommendedSpeciesSlugs: ['cucak-ijo', 'murai-batu', 'kacer'],
    durationSeconds: 16,
    synthPreset: 'cucak_jenggot',
    notes:
      'Menambah variasi suara kasar pembuka sebelum membawakan tembakan utama di gantangan.',
  },
  {
    slug: 'gereja-tarung-duel',
    title: 'Gereja Tarung Duel Cepat',
    sourceBirdName: 'Burung Gereja',
    category: 'Isian Variasi',
    recommendedPhase: 'Pra-Lomba',
    recommendedSpeciesSlugs: ['murai-batu', 'kacer', 'ciblek', 'prenjak'],
    durationSeconds: 16,
    synthPreset: 'gereja_tarung',
    notes:
      'Putar singkat 15–20 menit pada pagi atau sore untuk menambah agresivitas materi isian cepat.',
  },
  {
    slug: 'terapi-air-jangkrik-mabung',
    title: 'Terapi Gemericik Air & Jangkrik Malam',
    sourceBirdName: 'Terapi Alam',
    category: 'Terapi & Relaksasi',
    recommendedPhase: 'Mabung',
    recommendedSpeciesSlugs: ['murai-batu', 'anis-merah', 'kacer', 'cucak-ijo', 'kolibri'],
    durationSeconds: 20,
    synthPreset: 'terapi_alam',
    notes:
      'Membantu menurunkan tingkat stres pada burung mabung, giras, atau pasca-lomba sebelum masuk sesi isian utama.',
  },
];

export async function ensureMasteringTracksSeeded() {
  const [{ value }] = await db.select({ value: count() }).from(masteringTracks);
  if (Number(value) > 0) {
    return;
  }

  for (const seed of INITIAL_MASTERING_TRACKS) {
    const wav = getOrGenerateSynthWav(seed.synthPreset, seed.durationSeconds);
    await db
      .insert(masteringTracks)
      .values({
        userUid: null,
        slug: seed.slug,
        title: seed.title,
        sourceBirdName: seed.sourceBirdName,
        category: seed.category,
        recommendedPhase: seed.recommendedPhase,
        recommendedSpeciesSlugs: seed.recommendedSpeciesSlugs,
        durationSeconds: seed.durationSeconds,
        storageKey: null,
        mimeType: 'audio/wav',
        fileSizeBytes: wav.length,
        synthPreset: seed.synthPreset,
        notes: seed.notes,
        isSystemDefault: true,
      })
      .onConflictDoNothing({ target: masteringTracks.slug });
  }
}
