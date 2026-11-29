import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  doesScheduleOccurOnDate,
  listDatesInRange,
  resolveOccurrenceStatus,
  type AdjustmentRecordInput,
  type CareLogRecordInput,
  type ScheduleRecordInput,
} from '../server/careScheduleEngine';
import {
  buildHealthAnalytics,
  daysElapsedBetween,
  mapHealthStatusToBirdCondition,
  subtractDaysYmd,
} from '../server/healthAnalytics';
import type {
  BirdDailyProgress,
  BirdHealthLog,
  BirdHealthLogWithBird,
  BirdMoultingCycle,
  BreathingCondition,
  CalendarDaySummary,
  CareAdjustment,
  CareCategory,
  CareLog,
  CareLogWithBird,
  CareSchedule,
  CareTemplate,
  DailyChecklistItem,
  DailyChecklistResponse,
  DroppingsCondition,
  FeatherCondition,
  HealthOverallStatus,
  HealthSummaryResponse,
  MoultingPhase,
  PaginatedResponse,
  RecurrenceType,
} from '../types/birdcare';
import {
  cleanOptNum,
  cleanOptStr,
  ensureCurrentUserProfile,
  getAllCareTemplatesCatalog,
  getUserBirdsMap,
  listUserSubcollectionDocs,
  nextNumericId,
  requireAuthUser,
  syncBirdConditionStatusDoc,
  tsToIso,
} from './firestoreCore';

export function getLocalYmd(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalHHMM(date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export interface CareSchedulePayload {
  birdId: number;
  templateItemId?: number | null;
  activityName: string;
  description?: string | null;
  category: CareCategory;
  scheduledTime: string;
  durationMinutes: number;
  recurrenceType: RecurrenceType;
  recurrenceDays: number[];
  startDate: string;
  endDate?: string | null;
  notesAndWarnings?: string | null;
  isActive: boolean;
}

export interface HealthLogMutationPayload {
  birdId: number;
  recordedDate: string;
  recordedTime?: string | null;
  overallStatus: HealthOverallStatus;
  weightGrams?: number | null;
  appetiteLevel: number;
  droppingsCondition: DroppingsCondition;
  activityEnergy: number;
  vocalQuality: number;
  breathingCondition: BreathingCondition;
  featherCondition: FeatherCondition;
  symptoms: string[];
  treatmentGiven?: string | null;
  notes?: string | null;
  syncBirdCondition?: boolean;
}

export interface MoultingCyclePayload {
  birdId: number;
  cycleName: string;
  phase: MoultingPhase;
  startDate: string;
  endDate?: string | null;
  featherDropIntensity: 'Ringan' | 'Sedang' | 'Ambrol Total';
  wingTailProgressPercent: number;
  masteringFocus?: string | null;
  careAdjustmentsNote?: string | null;
  isActive: boolean;
  syncBirdCondition?: boolean;
}

function mapScheduleDoc(
  data: DocumentData,
  birdInfo?: { id: number; name: string; speciesName: string; speciesSlug: string }
): CareSchedule {
  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    birdId: Number(data.birdId),
    templateItemId:
      typeof data.templateItemId === 'number' ? data.templateItemId : null,
    activityName: String(data.activityName),
    description: (data.description as string | null) ?? null,
    category: String(data.category),
    scheduledTime: String(data.scheduledTime),
    durationMinutes: Number(data.durationMinutes),
    recurrenceType: String(data.recurrenceType),
    recurrenceDays: Array.isArray(data.recurrenceDays)
      ? data.recurrenceDays.map(Number)
      : [],
    startDate: String(data.startDate),
    endDate: (data.endDate as string | null) ?? null,
    notesAndWarnings: (data.notesAndWarnings as string | null) ?? null,
    isActive: data.isActive !== false,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    bird: birdInfo,
  };
}

function mapAdjustmentDoc(data: DocumentData): CareAdjustment {
  return {
    id: Number(data.id),
    scheduleId: Number(data.scheduleId),
    targetDate: String(data.targetDate),
    adjustmentType: String(data.adjustmentType),
    adjustedTime: (data.adjustedTime as string | null) ?? null,
    adjustedDurationMinutes:
      typeof data.adjustedDurationMinutes === 'number'
        ? data.adjustedDurationMinutes
        : null,
    reason: (data.reason as string | null) ?? null,
    isSkipped: Boolean(data.isSkipped),
  };
}

function mapCareLogDoc(data: DocumentData): CareLog {
  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    birdId: Number(data.birdId),
    scheduleId: typeof data.scheduleId === 'number' ? data.scheduleId : null,
    activityDate: String(data.activityDate),
    scheduledTime: (data.scheduledTime as string | null) ?? null,
    completedAt: tsToIso(data.completedAt),
    activityName: String(data.activityName),
    category: String(data.category),
    durationMinutes:
      typeof data.durationMinutes === 'number' ? data.durationMinutes : null,
    status: String(data.status),
    userNotes: (data.userNotes as string | null) ?? null,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapHealthLogDoc(data: DocumentData): BirdHealthLog {
  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    birdId: Number(data.birdId),
    recordedDate: String(data.recordedDate),
    recordedTime: (data.recordedTime as string | null) ?? null,
    overallStatus: String(data.overallStatus),
    weightGrams: typeof data.weightGrams === 'number' ? data.weightGrams : null,
    appetiteLevel: Number(data.appetiteLevel ?? 4),
    droppingsCondition: String(data.droppingsCondition || 'Normal'),
    activityEnergy: Number(data.activityEnergy ?? 4),
    vocalQuality: Number(data.vocalQuality ?? 4),
    breathingCondition: String(data.breathingCondition || 'Normal'),
    featherCondition: String(data.featherCondition || 'Rapi'),
    symptoms: Array.isArray(data.symptoms) ? data.symptoms.map(String) : [],
    treatmentGiven: (data.treatmentGiven as string | null) ?? null,
    notes: (data.notes as string | null) ?? null,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapMoultingDoc(
  data: DocumentData,
  todayDate: string,
  bird?: { id: number; name: string; speciesName: string }
): BirdMoultingCycle {
  const startDate = String(data.startDate);
  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    birdId: Number(data.birdId),
    cycleName: String(data.cycleName),
    phase: String(data.phase),
    startDate,
    endDate: (data.endDate as string | null) ?? null,
    featherDropIntensity: String(data.featherDropIntensity || 'Sedang'),
    wingTailProgressPercent: Number(data.wingTailProgressPercent ?? 0),
    masteringFocus: (data.masteringFocus as string | null) ?? null,
    careAdjustmentsNote: (data.careAdjustmentsNote as string | null) ?? null,
    isActive: data.isActive !== false,
    daysElapsed: daysElapsedBetween(startDate, todayDate),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    bird,
  };
}

export async function fetchCareTemplates(params?: {
  speciesSlug?: string;
  category?: string;
  search?: string;
}): Promise<CareTemplate[]> {
  const all = await getAllCareTemplatesCatalog();
  const term = params?.search?.trim().toLowerCase();
  return all.filter((tpl) => {
    const matchSpecies =
      !params?.speciesSlug ||
      tpl.targetSpeciesSlugs.length === 0 ||
      tpl.targetSpeciesSlugs.includes(params.speciesSlug);
    const matchCategory =
      !params?.category ||
      params.category === 'Semua' ||
      tpl.speciesCategory === params.category ||
      tpl.items.some((it) => it.category === params.category);
    const matchSearch =
      !term ||
      tpl.title.toLowerCase().includes(term) ||
      tpl.description.toLowerCase().includes(term) ||
      tpl.items.some((it) => it.activityName.toLowerCase().includes(term));
    return matchSpecies && matchCategory && matchSearch;
  });
}

export async function fetchCareSchedules(params?: {
  birdId?: number;
  category?: string;
  activeOnly?: boolean;
}): Promise<CareSchedule[]> {
  const user = requireAuthUser();
  const [docs, birdsMap] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'care_schedules'),
    getUserBirdsMap(user.uid),
  ]);

  let items = docs.map(({ data }) => {
    const b = birdsMap.get(Number(data.birdId));
    return mapScheduleDoc(
      data,
      b
        ? {
            id: b.id,
            name: b.name,
            speciesName: b.speciesName,
            speciesSlug: b.speciesSlug,
          }
        : undefined
    );
  });

  if (params?.birdId) {
    items = items.filter((s) => s.birdId === params.birdId);
  }
  if (params?.category && params.category !== 'Semua') {
    items = items.filter((s) => s.category === params.category);
  }
  if (params?.activeOnly) {
    items = items.filter((s) => s.isActive);
  }

  items.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  return items;
}

