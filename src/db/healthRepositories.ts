import { and, asc, count, desc, eq, gte, ilike, lte, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  birdHealthLogs,
  birdMoultingCycles,
  birdSpecies,
  birds,
} from './schema.ts';
import {
  buildHealthAnalytics,
  daysElapsedBetween,
  mapHealthStatusToBirdCondition,
  subtractDaysYmd,
} from '../server/healthAnalytics.ts';

async function verifyOwnedBird(userUid: string, birdId: number) {
  const [found] = await db
    .select({
      id: birds.id,
      name: birds.name,
      speciesName: birdSpecies.commonName,
      conditionStatus: birds.conditionStatus,
    })
    .from(birds)
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
    .limit(1);
  return found ?? null;
}

export async function listHealthLogs(params: {
  userUid: string;
  birdId?: number;
  status?: string;
  droppings?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  const conditions = [eq(birdHealthLogs.userUid, params.userUid)];

  if (params.birdId) {
    conditions.push(eq(birdHealthLogs.birdId, params.birdId));
  }
  if (params.status && params.status !== 'Semua') {
    conditions.push(eq(birdHealthLogs.overallStatus, params.status));
  }
  if (params.droppings && params.droppings !== 'Semua') {
    conditions.push(eq(birdHealthLogs.droppingsCondition, params.droppings));
  }
  if (params.dateFrom) {
    conditions.push(gte(birdHealthLogs.recordedDate, params.dateFrom));
  }
  if (params.dateTo) {
    conditions.push(lte(birdHealthLogs.recordedDate, params.dateTo));
  }
  if (params.search && params.search.trim().length > 0) {
    const term = `%${params.search.trim()}%`;
    const cond = or(
      ilike(birds.name, term),
      ilike(birdHealthLogs.treatmentGiven, term),
      ilike(birdHealthLogs.notes, term),
      ilike(birdHealthLogs.droppingsCondition, term)
    );
    if (cond) conditions.push(cond);
  }

  const whereClause = and(...conditions);

  const [rows, totalRes] = await Promise.all([
    db
      .select({
        log: birdHealthLogs,
        bird: {
          id: birds.id,
          name: birds.name,
          speciesName: birdSpecies.commonName,
        },
      })
      .from(birdHealthLogs)
      .innerJoin(birds, eq(birdHealthLogs.birdId, birds.id))
      .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
      .where(whereClause)
      .orderBy(
        desc(birdHealthLogs.recordedDate),
        desc(birdHealthLogs.recordedTime),
        desc(birdHealthLogs.id)
      )
      .limit(pageSize)
      .offset(offset),
    db
      .select({ total: count() })
      .from(birdHealthLogs)
      .innerJoin(birds, eq(birdHealthLogs.birdId, birds.id))
      .where(whereClause),
  ]);

  return {
    items: rows.map((r) => ({
      ...r.log,
      bird: r.bird,
    })),
    total: Number(totalRes[0]?.total ?? 0),
    page,
    pageSize,
  };
}

export async function createHealthLog(
  userUid: string,
  input: {
    birdId: number;
    recordedDate: string;
    recordedTime?: string | null;
    overallStatus: string;
    weightGrams?: number | null;
    appetiteLevel: number;
    droppingsCondition: string;
    activityEnergy: number;
    vocalQuality: number;
    breathingCondition: string;
    featherCondition: string;
    symptoms: string[];
    treatmentGiven?: string | null;
    notes?: string | null;
    syncBirdCondition?: boolean;
  }
) {
  const owned = await verifyOwnedBird(userUid, input.birdId);
  if (!owned) {
    return { notFound: true as const };
  }

  const [created] = await db
    .insert(birdHealthLogs)
    .values({
      userUid,
      birdId: input.birdId,
      recordedDate: input.recordedDate,
      recordedTime: input.recordedTime ?? null,
      overallStatus: input.overallStatus,
      weightGrams: input.weightGrams ?? null,
      appetiteLevel: input.appetiteLevel,
      droppingsCondition: input.droppingsCondition,
      activityEnergy: input.activityEnergy,
      vocalQuality: input.vocalQuality,
      breathingCondition: input.breathingCondition,
      featherCondition: input.featherCondition,
      symptoms: input.symptoms ?? [],
      treatmentGiven: input.treatmentGiven ?? null,
      notes: input.notes ?? null,
    })
    .returning();

  if (input.syncBirdCondition) {
    const mappedCondition = mapHealthStatusToBirdCondition(input.overallStatus);
    await db
      .update(birds)
      .set({
        conditionStatus: mappedCondition,
        updatedAt: new Date(),
      })
      .where(and(eq(birds.id, input.birdId), eq(birds.userUid, userUid)));
  }

  return {
    data: {
      ...created,
      bird: {
        id: owned.id,
        name: owned.name,
        speciesName: owned.speciesName,
      },
    },
  };
}

export async function updateHealthLog(
  userUid: string,
  logId: number,
  input: Partial<{
    recordedDate: string;
    recordedTime: string | null;
    overallStatus: string;
    weightGrams: number | null;
    appetiteLevel: number;
    droppingsCondition: string;
    activityEnergy: number;
    vocalQuality: number;
    breathingCondition: string;
    featherCondition: string;
    symptoms: string[];
    treatmentGiven: string | null;
    notes: string | null;
    syncBirdCondition?: boolean;
  }>
) {
  const { syncBirdCondition, ...fields } = input;

  const [updated] = await db
    .update(birdHealthLogs)
    .set({
      ...fields,
      updatedAt: new Date(),
    })
    .where(and(eq(birdHealthLogs.id, logId), eq(birdHealthLogs.userUid, userUid)))
    .returning();

  if (!updated) {
    return null;
  }

  if (syncBirdCondition && input.overallStatus) {
    const mappedCondition = mapHealthStatusToBirdCondition(input.overallStatus);
    await db
      .update(birds)
      .set({
        conditionStatus: mappedCondition,
        updatedAt: new Date(),
      })
      .where(and(eq(birds.id, updated.birdId), eq(birds.userUid, userUid)));
  }

  return updated;
}

export async function deleteHealthLog(userUid: string, logId: number) {
  const [deleted] = await db
    .delete(birdHealthLogs)
    .where(and(eq(birdHealthLogs.id, logId), eq(birdHealthLogs.userUid, userUid)))
    .returning({ id: birdHealthLogs.id });

  return Boolean(deleted);
}

export async function getBirdHealthSummaryAndTrends(params: {
  userUid: string;
  todayDate: string;
  birdId?: number;
  days?: number;
}) {
  const birdConditions = [eq(birds.userUid, params.userUid)];
  if (params.birdId) {
    birdConditions.push(eq(birds.id, params.birdId));
  }

  const userBirds = await db
    .select({
      id: birds.id,
      name: birds.name,
      speciesName: birdSpecies.commonName,
      conditionStatus: birds.conditionStatus,
    })
    .from(birds)
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(...birdConditions))
    .orderBy(asc(birds.name));

  if (userBirds.length === 0) {
    return buildHealthAnalytics({
      birds: [],
      logsChronological: [],
      activeMoultingCycles: [],
      todayDate: params.todayDate,
    });
  }

  const logConditions = [eq(birdHealthLogs.userUid, params.userUid)];
  if (params.birdId) {
    logConditions.push(eq(birdHealthLogs.birdId, params.birdId));
  }
  if (params.days && params.days > 0 && params.days < 3650) {
    const fromDate = subtractDaysYmd(params.todayDate, params.days - 1);
    logConditions.push(gte(birdHealthLogs.recordedDate, fromDate));
  }

  const moultConditions = [
    eq(birdMoultingCycles.userUid, params.userUid),
    eq(birdMoultingCycles.isActive, true),
  ];
  if (params.birdId) {
    moultConditions.push(eq(birdMoultingCycles.birdId, params.birdId));
  }

  const [logRows, moultRows] = await Promise.all([
    db
      .select({
        log: birdHealthLogs,
        birdName: birds.name,
        speciesName: birdSpecies.commonName,
      })
      .from(birdHealthLogs)
      .innerJoin(birds, eq(birdHealthLogs.birdId, birds.id))
      .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
      .where(and(...logConditions))
      .orderBy(
        asc(birdHealthLogs.recordedDate),
        asc(birdHealthLogs.recordedTime),
        asc(birdHealthLogs.id)
      )
      .limit(500),
    db
      .select({
        cycle: birdMoultingCycles,
        birdName: birds.name,
        speciesName: birdSpecies.commonName,
      })
      .from(birdMoultingCycles)
      .innerJoin(birds, eq(birdMoultingCycles.birdId, birds.id))
      .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
      .where(and(...moultConditions))
      .orderBy(desc(birdMoultingCycles.startDate), desc(birdMoultingCycles.id)),
  ]);

  return buildHealthAnalytics({
    birds: userBirds,
    logsChronological: logRows.map((r) => ({
      ...r.log,
      birdName: r.birdName,
      speciesName: r.speciesName,
    })),
    activeMoultingCycles: moultRows.map((r) => ({
      ...r.cycle,
      birdName: r.birdName,
      speciesName: r.speciesName,
    })),
    todayDate: params.todayDate,
  });
}

