import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  birdSpecies,
  birds,
  careAdjustments,
  careLogs,
  careSchedules,
  careTemplateItems,
  careTemplates,
} from './schema.ts';
import { ensureCareTemplatesSeeded } from './seedCareTemplates.ts';
import {
  doesScheduleOccurOnDate,
  listDatesInRange,
  resolveOccurrenceStatus,
  type ChecklistStatus,
} from '../server/careScheduleEngine.ts';

async function verifyOwnedBird(userUid: string, birdId: number) {
  const [found] = await db
    .select({
      id: birds.id,
      name: birds.name,
      speciesId: birds.speciesId,
      speciesSlug: birdSpecies.slug,
      speciesName: birdSpecies.commonName,
    })
    .from(birds)
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
    .limit(1);
  return found ?? null;
}

export async function listCareTemplates(params?: {
  speciesSlug?: string;
  category?: string;
  search?: string;
}) {
  await ensureCareTemplatesSeeded();

  const templates = await db
    .select()
    .from(careTemplates)
    .where(eq(careTemplates.isActive, true))
    .orderBy(asc(careTemplates.id));

  const templateIds = templates.map((t) => t.id);
  const items =
    templateIds.length > 0
      ? await db
          .select()
          .from(careTemplateItems)
          .where(inArray(careTemplateItems.templateId, templateIds))
          .orderBy(asc(careTemplateItems.sortOrder), asc(careTemplateItems.id))
      : [];

  const itemsByTemplate = new Map<number, typeof items>();
  for (const item of items) {
    if (params?.category && params.category !== 'Semua' && item.category !== params.category) {
      continue;
    }
    const bucket = itemsByTemplate.get(item.templateId) ?? [];
    bucket.push(item);
    itemsByTemplate.set(item.templateId, bucket);
  }

  const searchTerm = params?.search?.trim().toLowerCase();

  return templates
    .filter((tpl) => {
      if (params?.speciesSlug && tpl.targetSpeciesSlugs.length > 0) {
        if (!tpl.targetSpeciesSlugs.includes(params.speciesSlug)) {
          return false;
        }
      }
      if (searchTerm) {
        const matchTpl =
          tpl.title.toLowerCase().includes(searchTerm) ||
          tpl.description.toLowerCase().includes(searchTerm);
        const matchItems = (itemsByTemplate.get(tpl.id) ?? []).some(
          (i) =>
            i.activityName.toLowerCase().includes(searchTerm) ||
            i.description.toLowerCase().includes(searchTerm)
        );
        return matchTpl || matchItems;
      }
      return true;
    })
    .map((tpl) => ({
      ...tpl,
      items: itemsByTemplate.get(tpl.id) ?? [],
    }));
}

export async function listUserSchedules(
  userUid: string,
  params?: { birdId?: number; category?: string; activeOnly?: boolean }
) {
  const conditions = [eq(careSchedules.userUid, userUid)];
  if (params?.birdId) {
    conditions.push(eq(careSchedules.birdId, params.birdId));
  }
  if (params?.category && params.category !== 'Semua') {
    conditions.push(eq(careSchedules.category, params.category));
  }
  if (params?.activeOnly) {
    conditions.push(eq(careSchedules.isActive, true));
  }

  const rows = await db
    .select({
      schedule: careSchedules,
      bird: {
        id: birds.id,
        name: birds.name,
        speciesName: birdSpecies.commonName,
        speciesSlug: birdSpecies.slug,
      },
    })
    .from(careSchedules)
    .innerJoin(birds, eq(careSchedules.birdId, birds.id))
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(...conditions))
    .orderBy(asc(careSchedules.scheduledTime), asc(careSchedules.id));

  return rows.map((r) => ({
    ...r.schedule,
    bird: r.bird,
  }));
}