export async function createCareSchedule(
  payload: CareSchedulePayload
): Promise<CareSchedule> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const birdsMap = await getUserBirdsMap(user.uid);
  const bird = birdsMap.get(payload.birdId);
  if (!bird) {
    throw new Error('Burung tidak ditemukan atau bukan milik Anda.');
  }
  if (payload.endDate && payload.endDate < payload.startDate) {
    throw new Error('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
  }

  const id = nextNumericId();
  const docPayload = {
    id,
    userUid: user.uid,
    birdId: payload.birdId,
    templateItemId: cleanOptNum(payload.templateItemId),
    activityName: payload.activityName.trim(),
    description: cleanOptStr(payload.description),
    category: payload.category,
    scheduledTime: payload.scheduledTime,
    durationMinutes: Math.max(1, Math.min(720, Number(payload.durationMinutes))),
    recurrenceType: payload.recurrenceType,
    recurrenceDays: (payload.recurrenceDays ?? []).slice(0, 7),
    startDate: payload.startDate,
    endDate: cleanOptStr(payload.endDate),
    notesAndWarnings: cleanOptStr(payload.notesAndWarnings),
    isActive: payload.isActive,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/care_schedules/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'care_schedules', String(id)), docPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return mapScheduleDoc(
    { ...docPayload, createdAt: nowIso, updatedAt: nowIso },
    {
      id: bird.id,
      name: bird.name,
      speciesName: bird.speciesName,
      speciesSlug: bird.speciesSlug,
    }
  );
}

