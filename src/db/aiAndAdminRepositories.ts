import { and, asc, count, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiConsultations,
  birdSpecies,
  birds,
  careTemplates,
  competitions,
  users,
  weatherRules,
} from './schema.ts';
import { ensureSpeciesSeeded } from './seedSpecies.ts';
import { ensureWeatherRulesSeeded } from './seedWeatherRules.ts';
import { ensureCareTemplatesSeeded } from './seedCareTemplates.ts';

// Phase 8A: AI Consultations History (User-isolated)
export async function saveAiConsultation(params: {
  userUid: string;
  birdId: number | null;
  topic: string;
  userQuestion: string;
  aiAnswer: string;
  modelUsed: string;
  contextSnapshot: Record<string, unknown>;
}) {
  const [created] = await db
    .insert(aiConsultations)
    .values({
      userUid: params.userUid,
      birdId: params.birdId,
      topic: params.topic,
      userQuestion: params.userQuestion,
      aiAnswer: params.aiAnswer,
      modelUsed: params.modelUsed,
      contextSnapshot: params.contextSnapshot,
    })
    .returning();

  return created;
}

export async function listAiConsultations(params: {
  userUid: string;
  birdId?: number;
  limit?: number;
}) {
  const conditions = [eq(aiConsultations.userUid, params.userUid)];
  if (params.birdId) {
    conditions.push(eq(aiConsultations.birdId, params.birdId));
  }

  const rows = await db
    .select({
      consultation: aiConsultations,
      birdName: birds.name,
    })
    .from(aiConsultations)
    .leftJoin(birds, eq(aiConsultations.birdId, birds.id))
    .where(and(...conditions))
    .orderBy(desc(aiConsultations.createdAt))
    .limit(Math.min(50, params.limit ?? 20));

  return rows.map((r) => ({
    ...r.consultation,
    birdName: r.birdName ?? null,
  }));
}

export async function deleteAiConsultation(userUid: string, consultationId: number) {
  const [deleted] = await db
    .delete(aiConsultations)
    .where(
      and(
        eq(aiConsultations.id, consultationId),
        eq(aiConsultations.userUid, userUid)
      )
    )
    .returning({ id: aiConsultations.id });

  return Boolean(deleted);
}

// Phase 8B: Admin Content Management (Protected by requireAdmin)
export async function getAdminOverviewStats() {
  await Promise.all([
    ensureSpeciesSeeded(),
    ensureWeatherRulesSeeded(),
    ensureCareTemplatesSeeded(),
  ]);

  const [
    usersCount,
    adminsCount,
    speciesCount,
    activeSpeciesCount,
    rulesCount,
    activeRulesCount,
    templatesCount,
    birdsCount,
    competitionsCount,
    aiCount,
  ] = await Promise.all([
    db.select({ total: count() }).from(users),
    db.select({ total: count() }).from(users).where(eq(users.role, 'admin')),
    db.select({ total: count() }).from(birdSpecies),
    db.select({ total: count() }).from(birdSpecies).where(eq(birdSpecies.isActive, true)),
    db.select({ total: count() }).from(weatherRules),
    db.select({ total: count() }).from(weatherRules).where(eq(weatherRules.isActive, true)),
    db.select({ total: count() }).from(careTemplates),
    db.select({ total: count() }).from(birds),
    db.select({ total: count() }).from(competitions),
    db.select({ total: count() }).from(aiConsultations),
  ]);

  return {
    totalUsers: Number(usersCount[0]?.total ?? 0),
    totalAdmins: Number(adminsCount[0]?.total ?? 0),
    totalSpecies: Number(speciesCount[0]?.total ?? 0),
    activeSpecies: Number(activeSpeciesCount[0]?.total ?? 0),
    totalWeatherRules: Number(rulesCount[0]?.total ?? 0),
    activeWeatherRules: Number(activeRulesCount[0]?.total ?? 0),
    totalCareTemplates: Number(templatesCount[0]?.total ?? 0),
    totalBirds: Number(birdsCount[0]?.total ?? 0),
    totalCompetitions: Number(competitionsCount[0]?.total ?? 0),
    totalAiConsultations: Number(aiCount[0]?.total ?? 0),
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ),
  };
}

export async function listAllSpeciesAdmin() {
  await ensureSpeciesSeeded();
  return db.select().from(birdSpecies).orderBy(asc(birdSpecies.commonName));
}