export async function createUserSchedule(
  userUid: string,
  input: {
    birdId: number;
    templateItemId?: number | null;
    activityName: string;
    description?: string | null;
    category: string;
    scheduledTime: string;
    durationMinutes: number;
    recurrenceType: string;
    recurrenceDays: number[];
    startDate: string;
    endDate?: string | null;
    notesAndWarnings?: string | null;
    isActive: boolean;
  }
) {
  const owned = await verifyOwnedBird(userUid, input.birdId);
  if (!owned) {
    return { notFound: true as const };
  }

  const [created] = await db
    .insert(careSchedules)
    .values({
      userUid,
      birdId: input.birdId,
      templateItemId: input.templateItemId ?? null,
      activityName: input.activityName,
      description: input.description ?? null,
      category: input.category,
      scheduledTime: input.scheduledTime,
      durationMinutes: input.durationMinutes,
      recurrenceType: input.recurrenceType,
      recurrenceDays: input.recurrenceDays ?? [],
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      notesAndWarnings: input.notesAndWarnings ?? null,
      isActive: input.isActive,
    })
    .returning();

  return {
    data: {
      ...created,
      bird: {
        id: owned.id,
        name: owned.name,
        speciesName: owned.speciesName,
        speciesSlug: owned.speciesSlug,
      },
    },
  };
}

export async function applyCareTemplateToBird(
  userUid: string,
  input: {
    birdId: number;
    templateId: number;
    selectedItemIds?: number[];
    startDate: string;
  }
) {
  const owned = await verifyOwnedBird(userUid, input.birdId);
  if (!owned) {
    return { notFound: true as const, reason: 'bird' as const };
  }

  const [tpl] = await db
    .select()
    .from(careTemplates)
    .where(and(eq(careTemplates.id, input.templateId), eq(careTemplates.isActive, true)))
    .limit(1);

  if (!tpl) {
    return { notFound: true as const, reason: 'template' as const };
  }

  const itemConditions = [eq(careTemplateItems.templateId, tpl.id)];
  if (input.selectedItemIds && input.selectedItemIds.length > 0) {
    itemConditions.push(inArray(careTemplateItems.id, input.selectedItemIds));
  }

  const items = await db
    .select()
    .from(careTemplateItems)
    .where(and(...itemConditions))
    .orderBy(asc(careTemplateItems.sortOrder), asc(careTemplateItems.id));

  if (items.length === 0) {
    return { error: 'Tidak ada item aktivitas template yang dipilih.' as const };
  }

  const created = await db
    .insert(careSchedules)
    .values(
      items.map((item) => ({
        userUid,
        birdId: owned.id,
        templateItemId: item.id,
        activityName: item.activityName,
        description: item.description,
        category: item.category,
        scheduledTime: item.recommendedTime,
        durationMinutes: item.durationMinutes,
        recurrenceType: item.defaultRecurrence,
        recurrenceDays: item.defaultDaysOfWeek,
        startDate: input.startDate,
        endDate: null,
        notesAndWarnings: item.notesAndWarnings,
        isActive: true,
      }))
    )
    .returning();

  return {
    data: created.map((row) => ({
      ...row,
      bird: {
        id: owned.id,
        name: owned.name,
        speciesName: owned.speciesName,
        speciesSlug: owned.speciesSlug,
      },
    })),
  };
}

export async function updateUserSchedule(
  userUid: string,
  scheduleId: number,
  input: Partial<{
    templateItemId: number | null;
    activityName: string;
    description: string | null;
    category: string;
    scheduledTime: string;
    durationMinutes: number;
    recurrenceType: string;
    recurrenceDays: number[];
    startDate: string;
    endDate: string | null;
    notesAndWarnings: string | null;
    isActive: boolean;
  }>
) {
  const [updated] = await db
    .update(careSchedules)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(and(eq(careSchedules.id, scheduleId), eq(careSchedules.userUid, userUid)))
    .returning();

  if (!updated) {
    return null;
  }

  return updated;
}

