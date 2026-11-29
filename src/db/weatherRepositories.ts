import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  birdCareProfiles,
  birdMoultingCycles,
  birds,
  birdSpecies,
  careAdjustments,
  careSchedules,
  users,
  weatherRules,
  weatherSnapshots,
} from './schema.ts';
import { ensureWeatherRulesSeeded } from './seedWeatherRules.ts';
import { doesScheduleOccurOnDate } from '../server/careScheduleEngine.ts';
import {
  buildLocationKey,
  evaluateBirdsAgainstWeather,
  evaluateCareWindows,
  fetchOpenMeteoForecast,
  type BirdWeatherInput,
  type WeatherCurrentSnapshot,
  type WeatherDailyPoint,
  type WeatherHourlyPoint,
  type WeatherRuleRecord,
} from '../server/weatherEngine.ts';
import { upsertCareAdjustment } from './careRepositories.ts';

const CACHE_TTL_MS = 30 * 60 * 1000;

function mapRuleRow(row: typeof weatherRules.$inferSelect): WeatherRuleRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    severity: row.severity,
    priority: row.priority,
    matchMode: row.matchMode,
    minTempC: row.minTempC,
    maxTempC: row.maxTempC,
    minHumidity: row.minHumidity,
    maxHumidity: row.maxHumidity,
    minWindKmh: row.minWindKmh,
    maxWindKmh: row.maxWindKmh,
    minPrecipitationMm: row.minPrecipitationMm,
    minPrecipitationProb: row.minPrecipitationProb,
    minUvIndex: row.minUvIndex,
    weatherCodes: row.weatherCodes ?? [],
    targetSpeciesSlugs: row.targetSpeciesSlugs ?? [],
    appliesToConditions: row.appliesToConditions ?? [],
    appliesToSensitivities: row.appliesToSensitivities ?? [],
    sunbathingAction: row.sunbathingAction,
    bathingAction: row.bathingAction,
    kerodongAction: row.kerodongAction,
    recommendationText: row.recommendationText,
    feedingAdjustment: row.feedingAdjustment,
    isActive: row.isActive,
  };
}

export async function listActiveWeatherRules(): Promise<WeatherRuleRecord[]> {
  await ensureWeatherRulesSeeded();
  const rows = await db
    .select()
    .from(weatherRules)
    .where(eq(weatherRules.isActive, true))
    .orderBy(desc(weatherRules.priority));
  return rows.map(mapRuleRow);
}

export async function getForecastWithDbCache(params: {
  cityName: string;
  latitude: number;
  longitude: number;
  forceRefresh?: boolean;
}) {
  const locationKey = buildLocationKey(params.latitude, params.longitude);
  const now = new Date();

  const [existing] = await db
    .select()
    .from(weatherSnapshots)
    .where(eq(weatherSnapshots.locationKey, locationKey))
    .limit(1);

  if (existing && !params.forceRefresh && existing.expiresAt > now) {
    return {
      locationKey,
      cityName: params.cityName || existing.cityName,
      latitude: params.latitude,
      longitude: params.longitude,
      timezone: existing.timezone,
      fetchedAt: existing.fetchedAt.toISOString(),
      fromCache: true,
      isStaleFallback: false,
      current: existing.currentPayload as unknown as WeatherCurrentSnapshot,
      hourly: existing.hourlyPayload as unknown as WeatherHourlyPoint[],
      daily: existing.dailyPayload as unknown as WeatherDailyPoint[],
    };
  }

  try {
    const live = await fetchOpenMeteoForecast({
      latitude: params.latitude,
      longitude: params.longitude,
    });
    const expiresAt = new Date(now.getTime() + CACHE_TTL_MS);

    await db
      .insert(weatherSnapshots)
      .values({
        locationKey,
        cityName: params.cityName,
        latitude: params.latitude,
        longitude: params.longitude,
        timezone: live.timezone,
        currentPayload: live.current as unknown as Record<string, unknown>,
        hourlyPayload: live.hourly as unknown as Array<Record<string, unknown>>,
        dailyPayload: live.daily as unknown as Array<Record<string, unknown>>,
        fetchedAt: now,
        expiresAt,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: weatherSnapshots.locationKey,
        set: {
          cityName: params.cityName,
          latitude: params.latitude,
          longitude: params.longitude,
          timezone: live.timezone,
          currentPayload: live.current as unknown as Record<string, unknown>,
          hourlyPayload: live.hourly as unknown as Array<Record<string, unknown>>,
          dailyPayload: live.daily as unknown as Array<Record<string, unknown>>,
          fetchedAt: now,
          expiresAt,
          updatedAt: now,
        },
      });

    return {
      locationKey,
      cityName: params.cityName,
      latitude: params.latitude,
      longitude: params.longitude,
      timezone: live.timezone,
      fetchedAt: now.toISOString(),
      fromCache: false,
      isStaleFallback: false,
      current: live.current,
      hourly: live.hourly,
      daily: live.daily,
    };
  } catch (err) {
    if (existing) {
      return {
        locationKey,
        cityName: params.cityName || existing.cityName,
        latitude: params.latitude,
        longitude: params.longitude,
        timezone: existing.timezone,
        fetchedAt: existing.fetchedAt.toISOString(),
        fromCache: true,
        isStaleFallback: true,
        current: existing.currentPayload as unknown as WeatherCurrentSnapshot,
        hourly: existing.hourlyPayload as unknown as WeatherHourlyPoint[],
        daily: existing.dailyPayload as unknown as WeatherDailyPoint[],
      };
    }
    throw err;
  }
}