export async function applyCareTemplate(payload: {
  birdId: number;
  templateId: number;
  selectedItemIds?: number[];
  startDate: string;
}): Promise<CareSchedule[]> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const [templates, birdsMap] = await Promise.all([
    getAllCareTemplatesCatalog(),
    getUserBirdsMap(user.uid),
  ]);
  const bird = birdsMap.get(payload.birdId);
  if (!bird) {
    throw new Error('Burung tidak ditemukan atau bukan milik Anda.');
  }
  const tpl = templates.find((t) => t.id === payload.templateId);
  if (!tpl) {
    throw new Error('Template perawatan tidak ditemukan.');
  }

  const selectedItems =
    payload.selectedItemIds && payload.selectedItemIds.length > 0
      ? tpl.items.filter((it) => payload.selectedItemIds!.includes(it.id))
      : tpl.items;

  const created: CareSchedule[] = [];
  for (const item of selectedItems) {
    const res = await createCareSchedule({
      birdId: payload.birdId,
      templateItemId: item.id,
      activityName: item.activityName,
      description: item.description,
      category: item.category as CareCategory,
      scheduledTime: item.recommendedTime,
      durationMinutes: item.durationMinutes,
      recurrenceType: item.defaultRecurrence as RecurrenceType,
      recurrenceDays: item.defaultDaysOfWeek ?? [],
      startDate: payload.startDate,
      endDate: null,
      notesAndWarnings: item.notesAndWarnings,
      isActive: true,
    });
    created.push(res);
  }

  return created;
}