export async function deleteUserSchedule(userUid: string, scheduleId: number) {
  const [deleted] = await db
    .delete(careSchedules)
    .where(and(eq(careSchedules.id, scheduleId), eq(careSchedules.userUid, userUid)))
    .returning({ id: careSchedules.id });

  return Boolean(deleted);
}

export async function upsertCareAdjustment(
  userUid: string,
  scheduleId: number,
  input: {
    targetDate: string;
    adjustmentType: string;
    adjustedTime?: string | null;
    adjustedDurationMinutes?: number | null;
    reason?: string | null;
    isSkipped: boolean;
  }
) {
  const [schedule] = await db
    .select()
    .from(careSchedules)
    .where(and(eq(careSchedules.id, scheduleId), eq(careSchedules.userUid, userUid)))
    .limit(1);

  if (!schedule) {
    return null;
  }

  const [existing] = await db
    .select()
    .from(careAdjustments)
    .where(
      and(
        eq(careAdjustments.scheduleId, scheduleId),
        eq(careAdjustments.userUid, userUid),
        eq(careAdjustments.targetDate, input.targetDate)
      )
    )
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(careAdjustments)
      .set({
        adjustmentType: input.adjustmentType,
        adjustedTime: input.adjustedTime ?? null,
        adjustedDurationMinutes: input.adjustedDurationMinutes ?? null,
        reason: input.reason ?? null,
        isSkipped: input.isSkipped,
        updatedAt: new Date(),
      })
      .where(
        and(eq(careAdjustments.id, existing.id), eq(careAdjustments.userUid, userUid))
      )
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(careAdjustments)
    .values({
      userUid,
      birdId: schedule.birdId,
      scheduleId: schedule.id,
      targetDate: input.targetDate,
      adjustmentType: input.adjustmentType,
      adjustedTime: input.adjustedTime ?? null,
      adjustedDurationMinutes: input.adjustedDurationMinutes ?? null,
      reason: input.reason ?? null,
      isSkipped: input.isSkipped,
    })
    .returning();

  return created;
}

