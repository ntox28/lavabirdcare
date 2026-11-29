import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from './index.ts';
import {
  birdHealthLogs,
  birdMoultingCycles,
  birds,
  competitions,
  notificationPreferences,
  notifications,
} from './schema.ts';
import { getDailyChecklistAndProgress } from './careRepositories.ts';
import { getUserWeatherIntelligence } from './weatherRepositories.ts';

function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function diffDaysYmd(fromYmd: string, toYmd: string): number {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export async function getOrCreateNotificationPrefs(userUid: string) {
  const [existing] = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userUid, userUid))
    .limit(1);

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(notificationPreferences)
    .values({ userUid })
    .onConflictDoUpdate({
      target: notificationPreferences.userUid,
      set: { updatedAt: new Date() },
    })
    .returning();

  return created;
}

export async function updateNotificationPrefs(
  userUid: string,
  input: Partial<{
    enableCareReminders: boolean;
    enableWeatherAlerts: boolean;
    enableCompetitionReminders: boolean;
    enableHealthAlerts: boolean;
    browserPushEnabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
  }>
) {
  await getOrCreateNotificationPrefs(userUid);
  const [updated] = await db
    .update(notificationPreferences)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(notificationPreferences.userUid, userUid))
    .returning();

  return updated;
}

interface CandidateNotification {
  dedupeKey: string;
  category: string;
  severity: 'info' | 'warning' | 'urgent';
  title: string;
  message: string;
  actionUrl: string;
  relatedBirdId: number | null;
}