export async function updateCareSchedule(
  scheduleId: number,
  payload: Partial<Omit<CareSchedulePayload, 'birdId'>>
): Promise<CareSchedule> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/care_schedules/${scheduleId}`;
  const docRef = doc(db, 'users', user.uid, 'care_schedules', String(scheduleId));
  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
  if (!existingSnap.exists()) {
    throw new Error('Jadwal tidak ditemukan atau bukan milik Anda.');
  }

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (payload.templateItemId !== undefined) {
    updates.templateItemId = cleanOptNum(payload.templateItemId);
  }
  if (payload.activityName !== undefined) {
    updates.activityName = payload.activityName.trim();
  }
  if (payload.description !== undefined) {
    updates.description = cleanOptStr(payload.description);
  }
  if (payload.category !== undefined) updates.category = payload.category;
  if (payload.scheduledTime !== undefined) updates.scheduledTime = payload.scheduledTime;
  if (payload.durationMinutes !== undefined) {
    updates.durationMinutes = Math.max(1, Math.min(720, Number(payload.durationMinutes)));
  }
  if (payload.recurrenceType !== undefined) updates.recurrenceType = payload.recurrenceType;
  if (payload.recurrenceDays !== undefined) {
    updates.recurrenceDays = payload.recurrenceDays.slice(0, 7);
  }
  if (payload.startDate !== undefined) updates.startDate = payload.startDate;
  if (payload.endDate !== undefined) updates.endDate = cleanOptStr(payload.endDate);
  if (payload.notesAndWarnings !== undefined) {
    updates.notesAndWarnings = cleanOptStr(payload.notesAndWarnings);
  }
  if (payload.isActive !== undefined) updates.isActive = payload.isActive;

  try {
    await updateDoc(docRef, updates);
    const updatedSnap = await getDoc(docRef);
    const birdsMap = await getUserBirdsMap(user.uid);
    const data = updatedSnap.data()!;
    const b = birdsMap.get(Number(data.birdId));
    return mapScheduleDoc(
      data,
      b
        ? {
            id: b.id,
            name: b.name,
            speciesName: b.speciesName,
            speciesSlug: b.speciesSlug,
          }
        : undefined
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCareSchedule(scheduleId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/care_schedules/${scheduleId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'care_schedules', String(scheduleId)));
    return { deleted: true, id: scheduleId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function normalizeAdjustmentType(
  raw: 'reschedule' | 'skip' | 'duration_override' | 'custom_note'
): 'reschedule' | 'skip' | 'shorten' {
  if (raw === 'skip') return 'skip';
  if (raw === 'duration_override') return 'shorten';
  return 'reschedule';
}

export async function upsertScheduleAdjustment(
  scheduleId: number,
  payload: {
    targetDate: string;
    adjustmentType: 'reschedule' | 'skip' | 'duration_override' | 'custom_note';
    adjustedTime?: string | null;
    adjustedDurationMinutes?: number | null;
    reason?: string | null;
    isSkipped: boolean;
  }
): Promise<CareAdjustment> {
  const user = requireAuthUser();
  const docId = `${scheduleId}_${payload.targetDate}`;
  const path = `users/${user.uid}/care_adjustments/${docId}`;
  const ref = doc(db, 'users', user.uid, 'care_adjustments', docId);
  const existingSnap = await getDoc(ref);
  const normType = normalizeAdjustmentType(payload.adjustmentType);

  if (existingSnap.exists()) {
    const existingData = existingSnap.data();
    const updates = {
      adjustmentType: normType,
      adjustedTime: cleanOptStr(payload.adjustedTime),
      adjustedDurationMinutes: cleanOptNum(payload.adjustedDurationMinutes),
      reason: cleanOptStr(payload.reason),
      isSkipped: payload.isSkipped,
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(ref, updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    return mapAdjustmentDoc({ ...existingData, ...updates });
  }

  const newId = nextNumericId();
  const docData = {
    id: newId,
    userUid: user.uid,
    scheduleId,
    targetDate: payload.targetDate,
    adjustmentType: normType,
    adjustedTime: cleanOptStr(payload.adjustedTime),
    adjustedDurationMinutes: cleanOptNum(payload.adjustedDurationMinutes),
    reason: cleanOptStr(payload.reason),
    isSkipped: payload.isSkipped,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
  return mapAdjustmentDoc(docData);
}

export async function fetchDailyChecklist(params?: {
  date?: string;
  birdId?: number;
}): Promise<DailyChecklistResponse> {
  const user = requireAuthUser();
  const targetDate = params?.date || getLocalYmd();
  const todayDate = getLocalYmd();
  const currentTime = getLocalHHMM();

  const [birdsMap, schedDocs, adjDocs, logDocs] = await Promise.all([
    getUserBirdsMap(user.uid),
    listUserSubcollectionDocs(user.uid, 'care_schedules'),
    listUserSubcollectionDocs(user.uid, 'care_adjustments'),
    listUserSubcollectionDocs(user.uid, 'care_logs'),
  ]);

  let schedules = schedDocs.map(({ data }) => mapScheduleDoc(data));
  if (params?.birdId) {
    schedules = schedules.filter((s) => s.birdId === params.birdId);
  }

  const adjustments = adjDocs
    .map(({ data }) => mapAdjustmentDoc(data))
    .filter((a) => a.targetDate === targetDate);
  const adjBySched = new Map<number, CareAdjustment>(
    adjustments.map((a) => [a.scheduleId, a])
  );

  const dayLogs = logDocs
    .map(({ data }) => mapCareLogDoc(data))
    .filter((l) => l.activityDate === targetDate && (!params?.birdId || l.birdId === params.birdId));

  const logBySched = new Map<number, CareLog>();
  const adHocLogs: Array<CareLog & { birdName: string }> = [];

  for (const l of dayLogs) {
    if (l.scheduleId) {
      const prev = logBySched.get(l.scheduleId);
      if (!prev || l.completedAt > prev.completedAt) {
        logBySched.set(l.scheduleId, l);
      }
    } else {
      const b = birdsMap.get(l.birdId);
      adHocLogs.push({ ...l, birdName: b?.name ?? 'Burung' });
    }
  }

  const items: DailyChecklistItem[] = [];
  for (const s of schedules) {
    const bird = birdsMap.get(s.birdId);
    if (!bird) continue;
    const schedInput: ScheduleRecordInput = {
      id: s.id,
      birdId: s.birdId,
      activityName: s.activityName,
      description: s.description,
      category: s.category,
      scheduledTime: s.scheduledTime,
      durationMinutes: s.durationMinutes,
      recurrenceType: s.recurrenceType,
      recurrenceDays: s.recurrenceDays,
      startDate: s.startDate,
      endDate: s.endDate,
      notesAndWarnings: s.notesAndWarnings,
      isActive: s.isActive,
    };
    if (!doesScheduleOccurOnDate(schedInput, targetDate)) continue;

    const adjustment = adjBySched.get(s.id) ?? null;
    const log = logBySched.get(s.id) ?? null;
    const effectiveTime = adjustment?.adjustedTime || s.scheduledTime;
    const effectiveDurationMinutes =
      adjustment?.adjustedDurationMinutes ?? s.durationMinutes;

    const adjInput: AdjustmentRecordInput | null = adjustment
      ? {
          id: adjustment.id,
          scheduleId: adjustment.scheduleId,
          targetDate: adjustment.targetDate,
          adjustmentType: adjustment.adjustmentType,
          adjustedTime: adjustment.adjustedTime,
          adjustedDurationMinutes: adjustment.adjustedDurationMinutes,
          reason: adjustment.reason,
          isSkipped: adjustment.isSkipped,
        }
      : null;

    const logInput: CareLogRecordInput | null = log
      ? {
          id: log.id,
          scheduleId: log.scheduleId,
          activityDate: log.activityDate,
          scheduledTime: log.scheduledTime,
          completedAt: new Date(log.completedAt),
          activityName: log.activityName,
          category: log.category,
          durationMinutes: log.durationMinutes,
          status: log.status,
          userNotes: log.userNotes,
        }
      : null;

    const status = resolveOccurrenceStatus({
      targetDate,
      todayDate,
      currentTime,
      effectiveTime,
      adjustment: adjInput,
      log: logInput,
    });

    items.push({
      scheduleId: s.id,
      birdId: s.birdId,
      birdName: bird.name,
      speciesName: bird.speciesName,
      activityName: s.activityName,
      description: s.description,
      category: s.category,
      scheduledTime: s.scheduledTime,
      effectiveTime,
      durationMinutes: s.durationMinutes,
      effectiveDurationMinutes,
      recurrenceType: s.recurrenceType,
      notesAndWarnings: s.notesAndWarnings,
      status,
      adjustment,
      log,
    });
  }

  items.sort((a, b) => a.effectiveTime.localeCompare(b.effectiveTime));

  const birdProgressMap = new Map<number, BirdDailyProgress>();
  for (const bird of birdsMap.values()) {
    if (params?.birdId && bird.id !== params.birdId) continue;
    birdProgressMap.set(bird.id, {
      birdId: bird.id,
      birdName: bird.name,
      speciesName: bird.speciesName,
      conditionStatus: bird.conditionStatus,
      total: 0,
      completed: 0,
      pending: 0,
      missed: 0,
      skipped: 0,
      completionPercent: 0,
    });
  }

  let completed = 0;
  let pending = 0;
  let missed = 0;
  let skipped = 0;

  for (const item of items) {
    if (item.status === 'completed') completed++;
    else if (item.status === 'pending') pending++;
    else if (item.status === 'missed') missed++;
    else if (item.status === 'skipped') skipped++;

    const bp = birdProgressMap.get(item.birdId);
    if (bp) {
      bp.total++;
      if (item.status === 'completed') bp.completed++;
      else if (item.status === 'pending') bp.pending++;
      else if (item.status === 'missed') bp.missed++;
      else if (item.status === 'skipped') bp.skipped++;
    }
  }

  const birdProgress = Array.from(birdProgressMap.values()).map((bp) => ({
    ...bp,
    completionPercent:
      bp.total > 0 ? Math.round(((bp.completed + bp.skipped) / bp.total) * 100) : 0,
  }));

  const total = items.length;
  const completionPercent =
    total > 0 ? Math.round(((completed + skipped) / total) * 100) : 0;

  return {
    date: targetDate,
    summary: { total, completed, pending, missed, skipped, completionPercent },
    birdProgress,
    items,
    adHocLogs,
  };
}

export async function fetchCareCalendar(params: {
  startDate: string;
  endDate: string;
  birdId?: number;
}): Promise<{ days: CalendarDaySummary[] }> {
  const user = requireAuthUser();
  const todayDate = getLocalYmd();
  const currentTime = getLocalHHMM();

  const [birdsMap, schedDocs, adjDocs, logDocs] = await Promise.all([
    getUserBirdsMap(user.uid),
    listUserSubcollectionDocs(user.uid, 'care_schedules'),
    listUserSubcollectionDocs(user.uid, 'care_adjustments'),
    listUserSubcollectionDocs(user.uid, 'care_logs'),
  ]);

  let schedules = schedDocs.map(({ data }) => mapScheduleDoc(data));
  if (params.birdId) {
    schedules = schedules.filter((s) => s.birdId === params.birdId);
  }

  const adjustments = adjDocs.map(({ data }) => mapAdjustmentDoc(data));
  const logs = logDocs.map(({ data }) => mapCareLogDoc(data));
  const dates = listDatesInRange(params.startDate, params.endDate);

  const days: CalendarDaySummary[] = dates.map((date) => {
    const dayAdjs = new Map<number, CareAdjustment>(
      adjustments.filter((a) => a.targetDate === date).map((a) => [a.scheduleId, a])
    );
    const dayLogs = new Map<number, CareLog>();
    for (const l of logs) {
      if (l.activityDate === date && l.scheduleId) {
        dayLogs.set(l.scheduleId, l);
      }
    }

    const dayItems: CalendarDaySummary['items'] = [];
    let completed = 0;
    let pending = 0;
    let missed = 0;
    let skipped = 0;

    for (const s of schedules) {
      const bird = birdsMap.get(s.birdId);
      if (!bird) continue;
      if (!doesScheduleOccurOnDate(s, date)) continue;

      const adj = dayAdjs.get(s.id) ?? null;
      const log = dayLogs.get(s.id) ?? null;
      const effectiveTime = adj?.adjustedTime || s.scheduledTime;
      const status = resolveOccurrenceStatus({
        targetDate: date,
        todayDate,
        currentTime,
        effectiveTime,
        adjustment: adj,
        log: log
          ? {
              ...log,
              completedAt: new Date(log.completedAt),
            }
          : null,
      });

      if (status === 'completed') completed++;
      else if (status === 'pending') pending++;
      else if (status === 'missed') missed++;
      else if (status === 'skipped') skipped++;

      dayItems.push({
        scheduleId: s.id,
        birdId: s.birdId,
        birdName: bird.name,
        activityName: s.activityName,
        category: s.category,
        effectiveTime,
        status,
      });
    }

    dayItems.sort((a, b) => a.effectiveTime.localeCompare(b.effectiveTime));
    return {
      date,
      total: dayItems.length,
      completed,
      pending,
      missed,
      skipped,
      items: dayItems,
    };
  });

  return { days };
}

export async function recordCareLog(payload: {
  birdId: number;
  scheduleId?: number | null;
  activityDate: string;
  scheduledTime?: string | null;
  activityName?: string;
  category?: CareCategory;
  durationMinutes?: number | null;
  status: 'completed' | 'skipped' | 'postponed';
  userNotes?: string | null;
}): Promise<CareLog> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const birdsMap = await getUserBirdsMap(user.uid);
  if (!birdsMap.has(payload.birdId)) {
    throw new Error('Burung tidak ditemukan atau bukan milik Anda.');
  }

  let activityName = payload.activityName?.trim() || 'Aktivitas Rawatan';
  let category = payload.category || 'Observasi';
  let scheduledTime = cleanOptStr(payload.scheduledTime);
  let durationMinutes = cleanOptNum(payload.durationMinutes);

  if (payload.scheduleId) {
    const schedSnap = await getDoc(
      doc(db, 'users', user.uid, 'care_schedules', String(payload.scheduleId))
    );
    if (schedSnap.exists()) {
      const sd = schedSnap.data();
      activityName = payload.activityName?.trim() || String(sd.activityName);
      category = (payload.category || String(sd.category)) as CareCategory;
      scheduledTime = scheduledTime || cleanOptStr(sd.scheduledTime as string | null);
      durationMinutes = durationMinutes ?? Number(sd.durationMinutes);
    }
  }

  if (payload.scheduleId) {
    const existingLogs = await listUserSubcollectionDocs(user.uid, 'care_logs');
    const matched = existingLogs.find(
      ({ data }) =>
        Number(data.scheduleId) === payload.scheduleId &&
        String(data.activityDate) === payload.activityDate
    );
    if (matched) {
      const path = `users/${user.uid}/care_logs/${matched.docId}`;
      const updates = {
        status: payload.status,
        userNotes: cleanOptStr(payload.userNotes),
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(db, 'users', user.uid, 'care_logs', matched.docId), updates);
        return mapCareLogDoc({
          ...matched.data,
          ...updates,
          completedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  }

  const id = nextNumericId();
  const docData = {
    id,
    userUid: user.uid,
    birdId: payload.birdId,
    scheduleId: cleanOptNum(payload.scheduleId),
    activityDate: payload.activityDate,
    activityName,
    category,
    scheduledTime,
    durationMinutes: durationMinutes !== null ? Math.max(1, Math.min(720, durationMinutes)) : null,
    status: payload.status,
    completedAt: serverTimestamp(),
    userNotes: cleanOptStr(payload.userNotes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/care_logs/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'care_logs', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return mapCareLogDoc({
    ...docData,
    completedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export async function fetchCareLogs(params?: {
  birdId?: number;
  category?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<CareLogWithBird>> {
  const user = requireAuthUser();
  const [docs, birdsMap] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'care_logs'),
    getUserBirdsMap(user.uid),
  ]);

  const term = params?.search?.trim().toLowerCase();
  const filtered: CareLogWithBird[] = [];

  for (const { data } of docs) {
    const log = mapCareLogDoc(data);
    const bird = birdsMap.get(log.birdId);
    if (!bird) continue;
    if (params?.birdId && log.birdId !== params.birdId) continue;
    if (params?.category && params.category !== 'Semua' && log.category !== params.category) {
      continue;
    }
    if (params?.status && params.status !== 'Semua' && log.status !== params.status) continue;
    if (params?.dateFrom && log.activityDate < params.dateFrom) continue;
    if (params?.dateTo && log.activityDate > params.dateTo) continue;
    if (
      term &&
      !log.activityName.toLowerCase().includes(term) &&
      !bird.name.toLowerCase().includes(term) &&
      !(log.userNotes?.toLowerCase().includes(term) ?? false)
    ) {
      continue;
    }

    filtered.push({
      ...log,
      bird: { id: bird.id, name: bird.name, speciesName: bird.speciesName },
    });
  }

  filtered.sort((a, b) =>
    `${b.activityDate}:${b.completedAt}`.localeCompare(`${a.activityDate}:${a.completedAt}`)
  );

  const page = Math.max(1, params?.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, params?.pageSize ?? 20));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
}

// Phase 4: Health Monitoring & Moulting
export async function fetchHealthSummary(params?: {
  birdId?: number;
  days?: number;
}): Promise<HealthSummaryResponse> {
  const user = requireAuthUser();
  const todayDate = getLocalYmd();
  const days = params?.days ?? 30;
  const minDate = subtractDaysYmd(todayDate, days);

  const [birdsMap, logDocs, moultDocs] = await Promise.all([
    getUserBirdsMap(user.uid),
    listUserSubcollectionDocs(user.uid, 'health_logs'),
    listUserSubcollectionDocs(user.uid, 'moulting_cycles'),
  ]);

  const birdsArr = Array.from(birdsMap.values())
    .filter((b) => !params?.birdId || b.id === params.birdId)
    .map((b) => ({
      id: b.id,
      name: b.name,
      speciesName: b.speciesName,
      conditionStatus: b.conditionStatus,
    }));

  const logsChronological = logDocs
    .map(({ data }) => mapHealthLogDoc(data))
    .filter((l) => l.recordedDate >= minDate && (!params?.birdId || l.birdId === params.birdId))
    .sort((a, b) => `${a.recordedDate}:${a.recordedTime || ''}`.localeCompare(`${b.recordedDate}:${b.recordedTime || ''}`))
    .map((l) => {
      const b = birdsMap.get(l.birdId);
      return {
        ...l,
        birdName: b?.name ?? 'Burung',
        speciesName: b?.speciesName ?? 'Burung Kicau',
      };
    });

  const activeMoultingCycles = moultDocs
    .map(({ data }) => {
      const b = birdsMap.get(Number(data.birdId));
      return mapMoultingDoc(
        data,
        todayDate,
        b ? { id: b.id, name: b.name, speciesName: b.speciesName } : undefined
      );
    })
    .filter((c) => c.isActive && (!params?.birdId || c.birdId === params.birdId))
    .map((c) => ({
      id: c.id,
      birdId: c.birdId,
      birdName: c.bird?.name ?? 'Burung',
      speciesName: c.bird?.speciesName ?? 'Burung Kicau',
      cycleName: c.cycleName,
      phase: c.phase,
      startDate: c.startDate,
      endDate: c.endDate,
      featherDropIntensity: c.featherDropIntensity,
      wingTailProgressPercent: c.wingTailProgressPercent,
      isActive: c.isActive,
    }));

  return buildHealthAnalytics({
    birds: birdsArr,
    logsChronological,
    activeMoultingCycles,
    todayDate,
  }) as HealthSummaryResponse;
}

export async function fetchHealthLogs(params?: {
  birdId?: number;
  status?: string;
  droppings?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<BirdHealthLogWithBird>> {
  const user = requireAuthUser();
  const [logDocs, birdsMap] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'health_logs'),
    getUserBirdsMap(user.uid),
  ]);

  const term = params?.search?.trim().toLowerCase();
  const items: BirdHealthLogWithBird[] = [];

  for (const { data } of logDocs) {
    const log = mapHealthLogDoc(data);
    const b = birdsMap.get(log.birdId);
    if (!b) continue;
    if (params?.birdId && log.birdId !== params.birdId) continue;
    if (params?.status && params.status !== 'Semua' && log.overallStatus !== params.status) {
      continue;
    }
    if (
      params?.droppings &&
      params.droppings !== 'Semua' &&
      log.droppingsCondition !== params.droppings
    ) {
      continue;
    }
    if (params?.dateFrom && log.recordedDate < params.dateFrom) continue;
    if (params?.dateTo && log.recordedDate > params.dateTo) continue;
    if (
      term &&
      !b.name.toLowerCase().includes(term) &&
      !(log.notes?.toLowerCase().includes(term) ?? false) &&
      !log.symptoms.some((s) => s.toLowerCase().includes(term))
    ) {
      continue;
    }

    items.push({
      ...log,
      bird: { id: b.id, name: b.name, speciesName: b.speciesName },
    });
  }

  items.sort((a, b) =>
    `${b.recordedDate}:${b.recordedTime || ''}:${b.createdAt}`.localeCompare(
      `${a.recordedDate}:${a.recordedTime || ''}:${a.createdAt}`
    )
  );

  const page = Math.max(1, params?.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, params?.pageSize ?? 20));
  const start = (page - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

export async function createHealthLog(
  payload: HealthLogMutationPayload
): Promise<BirdHealthLogWithBird> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const birdsMap = await getUserBirdsMap(user.uid);
  const bird = birdsMap.get(payload.birdId);
  if (!bird) {
    throw new Error('Burung tidak ditemukan atau bukan milik Anda.');
  }

  const id = nextNumericId();
  const docData = {
    id,
    userUid: user.uid,
    birdId: payload.birdId,
    recordedDate: payload.recordedDate,
    recordedTime: cleanOptStr(payload.recordedTime),
    overallStatus: payload.overallStatus,
    weightGrams: cleanOptNum(payload.weightGrams),
    appetiteLevel: Math.max(1, Math.min(5, Number(payload.appetiteLevel))),
    droppingsCondition: payload.droppingsCondition,
    activityEnergy: Math.max(1, Math.min(5, Number(payload.activityEnergy))),
    vocalQuality: Math.max(1, Math.min(5, Number(payload.vocalQuality))),
    featherCondition: payload.featherCondition,
    breathingCondition: payload.breathingCondition,
    symptoms: (payload.symptoms ?? []).slice(0, 20),
    treatmentGiven: cleanOptStr(payload.treatmentGiven),
    notes: cleanOptStr(payload.notes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/health_logs/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'health_logs', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  if (payload.syncBirdCondition !== false) {
    await syncBirdConditionStatusDoc(
      user.uid,
      payload.birdId,
      mapHealthStatusToBirdCondition(payload.overallStatus)
    );
  }

  const nowIso = new Date().toISOString();
  return {
    ...mapHealthLogDoc({ ...docData, createdAt: nowIso, updatedAt: nowIso }),
    bird: { id: bird.id, name: bird.name, speciesName: bird.speciesName },
  };
}

export async function updateHealthLog(
  logId: number,
  payload: Partial<Omit<HealthLogMutationPayload, 'birdId'>>
): Promise<BirdHealthLog> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/health_logs/${logId}`;
  const ref = doc(db, 'users', user.uid, 'health_logs', String(logId));
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Log kesehatan tidak ditemukan atau bukan milik Anda.');
  }
  const existing = snap.data();

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (payload.recordedDate !== undefined) updates.recordedDate = payload.recordedDate;
  if (payload.recordedTime !== undefined) updates.recordedTime = cleanOptStr(payload.recordedTime);
  if (payload.overallStatus !== undefined) updates.overallStatus = payload.overallStatus;
  if (payload.weightGrams !== undefined) updates.weightGrams = cleanOptNum(payload.weightGrams);
  if (payload.appetiteLevel !== undefined) updates.appetiteLevel = payload.appetiteLevel;
  if (payload.droppingsCondition !== undefined) {
    updates.droppingsCondition = payload.droppingsCondition;
  }
  if (payload.activityEnergy !== undefined) updates.activityEnergy = payload.activityEnergy;
  if (payload.vocalQuality !== undefined) updates.vocalQuality = payload.vocalQuality;
  if (payload.featherCondition !== undefined) updates.featherCondition = payload.featherCondition;
  if (payload.breathingCondition !== undefined) {
    updates.breathingCondition = payload.breathingCondition;
  }
  if (payload.symptoms !== undefined) updates.symptoms = payload.symptoms.slice(0, 20);
  if (payload.treatmentGiven !== undefined) {
    updates.treatmentGiven = cleanOptStr(payload.treatmentGiven);
  }
  if (payload.notes !== undefined) updates.notes = cleanOptStr(payload.notes);

  try {
    await updateDoc(ref, updates);
    if (payload.syncBirdCondition && payload.overallStatus) {
      await syncBirdConditionStatusDoc(
        user.uid,
        Number(existing.birdId),
        mapHealthStatusToBirdCondition(payload.overallStatus)
      );
    }
    const updatedSnap = await getDoc(ref);
    return mapHealthLogDoc(updatedSnap.data()!);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteHealthLog(logId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/health_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'health_logs', String(logId)));
    return { deleted: true, id: logId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchMoultingCycles(params?: {
  birdId?: number;
  activeOnly?: boolean;
}): Promise<BirdMoultingCycle[]> {
  const user = requireAuthUser();
  const todayDate = getLocalYmd();
  const [docs, birdsMap] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'moulting_cycles'),
    getUserBirdsMap(user.uid),
  ]);

  let items = docs.map(({ data }) => {
    const b = birdsMap.get(Number(data.birdId));
    return mapMoultingDoc(
      data,
      todayDate,
      b ? { id: b.id, name: b.name, speciesName: b.speciesName } : undefined
    );
  });

  if (params?.birdId) items = items.filter((c) => c.birdId === params.birdId);
  if (params?.activeOnly) items = items.filter((c) => c.isActive);

  items.sort((a, b) => b.startDate.localeCompare(a.startDate));
  return items;
}