export async function getPublicWeatherForecast(params: {
  city?: string;
  latitude?: number;
  longitude?: number;
  forceRefresh?: boolean;
}) {
  const lat = params.latitude ?? -6.2088;
  const lng = params.longitude ?? 106.8456;
  const cityName = params.city?.trim() || 'Jakarta';

  const [rules, forecast] = await Promise.all([
    listActiveWeatherRules(),
    getForecastWithDbCache({
      cityName,
      latitude: lat,
      longitude: lng,
      forceRefresh: params.forceRefresh,
    }),
  ]);

  const careWindows = evaluateCareWindows(forecast.current, forecast.hourly);
  const { matchedGlobalRuleIds } = evaluateBirdsAgainstWeather({
    rules,
    current: forecast.current,
    hourly: forecast.hourly,
    birds: [],
  });

  return {
    location: {
      city: forecast.cityName,
      latitude: forecast.latitude,
      longitude: forecast.longitude,
      timezone: forecast.timezone,
    },
    fetchedAt: forecast.fetchedAt,
    fromCache: forecast.fromCache,
    isStaleFallback: forecast.isStaleFallback,
    current: forecast.current,
    hourlyNext24h: forecast.hourly.slice(0, 24),
    dailyForecast: forecast.daily,
    careWindows,
    matchedGlobalRuleIds,
    rules,
  };
}

