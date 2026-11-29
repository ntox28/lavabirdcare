import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  birdCareProfiles,
  birdHealthLogs,
  birdMoultingCycles,
  birds,
  birdSpecies,
  careLogs,
  competitionLogs,
  competitions,
  users,
} from '../db/schema.ts';
import { getPublicWeatherForecast } from '../db/weatherRepositories.ts';

export const GEMINI_ASSISTANT_MODEL = 'gemini-4-hydrogen';

export class AiConfigError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = 'AiConfigError';
    this.statusCode = statusCode;
  }
}

export interface BirdAssistantContextSnapshot {
  userCity: string;
  weatherSummary: string | null;
  bird: {
    id: number;
    name: string;
    speciesName: string;
    scientificName: string;
    category: string;
    gender: string;
    ageMonths: number | null;
    conditionStatus: string;
    temperament: string;
    voiceCharacter: string | null;
    strengths: string | null;
    weaknesses: string | null;
    isCompetitionReady: boolean;
  } | null;
  careProfile: {
    feedType: string | null;
    feedFrequency: string | null;
    extraFoodSchedule: string | null;
    bathingPattern: string | null;
    sunbathingMinutes: number | null;
    sunbathingWindow: string | null;
    restStartTime: string | null;
    restEndTime: string | null;
    masteringHabit: string | null;
    weatherSensitivity: string;
    careNotes: string | null;
  } | null;
  recentHealthLogsCount: number;
  latestHealthStatus: string | null;
  activeMoultingPhase: string | null;
  upcomingCompetitionsCount: number;
}