export async function syncAndListNotifications(params: {
  userUid: string;
  todayDate: string;
  currentTime: string;
  unreadOnly?: boolean;
}) {
  const prefs = await getOrCreateNotificationPrefs(params.userUid);
  const candidates: CandidateNotification[] = [];

  // 1. Care reminders (pending / missed today)
  if (prefs.enableCareReminders) {
    try {
      const daily = await getDailyChecklistAndProgress({
        userUid: params.userUid,
        targetDate: params.todayDate,
        todayDate: params.todayDate,
        currentTime: params.currentTime,
      });
      const missedCount = daily.summary.missed;
      const pendingCount = daily.summary.pending;
      if (missedCount > 0) {
        candidates.push({
          dedupeKey: `care:missed:${params.todayDate}:${missedCount}`,
          category: 'Rawatan',
          severity: 'warning',
          title: `${missedCount} jadwal rawatan terlewat hari ini`,
          message: `Terdapat ${missedCount} aktivitas rawatan harian yang melewati jam rekomendasi. Cek checklist harian untuk menandai selesai atau menunda jadwal.`,
          actionUrl: '/perawatan',
          relatedBirdId: null,
        });
      } else if (pendingCount > 0) {
        candidates.push({
          dedupeKey: `care:pending:${params.todayDate}`,
          category: 'Rawatan',
          severity: 'info',
          title: `${pendingCount} aktivitas rawatan menanti hari ini`,
          message: `Lanjutkan rutinitas harian agar koleksi burung tetap stabil dan terpantau.`,
          actionUrl: '/perawatan',
          relatedBirdId: null,
        });
      }
    } catch {
      // Non-fatal sync skip
    }
  }

  // 2. Competition reminders (H-3 down to Hari-H)
  if (prefs.enableCompetitionReminders) {
    const horizonDate = addDaysYmd(params.todayDate, 3);
    const upcomingComps = await db
      .select({
        comp: competitions,
        birdName: birds.name,
      })
      .from(competitions)
      .innerJoin(birds, eq(competitions.birdId, birds.id))
      .where(
        and(
          eq(competitions.userUid, params.userUid),
          inArray(competitions.status, ['Terjadwal', 'Persiapan'])
        )
      );

    for (const row of upcomingComps) {
      if (
        row.comp.eventDate >= params.todayDate &&
        row.comp.eventDate <= horizonDate
      ) {
        const diff = diffDaysYmd(params.todayDate, row.comp.eventDate);
        const hLabel = diff === 0 ? 'Hari-H' : `H-${diff}`;
        const pendingTasks = (row.comp.prepChecklist || []).filter((t) => !t.done).length;
        candidates.push({
          dedupeKey: `comp:${row.comp.id}:${params.todayDate}`,
          category: 'Lomba',
          severity: diff <= 1 ? 'urgent' : 'warning',
          title: `${hLabel} Lomba: ${row.birdName} — ${row.comp.eventName}`,
          message:
            pendingTasks > 0
              ? `Kelas ${row.comp.classCategory} (${row.comp.eventDate}). Masih ada ${pendingTasks} item checklist persiapan yang belum dicentang.`
              : `Kelas ${row.comp.classCategory} (${row.comp.eventDate}). Semua checklist persiapan lomba sudah siap!`,
          actionUrl: '/lomba',
          relatedBirdId: row.comp.birdId,
        });
      }
    }
  }

  // 3. Health & Moulting alerts
  if (prefs.enableHealthAlerts) {
    const userBirds = await db
      .select()
      .from(birds)
      .where(eq(birds.userUid, params.userUid));

    if (userBirds.length > 0) {
      const [recentHealthLogs, activeMoults] = await Promise.all([
        db
          .select()
          .from(birdHealthLogs)
          .where(eq(birdHealthLogs.userUid, params.userUid))
          .orderBy(desc(birdHealthLogs.recordedDate), desc(birdHealthLogs.createdAt))
          .limit(30),
        db
          .select()
          .from(birdMoultingCycles)
          .where(
            and(
              eq(birdMoultingCycles.userUid, params.userUid),
              eq(birdMoultingCycles.isActive, true)
            )
          ),
      ]);

      const latestHealthByBird = new Map<number, typeof birdHealthLogs.$inferSelect>();
      for (const hl of recentHealthLogs) {
        if (!latestHealthByBird.has(hl.birdId)) {
          latestHealthByBird.set(hl.birdId, hl);
        }
      }

      for (const b of userBirds) {
        if (b.ownershipStatus === 'Terjual' || b.ownershipStatus === 'Almarhum') {
          continue;
        }
        const latest = latestHealthByBird.get(b.id);
        if (
          latest &&
          (latest.overallStatus === 'Sakit' || latest.overallStatus === 'Kurang Fit')
        ) {
          candidates.push({
            dedupeKey: `health:${b.id}:${latest.id}:${params.todayDate}`,
            category: 'Kesehatan',
            severity: latest.overallStatus === 'Sakit' ? 'urgent' : 'warning',
            title: `Pantauan Kesehatan ${b.name}: ${latest.overallStatus}`,
            message: `Catatan terakhir (${latest.recordedDate}) menunjukkan kondisi ${latest.overallStatus}. Pastikan istirahat cukup dan evaluasi kotoran/nafsu makan hari ini.`,
            actionUrl: `/burung-saya/${b.id}`,
            relatedBirdId: b.id,
          });
        }
      }

      for (const m of activeMoults) {
        const birdObj = userBirds.find((b) => b.id === m.birdId);
        if (!birdObj) continue;
        if (m.wingTailProgressPercent >= 80 && m.phase !== 'Selesai / Tuntas') {
          candidates.push({
            dedupeKey: `moult:progress:${m.id}:${params.todayDate}`,
            category: 'Kesehatan',
            severity: 'info',
            title: `Mabung ${birdObj.name} memasuki fase akhir (${m.wingTailProgressPercent}%)`,
            message: `Siklus "${m.cycleName}" hampir tuntas. Siapkan transisi penjemuran bertahap dan pemasteran pengunci.`,
            actionUrl: '/kesehatan',
            relatedBirdId: birdObj.id,
          });
        }
      }
    }
  }

  // 4. Weather alerts (only when user has birds and weather intelligence shows warning/caution)
  if (prefs.enableWeatherAlerts) {
    try {
      const intel = await getUserWeatherIntelligence({
        userUid: params.userUid,
        todayDate: params.todayDate,
      });
      if (intel.summary.warningCount > 0) {
        candidates.push({
          dedupeKey: `weather:warning:${params.todayDate}:${intel.location.city}`,
          category: 'Cuaca',
          severity: 'urgent',
          title: `Peringatan Cuaca ${intel.location.city} untuk ${intel.summary.warningCount} Burung`,
          message: `Kondisi cuaca saat ini (${intel.current.weatherLabel}, ${Math.round(intel.current.temperatureC)}°C) berisiko bagi penjemuran/mandi. Cek penyesuaian jadwal otomatis.`,
          actionUrl: '/cuaca',
          relatedBirdId: null,
        });
      } else if (intel.summary.cautionCount > 0) {
        candidates.push({
          dedupeKey: `weather:caution:${params.todayDate}:${intel.location.city}`,
          category: 'Cuaca',
          severity: 'warning',
          title: `Perhatian Cuaca ${intel.location.city} untuk ${intel.summary.cautionCount} Burung`,
          message: `Cuaca ${intel.current.weatherLabel} memerlukan penyesuaian durasi jemur atau kerodong pada beberapa burung.`,
          actionUrl: '/cuaca',
          relatedBirdId: null,
        });
      }
    } catch {
      // Weather API unavailable shouldn't fail notification listing
    }
  }

  // Deduplicate against existing notifications
  if (candidates.length > 0) {
    const keys = candidates.map((c) => c.dedupeKey);
    const existingRows = await db
      .select({ dedupeKey: notifications.dedupeKey })
      .from(notifications)
      .where(
        and(
          eq(notifications.userUid, params.userUid),
          inArray(notifications.dedupeKey, keys)
        )
      );

    const existingKeys = new Set(
      existingRows.map((r) => r.dedupeKey).filter((k): k is string => Boolean(k))
    );

    const toInsert = candidates.filter((c) => !existingKeys.has(c.dedupeKey));
    if (toInsert.length > 0) {
      await db.insert(notifications).values(
        toInsert.map((c) => ({
          userUid: params.userUid,
          dedupeKey: c.dedupeKey,
          category: c.category,
          severity: c.severity,
          title: c.title,
          message: c.message,
          actionUrl: c.actionUrl,
          relatedBirdId: c.relatedBirdId,
        }))
      );
    }
  }

  const allItems = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userUid, params.userUid))
    .orderBy(desc(notifications.createdAt))
    .limit(60);

  const unreadCount = allItems.filter((n) => !n.isRead).length;
  const items = params.unreadOnly ? allItems.filter((n) => !n.isRead) : allItems;

  return {
    items,
    unreadCount,
    preferences: prefs,
  };
}

export async function markNotificationRead(userUid: string, notificationId: number) {
  const [updated] = await db
    .update(notifications)
    .set({
      isRead: true,
      readAt: new Date(),
    })
    .where(
      and(eq(notifications.id, notificationId), eq(notifications.userUid, userUid))
    )
    .returning();

  return updated ?? null;
}

export async function markAllNotificationsRead(userUid: string) {
  const updated = await db
    .update(notifications)
    .set({
      isRead: true,
      readAt: new Date(),
    })
    .where(and(eq(notifications.userUid, userUid), eq(notifications.isRead, false)))
    .returning({ id: notifications.id });

  return updated.length;
}

export async function deleteNotification(userUid: string, notificationId: number) {
  const [deleted] = await db
    .delete(notifications)
    .where(
      and(eq(notifications.id, notificationId), eq(notifications.userUid, userUid))
    )
    .returning({ id: notifications.id });

  return Boolean(deleted);
}

export async function clearReadNotifications(userUid: string) {
  const deleted = await db
    .delete(notifications)
    .where(
      and(
        eq(notifications.userUid, userUid),
        eq(notifications.isRead, true)
      )
    )
    .returning({ id: notifications.id });

  // Also ensure orphan check isn't unused
  void isNull;
  return deleted.length;
}
