import { and, asc, count, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  birds,
  birdSpecies,
  masteringPlaylistItems,
  masteringPlaylists,
  masteringSessions,
  masteringTracks,
} from './schema.ts';
import { ensureMasteringTracksSeeded } from './seedMasteringTracks.ts';

function escapeLike(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function listMasteringTracks(params: {
  userUid?: string | null;
  category?: string;
  phase?: string;
  search?: string;
}) {
  await ensureMasteringTracksSeeded();

  const conditions = [
    params.userUid
      ? or(eq(masteringTracks.isSystemDefault, true), eq(masteringTracks.userUid, params.userUid))
      : eq(masteringTracks.isSystemDefault, true),
  ];

  if (params.category && params.category !== 'Semua') {
    conditions.push(eq(masteringTracks.category, params.category));
  }
  if (params.phase && params.phase !== 'Semua') {
    conditions.push(
      or(
        eq(masteringTracks.recommendedPhase, params.phase),
        eq(masteringTracks.recommendedPhase, 'Semua')
      )
    );
  }
  if (params.search && params.search.trim()) {
    const pattern = `%${escapeLike(params.search.trim())}%`;
    conditions.push(
      or(
        ilike(masteringTracks.title, pattern),
        ilike(masteringTracks.sourceBirdName, pattern),
        ilike(masteringTracks.notes, pattern)
      )
    );
  }

  const rows = await db
    .select()
    .from(masteringTracks)
    .where(and(...conditions))
    .orderBy(asc(masteringTracks.isSystemDefault), asc(masteringTracks.title));

  return rows.map((row) => ({
    ...row,
    audioUrl: `/api/mastering/tracks/${row.id}/audio`,
  }));
}

export async function getMasteringTrackForAudio(
  userUid: string | null,
  trackId: number
) {
  await ensureMasteringTracksSeeded();
  const [track] = await db
    .select()
    .from(masteringTracks)
    .where(eq(masteringTracks.id, trackId))
    .limit(1);

  if (!track) return null;
  if (track.isSystemDefault && track.userUid === null) {
    return track;
  }
  if (userUid && track.userUid === userUid) {
    return track;
  }
  return null;
}

export async function countUserCustomTracks(userUid: string): Promise<number> {
  const [{ value }] = await db
    .select({ value: count() })
    .from(masteringTracks)
    .where(
      and(eq(masteringTracks.userUid, userUid), eq(masteringTracks.isSystemDefault, false))
    );
  return Number(value);
}

export async function createCustomMasteringTrack(
  userUid: string,
  input: {
    title: string;
    sourceBirdName: string;
    category: string;
    recommendedPhase: string;
    recommendedSpeciesSlugs: string[];
    durationSeconds: number;
    storageKey: string;
    mimeType: string;
    fileSizeBytes: number;
    notes?: string | null;
  }
) {
  const [inserted] = await db
    .insert(masteringTracks)
    .values({
      userUid,
      slug: null,
      title: input.title,
      sourceBirdName: input.sourceBirdName,
      category: input.category,
      recommendedPhase: input.recommendedPhase,
      recommendedSpeciesSlugs: input.recommendedSpeciesSlugs,
      durationSeconds: input.durationSeconds,
      storageKey: input.storageKey,
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
      synthPreset: null,
      notes: input.notes ?? null,
      isSystemDefault: false,
    })
    .returning();

  return {
    ...inserted,
    audioUrl: `/api/mastering/tracks/${inserted.id}/audio`,
  };
}

export async function deleteCustomMasteringTrack(userUid: string, trackId: number) {
  const [existing] = await db
    .select()
    .from(masteringTracks)
    .where(
      and(
        eq(masteringTracks.id, trackId),
        eq(masteringTracks.userUid, userUid),
        eq(masteringTracks.isSystemDefault, false)
      )
    )
    .limit(1);

  if (!existing) return null;

  await db
    .delete(masteringTracks)
    .where(and(eq(masteringTracks.id, trackId), eq(masteringTracks.userUid, userUid)));

  return { id: trackId, storageKey: existing.storageKey };
}

async function verifyOwnedBirdOptional(userUid: string, birdId?: number | null) {
  if (!birdId) return { ok: true as const, bird: null };
  const [bird] = await db
    .select({
      id: birds.id,
      name: birds.name,
      speciesName: birdSpecies.commonName,
    })
    .from(birds)
    .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
    .limit(1);
  if (!bird) return { ok: false as const };
  return { ok: true as const, bird };
}

async function verifyAccessibleTrackIds(userUid: string, trackIds: number[]) {
  if (trackIds.length === 0) return true;
  await ensureMasteringTracksSeeded();
  const uniqueIds = [...new Set(trackIds)];
  const rows = await db
    .select({ id: masteringTracks.id })
    .from(masteringTracks)
    .where(
      and(
        inArray(masteringTracks.id, uniqueIds),
        or(
          and(eq(masteringTracks.isSystemDefault, true), isNull(masteringTracks.userUid)),
          eq(masteringTracks.userUid, userUid)
        )
      )
    );
  return rows.length === uniqueIds.length;
}

export async function listUserPlaylists(userUid: string, birdId?: number) {
  await ensureMasteringTracksSeeded();

  const conditions = [eq(masteringPlaylists.userUid, userUid)];
  if (birdId) {
    conditions.push(eq(masteringPlaylists.birdId, birdId));
  }

  const playlists = await db
    .select({
      playlist: masteringPlaylists,
      birdName: birds.name,
      speciesName: birdSpecies.commonName,
    })
    .from(masteringPlaylists)
    .leftJoin(birds, eq(masteringPlaylists.birdId, birds.id))
    .leftJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
    .where(and(...conditions))
    .orderBy(desc(masteringPlaylists.updatedAt));

  if (playlists.length === 0) return [];

  const playlistIds = playlists.map((p) => p.playlist.id);
  const itemRows = await db
    .select({
      item: masteringPlaylistItems,
      track: masteringTracks,
    })
    .from(masteringPlaylistItems)
    .innerJoin(masteringTracks, eq(masteringPlaylistItems.trackId, masteringTracks.id))
    .where(inArray(masteringPlaylistItems.playlistId, playlistIds))
    .orderBy(asc(masteringPlaylistItems.sortOrder), asc(masteringPlaylistItems.id));

  const itemsByPlaylist = new Map<
    number,
    Array<typeof masteringPlaylistItems.$inferSelect & { track: typeof masteringTracks.$inferSelect & { audioUrl: string } }>
  >();

  for (const row of itemRows) {
    const arr = itemsByPlaylist.get(row.item.playlistId) ?? [];
    arr.push({
      ...row.item,
      track: {
        ...row.track,
        audioUrl: `/api/mastering/tracks/${row.track.id}/audio`,
      },
    });
    itemsByPlaylist.set(row.item.playlistId, arr);
  }

  return playlists.map((p) => ({
    ...p.playlist,
    bird: p.playlist.birdId
      ? {
          id: p.playlist.birdId,
          name: p.birdName || 'Burung',
          speciesName: p.speciesName || '',
        }
      : null,
    items: itemsByPlaylist.get(p.playlist.id) ?? [],
  }));
}

export async function createUserPlaylist(
  userUid: string,
  input: {
    birdId?: number | null;
    name: string;
    description?: string | null;
    targetPhase: string;
    defaultVolumePercent: number;
    defaultTimerMinutes: number;
    gapSeconds: number;
    loopMode: string;
    trackItems: Array<{ trackId: number; repeatCount?: number; customNotes?: string | null }>;
  }
) {
  const birdCheck = await verifyOwnedBirdOptional(userUid, input.birdId);
  if (!birdCheck.ok) {
    return { notFound: true as const, reason: 'bird' as const };
  }

  const tracksOk = await verifyAccessibleTrackIds(
    userUid,
    input.trackItems.map((t) => t.trackId)
  );
  if (!tracksOk) {
    return { error: 'Terdapat trek audio yang tidak ditemukan atau bukan milik Anda.' as const };
  }

  const created = await db.transaction(async (tx) => {
    const [playlist] = await tx
      .insert(masteringPlaylists)
      .values({
        userUid,
        birdId: input.birdId ?? null,
        name: input.name,
        description: input.description ?? null,
        targetPhase: input.targetPhase,
        defaultVolumePercent: input.defaultVolumePercent,
        defaultTimerMinutes: input.defaultTimerMinutes,
        gapSeconds: input.gapSeconds,
        loopMode: input.loopMode,
        isActive: true,
      })
      .returning();

    if (input.trackItems.length > 0) {
      await tx.insert(masteringPlaylistItems).values(
        input.trackItems.map((item, idx) => ({
          playlistId: playlist.id,
          trackId: item.trackId,
          sortOrder: idx,
          repeatCount: item.repeatCount ?? 1,
          customNotes: item.customNotes ?? null,
        }))
      );
    }

    return playlist;
  });

  const hydrated = await listUserPlaylists(userUid);
  return { data: hydrated.find((p) => p.id === created.id) ?? null };
}

export async function updateUserPlaylist(
  userUid: string,
  playlistId: number,
  input: {
    birdId?: number | null;
    name?: string;
    description?: string | null;
    targetPhase?: string;
    defaultVolumePercent?: number;
    defaultTimerMinutes?: number;
    gapSeconds?: number;
    loopMode?: string;
    isActive?: boolean;
    trackItems?: Array<{ trackId: number; repeatCount?: number; customNotes?: string | null }>;
  }
) {
  const [existing] = await db
    .select()
    .from(masteringPlaylists)
    .where(
      and(eq(masteringPlaylists.id, playlistId), eq(masteringPlaylists.userUid, userUid))
    )
    .limit(1);

  if (!existing) return { notFound: true as const };

  if (input.birdId !== undefined) {
    const birdCheck = await verifyOwnedBirdOptional(userUid, input.birdId);
    if (!birdCheck.ok) return { notFound: true as const };
  }

  if (input.trackItems !== undefined) {
    const tracksOk = await verifyAccessibleTrackIds(
      userUid,
      input.trackItems.map((t) => t.trackId)
    );
    if (!tracksOk) {
      return { error: 'Terdapat trek audio yang tidak ditemukan atau bukan milik Anda.' as const };
    }
  }

  await db.transaction(async (tx) => {
    const updatePatch: Partial<typeof masteringPlaylists.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.birdId !== undefined) updatePatch.birdId = input.birdId;
    if (input.name !== undefined) updatePatch.name = input.name;
    if (input.description !== undefined) updatePatch.description = input.description;
    if (input.targetPhase !== undefined) updatePatch.targetPhase = input.targetPhase;
    if (input.defaultVolumePercent !== undefined) {
      updatePatch.defaultVolumePercent = input.defaultVolumePercent;
    }
    if (input.defaultTimerMinutes !== undefined) {
      updatePatch.defaultTimerMinutes = input.defaultTimerMinutes;
    }
    if (input.gapSeconds !== undefined) updatePatch.gapSeconds = input.gapSeconds;
    if (input.loopMode !== undefined) updatePatch.loopMode = input.loopMode;
    if (input.isActive !== undefined) updatePatch.isActive = input.isActive;

    await tx
      .update(masteringPlaylists)
      .set(updatePatch)
      .where(
        and(eq(masteringPlaylists.id, playlistId), eq(masteringPlaylists.userUid, userUid))
      );

    if (input.trackItems !== undefined) {
      await tx
        .delete(masteringPlaylistItems)
        .where(eq(masteringPlaylistItems.playlistId, playlistId));

      if (input.trackItems.length > 0) {
        await tx.insert(masteringPlaylistItems).values(
          input.trackItems.map((item, idx) => ({
            playlistId,
            trackId: item.trackId,
            sortOrder: idx,
            repeatCount: item.repeatCount ?? 1,
            customNotes: item.customNotes ?? null,
          }))
        );
      }
    }
  });

  const hydrated = await listUserPlaylists(userUid);
  return { data: hydrated.find((p) => p.id === playlistId) ?? null };
}

