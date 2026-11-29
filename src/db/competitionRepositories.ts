import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { db } from './index.ts';
import {
  birdSpecies,
  birds,
  competitionLogs,
  competitions,
  type CompetitionPrepTask,
} from './schema.ts';

export function buildDefaultPrepChecklist(params: {
  birdName: string;
  speciesCategory?: string;
}): CompetitionPrepTask[] {
  const isFighter = params.speciesCategory === 'Kicau Petarung';
  return [
    {
      id: 'h-7-evaluasi',
      dayOffset: -7,
      label: `Evaluasi kondisi fisik & kotoran ${params.birdName}, kurangi pemasteran suara keras`,
      category: 'Observasi',
      done: false,
    },
    {
      id: 'h-5-kandang',
      dayOffset: -5,
      label: 'Bersihkan sangkar lomba, tenggeran, serta cek kelayakan kerodong dan cepuk',
      category: 'Kebersihan',
      done: false,
    },
    {
      id: 'h-3-setting',
      dayOffset: -3,
      label: isFighter
        ? 'Mulai pengasingan / full kerodong agar emosi & birahi terkumpul stabil'
        : 'Stabilkan pola jemur dan mandi pagi agar performa suara konsisten',
      category: 'Settingan',
      done: false,
    },
    {
      id: 'h-2-ef',
      dayOffset: -2,
      label: 'Sesuaikan porsi Extra Fooding (jangkrik/kroto/ulat) sesuai karakter settingan',
      category: 'Pakan',
      done: false,
    },
    {
      id: 'h-1-istirahat',
      dayOffset: -1,
      label: 'Mandikan sore secukupnya, full kerodong lebih awal agar istirahat maksimal',
      category: 'Istirahat',
      done: false,
    },
    {
      id: 'h-0-lapangan',
      dayOffset: 0,
      label: 'Siapkan air minum bersih, EF lapangan, vitamin ringan, dan cek jadwal naik gantangan',
      category: 'Hari-H',
      done: false,
    },
  ];
}

async function verifyOwnedBirdWithSpecies(userUid: string, birdId: number) {
  const [row] = await db
    .select({
      bird: birds,
      species: birdSpecies,
    })
    .from(birds)
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
    .limit(1);
  return row ?? null;
}

export async function listUserCompetitions(params: {
  userUid: string;
  birdId?: number;
  status?: string;
}) {
  const conditions = [eq(competitions.userUid, params.userUid)];
  if (params.birdId) {
    conditions.push(eq(competitions.birdId, params.birdId));
  }
  if (params.status && params.status !== 'Semua') {
    conditions.push(eq(competitions.status, params.status));
  }

  const rows = await db
    .select({
      competition: competitions,
      birdName: birds.name,
      speciesName: birdSpecies.commonName,
      speciesCategory: birdSpecies.category,
    })
    .from(competitions)
    .innerJoin(birds, eq(competitions.birdId, birds.id))
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(...conditions))
    .orderBy(desc(competitions.eventDate), desc(competitions.createdAt));

  return rows.map((r) => ({
    ...r.competition,
    birdName: r.birdName,
    speciesName: r.speciesName,
    speciesCategory: r.speciesCategory,
  }));
}

export async function createUserCompetition(
  userUid: string,
  input: {
    birdId: number;
    eventName: string;
    organizer?: string | null;
    location?: string | null;
    eventDate: string;
    eventTime?: string | null;
    classCategory: string;
    ticketPrice?: number | null;
    gantanganNumber?: string | null;
    status?: string;
    placement?: string | null;
    scoreNotes?: string | null;
    preCompNotes?: string | null;
    prepChecklist?: CompetitionPrepTask[];
  }
) {
  const owned = await verifyOwnedBirdWithSpecies(userUid, input.birdId);
  if (!owned) {
    return { notFound: true as const };
  }

  const checklist =
    input.prepChecklist && input.prepChecklist.length > 0
      ? input.prepChecklist
      : buildDefaultPrepChecklist({
          birdName: owned.bird.name,
          speciesCategory: owned.species.category,
        });

  const [created] = await db
    .insert(competitions)
    .values({
      userUid,
      birdId: input.birdId,
      eventName: input.eventName,
      organizer: input.organizer ?? null,
      location: input.location ?? null,
      eventDate: input.eventDate,
      eventTime: input.eventTime ?? null,
      classCategory: input.classCategory,
      ticketPrice: input.ticketPrice ?? null,
      gantanganNumber: input.gantanganNumber ?? null,
      status: input.status ?? 'Terjadwal',
      placement: input.placement ?? null,
      scoreNotes: input.scoreNotes ?? null,
      preCompNotes: input.preCompNotes ?? null,
      prepChecklist: checklist,
    })
    .returning();

  return {
    data: {
      ...created,
      birdName: owned.bird.name,
      speciesName: owned.species.commonName,
      speciesCategory: owned.species.category,
    },
  };
}