export async function listMoultingCycles(params: {
  userUid: string;
  todayDate: string;
  birdId?: number;
  activeOnly?: boolean;
}) {
  const conditions = [eq(birdMoultingCycles.userUid, params.userUid)];
  if (params.birdId) {
    conditions.push(eq(birdMoultingCycles.birdId, params.birdId));
  }
  if (params.activeOnly) {
    conditions.push(eq(birdMoultingCycles.isActive, true));
  }

  const rows = await db
    .select({
      cycle: birdMoultingCycles,
      bird: {
        id: birds.id,
        name: birds.name,
        speciesName: birdSpecies.commonName,
      },
    })
    .from(birdMoultingCycles)
    .innerJoin(birds, eq(birdMoultingCycles.birdId, birds.id))
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(...conditions))
    .orderBy(
      desc(birdMoultingCycles.isActive),
      desc(birdMoultingCycles.startDate),
      desc(birdMoultingCycles.id)
    );

  return rows.map((r) => ({
    ...r.cycle,
    daysElapsed: daysElapsedBetween(
      r.cycle.startDate,
      r.cycle.endDate && !r.cycle.isActive ? r.cycle.endDate : params.todayDate
    ),
    bird: r.bird,
  }));
}

export async function createMoultingCycle(
  userUid: string,
  input: {
    birdId: number;
    cycleName: string;
    phase: string;
    startDate: string;
    endDate?: string | null;
    featherDropIntensity: string;
    wingTailProgressPercent: number;
    masteringFocus?: string | null;
    careAdjustmentsNote?: string | null;
    isActive: boolean;
    syncBirdCondition?: boolean;
  }
) {
  const owned = await verifyOwnedBird(userUid, input.birdId);
  if (!owned) {
    return { notFound: true as const };
  }

  const resolvedActive =
    input.phase === 'Selesai / Tuntas' ? false : input.isActive;

  const [created] = await db
    .insert(birdMoultingCycles)
    .values({
      userUid,
      birdId: input.birdId,
      cycleName: input.cycleName,
      phase: input.phase,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      featherDropIntensity: input.featherDropIntensity,
      wingTailProgressPercent: input.wingTailProgressPercent,
      masteringFocus: input.masteringFocus ?? null,
      careAdjustmentsNote: input.careAdjustmentsNote ?? null,
      isActive: resolvedActive,
    })
    .returning();

  if (input.syncBirdCondition) {
    await db
      .update(birds)
      .set({
        conditionStatus: resolvedActive ? 'Mabung' : 'Prima',
        updatedAt: new Date(),
      })
      .where(and(eq(birds.id, input.birdId), eq(birds.userUid, userUid)));
  }

  return {
    data: {
      ...created,
      bird: {
        id: owned.id,
        name: owned.name,
        speciesName: owned.speciesName,
      },
    },
  };
}

