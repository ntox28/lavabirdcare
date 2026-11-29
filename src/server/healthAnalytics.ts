export interface HealthLogRowForAnalytics {
  id: number;
  birdId: number;
  birdName: string;
  speciesName: string;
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
}

export interface MoultingCycleForAnalytics {
  id: number;
  birdId: number;
  birdName: string;
  speciesName: string;
  cycleName: string;
  phase: string;
  startDate: string;
  endDate: string | null;
  featherDropIntensity: string;
  wingTailProgressPercent: number;
  isActive: boolean;
}

export interface HealthWarningItem {
  birdId: number;
  birdName: string;
  severity: 'danger' | 'warning';
  reason: string;
  recordedDate: string;
}

export function daysElapsedBetween(startYmd: string, todayYmd: string): number {
  const [sy, sm, sd] = startYmd.split('-').map((n) => Number.parseInt(n, 10));
  const [ty, tm, td] = todayYmd.split('-').map((n) => Number.parseInt(n, 10));
  if ([sy, sm, sd, ty, tm, td].some((v) => Number.isNaN(v))) return 0;
  const diff = Date.UTC(ty, tm - 1, td) - Date.UTC(sy, sm - 1, sd);
  return Math.max(0, Math.round(diff / 86_400_000));
}

export function subtractDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d) - days * 86_400_000);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function mapHealthStatusToBirdCondition(
  overallStatus: string
): 'Prima' | 'Mabung' | 'Kurang Fit' {
  if (overallStatus === 'Mabung') return 'Mabung';
  if (
    overallStatus === 'Kurang Fit' ||
    overallStatus === 'Sakit' ||
    overallStatus === 'Pemulihan'
  ) {
    return 'Kurang Fit';
  }
  return 'Prima';
}