export async function updateUserCompetition(
  userUid: string,
  competitionId: number,
  input: Partial<{
    birdId: number;
    eventName: string;
    organizer: string | null;
    location: string | null;
    eventDate: string;
    eventTime: string | null;
    classCategory: string;
    ticketPrice: number | null;
    gantanganNumber: string | null;
    status: string;
    placement: string | null;
    scoreNotes: string | null;
    preCompNotes: string | null;
    prepChecklist: CompetitionPrepTask[];
  }>
) {
  const [existing] = await db
    .select()
    .from(competitions)
    .where(and(eq(competitions.id, competitionId), eq(competitions.userUid, userUid)))
    .limit(1);

  if (!existing) {
    return { notFound: true as const };
  }

  if (input.birdId !== undefined && input.birdId !== existing.birdId) {
    const owned = await verifyOwnedBirdWithSpecies(userUid, input.birdId);
    if (!owned) {
      return { notFound: true as const };
    }
  }

  const [updated] = await db
    .update(competitions)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(and(eq(competitions.id, competitionId), eq(competitions.userUid, userUid)))
    .returning();

  const owned = await verifyOwnedBirdWithSpecies(userUid, updated.birdId);

  return {
    data: {
      ...updated,
      birdName: owned?.bird.name || 'Burung',
      speciesName: owned?.species.commonName || '',
      speciesCategory: owned?.species.category || '',
    },
  };
}

export async function deleteUserCompetition(userUid: string, competitionId: number) {
  const [deleted] = await db
    .delete(competitions)
    .where(and(eq(competitions.id, competitionId), eq(competitions.userUid, userUid)))
    .returning({ id: competitions.id });

  return Boolean(deleted);
}

export async function listUserCompetitionLogs(params: {
  userUid: string;
  birdId?: number;
  dateFrom?: string;
  dateTo?: string;
}) {
  const conditions = [eq(competitionLogs.userUid, params.userUid)];
  if (params.birdId) {
    conditions.push(eq(competitionLogs.birdId, params.birdId));
  }
  if (params.dateFrom) {
    conditions.push(gte(competitionLogs.logDate, params.dateFrom));
  }
  if (params.dateTo) {
    conditions.push(lte(competitionLogs.logDate, params.dateTo));
  }

  const rows = await db
    .select({
      log: competitionLogs,
      birdName: birds.name,
      speciesName: birdSpecies.commonName,
    })
    .from(competitionLogs)
    .innerJoin(birds, eq(competitionLogs.birdId, birds.id))
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(...conditions))
    .orderBy(desc(competitionLogs.logDate), desc(competitionLogs.createdAt));

  return rows.map((r) => ({
    ...r.log,
    birdName: r.birdName,
    speciesName: r.speciesName,
  }));
}

export async function createUserCompetitionLog(
  userUid: string,
  input: {
    birdId: number;
    competitionId?: number | null;
    logDate: string;
    eventName: string;
    classCategory: string;
    gantanganNumber?: string | null;
    placement?: string | null;
    staminaScore?: number;
    mentalScore?: number;
    vocalOutputScore?: number;
    fieldBehavior?: string;
    weatherCondition?: string | null;
    efSettingUsed?: string | null;
    evaluationNotes?: string | null;
  }
) {
  const owned = await verifyOwnedBirdWithSpecies(userUid, input.birdId);
  if (!owned) {
    return { notFound: true as const };
  }

  if (input.competitionId) {
    const [comp] = await db
      .select({ id: competitions.id })
      .from(competitions)
      .where(
        and(eq(competitions.id, input.competitionId), eq(competitions.userUid, userUid))
      )
      .limit(1);
    if (!comp) {
      return { notFound: true as const };
    }
  }

  const [created] = await db
    .insert(competitionLogs)
    .values({
      userUid,
      birdId: input.birdId,
      competitionId: input.competitionId ?? null,
      logDate: input.logDate,
      eventName: input.eventName,
      classCategory: input.classCategory,
      gantanganNumber: input.gantanganNumber ?? null,
      placement: input.placement ?? null,
      staminaScore: input.staminaScore ?? 4,
      mentalScore: input.mentalScore ?? 4,
      vocalOutputScore: input.vocalOutputScore ?? 4,
      fieldBehavior: input.fieldBehavior ?? 'Nagen Satu Titik',
      weatherCondition: input.weatherCondition ?? null,
      efSettingUsed: input.efSettingUsed ?? null,
      evaluationNotes: input.evaluationNotes ?? null,
    })
    .returning();

  return {
    data: {
      ...created,
      birdName: owned.bird.name,
      speciesName: owned.species.commonName,
    },
  };
}