export async function deleteUserPlaylist(userUid: string, playlistId: number) {
  const deleted = await db
    .delete(masteringPlaylists)
    .where(
      and(eq(masteringPlaylists.id, playlistId), eq(masteringPlaylists.userUid, userUid))
    )
    .returning({ id: masteringPlaylists.id });
  return deleted.length > 0;
}

export async function createMasteringSessionLog(
  userUid: string,
  input: {
    birdId?: number | null;
    playlistId?: number | null;
    playlistName: string;
    trackTitles: string[];
    sessionDate: string;
    plannedMinutes: number;
    actualDurationSeconds: number;
    volumePercent: number;
    birdResponse: string;
    notes?: string | null;
  }
) {
  const birdCheck = await verifyOwnedBirdOptional(userUid, input.birdId);
  if (!birdCheck.ok) {
    return { notFound: true as const };
  }

  let validPlaylistId: number | null = null;
  if (input.playlistId) {
    const [pl] = await db
      .select({ id: masteringPlaylists.id })
      .from(masteringPlaylists)
      .where(
        and(
          eq(masteringPlaylists.id, input.playlistId),
          eq(masteringPlaylists.userUid, userUid)
        )
      )
      .limit(1);
    if (!pl) return { notFound: true as const };
    validPlaylistId = pl.id;
  }

  const [created] = await db
    .insert(masteringSessions)
    .values({
      userUid,
      birdId: input.birdId ?? null,
      playlistId: validPlaylistId,
      playlistName: input.playlistName,
      trackTitles: input.trackTitles,
      sessionDate: input.sessionDate,
      plannedMinutes: input.plannedMinutes,
      actualDurationSeconds: input.actualDurationSeconds,
      volumePercent: input.volumePercent,
      birdResponse: input.birdResponse,
      notes: input.notes ?? null,
    })
    .returning();

  return { data: created };
}