export async function createSpeciesAdmin(
  input: typeof birdSpecies.$inferInsert
) {
  const [existingSlug] = await db
    .select({ id: birdSpecies.id })
    .from(birdSpecies)
    .where(eq(birdSpecies.slug, input.slug))
    .limit(1);

  if (existingSlug) {
    return { error: `Slug "${input.slug}" sudah digunakan oleh spesies lain.` as const };
  }

  const [created] = await db.insert(birdSpecies).values(input).returning();
  return { data: created };
}

export async function updateSpeciesAdmin(
  speciesId: number,
  input: Partial<typeof birdSpecies.$inferInsert>
) {
  const [existing] = await db
    .select()
    .from(birdSpecies)
    .where(eq(birdSpecies.id, speciesId))
    .limit(1);

  if (!existing) {
    return { notFound: true as const };
  }

  if (input.slug && input.slug !== existing.slug) {
    const [dup] = await db
      .select({ id: birdSpecies.id })
      .from(birdSpecies)
      .where(eq(birdSpecies.slug, input.slug))
      .limit(1);
    if (dup) {
      return { error: `Slug "${input.slug}" sudah digunakan oleh spesies lain.` as const };
    }
  }

  const [updated] = await db
    .update(birdSpecies)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(birdSpecies.id, speciesId))
    .returning();

  return { data: updated };
}

export async function listAllWeatherRulesAdmin() {
  await ensureWeatherRulesSeeded();
  return db
    .select()
    .from(weatherRules)
    .orderBy(desc(weatherRules.priority), asc(weatherRules.title));
}

export async function createWeatherRuleAdmin(
  input: typeof weatherRules.$inferInsert
) {
  const [existingSlug] = await db
    .select({ id: weatherRules.id })
    .from(weatherRules)
    .where(eq(weatherRules.slug, input.slug))
    .limit(1);

  if (existingSlug) {
    return { error: `Slug "${input.slug}" sudah digunakan oleh aturan lain.` as const };
  }

  const [created] = await db.insert(weatherRules).values(input).returning();
  return { data: created };
}

export async function updateWeatherRuleAdmin(
  ruleId: number,
  input: Partial<typeof weatherRules.$inferInsert>
) {
  const [existing] = await db
    .select()
    .from(weatherRules)
    .where(eq(weatherRules.id, ruleId))
    .limit(1);

  if (!existing) {
    return { notFound: true as const };
  }

  if (input.slug && input.slug !== existing.slug) {
    const [dup] = await db
      .select({ id: weatherRules.id })
      .from(weatherRules)
      .where(eq(weatherRules.slug, input.slug))
      .limit(1);
    if (dup) {
      return { error: `Slug "${input.slug}" sudah digunakan oleh aturan lain.` as const };
    }
  }

  const [updated] = await db
    .update(weatherRules)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(weatherRules.id, ruleId))
    .returning();

  return { data: updated };
}

export async function deleteWeatherRuleAdmin(ruleId: number) {
  const [deleted] = await db
    .delete(weatherRules)
    .where(eq(weatherRules.id, ruleId))
    .returning({ id: weatherRules.id });

  return Boolean(deleted);
}

export async function listUsersAdmin() {
  const userRows = await db
    .select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      city: users.city,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  const birdCounts = await db
    .select({
      userUid: birds.userUid,
      total: count(),
    })
    .from(birds)
    .groupBy(birds.userUid);

  const countMap = new Map(birdCounts.map((c) => [c.userUid, Number(c.total)]));

  return userRows.map((u) => ({
    ...u,
    birdCount: countMap.get(u.uid) ?? 0,
  }));
}

export async function updateUserRoleAdmin(params: {
  actingAdminUid: string;
  targetUid: string;
  role: 'user' | 'admin';
}) {
  if (params.actingAdminUid === params.targetUid && params.role !== 'admin') {
    return {
      error: 'Anda tidak dapat menurunkan peran Administrator akun Anda sendiri.' as const,
    };
  }

  const [updated] = await db
    .update(users)
    .set({
      role: params.role,
      updatedAt: new Date(),
    })
    .where(eq(users.uid, params.targetUid))
    .returning({
      id: users.id,
      uid: users.uid,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      city: users.city,
      createdAt: users.createdAt,
    });

  if (!updated) {
    return { notFound: true as const };
  }

  return { data: updated };
}