export async function createMoultingCycle(
  payload: MoultingCyclePayload
): Promise<BirdMoultingCycle> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const birdsMap = await getUserBirdsMap(user.uid);
  const bird = birdsMap.get(payload.birdId);
  if (!bird) {
    throw new Error('Burung tidak ditemukan atau bukan milik Anda.');
  }

  const id = nextNumericId();
  const docData = {
    id,
    userUid: user.uid,
    birdId: payload.birdId,
    cycleName: payload.cycleName.trim(),
    startDate: payload.startDate,
    endDate: cleanOptStr(payload.endDate),
    phase: payload.phase,
    featherDropIntensity: payload.featherDropIntensity,
    wingTailProgressPercent: Math.max(0, Math.min(100, Number(payload.wingTailProgressPercent))),
    masteringFocus: cleanOptStr(payload.masteringFocus),
    careAdjustmentsNote: cleanOptStr(payload.careAdjustmentsNote),
    isActive: payload.isActive,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/moulting_cycles/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'moulting_cycles', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  if (payload.syncBirdCondition !== false && payload.isActive) {
    await syncBirdConditionStatusDoc(user.uid, payload.birdId, 'Mabung');
  }

  const nowIso = new Date().toISOString();
  return mapMoultingDoc(
    { ...docData, createdAt: nowIso, updatedAt: nowIso },
    getLocalYmd(),
    { id: bird.id, name: bird.name, speciesName: bird.speciesName }
  );
}