export async function updateUserCompetitionLog(
  userUid: string,
  logId: number,
  input: Partial<{
    birdId: number;
    competitionId: number | null;
    logDate: string;
    eventName: string;
    classCategory: string;
    gantanganNumber: string | null;
    placement: string | null;
    staminaScore: number;
    mentalScore: number;
    vocalOutputScore: number;
    fieldBehavior: string;
    weatherCondition: string | null;
    efSettingUsed: string | null;
    evaluationNotes: string | null;
  }>
) {
  const [existing] = await db
    .select()
    .from(competitionLogs)
    .where(and(eq(competitionLogs.id, logId), eq(competitionLogs.userUid, userUid)))
    .limit(1);

  if (!existing) {
    return { notFound: true as const };
  }

  if (input.birdId !== undefined && input.birdId !== existing.birdId) {
    const owned = await verifyOwnedBirdWithSpecies(userUid, input.birdId);
    if (!owned) {
      return { notFound: true as const };
    }
  }

  const [updated] = await db
    .update(competitionLogs)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(and(eq(competitionLogs.id, logId), eq(competitionLogs.userUid, userUid)))
    .returning();

  const owned = await verifyOwnedBirdWithSpecies(userUid, updated.birdId);

  return {
    data: {
      ...updated,
      birdName: owned?.bird.name || 'Burung',
      speciesName: owned?.species.commonName || '',
    },
  };
}

export async function deleteUserCompetitionLog(userUid: string, logId: number) {
  const [deleted] = await db
    .delete(competitionLogs)
    .where(and(eq(competitionLogs.id, logId), eq(competitionLogs.userUid, userUid)))
    .returning({ id: competitionLogs.id });

  return Boolean(deleted);
}

function isPodiumPlacement(placement: string | null | undefined): boolean {
  if (!placement) return false;
  const lower = placement.toLowerCase();
  return (
    lower.includes('juara') ||
    lower.includes('koncer') ||
    /\b[1-3]\b/.test(lower) ||
    lower.includes('10 besar') ||
    lower.includes('podium')
  );
}

export async function getCompetitionSummary(params: {
  userUid: string;
  todayDate: string;
  birdId?: number;
}) {
  const [compList, logList] = await Promise.all([
    listUserCompetitions({ userUid: params.userUid, birdId: params.birdId }),
    listUserCompetitionLogs({ userUid: params.userUid, birdId: params.birdId }),
  ]);

  const upcomingCount = compList.filter(
    (c) =>
      (c.status === 'Terjadwal' || c.status === 'Persiapan') &&
      c.eventDate >= params.todayDate
  ).length;

  const totalLogs = logList.length;
  const podiumCount = logList.filter((l) => isPodiumPlacement(l.placement)).length;

  const avgStamina =
    totalLogs > 0
      ? Number(
          (logList.reduce((acc, l) => acc + l.staminaScore, 0) / totalLogs).toFixed(1)
        )
      : null;
  const avgMental =
    totalLogs > 0
      ? Number(
          (logList.reduce((acc, l) => acc + l.mentalScore, 0) / totalLogs).toFixed(1)
        )
      : null;
  const avgVocal =
    totalLogs > 0
      ? Number(
          (logList.reduce((acc, l) => acc + l.vocalOutputScore, 0) / totalLogs).toFixed(1)
        )
      : null;

  return {
    upcomingCount,
    totalScheduled: compList.length,
    totalGantanganLogs: totalLogs,
    podiumCount,
    averages: {
      stamina: avgStamina,
      mental: avgMental,
      vocal: avgVocal,
    },
    recentLogs: logList.slice(0, 8),
    upcomingCompetitions: compList
      .filter(
        (c) =>
          (c.status === 'Terjadwal' || c.status === 'Persiapan') &&
          c.eventDate >= params.todayDate
      )
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
      .slice(0, 5),
  };
}
