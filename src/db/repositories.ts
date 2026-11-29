import { and, asc, count, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  birdCareProfiles,
  birdPhotos,
  birds,
  birdSpecies,
  users,
} from './schema.ts';
import { ensureSpeciesSeeded } from './seedSpecies.ts';

const INITIAL_ADMIN_EMAIL = (
  process.env.INITIAL_ADMIN_EMAIL || 'antokbosok@gmail.com'
).toLowerCase();

export interface PublicBirdPhoto {
  id: number;
  birdId: number;
  url: string;
  mimeType: string;
  fileSizeBytes: number;
  width: number | null;
  height: number | null;
  caption: string | null;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

function toPublicPhoto(row: typeof birdPhotos.$inferSelect): PublicBirdPhoto {
  return {
    id: row.id,
    birdId: row.birdId,
    url: `/api/birds/${row.birdId}/photos/${row.id}/file`,
    mimeType: row.mimeType,
    fileSizeBytes: row.fileSizeBytes,
    width: row.width,
    height: row.height,
    caption: row.caption,
    isPrimary: row.isPrimary,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
}) {
  try {
    const normalizedEmail = params.email.toLowerCase();
    const defaultRole = normalizedEmail === INITIAL_ADMIN_EMAIL ? 'admin' : 'user';

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextRole =
        current.role === 'admin' || normalizedEmail === INITIAL_ADMIN_EMAIL
          ? 'admin'
          : current.role;

      const [updated] = await db
        .update(users)
        .set({
          email: params.email,
          avatarUrl: params.avatarUrl ?? current.avatarUrl,
          displayName:
            current.displayName || params.displayName || params.email.split('@')[0],
          role: nextRole,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, params.uid))
        .returning();

      return updated;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName || params.email.split('@')[0],
        avatarUrl: params.avatarUrl ?? null,
        role: defaultRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          updatedAt: new Date(),
        },
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database error in getOrCreateUser:', error);
    throw new Error('Gagal menyinkronkan profil pengguna.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  payload: {
    displayName?: string;
    city?: string;
    latitude?: number | null;
    longitude?: number | null;
    preferredTheme?: string;
  }
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        ...payload,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();

    return updated ?? null;
  } catch (error) {
    console.error('Database error in updateUserProfile:', error);
    throw new Error('Gagal memperbarui pengaturan profil.', { cause: error });
  }
}