export async function getUserWeatherIntelligence(params: {
  userUid: string;
  todayDate: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  forceRefresh?: boolean;
}) {
  const [userRow] = await db
    .select()
    .from(users)
    .where(eq(users.uid, params.userUid))
    .limit(1);

  const effectiveCity = params.city?.trim() || userRow?.city || 'Jakarta';
  const effectiveLat = params.latitude ?? userRow?.latitude ?? -6.2088;
  const effectiveLng = params.longitude ?? userRow?.longitude ?? 106.8456;

  const [rules, forecast, birdRows, scheduleRows, adjustmentRows, moultingRows] =
    await Promise.all([
      listActiveWeatherRules(),
      getForecastWithDbCache({
        cityName: effectiveCity,
        latitude: effectiveLat,
        longitude: effectiveLng,
        forceRefresh: params.forceRefresh,
      }),
      db
        .select({
          bird: birds,
          species: birdSpecies,
          careProfile: birdCareProfiles,
        })
        .from(birds)
        .innerJoin(birdSpecies, eq(birds.speciesId, birdSpecies.id))
        .leftJoin(birdCareProfiles, eq(birdCareProfiles.birdId, birds.id))
        .where(eq(birds.userUid, params.userUid)),
      db
        .select()
        .from(careSchedules)
        .where(
          and(
            eq(careSchedules.userUid, params.userUid),
            eq(careSchedules.isActive, true)
          )
        ),
      db
        .select()
        .from(careAdjustments)
        .where(
          and(
            eq(careAdjustments.userUid, params.userUid),
            eq(careAdjustments.targetDate, params.todayDate)
          )
        ),
      db
        .select({ birdId: birdMoultingCycles.birdId })
        .from(birdMoultingCycles)
        .where(
          and(
            eq(birdMoultingCycles.userUid, params.userUid),
            eq(birdMoultingCycles.isActive, true)
          )
        ),
    ]);

  const activeMoultingBirdIds = new Set(moultingRows.map((m) => m.birdId));
  const adjustmentByScheduleId = new Map(
    adjustmentRows.map((a) => [a.scheduleId, a])
  );

  const activeCollectionBirds = birdRows.filter(
    (r) =>
      r.bird.ownershipStatus !== 'Terjual' &&
      r.bird.ownershipStatus !== 'Almarhum'
  );

  const birdInputs: BirdWeatherInput[] = activeCollectionBirds.map((row) => {
    const birdSchedulesToday = scheduleRows
      .filter(
        (s) =>
          s.birdId === row.bird.id &&
          doesScheduleOccurOnDate(
            {
              recurrenceType: s.recurrenceType,
              recurrenceDays: s.recurrenceDays ?? [],
              startDate: s.startDate,
              endDate: s.endDate,
              isActive: s.isActive,
            },
            params.todayDate
          )
      )
      .map((s) => {
        const adj = adjustmentByScheduleId.get(s.id);
        return {
          scheduleId: s.id,
          activityName: s.activityName,
          category: s.category,
          scheduledTime: adj?.adjustedTime || s.scheduledTime,
          durationMinutes: adj?.adjustedDurationMinutes ?? s.durationMinutes,
          hasAdjustment: Boolean(adj),
          isSkippedToday: Boolean(adj?.isSkipped),
        };
      });

    return {
      birdId: row.bird.id,
      birdName: row.bird.name,
      speciesSlug: row.species.slug,
      speciesName: row.species.commonName,
      recommendedSunMinutes:
        row.careProfile?.sunbathingMinutes ??
        row.bird.sunbathingMinutes ??
        row.species.recommendedSunMinutes,
      conditionStatus: row.bird.conditionStatus,
      weatherSensitivity: row.careProfile?.weatherSensitivity || 'Normal',
      hasActiveMoulting:
        row.bird.conditionStatus === 'Mabung' ||
        activeMoultingBirdIds.has(row.bird.id),
      todayCareSchedules: birdSchedulesToday,
    };
  });

  const careWindows = evaluateCareWindows(forecast.current, forecast.hourly);
  const { matchedGlobalRuleIds, advisories } = evaluateBirdsAgainstWeather({
    rules,
    current: forecast.current,
    hourly: forecast.hourly,
    birds: birdInputs,
  });

  const summary = {
    totalBirdsEvaluated: advisories.length,
    optimalCount: advisories.filter((a) => a.overallLevel === 'optimal').length,
    cautionCount: advisories.filter((a) => a.overallLevel === 'caution').length,
    warningCount: advisories.filter((a) => a.overallLevel === 'warning').length,
  };

  return {
    location: {
      city: forecast.cityName,
      latitude: forecast.latitude,
      longitude: forecast.longitude,
      timezone: forecast.timezone,
      savedUserCity: userRow?.city || 'Jakarta',
    },
    fetchedAt: forecast.fetchedAt,
    fromCache: forecast.fromCache,
    isStaleFallback: forecast.isStaleFallback,
    current: forecast.current,
    hourlyNext24h: forecast.hourly.slice(0, 24),
    dailyForecast: forecast.daily,
    careWindows,
    matchedGlobalRuleIds,
    rules,
    summary,
    birdAdvisories: advisories,
  };
}

export async function applyWeatherScheduleAdjustment(
  userUid: string,
  payload: {
    scheduleId: number;
    targetDate: string;
    mode: 'skip' | 'shorten' | 'reschedule';
    adjustedTime?: string | null;
    adjustedDurationMinutes?: number | null;
    reason: string;
  }
) {
  return upsertCareAdjustment(userUid, payload.scheduleId, {
    targetDate: payload.targetDate,
    adjustmentType: payload.mode === 'skip' ? 'skip' : payload.mode === 'shorten' ? 'duration_override' : 'reschedule',
    adjustedTime: payload.adjustedTime ?? null,
    adjustedDurationMinutes: payload.adjustedDurationMinutes ?? null,
    reason: payload.reason,
    isSkipped: payload.mode === 'skip',
  });
}