export async function updateMoultingCycle(
  userUid: string,
  cycleId: number,
  input: Partial<{
    cycleName: string;
    phase: string;
    startDate: string;
    endDate: string | null;
    featherDropIntensity: string;
    wingTailProgressPercent: number;
    masteringFocus: string | null;
    careAdjustmentsNote: string | null;
    isActive: boolean;
    syncBirdCondition?: boolean;
  }>
) {
  const { syncBirdCondition, ...fields } = input;
  const resolvedFields = { ...fields };
  if (fields.phase === 'Selesai / Tuntas' && fields.isActive === undefined) {
    resolvedFields.isActive = false;
  }

  const [updated] = await db
    .update(birdMoultingCycles)
    .set({
      ...resolvedFields,
      updatedAt: new Date(),
    })
    .where(
      and(eq(birdMoultingCycles.id, cycleId), eq(birdMoultingCycles.userUid, userUid))
    )
    .returning();

  if (!updated) {
    return null;
  }

  if (syncBirdCondition) {
    await db
      .update(birds)
      .set({
        conditionStatus: updated.isActive ? 'Mabung' : 'Prima',
        updatedAt: new Date(),
      })
      .where(and(eq(birds.id, updated.birdId), eq(birds.userUid, userUid)));
  }

  return updated;
}

export async function deleteMoultingCycle(userUid: string, cycleId: number) {
  const [deleted] = await db
    .delete(birdMoultingCycles)
    .where(
      and(eq(birdMoultingCycles.id, cycleId), eq(birdMoultingCycles.userUid, userUid))
    )
    .returning({ id: birdMoultingCycles.id });

  return Boolean(deleted);
}