export async function listSpecies(params: {
  search?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}) {
  try {
    await ensureSpeciesSeeded();

    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
    const offset = (page - 1) * pageSize;

    const conditions = [eq(birdSpecies.isActive, true)];

    if (params.category && params.category !== 'Semua') {
      conditions.push(eq(birdSpecies.category, params.category));
    }

    if (params.search && params.search.trim().length > 0) {
      const term = `%${params.search.trim()}%`;
      const searchCond = or(
        ilike(birdSpecies.commonName, term),
        ilike(birdSpecies.scientificName, term),
        ilike(birdSpecies.characteristics, term)
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    const whereClause = and(...conditions);

    const [items, totalResult] = await Promise.all([
      db
        .select()
        .from(birdSpecies)
        .where(whereClause)
        .orderBy(asc(birdSpecies.commonName))
        .limit(pageSize)
        .offset(offset),
      db.select({ total: count() }).from(birdSpecies).where(whereClause),
    ]);

    return {
      items,
      total: Number(totalResult[0]?.total ?? 0),
      page,
      pageSize,
    };
  } catch (error) {
    console.error('Database error in listSpecies:', error);
    throw new Error('Gagal memuat daftar spesies burung.', { cause: error });
  }
}

export async function getSpeciesBySlug(slug: string) {
  try {
    await ensureSpeciesSeeded();
    const [item] = await db
      .select()
      .from(birdSpecies)
      .where(and(eq(birdSpecies.slug, slug), eq(birdSpecies.isActive, true)))
      .limit(1);

    return item ?? null;
  } catch (error) {
    console.error('Database error in getSpeciesBySlug:', error);
    throw new Error('Gagal memuat detail spesies burung.', { cause: error });
  }
}

export async function listUserBirds(params: {
  userUid: string;
  search?: string;
  condition?: string;
  page?: number;
  pageSize?: number;
}) {
  try {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 24));
    const offset = (page - 1) * pageSize;

    const conditions = [eq(birds.userUid, params.userUid)];

    if (params.condition && params.condition !== 'Semua') {
      conditions.push(eq(birds.conditionStatus, params.condition));
    }

    if (params.search && params.search.trim().length > 0) {
      const term = `%${params.search.trim()}%`;
      const searchCond = or(
        ilike(birds.name, term),
        ilike(birds.ringNumber, term),
        ilike(birdSpecies.commonName, term)
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    const whereClause = and(...conditions);

    const [rows, totalResult] = await Promise.all([
      db
        .select({
          bird: birds,
          species: {
            id: birdSpecies.id,
            slug: birdSpecies.slug,
            commonName: birdSpecies.commonName,
            scientificName: birdSpecies.scientificName,
            category: birdSpecies.category,
            imageUrl: birdSpecies.imageUrl,
            accentTone: birdSpecies.accentTone,
            recommendedSunMinutes: birdSpecies.recommendedSunMinutes,
            recommendedBathFrequency: birdSpecies.recommendedBathFrequency,
          },
        })
        .from(birds)
        .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
        .where(whereClause)
        .orderBy(desc(birds.createdAt))
        .limit(pageSize)
        .offset(offset),
      db
        .select({ total: count() })
        .from(birds)
        .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
        .where(whereClause),
    ]);

    const birdIds = rows.map((r) => r.bird.id);
    const primaryPhotoMap = new Map<number, number>();

    if (birdIds.length > 0) {
      const photos = await db
        .select({
          id: birdPhotos.id,
          birdId: birdPhotos.birdId,
          isPrimary: birdPhotos.isPrimary,
        })
        .from(birdPhotos)
        .where(
          and(
            eq(birdPhotos.userUid, params.userUid),
            inArray(birdPhotos.birdId, birdIds)
          )
        )
        .orderBy(desc(birdPhotos.isPrimary), asc(birdPhotos.sortOrder), desc(birdPhotos.createdAt));

      for (const p of photos) {
        if (!primaryPhotoMap.has(p.birdId)) {
          primaryPhotoMap.set(p.birdId, p.id);
        }
      }
    }

    return {
      items: rows.map((row) => ({
        ...row.bird,
        species: row.species,
        primaryPhotoId: primaryPhotoMap.get(row.bird.id) ?? null,
      })),
      total: Number(totalResult[0]?.total ?? 0),
      page,
      pageSize,
    };
  } catch (error) {
    console.error('Database error in listUserBirds:', error);
    throw new Error('Gagal memuat koleksi burung Anda.', { cause: error });
  }
}

export async function getUserBirdDetail(userUid: string, birdId: number) {
  try {
    const [row] = await db
      .select({
        bird: birds,
        species: birdSpecies,
      })
      .from(birds)
      .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
      .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
      .limit(1);

    if (!row) {
      return null;
    }

    const [photos, careProfiles] = await Promise.all([
      db
        .select()
        .from(birdPhotos)
        .where(and(eq(birdPhotos.birdId, birdId), eq(birdPhotos.userUid, userUid)))
        .orderBy(
          desc(birdPhotos.isPrimary),
          asc(birdPhotos.sortOrder),
          desc(birdPhotos.createdAt)
        ),
      db
        .select()
        .from(birdCareProfiles)
        .where(
          and(
            eq(birdCareProfiles.birdId, birdId),
            eq(birdCareProfiles.userUid, userUid)
          )
        )
        .limit(1),
    ]);

    return {
      ...row.bird,
      species: row.species,
      photos: photos.map(toPublicPhoto),
      careProfile: careProfiles[0] ?? null,
    };
  } catch (error) {
    console.error('Database error in getUserBirdDetail:', error);
    throw new Error('Gagal memuat detail profil burung.', { cause: error });
  }
}

export async function createUserBird(
  userUid: string,
  input: Partial<typeof birds.$inferInsert> & { speciesId: number; name: string }
) {
  try {
    const [speciesExists] = await db
      .select({ id: birdSpecies.id })
      .from(birdSpecies)
      .where(and(eq(birdSpecies.id, input.speciesId), eq(birdSpecies.isActive, true)))
      .limit(1);

    if (!speciesExists) {
      return { error: 'Spesies burung tidak ditemukan.' as const };
    }

    const [inserted] = await db
      .insert(birds)
      .values({
        userUid,
        speciesId: input.speciesId,
        name: input.name,
        ringNumber: input.ringNumber ?? null,
        gender: input.gender ?? 'Jantan',
        ageMonths: input.ageMonths ?? null,
        acquiredDate: input.acquiredDate ?? null,
        birthDate: input.birthDate ?? null,
        originSource: input.originSource ?? null,
        ownershipStatus: input.ownershipStatus ?? 'Dimiliki',
        conditionStatus: input.conditionStatus ?? 'Prima',
        temperament: input.temperament ?? 'Stabil',
        activityLevel: input.activityLevel ?? null,
        voiceCharacter: input.voiceCharacter ?? null,
        habits: input.habits ?? null,
        strengths: input.strengths ?? null,
        weaknesses: input.weaknesses ?? null,
        cageEnvironment: input.cageEnvironment ?? null,
        restPattern: input.restPattern ?? null,
        primaryFeedType: input.primaryFeedType ?? null,
        extraFeedType: input.extraFeedType ?? null,
        bathingHabit: input.bathingHabit ?? null,
        sunbathingHabit: input.sunbathingHabit ?? null,
        customCareNotes: input.customCareNotes ?? null,
        dailyFeedingPlan: input.dailyFeedingPlan ?? null,
        sunbathingMinutes: input.sunbathingMinutes ?? null,
        isCompetitionReady: input.isCompetitionReady ?? false,
      })
      .returning();

    return { data: inserted };
  } catch (error) {
    console.error('Database error in createUserBird:', error);
    throw new Error('Gagal menambahkan burung baru.', { cause: error });
  }
}

export async function updateUserBird(
  userUid: string,
  birdId: number,
  input: Partial<typeof birds.$inferInsert>
) {
  try {
    if (input.speciesId !== undefined) {
      const [speciesExists] = await db
        .select({ id: birdSpecies.id })
        .from(birdSpecies)
        .where(and(eq(birdSpecies.id, input.speciesId), eq(birdSpecies.isActive, true)))
        .limit(1);

      if (!speciesExists) {
        return { error: 'Spesies burung tidak ditemukan.' as const };
      }
    }

    const { userUid: _ignoredUid, id: _ignoredId, createdAt: _ignoredCreated, ...safePatch } = input;

    const [updated] = await db
      .update(birds)
      .set({
        ...safePatch,
        updatedAt: new Date(),
      })
      .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
      .returning();

    if (!updated) {
      return { notFound: true as const };
    }

    return { data: updated };
  } catch (error) {
    console.error('Database error in updateUserBird:', error);
    throw new Error('Gagal memperbarui data burung.', { cause: error });
  }
}

export async function deleteUserBird(userUid: string, birdId: number) {
  try {
    const photos = await db
      .select({ storageKey: birdPhotos.storageKey })
      .from(birdPhotos)
      .where(and(eq(birdPhotos.birdId, birdId), eq(birdPhotos.userUid, userUid)));

    const [deleted] = await db
      .delete(birds)
      .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
      .returning({ id: birds.id });

    if (!deleted) {
      return { deleted: false as const, storageKeys: [] as string[] };
    }

    return {
      deleted: true as const,
      storageKeys: photos.map((p) => p.storageKey),
    };
  } catch (error) {
    console.error('Database error in deleteUserBird:', error);
    throw new Error('Gagal menghapus data burung.', { cause: error });
  }
}

async function verifyOwnedBird(userUid: string, birdId: number) {
  const [found] = await db
    .select({ id: birds.id, speciesId: birds.speciesId })
    .from(birds)
    .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
    .limit(1);
  return found ?? null;
}

export async function listBirdPhotos(userUid: string, birdId: number) {
  try {
    const owned = await verifyOwnedBird(userUid, birdId);
    if (!owned) return null;

    const rows = await db
      .select()
      .from(birdPhotos)
      .where(and(eq(birdPhotos.birdId, birdId), eq(birdPhotos.userUid, userUid)))
      .orderBy(
        desc(birdPhotos.isPrimary),
        asc(birdPhotos.sortOrder),
        desc(birdPhotos.createdAt)
      );

    return rows.map(toPublicPhoto);
  } catch (error) {
    console.error('Database error in listBirdPhotos:', error);
    throw new Error('Gagal memuat galeri foto burung.', { cause: error });
  }
}

export async function countBirdPhotos(userUid: string, birdId: number) {
  const owned = await verifyOwnedBird(userUid, birdId);
  if (!owned) return null;

  const [res] = await db
    .select({ total: count() })
    .from(birdPhotos)
    .where(and(eq(birdPhotos.birdId, birdId), eq(birdPhotos.userUid, userUid)));

  return Number(res?.total ?? 0);
}

export async function createBirdPhotos(
  userUid: string,
  birdId: number,
  items: Array<{
    storageKey: string;
    mimeType: string;
    fileSizeBytes: number;
    width?: number | null;
    height?: number | null;
    caption?: string | null;
    isPrimary?: boolean;
  }>
) {
  try {
    const owned = await verifyOwnedBird(userUid, birdId);
    if (!owned) return null;

    return await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: birdPhotos.id, isPrimary: birdPhotos.isPrimary })
        .from(birdPhotos)
        .where(and(eq(birdPhotos.birdId, birdId), eq(birdPhotos.userUid, userUid)));

      const hasPrimaryAlready = existing.some((p) => p.isPrimary);
      const wantsPrimaryIndex = items.findIndex((i) => i.isPrimary === true);

      if (wantsPrimaryIndex >= 0 && existing.length > 0) {
        await tx
          .update(birdPhotos)
          .set({ isPrimary: false, updatedAt: new Date() })
          .where(and(eq(birdPhotos.birdId, birdId), eq(birdPhotos.userUid, userUid)));
      }

      const valuesToInsert = items.map((item, idx) => {
        const shouldBePrimary =
          wantsPrimaryIndex >= 0
            ? idx === wantsPrimaryIndex
            : !hasPrimaryAlready && idx === 0;

        return {
          birdId,
          userUid,
          storageKey: item.storageKey,
          mimeType: item.mimeType,
          fileSizeBytes: item.fileSizeBytes,
          width: item.width ?? null,
          height: item.height ?? null,
          caption: item.caption ?? null,
          isPrimary: shouldBePrimary,
          sortOrder: existing.length + idx,
        };
      });

      const inserted = await tx
        .insert(birdPhotos)
        .values(valuesToInsert)
        .returning();

      return inserted.map(toPublicPhoto);
    });
  } catch (error) {
    console.error('Database error in createBirdPhotos:', error);
    throw new Error('Gagal menyimpan foto burung.', { cause: error });
  }
}