export async function getDailyChecklistAndProgress(params: {
  userUid: string;
  targetDate: string;
  todayDate: string;
  currentTime: string;
  birdId?: number;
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
      speciesSlug: birdSpecies.slug,
      conditionStatus: birds.conditionStatus,
    })
    .from(birds)
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(...birdConditions))
    .orderBy(asc(birds.name));

  if (userBirds.length === 0) {
    return {
      date: params.targetDate,
      summary: {
        total: 0,
        completed: 0,
        pending: 0,
        missed: 0,
        skipped: 0,
        completionPercent: 0,
      },
      birdProgress: [],
      items: [],
      adHocLogs: [],
    };
  }

  const scheduleConditions = [
    eq(careSchedules.userUid, params.userUid),
    eq(careSchedules.isActive, true),
  ];
  if (params.birdId) {
    scheduleConditions.push(eq(careSchedules.birdId, params.birdId));
  }

  const [schedules, adjustments, logs] = await Promise.all([
    db
      .select()
      .from(careSchedules)
      .where(and(...scheduleConditions))
      .orderBy(asc(careSchedules.scheduledTime), asc(careSchedules.id)),
    db
      .select()
      .from(careAdjustments)
      .where(
        and(
          eq(careAdjustments.userUid, params.userUid),
          eq(careAdjustments.targetDate, params.targetDate)
        )
      ),
    db
      .select()
      .from(careLogs)
      .where(
        and(
          eq(careLogs.userUid, params.userUid),
          eq(careLogs.activityDate, params.targetDate)
        )
      )
      .orderBy(desc(careLogs.completedAt)),
  ]);

  const birdMap = new Map(userBirds.map((b) => [b.id, b]));
  const adjBySchedule = new Map(adjustments.map((a) => [a.scheduleId, a]));
  const logBySchedule = new Map<number, (typeof logs)[number]>();
  const adHocLogs: Array<(typeof logs)[number] & { birdName: string }> = [];

  for (const l of logs) {
    if (l.scheduleId) {
      if (!logBySchedule.has(l.scheduleId)) {
        logBySchedule.set(l.scheduleId, l);
      }
    } else if (!params.birdId || l.birdId === params.birdId) {
      const b = birdMap.get(l.birdId);
      if (b) {
        adHocLogs.push({ ...l, birdName: b.name });
      }
    }
  }

  const progressMap = new Map<
    number,
    {
      birdId: number;
      birdName: string;
      speciesName: string;
      conditionStatus: string;
      total: number;
      completed: number;
      pending: number;
      missed: number;
      skipped: number;
      completionPercent: number;
    }
  >();

  for (const b of userBirds) {
    progressMap.set(b.id, {
      birdId: b.id,
      birdName: b.name,
      speciesName: b.speciesName,
      conditionStatus: b.conditionStatus,
      total: 0,
      completed: 0,
      pending: 0,
      missed: 0,
      skipped: 0,
      completionPercent: 0,
    });
  }

  interface ChecklistEntry {
    scheduleId: number;
    birdId: number;
    birdName: string;
    speciesName: string;
    activityName: string;
    description: string | null;
    category: string;
    scheduledTime: string;
    effectiveTime: string;
    durationMinutes: number;
    effectiveDurationMinutes: number;
    recurrenceType: string;
    notesAndWarnings: string | null;
    status: ChecklistStatus;
    adjustment: (typeof adjustments)[number] | null;
    log: (typeof logs)[number] | null;
  }

  const items: ChecklistEntry[] = [];

  for (const s of schedules) {
    const birdInfo = birdMap.get(s.birdId);
    if (!birdInfo) continue;

    const adj = adjBySchedule.get(s.id) ?? null;
    const occursNaturally = doesScheduleOccurOnDate(s, params.targetDate);
    if (!occursNaturally && !adj) {
      continue;
    }

    const effectiveTime = adj?.adjustedTime || s.scheduledTime;
    const effectiveDuration = adj?.adjustedDurationMinutes ?? s.durationMinutes;
    const log = logBySchedule.get(s.id) ?? null;

    const status = resolveOccurrenceStatus({
      targetDate: params.targetDate,
      todayDate: params.todayDate,
      currentTime: params.currentTime,
      effectiveTime,
      adjustment: adj,
      log,
    });

    items.push({
      scheduleId: s.id,
      birdId: s.birdId,
      birdName: birdInfo.name,
      speciesName: birdInfo.speciesName,
      activityName: s.activityName,
      description: s.description,
      category: s.category,
      scheduledTime: s.scheduledTime,
      effectiveTime,
      durationMinutes: s.durationMinutes,
      effectiveDurationMinutes: effectiveDuration,
      recurrenceType: s.recurrenceType,
      notesAndWarnings: s.notesAndWarnings,
      status,
      adjustment: adj,
      log,
    });

    const prog = progressMap.get(s.birdId)!;
    prog.total += 1;
    prog[status] += 1;
  }

  items.sort((a, b) => a.effectiveTime.localeCompare(b.effectiveTime));

  let total = 0;
  let completed = 0;
  let pending = 0;
  let missed = 0;
  let skipped = 0;

  const birdProgress = Array.from(progressMap.values()).map((p) => {
    const activeDenominator = Math.max(0, p.total - p.skipped);
    p.completionPercent =
      activeDenominator > 0 ? Math.round((p.completed / activeDenominator) * 100) : 0;
    total += p.total;
    completed += p.completed;
    pending += p.pending;
    missed += p.missed;
    skipped += p.skipped;
    return p;
  });

  const collectionDenom = Math.max(0, total - skipped);
  const completionPercent =
    collectionDenom > 0 ? Math.round((completed / collectionDenom) * 100) : 0;

  return {
    date: params.targetDate,
    summary: {
      total,
      completed,
      pending,
      missed,
      skipped,
      completionPercent,
    },
    birdProgress,
    items,
    adHocLogs,
  };
}

