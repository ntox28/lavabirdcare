export type ChecklistStatus = 'pending' | 'completed' | 'missed' | 'skipped';

export interface ScheduleRecordInput {
  id: number;
  birdId: number;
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
}

export interface AdjustmentRecordInput {
  id: number;
  scheduleId: number;
  targetDate: string;
  adjustmentType: string;
  adjustedTime: string | null;
  adjustedDurationMinutes: number | null;
  reason: string | null;
  isSkipped: boolean;
}

export interface CareLogRecordInput {
  id: number;
  scheduleId: number | null;
  activityDate: string;
  scheduledTime: string | null;
  completedAt: Date;
  activityName: string;
  category: string;
  durationMinutes: number | null;
  status: string;
  userNotes: string | null;
}

function parseYmdUtc(ymd: string): number {
  const [y, m, d] = ymd.split('-').map((n) => Number.parseInt(n, 10));
  return Date.UTC(y, m - 1, d);
}

export function getDayOfWeekFromYmd(ymd: string): number {
  const dt = new Date(parseYmdUtc(ymd));
  return dt.getUTCDay(); // 0 = Minggu ... 6 = Sabtu
}

export function daysBetweenYmd(startYmd: string, targetYmd: string): number {
  const diffMs = parseYmdUtc(targetYmd) - parseYmdUtc(startYmd);
  return Math.round(diffMs / 86_400_000);
}

export function doesScheduleOccurOnDate(
  schedule: Pick<
    ScheduleRecordInput,
    'isActive' | 'startDate' | 'endDate' | 'recurrenceType' | 'recurrenceDays'
  >,
  targetDate: string
): boolean {
  if (!schedule.isActive) return false;
  if (targetDate < schedule.startDate) return false;
  if (schedule.endDate && targetDate > schedule.endDate) return false;

  switch (schedule.recurrenceType) {
    case 'daily':
      return true;
    case 'every_2_days': {
      const diff = daysBetweenYmd(schedule.startDate, targetDate);
      return diff >= 0 && diff % 2 === 0;
    }
    case 'weekly':
    case 'custom_days': {
      const targetDow = getDayOfWeekFromYmd(targetDate);
      if (schedule.recurrenceDays && schedule.recurrenceDays.length > 0) {
        return schedule.recurrenceDays.includes(targetDow);
      }
      return targetDow === getDayOfWeekFromYmd(schedule.startDate);
    }
    case 'once':
      return targetDate === schedule.startDate;
    default:
      return false;
  }
}

export function resolveOccurrenceStatus(params: {
  targetDate: string;
  todayDate: string;
  currentTime: string;
  effectiveTime: string;
  adjustment?: AdjustmentRecordInput | null;
  log?: CareLogRecordInput | null;
}): ChecklistStatus {
  if (params.log) {
    if (params.log.status === 'completed') return 'completed';
    if (params.log.status === 'skipped') return 'skipped';
  }

  if (params.adjustment?.isSkipped) {
    return 'skipped';
  }

  if (params.targetDate < params.todayDate) {
    return 'missed';
  }

  if (
    params.targetDate === params.todayDate &&
    params.effectiveTime < params.currentTime
  ) {
    return 'missed';
  }

  return 'pending';
}

export function listDatesInRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  let currentMs = parseYmdUtc(startDate);
  const endMs = parseYmdUtc(endDate);
  const maxDays = 45;
  let guard = 0;

  while (currentMs <= endMs && guard < maxDays) {
    const dt = new Date(currentMs);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    currentMs += 86_400_000;
    guard++;
  }

  return dates;
}