export async function updateBirdPhoto(
  userUid: string,
  birdId: number,
  photoId: number,
  updates: {
    caption?: string | null;
    isPrimary?: boolean;
    sortOrder?: number;
    replacementFile?: {
      storageKey: string;
      mimeType: string;
      fileSizeBytes: number;
    };
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(birdPhotos)
        .where(
          and(
            eq(birdPhotos.id, photoId),
            eq(birdPhotos.birdId, birdId),
            eq(birdPhotos.userUid, userUid)
          )
        )
        .limit(1);

      if (!existing) {
        return { notFound: true as const };
      }

      if (updates.isPrimary === true) {
        await tx
          .update(birdPhotos)
          .set({ isPrimary: false, updatedAt: new Date() })
          .where(and(eq(birdPhotos.birdId, birdId), eq(birdPhotos.userUid, userUid)));
      }

      const [updated] = await tx
        .update(birdPhotos)
        .set({
          caption: updates.caption !== undefined ? updates.caption : existing.caption,
          isPrimary:
            updates.isPrimary !== undefined ? updates.isPrimary : existing.isPrimary,
          sortOrder:
            updates.sortOrder !== undefined ? updates.sortOrder : existing.sortOrder,
          storageKey: updates.replacementFile?.storageKey ?? existing.storageKey,
          mimeType: updates.replacementFile?.mimeType ?? existing.mimeType,
          fileSizeBytes:
            updates.replacementFile?.fileSizeBytes ?? existing.fileSizeBytes,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(birdPhotos.id, photoId),
            eq(birdPhotos.birdId, birdId),
            eq(birdPhotos.userUid, userUid)
          )
        )
        .returning();

      return {
        photo: toPublicPhoto(updated),
        replacedStorageKey: updates.replacementFile ? existing.storageKey : null,
      };
    });
  } catch (error) {
    console.error('Database error in updateBirdPhoto:', error);
    throw new Error('Gagal memperbarui foto burung.', { cause: error });
  }
}