export async function getScheduleCalendarRange(params: {
  userUid: string;
  startDate: string;
  endDate: string;
  todayDate: string;
  currentTime: string;
  birdId?: number;
}) {
  const dates = listDatesInRange(params.startDate, params.endDate);
  if (dates.length === 0) {
    return { days: [] };
  }

  const scheduleConditions = [
    eq(careSchedules.userUid, params.userUid),
    eq(careSchedules.isActive, true),
  ];
  if (params.birdId) {
    scheduleConditions.push(eq(careSchedules.birdId, params.birdId));
  }

  const [schedules, adjustments, logs, userBirds] = await Promise.all([
    db.select().from(careSchedules).where(and(...scheduleConditions)),
    db
      .select()
      .from(careAdjustments)
      .where(
        and(
          eq(careAdjustments.userUid, params.userUid),
          gte(careAdjustments.targetDate, dates[0]),
          lte(careAdjustments.targetDate, dates[dates.length - 1])
        )
      ),
    db
      .select()
      .from(careLogs)
      .where(
        and(
          eq(careLogs.userUid, params.userUid),
          gte(careLogs.activityDate, dates[0]),
          lte(careLogs.activityDate, dates[dates.length - 1])
        )
      ),
    db
      .select({ id: birds.id, name: birds.name })
      .from(birds)
      .where(eq(birds.userUid, params.userUid)),
  ]);

  const birdNameMap = new Map(userBirds.map((b) => [b.id, b.name]));
  const adjMap = new Map<string, (typeof adjustments)[number]>();
  for (const a of adjustments) {
    adjMap.set(`${a.scheduleId}:${a.targetDate}`, a);
  }
  const logMap = new Map<string, (typeof logs)[number]>();
  for (const l of logs) {
    if (l.scheduleId) {
      const key = `${l.scheduleId}:${l.activityDate}`;
      if (!logMap.has(key)) {
        logMap.set(key, l);
      }
    }
  }

  const days = dates.map((date) => {
    let total = 0;
    let completed = 0;
    let pending = 0;
    let missed = 0;
    let skipped = 0;

    const previewItems: Array<{
      scheduleId: number;
      birdId: number;
      birdName: string;
      activityName: string;
      category: string;
      effectiveTime: string;
      status: ChecklistStatus;
    }> = [];

    for (const s of schedules) {
      const adj = adjMap.get(`${s.id}:${date}`) ?? null;
      if (!doesScheduleOccurOnDate(s, date) && !adj) {
        continue;
      }

      const effectiveTime = adj?.adjustedTime || s.scheduledTime;
      const log = logMap.get(`${s.id}:${date}`) ?? null;
      const status = resolveOccurrenceStatus({
        targetDate: date,
        todayDate: params.todayDate,
        currentTime: params.currentTime,
        effectiveTime,
        adjustment: adj,
        log,
      });

      total += 1;
      if (status === 'completed') completed += 1;
      else if (status === 'pending') pending += 1;
      else if (status === 'missed') missed += 1;
      else if (status === 'skipped') skipped += 1;

      previewItems.push({
        scheduleId: s.id,
        birdId: s.birdId,
        birdName: birdNameMap.get(s.birdId) || 'Burung',
        activityName: s.activityName,
        category: s.category,
        effectiveTime,
        status,
      });
    }

    previewItems.sort((a, b) => a.effectiveTime.localeCompare(b.effectiveTime));

    return {
      date,
      total,
      completed,
      pending,
      missed,
      skipped,
      items: previewItems,
    };
  });

  return { days };
}