export async function gatherAssistantContext(params: {
  userUid: string;
  birdId?: number | null;
}): Promise<{
  snapshot: BirdAssistantContextSnapshot;
  promptContextText: string;
} | null> {
  const [userRow] = await db
    .select()
    .from(users)
    .where(eq(users.uid, params.userUid))
    .limit(1);

  const city = userRow?.city || 'Jakarta';
  let weatherSummary: string | null = null;
  try {
    const forecast = await getPublicWeatherForecast({
      city,
      latitude: userRow?.latitude ?? -6.2088,
      longitude: userRow?.longitude ?? 106.8456,
    });
    weatherSummary = `${forecast.location.city}: ${forecast.current.weatherLabel}, suhu ${Math.round(forecast.current.temperatureC)}°C, kelembapan ${forecast.current.humidityPercent}%, angin ${Math.round(forecast.current.windSpeedKmh)} km/jam, UV ${forecast.current.uvIndex}`;
  } catch {
    weatherSummary = null;
  }

  if (!params.birdId) {
    const userBirds = await db
      .select({
        name: birds.name,
        conditionStatus: birds.conditionStatus,
        speciesName: birdSpecies.commonName,
      })
      .from(birds)
      .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
      .where(eq(birds.userUid, params.userUid))
      .limit(12);

    const birdLines =
      userBirds.length > 0
        ? userBirds
            .map((b) => `- ${b.name} (${b.speciesName}, kondisi: ${b.conditionStatus})`)
            .join('\n')
        : 'Pengguna belum mendaftarkan burung di koleksi.';

    const snapshot: BirdAssistantContextSnapshot = {
      userCity: city,
      weatherSummary,
      bird: null,
      careProfile: null,
      recentHealthLogsCount: 0,
      latestHealthStatus: null,
      activeMoultingPhase: null,
      upcomingCompetitionsCount: 0,
    };

    const promptContextText = [
      `KONTEKS KOLEKSI PENGGUNA (Kota: ${city}):`,
      weatherSummary ? `Cuaca Terkini: ${weatherSummary}` : 'Cuaca Terkini: tidak tersedia',
      `Daftar Burung Pengguna:\n${birdLines}`,
    ].join('\n\n');

    return { snapshot, promptContextText };
  }

  const [birdRow] = await db
    .select({
      bird: birds,
      species: birdSpecies,
    })
    .from(birds)
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(eq(birds.id, params.birdId), eq(birds.userUid, params.userUid)))
    .limit(1);

  if (!birdRow) {
    return null;
  }

  const [careProfileRows, healthRows, moultingRows, recentCareRows, compRows, compLogRows] =
    await Promise.all([
      db
        .select()
        .from(birdCareProfiles)
        .where(
          and(
            eq(birdCareProfiles.birdId, params.birdId),
            eq(birdCareProfiles.userUid, params.userUid)
          )
        )
        .limit(1),
      db
        .select()
        .from(birdHealthLogs)
        .where(
          and(
            eq(birdHealthLogs.birdId, params.birdId),
            eq(birdHealthLogs.userUid, params.userUid)
          )
        )
        .orderBy(desc(birdHealthLogs.recordedDate), desc(birdHealthLogs.createdAt))
        .limit(3),
      db
        .select()
        .from(birdMoultingCycles)
        .where(
          and(
            eq(birdMoultingCycles.birdId, params.birdId),
            eq(birdMoultingCycles.userUid, params.userUid),
            eq(birdMoultingCycles.isActive, true)
          )
        )
        .limit(1),
      db
        .select()
        .from(careLogs)
        .where(
          and(eq(careLogs.birdId, params.birdId), eq(careLogs.userUid, params.userUid))
        )
        .orderBy(desc(careLogs.activityDate), desc(careLogs.createdAt))
        .limit(5),
      db
        .select()
        .from(competitions)
        .where(
          and(
            eq(competitions.birdId, params.birdId),
            eq(competitions.userUid, params.userUid)
          )
        )
        .orderBy(desc(competitions.eventDate))
        .limit(3),
      db
        .select()
        .from(competitionLogs)
        .where(
          and(
            eq(competitionLogs.birdId, params.birdId),
            eq(competitionLogs.userUid, params.userUid)
          )
        )
        .orderBy(desc(competitionLogs.logDate))
        .limit(3),
    ]);

  const cp = careProfileRows[0] ?? null;
  const activeMoult = moultingRows[0] ?? null;
  const latestHealth = healthRows[0] ?? null;

  const snapshot: BirdAssistantContextSnapshot = {
    userCity: city,
    weatherSummary,
    bird: {
      id: birdRow.bird.id,
      name: birdRow.bird.name,
      speciesName: birdRow.species.commonName,
      scientificName: birdRow.species.scientificName,
      category: birdRow.species.category,
      gender: birdRow.bird.gender,
      ageMonths: birdRow.bird.ageMonths,
      conditionStatus: birdRow.bird.conditionStatus,
      temperament: birdRow.bird.temperament,
      voiceCharacter: birdRow.bird.voiceCharacter,
      strengths: birdRow.bird.strengths,
      weaknesses: birdRow.bird.weaknesses,
      isCompetitionReady: birdRow.bird.isCompetitionReady,
    },
    careProfile: cp
      ? {
          feedType: cp.feedType,
          feedFrequency: cp.feedFrequency,
          extraFoodSchedule: cp.extraFoodSchedule,
          bathingPattern: cp.bathingPattern,
          sunbathingMinutes: cp.sunbathingMinutes,
          sunbathingWindow: cp.sunbathingWindow,
          restStartTime: cp.restStartTime,
          restEndTime: cp.restEndTime,
          masteringHabit: cp.masteringHabit,
          weatherSensitivity: cp.weatherSensitivity,
          careNotes: cp.careNotes,
        }
      : null,
    recentHealthLogsCount: healthRows.length,
    latestHealthStatus: latestHealth?.overallStatus ?? null,
    activeMoultingPhase: activeMoult
      ? `${activeMoult.phase} (${activeMoult.wingTailProgressPercent}%)`
      : null,
    upcomingCompetitionsCount: compRows.filter(
      (c) => c.status === 'Terjadwal' || c.status === 'Persiapan'
    ).length,
  };

  const promptContextText = [
    `PROFIL BURUNG TERPILIH:
- Nama: ${birdRow.bird.name} | Spesies: ${birdRow.species.commonName} (${birdRow.species.scientificName}, ${birdRow.species.category})
- Kelamin: ${birdRow.bird.gender} | Usia: ${birdRow.bird.ageMonths ?? 'tidak diketahui'} bulan | Kondisi: ${birdRow.bird.conditionStatus} | Karakter: ${birdRow.bird.temperament}
- Karakter Suara: ${birdRow.bird.voiceCharacter || '-'} | Kelebihan: ${birdRow.bird.strengths || '-'} | Kelemahan: ${birdRow.bird.weaknesses || '-'}
- Siap Lomba: ${birdRow.bird.isCompetitionReady ? 'Ya' : 'Belum'}`,

    `PANDUAN GLOBAL SPESIES (${birdRow.species.commonName}):
- Karakteristik: ${birdRow.species.characteristics}
- Rawatan: ${birdRow.species.careGuide}
- Pakan: ${birdRow.species.feedingGuide}
- Jemur Default: ${birdRow.species.recommendedSunMinutes} menit (${birdRow.species.sunbathingGuide})
- Mandi Default: ${birdRow.species.recommendedBathFrequency} (${birdRow.species.bathingGuide})
- Lomba: ${birdRow.species.competitionGuide}`,

    `KONFIGURASI PERAWATAN INDIVIDU BURUNG:
${
  cp
    ? `- Pakan: ${cp.feedType || '-'} (${cp.feedFrequency || '-'}) | EF: ${cp.extraFoodSchedule || '-'}
- Mandi: ${cp.bathingPattern || '-'} (${cp.bathingPreferredTime || '-'})
- Jemur: ${cp.sunbathingMinutes ?? birdRow.bird.sunbathingMinutes ?? '-'} menit (${cp.sunbathingWindow || '-'})
- Istirahat: ${cp.restStartTime || '-'} - ${cp.restEndTime || '-'}
- Pemasteran: ${cp.masteringHabit || '-'}
- Sensitivitas Cuaca: ${cp.weatherSensitivity}
- Catatan Perawatan: ${cp.careNotes || '-'}`
    : 'Belum ada konfigurasi perawatan individu tersimpan (menggunakan panduan spesies).'
}`,

    `KONDISI KESEHATAN & MABUNG TERKINI:
${
  healthRows.length > 0
    ? healthRows
        .map(
          (h) =>
            `- [${h.recordedDate}] Status: ${h.overallStatus}, Nafsu makan: ${h.appetiteLevel}/5, Energi: ${h.activityEnergy}/5, Vokal: ${h.vocalQuality}/5, Kotoran: ${h.droppingsCondition}, Napas: ${h.breathingCondition}, Bulu: ${h.featherCondition}, Gejala: ${h.symptoms.join(', ') || 'Tidak ada'}, Catatan: ${h.notes || '-'}`
        )
        .join('\n')
    : '- Belum ada catatan pemeriksaan kesehatan.'
}
- Siklus Mabung Aktif: ${
      activeMoult
        ? `${activeMoult.cycleName} — Fase: ${activeMoult.phase}, Rontok: ${activeMoult.featherDropIntensity}, Progres Sayap/Ekor: ${activeMoult.wingTailProgressPercent}%, Fokus Master: ${activeMoult.masteringFocus || '-'}`
        : 'Tidak sedang mabung aktif.'
    }`,

    `LOG PERAWATAN TERAKHIR:
${
  recentCareRows.length > 0
    ? recentCareRows
        .map(
          (l) =>
            `- [${l.activityDate}] ${l.activityName} (${l.category}) -> ${l.status}${l.userNotes ? ` (${l.userNotes})` : ''}`
        )
        .join('\n')
    : '- Belum ada log rawatan terbaru.'
}`,

    `AGENDA & RIWAYAT LOMBA:
- Jadwal Lomba: ${
      compRows.length > 0
        ? compRows
            .map(
              (c) =>
                `${c.eventDate} ${c.eventName} (${c.classCategory}, status: ${c.status}${c.placement ? `, hasil: ${c.placement}` : ''})`
            )
            .join('; ')
        : 'Belum ada agenda lomba'
    }
- Evaluasi Gantangan Terakhir: ${
      compLogRows.length > 0
        ? compLogRows
            .map(
              (cl) =>
                `${cl.logDate} ${cl.eventName} (${cl.placement || 'Non-podium'}): Stamina ${cl.staminaScore}/5, Mental ${cl.mentalScore}/5, Vokal ${cl.vocalOutputScore}/5, Gaya ${cl.fieldBehavior}, EF: ${cl.efSettingUsed || '-'}`
            )
            .join('; ')
        : 'Belum ada catatan gantangan'
    }`,

    `KONTEKS CUACA PENGGUNA:
${weatherSummary || `Kota ${city} (data cuaca real-time belum tersedia).`}`,
  ].join('\n\n');

  return { snapshot, promptContextText };
}