export async function deleteBirdPhoto(
  userUid: string,
  birdId: number,
  photoId: number
) {
  try {
    return await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(birdPhotos)
        .where(
          and(
            eq(birdPhotos.id, photoId),
            eq(birdPhotos.birdId, birdId),
            eq(birdPhotos.userUid, userUid)
          )
        )
        .returning();

      if (!deleted) {
        return { notFound: true as const };
      }

      if (deleted.isPrimary) {
        const [nextPhoto] = await tx
          .select()
          .from(birdPhotos)
          .where(and(eq(birdPhotos.birdId, birdId), eq(birdPhotos.userUid, userUid)))
          .orderBy(asc(birdPhotos.sortOrder), desc(birdPhotos.createdAt))
          .limit(1);

        if (nextPhoto) {
          await tx
            .update(birdPhotos)
            .set({ isPrimary: true, updatedAt: new Date() })
            .where(eq(birdPhotos.id, nextPhoto.id));
        }
      }

      return {
        deleted: true as const,
        storageKey: deleted.storageKey,
      };
    });
  } catch (error) {
    console.error('Database error in deleteBirdPhoto:', error);
    throw new Error('Gagal menghapus foto burung.', { cause: error });
  }
}

export async function getBirdPhotoFileMeta(
  userUid: string,
  birdId: number,
  photoId: number
) {
  try {
    const [photo] = await db
      .select({
        storageKey: birdPhotos.storageKey,
        mimeType: birdPhotos.mimeType,
      })
      .from(birdPhotos)
      .where(
        and(
          eq(birdPhotos.id, photoId),
          eq(birdPhotos.birdId, birdId),
          eq(birdPhotos.userUid, userUid)
        )
      )
      .limit(1);

    return photo ?? null;
  } catch (error) {
    console.error('Database error in getBirdPhotoFileMeta:', error);
    throw new Error('Gagal mengakses berkas foto.', { cause: error });
  }
}