export function buildHealthAnalytics(params: {
  birds: Array<{ id: number; name: string; speciesName: string; conditionStatus: string }>;
  logsChronological: HealthLogRowForAnalytics[];
  activeMoultingCycles: MoultingCycleForAnalytics[];
  todayDate: string;
}) {
  const { birds, logsChronological, activeMoultingCycles, todayDate } = params;

  const latestByBird = new Map<number, HealthLogRowForAnalytics>();
  const weightHistoryByBird = new Map<number, Array<{ date: string; weightGrams: number }>>();

  for (const log of logsChronological) {
    latestByBird.set(log.birdId, log);
    if (log.weightGrams !== null && log.weightGrams !== undefined) {
      const list = weightHistoryByBird.get(log.birdId) ?? [];
      list.push({ date: log.recordedDate, weightGrams: log.weightGrams });
      weightHistoryByBird.set(log.birdId, list);
    }
  }

  const warnings: HealthWarningItem[] = [];

  for (const b of birds) {
    const latest = latestByBird.get(b.id);
    if (!latest) continue;

    if (latest.overallStatus === 'Sakit') {
      warnings.push({
        birdId: b.id,
        birdName: b.name,
        severity: 'danger',
        reason: 'Status pemeriksaan terakhir tercatat Sakit. Pantau karantina & asupan.',
        recordedDate: latest.recordedDate,
      });
    } else if (latest.overallStatus === 'Kurang Fit') {
      warnings.push({
        birdId: b.id,
        birdName: b.name,
        severity: 'warning',
        reason: 'Kondisi terakhir Kurang Fit. Kurangi penjemuran berlebih dan observasi kotoran.',
        recordedDate: latest.recordedDate,
      });
    }

    if (
      latest.droppingsCondition === 'Berdarah / Gelap' ||
      latest.droppingsCondition === 'Encer / Diare'
    ) {
      warnings.push({
        birdId: b.id,
        birdName: b.name,
        severity: 'danger',
        reason: `Kotoran terakhir tercatat ${latest.droppingsCondition}.`,
        recordedDate: latest.recordedDate,
      });
    } else if (
      latest.droppingsCondition !== 'Normal' &&
      latest.droppingsCondition !== ''
    ) {
      warnings.push({
        birdId: b.id,
        birdName: b.name,
        severity: 'warning',
        reason: `Perubahan kotoran: ${latest.droppingsCondition}.`,
        recordedDate: latest.recordedDate,
      });
    }

    if (
      latest.breathingCondition === 'Sesak / Cekik' ||
      latest.breathingCondition === 'Ngorok Ringan'
    ) {
      warnings.push({
        birdId: b.id,
        birdName: b.name,
        severity: latest.breathingCondition === 'Sesak / Cekik' ? 'danger' : 'warning',
        reason: `Indikasi pernapasan: ${latest.breathingCondition}.`,
        recordedDate: latest.recordedDate,
      });
    }

    if (latest.appetiteLevel <= 2) {
      warnings.push({
        birdId: b.id,
        birdName: b.name,
        severity: 'warning',
        reason: `Nafsu makan rendah (skor ${latest.appetiteLevel}/5).`,
        recordedDate: latest.recordedDate,
      });
    }

    const weights = weightHistoryByBird.get(b.id) ?? [];
    if (weights.length >= 2) {
      const prev = weights[weights.length - 2].weightGrams;
      const curr = weights[weights.length - 1].weightGrams;
      if (prev > 0) {
        const dropRatio = (prev - curr) / prev;
        if (dropRatio >= 0.08) {
          warnings.push({
            birdId: b.id,
            birdName: b.name,
            severity: 'danger',
            reason: `Bobot turun ${Math.round(dropRatio * 100)}% (${prev.toFixed(1)} g -> ${curr.toFixed(1)} g).`,
            recordedDate: weights[weights.length - 1].date,
          });
        }
      }
    }
  }

  let healthyCount = 0;
  let attentionCount = 0;
  for (const b of birds) {
    const latest = latestByBird.get(b.id);
    const effectiveStatus = latest?.overallStatus || b.conditionStatus;
    if (
      effectiveStatus === 'Sakit' ||
      effectiveStatus === 'Kurang Fit' ||
      effectiveStatus === 'Pemulihan'
    ) {
      attentionCount += 1;
    } else {
      healthyCount += 1;
    }
  }

  const activeMoultingBirdIds = new Set(activeMoultingCycles.map((c) => c.birdId));

  // Build chronological series for SVG charts
  const weightSeries = logsChronological
    .filter((l) => l.weightGrams !== null && l.weightGrams !== undefined)
    .map((l) => ({
      id: l.id,
      birdId: l.birdId,
      birdName: l.birdName,
      date: l.recordedDate,
      weightGrams: Number(l.weightGrams),
    }));

  const vitalitySeries = logsChronological.map((l) => ({
    id: l.id,
    birdId: l.birdId,
    birdName: l.birdName,
    date: l.recordedDate,
    appetiteLevel: l.appetiteLevel,
    activityEnergy: l.activityEnergy,
    vocalQuality: l.vocalQuality,
    overallStatus: l.overallStatus,
  }));

  const droppingsMap = new Map<string, number>();
  for (const l of logsChronological) {
    droppingsMap.set(
      l.droppingsCondition,
      (droppingsMap.get(l.droppingsCondition) ?? 0) + 1
    );
  }
  const droppingsBreakdown = Array.from(droppingsMap.entries())
    .map(([condition, count]) => ({ condition, count }))
    .sort((a, b) => b.count - a.count);

  const birdSnapshots = birds.map((b) => {
    const latest = latestByBird.get(b.id) ?? null;
    const weights = weightHistoryByBird.get(b.id) ?? [];
    const latestWeight = weights.length > 0 ? weights[weights.length - 1].weightGrams : null;
    const previousWeight = weights.length > 1 ? weights[weights.length - 2].weightGrams : null;
    const weightDeltaGrams =
      latestWeight !== null && previousWeight !== null
        ? Math.round((latestWeight - previousWeight) * 10) / 10
        : null;
    const activeMoult =
      activeMoultingCycles.find((m) => m.birdId === b.id) ?? null;

    return {
      birdId: b.id,
      birdName: b.name,
      speciesName: b.speciesName,
      conditionStatus: b.conditionStatus,
      latestLog: latest,
      latestWeight,
      weightDeltaGrams,
      activeMoulting: activeMoult
        ? {
            ...activeMoult,
            daysElapsed: daysElapsedBetween(activeMoult.startDate, todayDate),
          }
        : null,
    };
  });

  return {
    summary: {
      totalBirds: birds.length,
      monitoredBirds: latestByBird.size,
      healthyCount,
      attentionCount,
      activeMoultingCount: activeMoultingBirdIds.size,
      totalLogsInPeriod: logsChronological.length,
      warningsCount: warnings.length,
    },
    warnings,
    birdSnapshots,
    weightSeries,
    vitalitySeries,
    droppingsBreakdown,
  };
}