export async function askGeminiBirdAssistant(params: {
  topic: string;
  question: string;
  promptContextText: string;
}): Promise<{ answer: string; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiConfigError(
      'Kunci GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan GEMINI_API_KEY pada Secrets proyek untuk menggunakan Asisten AI.',
      503
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction = `Anda adalah Konsultan Ahli Perawatan Burung Kicau & Anggungan (BirdCare Specialist) berbahasa Indonesia yang berpengalaman, tenang, praktis, dan berbasis data.
Aturan jawaban:
1. Gunakan data konteks burung, perawatan individu, cuaca lokal, histori kesehatan/mabung, dan catatan lomba yang diberikan. Jika beberapa data belum tersedia, katakan dengan jujur tanpa mengarang fakta.
2. Berikan jawaban terstruktur dalam teks bersih yang mudah dibaca di layar mobile (gunakan subjudul singkat bernomor dan poin berbaris baru dengan tanda "-", hindari sintaks markdown rumit seperti tabel atau hashtag header ###).
3. Selalu pisahkan antara:
   - Analisis Singkat Kondisi Saat Ini
   - Langkah Tindakan Praktis (termasuk takaran/waktu/durasi bila relevan)
   - Hal yang Harus Dihindari / Peringatan Keamanan
4. Untuk topik kesehatan atau burung sakit, selalu sertakan catatan bahwa saran bersifat pendampingan perawatan dan sarankan pemeriksaan dokter hewan unggas jika gejala berat/menetap (seperti sesak parah, kotoran berdarah, atau tidak mau makan >24 jam).`;

  const contents = `Topik Konsultasi: ${params.topic}

${params.promptContextText}

Pertanyaan Pengguna:
${params.question}`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_ASSISTANT_MODEL,
      contents,
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      throw new Error('Model AI tidak mengembalikan teks jawaban.');
    }

    return {
      answer,
      modelUsed: GEMINI_ASSISTANT_MODEL,
    };
  } catch (error: unknown) {
    if (error instanceof AiConfigError) {
      throw error;
    }
    const msg =
      error instanceof Error ? error.message : 'Gagal menghubungi layanan Gemini AI.';
    throw new AiConfigError(`Layanan Gemini AI gagal merespons: ${msg}`, 502);
  }
}