export async function getBirdCareProfile(userUid: string, birdId: number) {
  try {
    const [birdRow] = await db
      .select({
        birdId: birds.id,
        birdName: birds.name,
        species: {
          id: birdSpecies.id,
          commonName: birdSpecies.commonName,
          careGuide: birdSpecies.careGuide,
          feedingGuide: birdSpecies.feedingGuide,
          sunbathingGuide: birdSpecies.sunbathingGuide,
          bathingGuide: birdSpecies.bathingGuide,
          restGuide: birdSpecies.restGuide,
          masteringGuide: birdSpecies.masteringGuide,
          recommendedSunMinutes: birdSpecies.recommendedSunMinutes,
          recommendedBathFrequency: birdSpecies.recommendedBathFrequency,
        },
      })
      .from(birds)
      .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
      .where(and(eq(birds.id, birdId), eq(birds.userUid, userUid)))
      .limit(1);

    if (!birdRow) {
      return null;
    }

    const [careProfile] = await db
      .select()
      .from(birdCareProfiles)
      .where(
        and(eq(birdCareProfiles.birdId, birdId), eq(birdCareProfiles.userUid, userUid))
      )
      .limit(1);

    return {
      birdId: birdRow.birdId,
      birdName: birdRow.birdName,
      careProfile: careProfile ?? null,
      speciesDefaults: birdRow.species,
    };
  } catch (error) {
    console.error('Database error in getBirdCareProfile:', error);
    throw new Error('Gagal memuat konfigurasi perawatan individu.', { cause: error });
  }
}