export async function listUserMasteringSessions(params: {
  userUid: string;
  birdId?: number;
  page: number;
  pageSize: number;
}) {
  const page = Math.max(1, params.page);
  const pageSize = Math.min(50, Math.max(1, params.pageSize));
  const offset = (page - 1) * pageSize;

  const conditions = [eq(masteringSessions.userUid, params.userUid)];
  if (params.birdId) {
    conditions.push(eq(masteringSessions.birdId, params.birdId));
  }

  const [rows, [{ value: totalValue }], allForSummary] = await Promise.all([
    db
      .select({
        session: masteringSessions,
        birdName: birds.name,
        speciesName: birdSpecies.commonName,
      })
      .from(masteringSessions)
      .leftJoin(birds, eq(masteringSessions.birdId, birds.id))
      .leftJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
      .where(and(...conditions))
      .orderBy(desc(masteringSessions.sessionDate), desc(masteringSessions.id))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ value: count() })
      .from(masteringSessions)
      .where(and(...conditions)),
    db
      .select({
        actualDurationSeconds: masteringSessions.actualDurationSeconds,
        birdResponse: masteringSessions.birdResponse,
      })
      .from(masteringSessions)
      .where(and(...conditions)),
  ]);

  const totalSeconds = allForSummary.reduce(
    (sum, r) => sum + (r.actualDurationSeconds ?? 0),
    0
  );
  const imitatingCount = allForSummary.filter(
    (r) =>
      r.birdResponse === 'Aktif Menirukan' || r.birdResponse === 'Gacor Menyahut'
  ).length;

  return {
    items: rows.map((r) => ({
      ...r.session,
      bird: r.session.birdId
        ? {
            id: r.session.birdId,
            name: r.birdName || 'Burung',
            speciesName: r.speciesName || '',
          }
        : null,
    })),
    total: Number(totalValue),
    page,
    pageSize,
    summary: {
      totalSessions: allForSummary.length,
      totalMinutes: Math.round(totalSeconds / 60),
      positiveResponseCount: imitatingCount,
    },
  };
}

export async function deleteUserMasteringSession(userUid: string, sessionId: number) {
  const deleted = await db
    .delete(masteringSessions)
    .where(
      and(eq(masteringSessions.id, sessionId), eq(masteringSessions.userUid, userUid))
    )
    .returning({ id: masteringSessions.id });
  return deleted.length > 0;
}