export async function updateMoultingCycle(
  cycleId: number,
  payload: Partial<Omit<MoultingCyclePayload, 'birdId'>>
): Promise<BirdMoultingCycle> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/moulting_cycles/${cycleId}`;
  const ref = doc(db, 'users', user.uid, 'moulting_cycles', String(cycleId));
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Siklus mabung tidak ditemukan atau bukan milik Anda.');
  }
  const existing = snap.data();

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (payload.cycleName !== undefined) updates.cycleName = payload.cycleName.trim();
  if (payload.startDate !== undefined) updates.startDate = payload.startDate;
  if (payload.endDate !== undefined) updates.endDate = cleanOptStr(payload.endDate);
  if (payload.phase !== undefined) updates.phase = payload.phase;
  if (payload.featherDropIntensity !== undefined) {
    updates.featherDropIntensity = payload.featherDropIntensity;
  }
  if (payload.wingTailProgressPercent !== undefined) {
    updates.wingTailProgressPercent = Math.max(
      0,
      Math.min(100, Number(payload.wingTailProgressPercent))
    );
  }
  if (payload.masteringFocus !== undefined) {
    updates.masteringFocus = cleanOptStr(payload.masteringFocus);
  }
  if (payload.careAdjustmentsNote !== undefined) {
    updates.careAdjustmentsNote = cleanOptStr(payload.careAdjustmentsNote);
  }
  if (payload.isActive !== undefined) updates.isActive = payload.isActive;

  try {
    await updateDoc(ref, updates);
    if (payload.syncBirdCondition !== false) {
      if (payload.isActive === false || payload.phase === 'Selesai / Tuntas') {
        await syncBirdConditionStatusDoc(user.uid, Number(existing.birdId), 'Prima');
      } else if (payload.isActive === true) {
        await syncBirdConditionStatusDoc(user.uid, Number(existing.birdId), 'Mabung');
      }
    }
    const updatedSnap = await getDoc(ref);
    const birdsMap = await getUserBirdsMap(user.uid);
    const b = birdsMap.get(Number(existing.birdId));
    return mapMoultingDoc(
      updatedSnap.data()!,
      getLocalYmd(),
      b ? { id: b.id, name: b.name, speciesName: b.speciesName } : undefined
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMoultingCycle(cycleId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/moulting_cycles/${cycleId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'moulting_cycles', String(cycleId)));
    return { deleted: true, id: cycleId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