export async function upsertBirdCareProfile(
  userUid: string,
  birdId: number,
  input: {
    feedType?: string | null;
    feedFrequency?: string | null;
    extraFoodSchedule?: string | null;
    bathingPattern?: string | null;
    bathingPreferredTime?: string | null;
    sunbathingMinutes?: number | null;
    sunbathingWindow?: string | null;
    restStartTime?: string | null;
    restEndTime?: string | null;
    masteringHabit?: string | null;
    careNotes?: string | null;
    weatherSensitivity?: string;
    competitionTargetNote?: string | null;
  }
) {
  try {
    const owned = await verifyOwnedBird(userUid, birdId);
    if (!owned) return null;

    const [saved] = await db
      .insert(birdCareProfiles)
      .values({
        birdId,
        userUid,
        feedType: input.feedType ?? null,
        feedFrequency: input.feedFrequency ?? null,
        extraFoodSchedule: input.extraFoodSchedule ?? null,
        bathingPattern: input.bathingPattern ?? null,
        bathingPreferredTime: input.bathingPreferredTime ?? null,
        sunbathingMinutes: input.sunbathingMinutes ?? null,
        sunbathingWindow: input.sunbathingWindow ?? null,
        restStartTime: input.restStartTime ?? null,
        restEndTime: input.restEndTime ?? null,
        masteringHabit: input.masteringHabit ?? null,
        careNotes: input.careNotes ?? null,
        weatherSensitivity: input.weatherSensitivity ?? 'Normal',
        competitionTargetNote: input.competitionTargetNote ?? null,
      })
      .onConflictDoUpdate({
        target: birdCareProfiles.birdId,
        set: {
          feedType: input.feedType ?? null,
          feedFrequency: input.feedFrequency ?? null,
          extraFoodSchedule: input.extraFoodSchedule ?? null,
          bathingPattern: input.bathingPattern ?? null,
          bathingPreferredTime: input.bathingPreferredTime ?? null,
          sunbathingMinutes: input.sunbathingMinutes ?? null,
          sunbathingWindow: input.sunbathingWindow ?? null,
          restStartTime: input.restStartTime ?? null,
          restEndTime: input.restEndTime ?? null,
          masteringHabit: input.masteringHabit ?? null,
          careNotes: input.careNotes ?? null,
          weatherSensitivity: input.weatherSensitivity ?? 'Normal',
          competitionTargetNote: input.competitionTargetNote ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return saved;
  } catch (error) {
    console.error('Database error in upsertBirdCareProfile:', error);
    throw new Error('Gagal menyimpan konfigurasi perawatan individu.', { cause: error });
  }
}