export async function recordCareLog(
  userUid: string,
  input: {
    birdId: number;
    scheduleId?: number | null;
    activityDate: string;
    scheduledTime?: string | null;
    activityName?: string;
    category?: string;
    durationMinutes?: number | null;
    status: 'completed' | 'skipped' | 'postponed';
    userNotes?: string | null;
  }
) {
  const owned = await verifyOwnedBird(userUid, input.birdId);
  if (!owned) {
    return { notFound: true as const };
  }

  let resolvedName = input.activityName;
  let resolvedCategory = input.category;
  let resolvedTime = input.scheduledTime ?? null;
  let resolvedDuration = input.durationMinutes ?? null;

  if (input.scheduleId) {
    const [schedule] = await db
      .select()
      .from(careSchedules)
      .where(
        and(
          eq(careSchedules.id, input.scheduleId),
          eq(careSchedules.birdId, input.birdId),
          eq(careSchedules.userUid, userUid)
        )
      )
      .limit(1);

    if (!schedule) {
      return { notFound: true as const };
    }

    // Snapshot schedule attributes so future schedule edits never mutate historical logs
    resolvedName = resolvedName || schedule.activityName;
    resolvedCategory = resolvedCategory || schedule.category;
    resolvedTime = resolvedTime || schedule.scheduledTime;
    resolvedDuration = resolvedDuration ?? schedule.durationMinutes;

    const [existingLog] = await db
      .select()
      .from(careLogs)
      .where(
        and(
          eq(careLogs.userUid, userUid),
          eq(careLogs.scheduleId, schedule.id),
          eq(careLogs.activityDate, input.activityDate)
        )
      )
      .limit(1);

    if (existingLog) {
      const [updated] = await db
        .update(careLogs)
        .set({
          status: input.status,
          userNotes: input.userNotes ?? existingLog.userNotes,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(careLogs.id, existingLog.id), eq(careLogs.userUid, userUid)))
        .returning();
      return { data: updated };
    }
  }

  if (!resolvedName || !resolvedCategory) {
    return {
      error: 'Nama aktivitas dan kategori wajib diisi untuk log manual.' as const,
    };
  }

  const [created] = await db
    .insert(careLogs)
    .values({
      userUid,
      birdId: input.birdId,
      scheduleId: input.scheduleId ?? null,
      activityDate: input.activityDate,
      scheduledTime: resolvedTime,
      completedAt: new Date(),
      activityName: resolvedName,
      category: resolvedCategory,
      durationMinutes: resolvedDuration,
      status: input.status,
      userNotes: input.userNotes ?? null,
    })
    .returning();

  return { data: created };
}

export async function listCareLogs(params: {
  userUid: string;
  birdId?: number;
  category?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  const conditions = [eq(careLogs.userUid, params.userUid)];

  if (params.birdId) {
    conditions.push(eq(careLogs.birdId, params.birdId));
  }
  if (params.category && params.category !== 'Semua') {
    conditions.push(eq(careLogs.category, params.category));
  }
  if (params.status && params.status !== 'Semua') {
    conditions.push(eq(careLogs.status, params.status));
  }
  if (params.dateFrom) {
    conditions.push(gte(careLogs.activityDate, params.dateFrom));
  }
  if (params.dateTo) {
    conditions.push(lte(careLogs.activityDate, params.dateTo));
  }
  if (params.search && params.search.trim().length > 0) {
    const term = `%${params.search.trim()}%`;
    const cond = or(
      ilike(careLogs.activityName, term),
      ilike(careLogs.userNotes, term),
      ilike(birds.name, term)
    );
    if (cond) conditions.push(cond);
  }

  const whereClause = and(...conditions);

  const [rows, totalRes] = await Promise.all([
    db
      .select({
        log: careLogs,
        bird: {
          id: birds.id,
          name: birds.name,
          speciesName: birdSpecies.commonName,
        },
      })
      .from(careLogs)
      .innerJoin(birds, eq(careLogs.birdId, birds.id))
      .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
      .where(whereClause)
      .orderBy(desc(careLogs.activityDate), desc(careLogs.completedAt), desc(careLogs.id))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ total: count() })
      .from(careLogs)
      .innerJoin(birds, eq(careLogs.birdId, birds.id))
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
