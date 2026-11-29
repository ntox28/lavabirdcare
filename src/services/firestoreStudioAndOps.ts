import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { DEFAULT_MASTERING_TRACKS } from '../data/defaultCatalog';
import {
  getSynthesizedTrackBlob,
  type SynthPresetKey,
} from '../lib/clientMasteringSynth';
import { auth, db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  cacheMasteringAudioBlob,
  cacheMasteringTracksList,
  getCachedMasteringAudioBlob,
  getCachedMasteringTracksList,
  removeCachedMasteringAudioBlob,
} from '../lib/offlineDb';
import {
  evaluateBirdsAgainstWeather,
  fetchOpenMeteoForecastClient,
  resolvePresetCityCoordinates,
  searchOpenMeteoCitiesClient,
  type BirdWeatherInput,
} from '../lib/weatherClient';
import { doesScheduleOccurOnDate } from '../server/careScheduleEngine';
import type {
  AdminOverviewStats,
  AdminUserItem,
  AiConsultation,
  AiTopic,
  AppNotification,
  BirdCompetition,
  BirdMasteringResponse,
  BirdSpecies,
  CareAdjustment,
  CitySearchResult,
  CompetitionFieldBehavior,
  CompetitionLog,
  CompetitionPrepTask,
  CompetitionStatus,
  CompetitionSummaryResponse,
  MasteringCategory,
  MasteringLoopMode,
  MasteringPhase,
  MasteringPlaylist,
  MasteringSession,
  MasteringSessionsResponse,
  MasteringTrack,
  NotificationPreference,
  NotificationsResponse,
  WeatherForecastResponse,
  WeatherIntelligenceResponse,
  WeatherRuleRecord,
} from '../types/birdcare';
import {
  fetchDailyChecklist,
  getLocalHHMM,
  getLocalYmd,
  upsertScheduleAdjustment,
} from './firestoreCareAndHealth';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  cleanOptNum,
  cleanOptStr,
  ensureCurrentUserProfile,
  getAllCareTemplatesCatalog,
  getAllSpeciesCatalog,
  getAllWeatherRulesCatalog,
  getUserBirdsMap,
  getUserProfileDoc,
  isCallerAdmin,
  listUserSubcollectionDocs,
  mapSpeciesDoc,
  mapWeatherRuleDoc,
  nextNumericId,
  requireAuthUser,
  tsToIso,
} from './firestoreCore';

// ---------------- Phase 5: Weather Intelligence ----------------

export async function searchWeatherCities(query: string): Promise<CitySearchResult[]> {
  return searchOpenMeteoCitiesClient(query);
}

export async function fetchPublicWeatherForecast(params?: {
  city?: string;
  lat?: number;
  lng?: number;
  refresh?: boolean;
}): Promise<WeatherForecastResponse> {
  const rules = await getAllWeatherRulesCatalog(false);
  const fallback = resolvePresetCityCoordinates(params?.city);
  const city = params?.city?.trim() || fallback.city;
  const latitude = params?.lat ?? fallback.latitude;
  const longitude = params?.lng ?? fallback.longitude;

  return fetchOpenMeteoForecastClient({
    city,
    latitude,
    longitude,
    rules,
    forceRefresh: params?.refresh,
  });
}

export async function fetchWeatherIntelligence(params?: {
  city?: string;
  lat?: number;
  lng?: number;
  refresh?: boolean;
}): Promise<WeatherIntelligenceResponse> {
  const user = requireAuthUser();
  const todayDate = getLocalYmd();
  const [profile, rules, birdsMap, careProfDocs, moultDocs, schedDocs, adjDocs] =
    await Promise.all([
      ensureCurrentUserProfile(),
      getAllWeatherRulesCatalog(false),
      getUserBirdsMap(user.uid),
      listUserSubcollectionDocs(user.uid, 'bird_care_profiles'),
      listUserSubcollectionDocs(user.uid, 'moulting_cycles'),
      listUserSubcollectionDocs(user.uid, 'care_schedules'),
      listUserSubcollectionDocs(user.uid, 'care_adjustments'),
    ]);

  const savedCity = profile.city || 'Jakarta';
  const presetFromSaved = resolvePresetCityCoordinates(savedCity);
  const city = params?.city?.trim() || savedCity;
  const fallbackCoord = resolvePresetCityCoordinates(city);
  const latitude =
    params?.lat ??
    (params?.city ? fallbackCoord.latitude : (profile.latitude ?? presetFromSaved.latitude));
  const longitude =
    params?.lng ??
    (params?.city ? fallbackCoord.longitude : (profile.longitude ?? presetFromSaved.longitude));

  const forecast = await fetchOpenMeteoForecastClient({
    city,
    latitude,
    longitude,
    rules,
    forceRefresh: params?.refresh,
  });

  const sensitivityByBird = new Map<number, string>();
  for (const { data } of careProfDocs) {
    sensitivityByBird.set(Number(data.birdId), String(data.weatherSensitivity || 'Normal'));
  }

  const activeMoultBirds = new Set<number>();
  for (const { data } of moultDocs) {
    if (data.isActive !== false) {
      activeMoultBirds.add(Number(data.birdId));
    }
  }

  const todayAdjs = new Map<number, { isSkipped: boolean }>();
  for (const { data } of adjDocs) {
    if (String(data.targetDate) === todayDate) {
      todayAdjs.set(Number(data.scheduleId), { isSkipped: Boolean(data.isSkipped) });
    }
  }

  const birdWeatherInputs: BirdWeatherInput[] = [];
  for (const bird of birdsMap.values()) {
    if (bird.ownershipStatus === 'Terjual' || bird.ownershipStatus === 'Almarhum') {
      continue;
    }

    const todayCareSchedules = schedDocs
      .map(({ data }) => data)
      .filter((s) => {
        if (Number(s.birdId) !== bird.id) return false;
        return doesScheduleOccurOnDate(
          {
            isActive: s.isActive !== false,
            startDate: String(s.startDate),
            endDate: (s.endDate as string | null) ?? null,
            recurrenceType: String(s.recurrenceType),
            recurrenceDays: Array.isArray(s.recurrenceDays)
              ? s.recurrenceDays.map(Number)
              : [],
          },
          todayDate
        );
      })
      .map((s) => {
        const sid = Number(s.id);
        const adj = todayAdjs.get(sid);
        return {
          scheduleId: sid,
          activityName: String(s.activityName),
          category: String(s.category),
          scheduledTime: String(s.scheduledTime),
          durationMinutes: Number(s.durationMinutes),
          hasAdjustment: Boolean(adj),
          isSkippedToday: Boolean(adj?.isSkipped),
        };
      });

    birdWeatherInputs.push({
      birdId: bird.id,
      birdName: bird.name,
      speciesSlug: bird.speciesSlug,
      speciesName: bird.speciesName,
      recommendedSunMinutes: bird.recommendedSunMinutes,
      conditionStatus: bird.conditionStatus,
      weatherSensitivity: sensitivityByBird.get(bird.id) ?? 'Normal',
      hasActiveMoulting: activeMoultBirds.has(bird.id),
      todayCareSchedules,
    });
  }

  const { matchedGlobalRuleIds, advisories } = evaluateBirdsAgainstWeather({
    rules,
    current: forecast.current,
    hourly: forecast.hourlyNext24h,
    birds: birdWeatherInputs,
  });

  return {
    ...forecast,
    location: {
      ...forecast.location,
      savedUserCity: savedCity,
    },
    matchedGlobalRuleIds,
    summary: {
      totalBirdsEvaluated: advisories.length,
      optimalCount: advisories.filter((a) => a.overallLevel === 'optimal').length,
      cautionCount: advisories.filter((a) => a.overallLevel === 'caution').length,
      warningCount: advisories.filter((a) => a.overallLevel === 'warning').length,
    },
    birdAdvisories: advisories,
  };
}

export async function applyWeatherAdjustment(payload: {
  scheduleId: number;
  targetDate: string;
  mode: 'skip' | 'shorten' | 'reschedule';
  adjustedTime?: string | null;
  adjustedDurationMinutes?: number | null;
  reason: string;
}): Promise<{ adjustment: CareAdjustment }> {
  const adjustment = await upsertScheduleAdjustment(payload.scheduleId, {
    targetDate: payload.targetDate,
    adjustmentType: payload.mode === 'shorten' ? 'duration_override' : payload.mode,
    adjustedTime: payload.adjustedTime ?? null,
    adjustedDurationMinutes: payload.adjustedDurationMinutes ?? null,
    reason: payload.reason,
    isSkipped: payload.mode === 'skip',
  });
  return { adjustment };
}

// ---------------- Phase 6: Mastering Studio ----------------

function mapCustomTrackDoc(data: DocumentData): MasteringTrack {
  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    slug: (data.slug as string | null) ?? null,
    title: String(data.title),
    sourceBirdName: String(data.sourceBirdName),
    category: String(data.category),
    recommendedPhase: String(data.recommendedPhase),
    recommendedSpeciesSlugs: Array.isArray(data.recommendedSpeciesSlugs)
      ? data.recommendedSpeciesSlugs.map(String)
      : [],
    durationSeconds: Number(data.durationSeconds),
    storageKey: (data.storageKey as string | null) ?? null,
    mimeType: String(data.mimeType || 'audio/mpeg'),
    fileSizeBytes: typeof data.fileSizeBytes === 'number' ? data.fileSizeBytes : null,
    synthPreset: (data.synthPreset as string | null) ?? null,
    notes: (data.notes as string | null) ?? null,
    isSystemDefault: false,
    audioUrl: String(data.audioUrl),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export async function fetchMasteringTracks(params?: {
  category?: string;
  phase?: string;
  search?: string;
}): Promise<MasteringTrack[]> {
  let customTracks: MasteringTrack[] = [];
  const current = auth.currentUser;
  if (current) {
    try {
      const docs = await listUserSubcollectionDocs(current.uid, 'mastering_tracks');
      customTracks = docs.map(({ data }) => mapCustomTrackDoc(data));
    } catch {
      const cached = await getCachedMasteringTracksList();
      customTracks = cached.filter((t) => !t.isSystemDefault);
    }
  }

  const all = [...DEFAULT_MASTERING_TRACKS, ...customTracks];
  await cacheMasteringTracksList(all);

  const term = params?.search?.trim().toLowerCase();
  return all.filter((t) => {
    const matchCat =
      !params?.category || params.category === 'Semua' || t.category === params.category;
    const matchPhase =
      !params?.phase ||
      params.phase === 'Semua' ||
      t.recommendedPhase === params.phase ||
      t.recommendedPhase === 'Semua';
    const matchSearch =
      !term ||
      t.title.toLowerCase().includes(term) ||
      t.sourceBirdName.toLowerCase().includes(term) ||
      (t.notes?.toLowerCase().includes(term) ?? false);
    return matchCat && matchPhase && matchSearch;
  });
}

async function resolveTrackBlob(track: MasteringTrack): Promise<Blob> {
  if (track.isSystemDefault || track.audioUrl.startsWith('synth://')) {
    const preset = (track.synthPreset ||
      track.audioUrl.replace('synth://', '') ||
      'cililin') as SynthPresetKey;
    return getSynthesizedTrackBlob(preset, track.durationSeconds || 16);
  }
  if (track.audioUrl.startsWith('local-idb://')) {
    throw new Error(
      `Audio pribadi "${track.title}" tersimpan di cache lokal perangkat asal dan belum berada di Firebase Storage.`
    );
  }
  const res = await fetch(track.audioUrl);
  if (!res.ok) {
    throw new Error(`Gagal mengunduh audio "${track.title}".`);
  }
  return res.blob();
}

export async function fetchMasteringAudioBlobUrl(track: MasteringTrack): Promise<{
  objectUrl: string;
  fromOfflineCache: boolean;
}> {
  const cached = await getCachedMasteringAudioBlob(track.id);
  if (cached) {
    return {
      objectUrl: URL.createObjectURL(cached.blob),
      fromOfflineCache: true,
    };
  }
  const blob = await resolveTrackBlob(track);
  return {
    objectUrl: URL.createObjectURL(blob),
    fromOfflineCache: false,
  };
}

export async function downloadTrackForOffline(track: MasteringTrack): Promise<void> {
  const blob = await resolveTrackBlob(track);
  await cacheMasteringAudioBlob({
    trackId: track.id,
    title: track.title,
    mimeType: track.mimeType || blob.type || 'audio/wav',
    blob,
  });
}

function uploadBytesWithTimeout(
  ref: ReturnType<typeof storageRef>,
  file: File,
  contentType: string,
  timeoutMs = 12000
): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('storage/timeout'));
    }, timeoutMs);
    uploadBytes(ref, file, { contentType })
      .then(() => {
        clearTimeout(timer);
        resolve();
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function uploadCustomMasteringTrack(payload: {
  file: File;
  title: string;
  sourceBirdName: string;
  category: MasteringCategory;
  recommendedPhase: MasteringPhase;
  recommendedSpeciesSlugs?: string[];
  durationSeconds: number;
  notes?: string | null;
}): Promise<MasteringTrack> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();

  if (payload.file.size <= 0 || payload.file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran file audio harus antara 1 byte dan 15 MB.');
  }

  const id = nextNumericId();
  const ext = (payload.file.name.split('.').pop()?.toLowerCase() || 'mp3').replace(
    /[^a-z0-9]/g,
    ''
  ) || 'mp3';
  const safeMime = (payload.file.type || 'audio/mpeg').slice(0, 60);
  const safeDuration = Number.isFinite(payload.durationSeconds)
    ? Math.max(1, Math.min(3600, Math.round(payload.durationSeconds)))
    : 30;
  const safeTitle = payload.title.trim().slice(0, 120);
  const safeSource = payload.sourceBirdName.trim().slice(0, 80);
  const safeNotes = cleanOptStr(payload.notes);
  const truncatedNotes = safeNotes ? safeNotes.slice(0, 500) : null;

  let storageKey = `users/${user.uid}/mastering-audio/${id}.${ext}`;
  let audioUrl: string;

  try {
    const fileRef = storageRef(storage, storageKey);
    await uploadBytesWithTimeout(fileRef, payload.file, safeMime, 12000);
    audioUrl = await getDownloadURL(fileRef);
  } catch (err) {
    console.warn(
      'Firebase Storage unavailable for mastering upload, falling back to IndexedDB:',
      err
    );
    storageKey = `indexeddb://${id}`;
    audioUrl = `local-idb://${id}`;
  }

  await cacheMasteringAudioBlob({
    trackId: id,
    title: safeTitle,
    mimeType: safeMime,
    blob: payload.file,
  });

  const docData = {
    id,
    userUid: user.uid,
    slug: null,
    title: safeTitle,
    sourceBirdName: safeSource,
    category: payload.category,
    recommendedPhase: payload.recommendedPhase,
    recommendedSpeciesSlugs: (payload.recommendedSpeciesSlugs ?? []).slice(0, 20),
    durationSeconds: safeDuration,
    storageKey,
    mimeType: safeMime,
    fileSizeBytes: payload.file.size,
    synthPreset: null,
    notes: truncatedNotes,
    isSystemDefault: false,
    audioUrl,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/mastering_tracks/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'mastering_tracks', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return mapCustomTrackDoc({ ...docData, createdAt: nowIso, updatedAt: nowIso });
}

export async function deleteCustomMasteringTrack(trackId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/mastering_tracks/${trackId}`;
  const docRef = doc(db, 'users', user.uid, 'mastering_tracks', String(trackId));
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    const sk = snap.data().storageKey as string | null;
    if (sk && !sk.startsWith('indexeddb://')) {
      await deleteObject(storageRef(storage, sk)).catch(() => undefined);
    }
  }
  try {
    await deleteDoc(docRef);
    await removeCachedMasteringAudioBlob(trackId);
    return { deleted: true, id: trackId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface MasteringPlaylistPayload {
  birdId?: number | null;
  name: string;
  description?: string | null;
  targetPhase: MasteringPhase;
  defaultVolumePercent: number;
  defaultTimerMinutes: number;
  gapSeconds: number;
  loopMode: MasteringLoopMode;
  trackItems: Array<{ trackId: number; repeatCount?: number; customNotes?: string | null }>;
}

export async function fetchMasteringPlaylists(
  birdId?: number
): Promise<MasteringPlaylist[]> {
  const user = requireAuthUser();
  const [docs, birdsMap, tracks] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'mastering_playlists'),
    getUserBirdsMap(user.uid),
    fetchMasteringTracks(),
  ]);
  const trackMap = new Map(tracks.map((t) => [t.id, t]));

  let playlists: MasteringPlaylist[] = docs.map(({ data }) => {
    const bId = typeof data.birdId === 'number' ? data.birdId : null;
    const b = bId ? birdsMap.get(bId) : null;
    const rawItems = Array.isArray(data.items) ? data.items : [];
    const items = rawItems
      .map((it: Record<string, unknown>, idx: number) => {
        const track = trackMap.get(Number(it.trackId));
        if (!track) return null;
        return {
          id: Number(it.id ?? idx + 1),
          playlistId: Number(data.id),
          trackId: track.id,
          sortOrder: Number(it.sortOrder ?? idx),
          repeatCount: Number(it.repeatCount ?? 1),
          customNotes: (it.customNotes as string | null) ?? null,
          track,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      id: Number(data.id),
      userUid: String(data.userUid),
      birdId: bId,
      name: String(data.name),
      description: (data.description as string | null) ?? null,
      targetPhase: String(data.targetPhase),
      defaultVolumePercent: Number(data.defaultVolumePercent),
      defaultTimerMinutes: Number(data.defaultTimerMinutes),
      gapSeconds: Number(data.gapSeconds),
      loopMode: String(data.loopMode),
      isActive: data.isActive !== false,
      createdAt: tsToIso(data.createdAt),
      updatedAt: tsToIso(data.updatedAt),
      bird: b ? { id: b.id, name: b.name, speciesName: b.speciesName } : null,
      items,
    };
  });

  if (birdId) {
    playlists = playlists.filter((p) => p.birdId === birdId || p.birdId === null);
  }
  playlists.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return playlists;
}

export async function createMasteringPlaylist(
  payload: MasteringPlaylistPayload
): Promise<MasteringPlaylist> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const id = nextNumericId();
  const storedItems = payload.trackItems.slice(0, 40).map((it, idx) => ({
    id: idx + 1,
    trackId: it.trackId,
    sortOrder: idx,
    repeatCount: it.repeatCount ?? 1,
    customNotes: cleanOptStr(it.customNotes),
  }));

  const docData = {
    id,
    userUid: user.uid,
    birdId: cleanOptNum(payload.birdId),
    name: payload.name.trim(),
    description: cleanOptStr(payload.description),
    targetPhase: payload.targetPhase,
    defaultVolumePercent: Math.max(5, Math.min(100, Number(payload.defaultVolumePercent))),
    defaultTimerMinutes: Math.max(1, Math.min(480, Number(payload.defaultTimerMinutes))),
    gapSeconds: Math.max(0, Math.min(120, Number(payload.gapSeconds))),
    loopMode: payload.loopMode,
    isActive: true,
    items: storedItems,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/mastering_playlists/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'mastering_playlists', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const all = await fetchMasteringPlaylists();
  return all.find((p) => p.id === id)!;
}

export async function updateMasteringPlaylist(
  playlistId: number,
  payload: Partial<MasteringPlaylistPayload> & { isActive?: boolean }
): Promise<MasteringPlaylist> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/mastering_playlists/${playlistId}`;
  const ref = doc(db, 'users', user.uid, 'mastering_playlists', String(playlistId));
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (payload.birdId !== undefined) updates.birdId = cleanOptNum(payload.birdId);
  if (payload.name !== undefined) updates.name = payload.name.trim();
  if (payload.description !== undefined) updates.description = cleanOptStr(payload.description);
  if (payload.targetPhase !== undefined) updates.targetPhase = payload.targetPhase;
  if (payload.defaultVolumePercent !== undefined) {
    updates.defaultVolumePercent = Math.max(5, Math.min(100, Number(payload.defaultVolumePercent)));
  }
  if (payload.defaultTimerMinutes !== undefined) {
    updates.defaultTimerMinutes = Math.max(1, Math.min(480, Number(payload.defaultTimerMinutes)));
  }
  if (payload.gapSeconds !== undefined) {
    updates.gapSeconds = Math.max(0, Math.min(120, Number(payload.gapSeconds)));
  }
  if (payload.loopMode !== undefined) updates.loopMode = payload.loopMode;
  if (payload.isActive !== undefined) updates.isActive = payload.isActive;
  if (payload.trackItems !== undefined) {
    updates.items = payload.trackItems.slice(0, 40).map((it, idx) => ({
      id: idx + 1,
      trackId: it.trackId,
      sortOrder: idx,
      repeatCount: it.repeatCount ?? 1,
      customNotes: cleanOptStr(it.customNotes),
    }));
  }

  try {
    await updateDoc(ref, updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
  const all = await fetchMasteringPlaylists();
  const found = all.find((p) => p.id === playlistId);
  if (!found) throw new Error('Playlist tidak ditemukan.');
  return found;
}

export async function deleteMasteringPlaylist(playlistId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/mastering_playlists/${playlistId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'mastering_playlists', String(playlistId)));
    return { deleted: true, id: playlistId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchMasteringSessions(params?: {
  birdId?: number;
  page?: number;
  pageSize?: number;
}): Promise<MasteringSessionsResponse> {
  const user = requireAuthUser();
  const [docs, birdsMap] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'mastering_sessions'),
    getUserBirdsMap(user.uid),
  ]);

  let sessions: MasteringSession[] = docs.map(({ data }) => {
    const bId = typeof data.birdId === 'number' ? data.birdId : null;
    const b = bId ? birdsMap.get(bId) : null;
    return {
      id: Number(data.id),
      userUid: String(data.userUid),
      birdId: bId,
      playlistId: typeof data.playlistId === 'number' ? data.playlistId : null,
      playlistName: String(data.playlistName),
      trackTitles: Array.isArray(data.trackTitles) ? data.trackTitles.map(String) : [],
      sessionDate: String(data.sessionDate),
      plannedMinutes: Number(data.plannedMinutes),
      actualDurationSeconds: Number(data.actualDurationSeconds),
      volumePercent: Number(data.volumePercent),
      birdResponse: String(data.birdResponse),
      notes: (data.notes as string | null) ?? null,
      createdAt: tsToIso(data.createdAt),
      bird: b ? { id: b.id, name: b.name, speciesName: b.speciesName } : null,
    };
  });

  if (params?.birdId) {
    sessions = sessions.filter((s) => s.birdId === params.birdId);
  }
  sessions.sort((a, b) =>
    `${b.sessionDate}:${b.createdAt}`.localeCompare(`${a.sessionDate}:${a.createdAt}`)
  );

  const totalMinutes = Math.round(
    sessions.reduce((acc, s) => acc + s.actualDurationSeconds, 0) / 60
  );
  const positiveResponseCount = sessions.filter(
    (s) => s.birdResponse !== 'Kurang Fokus'
  ).length;

  const page = Math.max(1, params?.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, params?.pageSize ?? 20));
  const start = (page - 1) * pageSize;

  return {
    items: sessions.slice(start, start + pageSize),
    total: sessions.length,
    page,
    pageSize,
    summary: {
      totalSessions: sessions.length,
      totalMinutes,
      positiveResponseCount,
    },
  };
}

export async function createMasteringSession(payload: {
  birdId?: number | null;
  playlistId?: number | null;
  playlistName: string;
  trackTitles: string[];
  sessionDate: string;
  plannedMinutes: number;
  actualDurationSeconds: number;
  volumePercent: number;
  birdResponse: BirdMasteringResponse;
  notes?: string | null;
}): Promise<MasteringSession> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const birdsMap = await getUserBirdsMap(user.uid);
  const bird = payload.birdId ? birdsMap.get(payload.birdId) : null;

  const id = nextNumericId();
  const docData = {
    id,
    userUid: user.uid,
    birdId: cleanOptNum(payload.birdId),
    playlistId: cleanOptNum(payload.playlistId),
    playlistName: payload.playlistName.trim().slice(0, 120),
    trackTitles: (payload.trackTitles ?? []).slice(0, 40),
    sessionDate: payload.sessionDate,
    plannedMinutes: Math.max(1, Math.min(480, Math.round(payload.plannedMinutes))),
    actualDurationSeconds: Math.max(
      1,
      Math.min(28800, Math.round(payload.actualDurationSeconds))
    ),
    volumePercent: Math.max(5, Math.min(100, Math.round(payload.volumePercent))),
    birdResponse: payload.birdResponse,
    notes: cleanOptStr(payload.notes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/mastering_sessions/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'mastering_sessions', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    id,
    userUid: user.uid,
    birdId: docData.birdId,
    playlistId: docData.playlistId,
    playlistName: docData.playlistName,
    trackTitles: docData.trackTitles,
    sessionDate: docData.sessionDate,
    plannedMinutes: docData.plannedMinutes,
    actualDurationSeconds: docData.actualDurationSeconds,
    volumePercent: docData.volumePercent,
    birdResponse: docData.birdResponse,
    notes: docData.notes,
    createdAt: new Date().toISOString(),
    bird: bird ? { id: bird.id, name: bird.name, speciesName: bird.speciesName } : null,
  };
}

export async function deleteMasteringSession(sessionId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/mastering_sessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'mastering_sessions', String(sessionId)));
    return { deleted: true, id: sessionId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- Phase 7: Competitions & Notifications ----------------

export interface CompetitionMutationPayload {
  birdId: number;
  eventName: string;
  organizer?: string | null;
  location?: string | null;
  eventDate: string;
  eventTime?: string | null;
  classCategory: string;
  ticketPrice?: number | null;
  gantanganNumber?: string | null;
  status?: CompetitionStatus;
  placement?: string | null;
  scoreNotes?: string | null;
  preCompNotes?: string | null;
  prepChecklist?: CompetitionPrepTask[];
}

export interface CompetitionLogMutationPayload {
  birdId: number;
  competitionId?: number | null;
  logDate: string;
  eventName: string;
  classCategory: string;
  gantanganNumber?: string | null;
  placement?: string | null;
  staminaScore: number;
  mentalScore: number;
  vocalOutputScore: number;
  fieldBehavior: CompetitionFieldBehavior;
  weatherCondition?: string | null;
  efSettingUsed?: string | null;
  evaluationNotes?: string | null;
}

function buildDefaultPrepChecklist(params: {
  birdName: string;
  speciesCategory?: string;
}): CompetitionPrepTask[] {
  const isFighter =
    params.speciesCategory === 'Petarung' || params.speciesCategory === 'Kicau Petarung';
  return [
    {
      id: 'h-7-evaluasi',
      dayOffset: -7,
      label: `Evaluasi kondisi fisik & kotoran ${params.birdName}, kurangi pemasteran suara keras`,
      category: 'Observasi',
      done: false,
    },
    {
      id: 'h-5-kandang',
      dayOffset: -5,
      label: 'Bersihkan sangkar lomba, tenggeran, serta cek kelayakan kerodong dan cepuk',
      category: 'Kebersihan',
      done: false,
    },
    {
      id: 'h-3-setting',
      dayOffset: -3,
      label: isFighter
        ? 'Mulai pengasingan / full kerodong agar emosi & birahi terkumpul stabil'
        : 'Stabilkan pola jemur dan mandi pagi agar performa suara konsisten',
      category: 'Settingan',
      done: false,
    },
    {
      id: 'h-2-ef',
      dayOffset: -2,
      label: 'Sesuaikan porsi Extra Fooding (jangkrik/kroto/ulat) sesuai karakter settingan',
      category: 'Pakan',
      done: false,
    },
    {
      id: 'h-1-istirahat',
      dayOffset: -1,
      label: 'Mandikan sore secukupnya, full kerodong lebih awal agar istirahat maksimal',
      category: 'Istirahat',
      done: false,
    },
    {
      id: 'h-0-lapangan',
      dayOffset: 0,
      label: 'Siapkan air minum bersih, EF lapangan, vitamin ringan, dan cek jadwal naik gantangan',
      category: 'Hari-H',
      done: false,
    },
  ];
}

function mapCompetitionDoc(
  data: DocumentData,
  bird?: { id: number; name: string; speciesName: string; speciesCategory: string }
): BirdCompetition {
  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    birdId: Number(data.birdId),
    birdName: bird?.name ?? 'Burung',
    speciesName: bird?.speciesName ?? 'Burung Kicau',
    speciesCategory: bird?.speciesCategory ?? 'Petarung',
    eventName: String(data.eventName),
    organizer: (data.organizer as string | null) ?? null,
    location: (data.location as string | null) ?? null,
    eventDate: String(data.eventDate),
    eventTime: (data.eventTime as string | null) ?? null,
    classCategory: String(data.classCategory),
    ticketPrice: typeof data.ticketPrice === 'number' ? data.ticketPrice : null,
    gantanganNumber: (data.gantanganNumber as string | null) ?? null,
    status: String(data.status || 'Terjadwal'),
    placement: (data.placement as string | null) ?? null,
    scoreNotes: (data.scoreNotes as string | null) ?? null,
    preCompNotes: (data.preCompNotes as string | null) ?? null,
    prepChecklist: Array.isArray(data.prepChecklist) ? data.prepChecklist : [],
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapCompetitionLogDoc(
  data: DocumentData,
  bird?: { id: number; name: string; speciesName: string }
): CompetitionLog {
  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    birdId: Number(data.birdId),
    birdName: bird?.name ?? 'Burung',
    speciesName: bird?.speciesName ?? 'Burung Kicau',
    competitionId: typeof data.competitionId === 'number' ? data.competitionId : null,
    logDate: String(data.logDate),
    eventName: String(data.eventName),
    classCategory: String(data.classCategory),
    gantanganNumber: (data.gantanganNumber as string | null) ?? null,
    placement: (data.placement as string | null) ?? null,
    staminaScore: Number(data.staminaScore ?? 4),
    mentalScore: Number(data.mentalScore ?? 4),
    vocalOutputScore: Number(data.vocalOutputScore ?? 4),
    fieldBehavior: String(data.fieldBehavior || 'Stabil Konstan'),
    weatherCondition: (data.weatherCondition as string | null) ?? null,
    efSettingUsed: (data.efSettingUsed as string | null) ?? null,
    evaluationNotes: (data.evaluationNotes as string | null) ?? null,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export async function fetchCompetitions(params?: {
  birdId?: number;
  status?: string;
}): Promise<BirdCompetition[]> {
  const user = requireAuthUser();
  const [docs, birdsMap] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'competitions'),
    getUserBirdsMap(user.uid),
  ]);

  let items = docs.map(({ data }) => {
    const b = birdsMap.get(Number(data.birdId));
    return mapCompetitionDoc(
      data,
      b
        ? {
            id: b.id,
            name: b.name,
            speciesName: b.speciesName,
            speciesCategory: b.speciesCategory,
          }
        : undefined
    );
  });

  if (params?.birdId) items = items.filter((c) => c.birdId === params.birdId);
  if (params?.status && params.status !== 'Semua') {
    items = items.filter((c) => c.status === params.status);
  }
  items.sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  return items;
}

export async function fetchCompetitionLogs(params?: {
  birdId?: number;
  dateFrom?: string;
  dateTo?: string;
}): Promise<CompetitionLog[]> {
  const user = requireAuthUser();
  const [docs, birdsMap] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'competition_logs'),
    getUserBirdsMap(user.uid),
  ]);

  let items = docs.map(({ data }) => {
    const b = birdsMap.get(Number(data.birdId));
    return mapCompetitionLogDoc(
      data,
      b ? { id: b.id, name: b.name, speciesName: b.speciesName } : undefined
    );
  });

  if (params?.birdId) items = items.filter((l) => l.birdId === params.birdId);
  if (params?.dateFrom) items = items.filter((l) => l.logDate >= params.dateFrom!);
  if (params?.dateTo) items = items.filter((l) => l.logDate <= params.dateTo!);
  items.sort((a, b) => b.logDate.localeCompare(a.logDate));
  return items;
}

export async function fetchCompetitionSummary(
  birdId?: number
): Promise<CompetitionSummaryResponse> {
  const todayDate = getLocalYmd();
  const [comps, logs] = await Promise.all([
    fetchCompetitions({ birdId }),
    fetchCompetitionLogs({ birdId }),
  ]);

  const upcomingCompetitions = comps.filter(
    (c) =>
      c.eventDate >= todayDate &&
      (c.status === 'Terjadwal' || c.status === 'Persiapan')
  );

  const podiumCount = logs.filter((l) => {
    const p = (l.placement || '').toLowerCase();
    return (
      p.includes('juara') ||
      p.includes('koncer') ||
      p.includes('1') ||
      p.includes('2') ||
      p.includes('3') ||
      p.includes('podium')
    );
  }).length;

  const avg = (arr: number[]) =>
    arr.length > 0
      ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10
      : null;

  return {
    upcomingCount: upcomingCompetitions.length,
    totalScheduled: comps.length,
    totalGantanganLogs: logs.length,
    podiumCount,
    averages: {
      stamina: avg(logs.map((l) => l.staminaScore)),
      mental: avg(logs.map((l) => l.mentalScore)),
      vocal: avg(logs.map((l) => l.vocalOutputScore)),
    },
    recentLogs: logs.slice(0, 6),
    upcomingCompetitions: upcomingCompetitions.slice(0, 6),
  };
}

export async function createCompetition(
  payload: CompetitionMutationPayload
): Promise<BirdCompetition> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const birdsMap = await getUserBirdsMap(user.uid);
  const bird = birdsMap.get(payload.birdId);
  if (!bird) {
    throw new Error('Burung tidak ditemukan atau bukan milik Anda.');
  }

  const id = nextNumericId();
  const checklist =
    payload.prepChecklist && payload.prepChecklist.length > 0
      ? payload.prepChecklist.slice(0, 30)
      : buildDefaultPrepChecklist({
          birdName: bird.name,
          speciesCategory: bird.speciesCategory,
        });

  const docData = {
    id,
    userUid: user.uid,
    birdId: payload.birdId,
    eventName: payload.eventName.trim(),
    organizer: cleanOptStr(payload.organizer),
    location: cleanOptStr(payload.location),
    eventDate: payload.eventDate,
    eventTime: cleanOptStr(payload.eventTime),
    classCategory: payload.classCategory.trim(),
    ticketPrice: cleanOptNum(payload.ticketPrice),
    gantanganNumber: cleanOptStr(payload.gantanganNumber),
    status: payload.status || 'Terjadwal',
    placement: cleanOptStr(payload.placement),
    scoreNotes: cleanOptStr(payload.scoreNotes),
    preCompNotes: cleanOptStr(payload.preCompNotes),
    prepChecklist: checklist,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/competitions/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'competitions', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return mapCompetitionDoc(
    { ...docData, createdAt: nowIso, updatedAt: nowIso },
    {
      id: bird.id,
      name: bird.name,
      speciesName: bird.speciesName,
      speciesCategory: bird.speciesCategory,
    }
  );
}

export async function updateCompetition(
  competitionId: number,
  payload: Partial<CompetitionMutationPayload>
): Promise<BirdCompetition> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/competitions/${competitionId}`;
  const ref = doc(db, 'users', user.uid, 'competitions', String(competitionId));
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Agenda lomba tidak ditemukan atau bukan milik Anda.');
  }
  const existing = snap.data();
  const admin = await isCallerAdmin(user.uid, user.email);

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (existing.status === 'Selesai' && !admin) {
    if (payload.placement !== undefined) updates.placement = cleanOptStr(payload.placement);
    if (payload.scoreNotes !== undefined) updates.scoreNotes = cleanOptStr(payload.scoreNotes);
  } else {
    if (payload.birdId !== undefined) updates.birdId = payload.birdId;
    if (payload.eventName !== undefined) updates.eventName = payload.eventName.trim();
    if (payload.organizer !== undefined) updates.organizer = cleanOptStr(payload.organizer);
    if (payload.location !== undefined) updates.location = cleanOptStr(payload.location);
    if (payload.eventDate !== undefined) updates.eventDate = payload.eventDate;
    if (payload.eventTime !== undefined) updates.eventTime = cleanOptStr(payload.eventTime);
    if (payload.classCategory !== undefined) {
      updates.classCategory = payload.classCategory.trim();
    }
    if (payload.ticketPrice !== undefined) updates.ticketPrice = cleanOptNum(payload.ticketPrice);
    if (payload.gantanganNumber !== undefined) {
      updates.gantanganNumber = cleanOptStr(payload.gantanganNumber);
    }
    if (payload.status !== undefined) updates.status = payload.status;
    if (payload.placement !== undefined) updates.placement = cleanOptStr(payload.placement);
    if (payload.scoreNotes !== undefined) updates.scoreNotes = cleanOptStr(payload.scoreNotes);
    if (payload.preCompNotes !== undefined) updates.preCompNotes = cleanOptStr(payload.preCompNotes);
    if (payload.prepChecklist !== undefined) {
      updates.prepChecklist = payload.prepChecklist.slice(0, 30);
    }
  }

  try {
    await updateDoc(ref, updates);
    const updatedSnap = await getDoc(ref);
    const birdsMap = await getUserBirdsMap(user.uid);
    const data = updatedSnap.data()!;
    const b = birdsMap.get(Number(data.birdId));
    return mapCompetitionDoc(
      data,
      b
        ? {
            id: b.id,
            name: b.name,
            speciesName: b.speciesName,
            speciesCategory: b.speciesCategory,
          }
        : undefined
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCompetition(competitionId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/competitions/${competitionId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'competitions', String(competitionId)));
    return { deleted: true, id: competitionId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCompetitionLog(
  payload: CompetitionLogMutationPayload
): Promise<CompetitionLog> {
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
    competitionId: cleanOptNum(payload.competitionId),
    logDate: payload.logDate,
    eventName: payload.eventName.trim(),
    classCategory: payload.classCategory.trim(),
    gantanganNumber: cleanOptStr(payload.gantanganNumber),
    placement: cleanOptStr(payload.placement),
    staminaScore: Math.max(1, Math.min(5, Number(payload.staminaScore))),
    mentalScore: Math.max(1, Math.min(5, Number(payload.mentalScore))),
    vocalOutputScore: Math.max(1, Math.min(5, Number(payload.vocalOutputScore))),
    fieldBehavior: payload.fieldBehavior,
    weatherCondition: cleanOptStr(payload.weatherCondition),
    efSettingUsed: cleanOptStr(payload.efSettingUsed),
    evaluationNotes: cleanOptStr(payload.evaluationNotes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/competition_logs/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'competition_logs', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return mapCompetitionLogDoc(
    { ...docData, createdAt: nowIso, updatedAt: nowIso },
    { id: bird.id, name: bird.name, speciesName: bird.speciesName }
  );
}

export async function updateCompetitionLog(
  logId: number,
  payload: Partial<CompetitionLogMutationPayload>
): Promise<CompetitionLog> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/competition_logs/${logId}`;
  const ref = doc(db, 'users', user.uid, 'competition_logs', String(logId));
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (payload.birdId !== undefined) updates.birdId = payload.birdId;
  if (payload.competitionId !== undefined) {
    updates.competitionId = cleanOptNum(payload.competitionId);
  }
  if (payload.logDate !== undefined) updates.logDate = payload.logDate;
  if (payload.eventName !== undefined) updates.eventName = payload.eventName.trim();
  if (payload.classCategory !== undefined) updates.classCategory = payload.classCategory.trim();
  if (payload.gantanganNumber !== undefined) {
    updates.gantanganNumber = cleanOptStr(payload.gantanganNumber);
  }
  if (payload.placement !== undefined) updates.placement = cleanOptStr(payload.placement);
  if (payload.staminaScore !== undefined) updates.staminaScore = payload.staminaScore;
  if (payload.mentalScore !== undefined) updates.mentalScore = payload.mentalScore;
  if (payload.vocalOutputScore !== undefined) updates.vocalOutputScore = payload.vocalOutputScore;
  if (payload.fieldBehavior !== undefined) updates.fieldBehavior = payload.fieldBehavior;
  if (payload.weatherCondition !== undefined) {
    updates.weatherCondition = cleanOptStr(payload.weatherCondition);
  }
  if (payload.efSettingUsed !== undefined) updates.efSettingUsed = cleanOptStr(payload.efSettingUsed);
  if (payload.evaluationNotes !== undefined) {
    updates.evaluationNotes = cleanOptStr(payload.evaluationNotes);
  }

  try {
    await updateDoc(ref, updates);
    const updatedSnap = await getDoc(ref);
    const data = updatedSnap.data()!;
    const birdsMap = await getUserBirdsMap(user.uid);
    const b = birdsMap.get(Number(data.birdId));
    return mapCompetitionLogDoc(
      data,
      b ? { id: b.id, name: b.name, speciesName: b.speciesName } : undefined
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCompetitionLog(logId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/competition_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'competition_logs', String(logId)));
    return { deleted: true, id: logId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- Notifications ----------------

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

async function getOrCreateNotificationPrefsDoc(uid: string): Promise<NotificationPreference> {
  const path = `users/${uid}/preferences/notifications`;
  const ref = doc(db, 'users', uid, 'preferences', 'notifications');
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const d = snap.data();
    return {
      id: Number(d.id),
      userUid: String(d.userUid),
      enableCareReminders: d.enableCareReminders !== false,
      enableWeatherAlerts: d.enableWeatherAlerts !== false,
      enableCompetitionReminders: d.enableCompetitionReminders !== false,
      enableHealthAlerts: d.enableHealthAlerts !== false,
      browserPushEnabled: Boolean(d.browserPushEnabled),
      quietHoursStart: String(d.quietHoursStart || '21:00'),
      quietHoursEnd: String(d.quietHoursEnd || '05:00'),
      updatedAt: tsToIso(d.updatedAt),
    };
  }

  const newId = nextNumericId();
  const docData = {
    id: newId,
    userUid: uid,
    enableCareReminders: true,
    enableWeatherAlerts: true,
    enableCompetitionReminders: true,
    enableHealthAlerts: true,
    browserPushEnabled: false,
    quietHoursStart: '21:00',
    quietHoursEnd: '05:00',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    id: newId,
    userUid: uid,
    enableCareReminders: true,
    enableWeatherAlerts: true,
    enableCompetitionReminders: true,
    enableHealthAlerts: true,
    browserPushEnabled: false,
    quietHoursStart: '21:00',
    quietHoursEnd: '05:00',
    updatedAt: new Date().toISOString(),
  };
}

function mapNotificationDoc(data: DocumentData): AppNotification {
  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    dedupeKey: (data.dedupeKey as string | null) ?? null,
    category: String(data.category),
    severity: String(data.severity),
    title: String(data.title),
    message: String(data.message),
    actionUrl: (data.actionUrl as string | null) ?? null,
    relatedBirdId: typeof data.relatedBirdId === 'number' ? data.relatedBirdId : null,
    isRead: Boolean(data.isRead),
    readAt: data.readAt ? tsToIso(data.readAt) : null,
    createdAt: tsToIso(data.createdAt),
  };
}

export async function fetchNotifications(unreadOnly = false): Promise<NotificationsResponse> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const todayDate = getLocalYmd();
  const currentTime = getLocalHHMM();

  const [preferences, existingDocs, birdsMap] = await Promise.all([
    getOrCreateNotificationPrefsDoc(user.uid),
    listUserSubcollectionDocs(user.uid, 'notifications'),
    getUserBirdsMap(user.uid),
  ]);

  const existingKeys = new Set<string>(
    existingDocs
      .map(({ data }) => data.dedupeKey as string | null)
      .filter((k): k is string => Boolean(k))
  );

  const candidates: Array<{
    dedupeKey: string;
    category: string;
    severity: 'info' | 'warning' | 'urgent';
    title: string;
    message: string;
    actionUrl: string;
    relatedBirdId: number | null;
  }> = [];

  if (preferences.enableCareReminders) {
    try {
      const daily = await fetchDailyChecklist({ date: todayDate });
      if (daily.summary.missed > 0) {
        candidates.push({
          dedupeKey: `care:missed:${todayDate}:${daily.summary.missed}`,
          category: 'Rawatan',
          severity: 'warning',
          title: `${daily.summary.missed} jadwal rawatan terlewat hari ini`,
          message: `Terdapat ${daily.summary.missed} aktivitas rawatan harian yang melewati jam rekomendasi (waktu saat ini ${currentTime}).`,
          actionUrl: '/perawatan',
          relatedBirdId: null,
        });
      } else if (daily.summary.pending > 0) {
        candidates.push({
          dedupeKey: `care:pending:${todayDate}`,
          category: 'Rawatan',
          severity: 'info',
          title: `${daily.summary.pending} aktivitas rawatan menanti hari ini`,
          message: 'Lanjutkan rutinitas harian agar koleksi burung tetap stabil dan terpantau.',
          actionUrl: '/perawatan',
          relatedBirdId: null,
        });
      }
    } catch {
      // Skip non-fatal
    }
  }

  if (preferences.enableCompetitionReminders) {
    try {
      const horizonDate = addDaysYmd(todayDate, 3);
      const comps = await fetchCompetitions();
      for (const c of comps) {
        if (
          (c.status === 'Terjadwal' || c.status === 'Persiapan') &&
          c.eventDate >= todayDate &&
          c.eventDate <= horizonDate
        ) {
          const diff = diffDaysYmd(todayDate, c.eventDate);
          const hLabel = diff === 0 ? 'Hari-H' : `H-${diff}`;
          const pendingTasks = (c.prepChecklist || []).filter((t) => !t.done).length;
          candidates.push({
            dedupeKey: `comp:${c.id}:${todayDate}`,
            category: 'Lomba',
            severity: diff <= 1 ? 'urgent' : 'warning',
            title: `${hLabel} Lomba: ${c.birdName} — ${c.eventName}`,
            message:
              pendingTasks > 0
                ? `Kelas ${c.classCategory} (${c.eventDate}). Masih ada ${pendingTasks} item checklist persiapan yang belum dicentang.`
                : `Kelas ${c.classCategory} (${c.eventDate}). Semua checklist persiapan lomba sudah siap!`,
            actionUrl: '/lomba',
            relatedBirdId: c.birdId,
          });
        }
      }
    } catch {
      // Skip non-fatal
    }
  }

  if (preferences.enableHealthAlerts && birdsMap.size > 0) {
    try {
      const [healthDocs, moultDocs] = await Promise.all([
        listUserSubcollectionDocs(user.uid, 'health_logs'),
        listUserSubcollectionDocs(user.uid, 'moulting_cycles'),
      ]);

      const sortedHealth = healthDocs
        .map(({ data }) => data)
        .sort((a, b) => String(b.recordedDate).localeCompare(String(a.recordedDate)));

      const latestByBird = new Map<number, DocumentData>();
      for (const hl of sortedHealth) {
        const bId = Number(hl.birdId);
        if (!latestByBird.has(bId)) latestByBird.set(bId, hl);
      }

      for (const b of birdsMap.values()) {
        if (b.ownershipStatus === 'Terjual' || b.ownershipStatus === 'Almarhum') continue;
        const latest = latestByBird.get(b.id);
        if (
          latest &&
          (latest.overallStatus === 'Sakit' || latest.overallStatus === 'Kurang Fit')
        ) {
          candidates.push({
            dedupeKey: `health:${b.id}:${latest.id}:${todayDate}`,
            category: 'Kesehatan',
            severity: latest.overallStatus === 'Sakit' ? 'urgent' : 'warning',
            title: `Pantauan Kesehatan ${b.name}: ${latest.overallStatus}`,
            message: `Catatan terakhir (${latest.recordedDate}) menunjukkan kondisi ${latest.overallStatus}. Pastikan istirahat cukup dan evaluasi kotoran/nafsu makan hari ini.`,
            actionUrl: `/burung-saya/${b.id}`,
            relatedBirdId: b.id,
          });
        }
      }

      for (const { data: m } of moultDocs) {
        if (m.isActive === false) continue;
        const b = birdsMap.get(Number(m.birdId));
        if (!b) continue;
        if (Number(m.wingTailProgressPercent) >= 80 && m.phase !== 'Selesai / Tuntas') {
          candidates.push({
            dedupeKey: `moult:progress:${m.id}:${todayDate}`,
            category: 'Kesehatan',
            severity: 'info',
            title: `Mabung ${b.name} memasuki fase akhir (${m.wingTailProgressPercent}%)`,
            message: `Siklus "${m.cycleName}" hampir tuntas. Siapkan transisi penjemuran bertahap dan pemasteran pengunci.`,
            actionUrl: '/kesehatan',
            relatedBirdId: b.id,
          });
        }
      }
    } catch {
      // Skip
    }
  }

  if (preferences.enableWeatherAlerts && birdsMap.size > 0) {
    try {
      const intel = await fetchWeatherIntelligence();
      if (intel.summary.warningCount > 0) {
        candidates.push({
          dedupeKey: `weather:warning:${todayDate}:${intel.location.city}`,
          category: 'Cuaca',
          severity: 'urgent',
          title: `Peringatan Cuaca ${intel.location.city} untuk ${intel.summary.warningCount} Burung`,
          message: `Kondisi cuaca saat ini (${intel.current.weatherLabel}, ${Math.round(intel.current.temperatureC)}°C) berisiko bagi penjemuran/mandi. Cek penyesuaian jadwal otomatis.`,
          actionUrl: '/cuaca',
          relatedBirdId: null,
        });
      } else if (intel.summary.cautionCount > 0) {
        candidates.push({
          dedupeKey: `weather:caution:${todayDate}:${intel.location.city}`,
          category: 'Cuaca',
          severity: 'warning',
          title: `Penyesuaian Cuaca ${intel.location.city} (${intel.current.weatherLabel})`,
          message: `Terdapat ${intel.summary.cautionCount} burung dengan saran penyesuaian rawatan cuaca hari ini.`,
          actionUrl: '/cuaca',
          relatedBirdId: null,
        });
      }
    } catch {
      // Skip offline/network failure
    }
  }

  for (const cand of candidates) {
    if (existingKeys.has(cand.dedupeKey)) continue;
    const id = nextNumericId();
    const docData = {
      id,
      userUid: user.uid,
      dedupeKey: cand.dedupeKey,
      category: cand.category,
      severity: cand.severity,
      title: cand.title.slice(0, 180),
      message: cand.message.slice(0, 600),
      actionUrl: cand.actionUrl,
      relatedBirdId: cand.relatedBirdId,
      isRead: false,
      readAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', user.uid, 'notifications', String(id)), docData);
      existingKeys.add(cand.dedupeKey);
    } catch {
      // Best-effort insert
    }
  }

  const freshDocs = await listUserSubcollectionDocs(user.uid, 'notifications');
  const all = freshDocs
    .map(({ data }) => mapNotificationDoc(data))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadCount = all.filter((n) => !n.isRead).length;
  return {
    items: unreadOnly ? all.filter((n) => !n.isRead) : all,
    unreadCount,
    preferences,
  };
}

export async function markNotificationAsRead(notificationId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/notifications/${notificationId}`;
  const ref = doc(db, 'users', user.uid, 'notifications', String(notificationId));
  try {
    await updateDoc(ref, {
      isRead: true,
      readAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    return { notification: snap.exists() ? mapNotificationDoc(snap.data()!) : null };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsAsRead() {
  const user = requireAuthUser();
  const docs = await listUserSubcollectionDocs(user.uid, 'notifications');
  let updatedCount = 0;
  for (const { docId, data } of docs) {
    if (!data.isRead) {
      await updateDoc(doc(db, 'users', user.uid, 'notifications', docId), {
        isRead: true,
        readAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      updatedCount++;
    }
  }
  return { updatedCount };
}

export async function deleteAppNotification(notificationId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'notifications', String(notificationId)));
    return { deleted: true, id: notificationId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearReadAppNotifications() {
  const user = requireAuthUser();
  const docs = await listUserSubcollectionDocs(user.uid, 'notifications');
  let deletedCount = 0;
  for (const { docId, data } of docs) {
    if (data.isRead) {
      await deleteDoc(doc(db, 'users', user.uid, 'notifications', docId));
      deletedCount++;
    }
  }
  return { deletedCount };
}

export async function updateNotificationPreferences(
  payload: Partial<{
    enableCareReminders: boolean;
    enableWeatherAlerts: boolean;
    enableCompetitionReminders: boolean;
    enableHealthAlerts: boolean;
    browserPushEnabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
  }>
): Promise<NotificationPreference> {
  const user = requireAuthUser();
  await getOrCreateNotificationPrefsDoc(user.uid);
  const path = `users/${user.uid}/preferences/notifications`;
  const ref = doc(db, 'users', user.uid, 'preferences', 'notifications');
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (payload.enableCareReminders !== undefined) {
    updates.enableCareReminders = payload.enableCareReminders;
  }
  if (payload.enableWeatherAlerts !== undefined) {
    updates.enableWeatherAlerts = payload.enableWeatherAlerts;
  }
  if (payload.enableCompetitionReminders !== undefined) {
    updates.enableCompetitionReminders = payload.enableCompetitionReminders;
  }
  if (payload.enableHealthAlerts !== undefined) {
    updates.enableHealthAlerts = payload.enableHealthAlerts;
  }
  if (payload.browserPushEnabled !== undefined) {
    updates.browserPushEnabled = payload.browserPushEnabled;
  }
  if (payload.quietHoursStart !== undefined) updates.quietHoursStart = payload.quietHoursStart;
  if (payload.quietHoursEnd !== undefined) updates.quietHoursEnd = payload.quietHoursEnd;

  try {
    await updateDoc(ref, updates);
    return getOrCreateNotificationPrefsDoc(user.uid);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------- Phase 8: AI Bird Assistant & Admin CMS ----------------

async function buildClientAiContext(uid: string, birdId?: number | null): Promise<{
  birdName: string | null;
  contextSnapshot: Record<string, unknown>;
  promptContextText: string;
}> {
  const [profile, birdsDocs, speciesList] = await Promise.all([
    ensureCurrentUserProfile(),
    listUserSubcollectionDocs(uid, 'birds'),
    getAllSpeciesCatalog(true),
  ]);
  const speciesMap = new Map(speciesList.map((s) => [s.id, s]));
  const city = profile.city || 'Jakarta';

  let weatherSummary: string | null = null;
  try {
    const forecast = await fetchPublicWeatherForecast({
      city,
      lat: profile.latitude ?? undefined,
      lng: profile.longitude ?? undefined,
    });
    weatherSummary = `${forecast.location.city}: ${forecast.current.weatherLabel}, suhu ${Math.round(forecast.current.temperatureC)}°C, kelembapan ${forecast.current.humidityPercent}%, angin ${Math.round(forecast.current.windSpeedKmh)} km/jam, UV ${forecast.current.uvIndex}`;
  } catch {
    weatherSummary = null;
  }

  if (!birdId) {
    const lines =
      birdsDocs.length > 0
        ? birdsDocs
            .slice(0, 12)
            .map(({ data }) => {
              const sp = speciesMap.get(Number(data.speciesId));
              return `- ${data.name} (${sp?.commonName || 'Burung Kicau'}, kondisi: ${data.conditionStatus})`;
            })
            .join('\n')
        : 'Pengguna belum mendaftarkan burung di koleksi.';

    return {
      birdName: null,
      contextSnapshot: {
        userCity: city,
        weatherSummary,
        birdCount: birdsDocs.length,
      },
      promptContextText: [
        `KONTEKS KOLEKSI PENGGUNA (Kota: ${city}):`,
        weatherSummary ? `Cuaca Terkini: ${weatherSummary}` : 'Cuaca Terkini: tidak tersedia',
        `Daftar Burung Pengguna:\n${lines}`,
      ].join('\n\n'),
    };
  }

  const foundBird = birdsDocs.find(({ data }) => Number(data.id) === birdId)?.data;
  if (!foundBird) {
    throw new Error('Burung terpilih tidak ditemukan atau bukan milik Anda.');
  }
  const sp = speciesMap.get(Number(foundBird.speciesId)) ?? speciesList[0];

  const [cpSnap, healthDocs, moultDocs, careDocs, compDocs, compLogDocs] =
    await Promise.all([
      getDoc(doc(db, 'users', uid, 'bird_care_profiles', String(birdId))),
      listUserSubcollectionDocs(uid, 'health_logs'),
      listUserSubcollectionDocs(uid, 'moulting_cycles'),
      listUserSubcollectionDocs(uid, 'care_logs'),
      listUserSubcollectionDocs(uid, 'competitions'),
      listUserSubcollectionDocs(uid, 'competition_logs'),
    ]);

  const cp = cpSnap.exists() ? cpSnap.data() : null;
  const birdHealth = healthDocs
    .map(({ data }) => data)
    .filter((h) => Number(h.birdId) === birdId)
    .sort((a, b) => String(b.recordedDate).localeCompare(String(a.recordedDate)))
    .slice(0, 3);
  const activeMoult = moultDocs
    .map(({ data }) => data)
    .find((m) => Number(m.birdId) === birdId && m.isActive !== false);
  const recentCare = careDocs
    .map(({ data }) => data)
    .filter((c) => Number(c.birdId) === birdId)
    .sort((a, b) => String(b.activityDate).localeCompare(String(a.activityDate)))
    .slice(0, 5);
  const comps = compDocs
    .map(({ data }) => data)
    .filter((c) => Number(c.birdId) === birdId)
    .sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate)))
    .slice(0, 3);
  const compLogs = compLogDocs
    .map(({ data }) => data)
    .filter((cl) => Number(cl.birdId) === birdId)
    .sort((a, b) => String(b.logDate).localeCompare(String(a.logDate)))
    .slice(0, 3);

  const promptContextText = [
    `PROFIL BURUNG TERPILIH:
- Nama: ${foundBird.name} | Spesies: ${sp?.commonName || '-'} (${sp?.scientificName || '-'}, ${sp?.category || '-'})
- Kelamin: ${foundBird.gender} | Usia: ${foundBird.ageMonths ?? 'tidak diketahui'} bulan | Kondisi: ${foundBird.conditionStatus} | Karakter: ${foundBird.temperament}
- Karakter Suara: ${foundBird.voiceCharacter || '-'} | Kelebihan: ${foundBird.strengths || '-'} | Kelemahan: ${foundBird.weaknesses || '-'}
- Siap Lomba: ${foundBird.isCompetitionReady ? 'Ya' : 'Belum'}`,
    sp
      ? `PANDUAN GLOBAL SPESIES (${sp.commonName}):
- Karakteristik: ${sp.characteristics}
- Rawatan: ${sp.careGuide}
- Pakan: ${sp.feedingGuide}
- Jemur Default: ${sp.recommendedSunMinutes} menit (${sp.sunbathingGuide})
- Mandi Default: ${sp.recommendedBathFrequency} (${sp.bathingGuide})
- Lomba: ${sp.competitionGuide}`
      : '',
    `KONFIGURASI PERAWATAN INDIVIDU BURUNG:
${
  cp
    ? `- Pakan: ${cp.feedType || '-'} (${cp.feedFrequency || '-'}) | EF: ${cp.extraFoodSchedule || '-'}
- Mandi: ${cp.bathingPattern || '-'} (${cp.bathingPreferredTime || '-'})
- Jemur: ${cp.sunbathingMinutes ?? foundBird.sunbathingMinutes ?? '-'} menit (${cp.sunbathingWindow || '-'})
- Istirahat: ${cp.restStartTime || '-'} - ${cp.restEndTime || '-'}
- Pemasteran: ${cp.masteringHabit || '-'}
- Sensitivitas Cuaca: ${cp.weatherSensitivity || 'Normal'}
- Catatan Perawatan: ${cp.careNotes || '-'}`
    : 'Belum ada konfigurasi perawatan individu tersimpan (menggunakan panduan spesies).'
}`,
    `KONDISI KESEHATAN & MABUNG TERKINI:
${
  birdHealth.length > 0
    ? birdHealth
        .map(
          (h) =>
            `- [${h.recordedDate}] Status: ${h.overallStatus}, Nafsu makan: ${h.appetiteLevel}/5, Energi: ${h.activityEnergy}/5, Vokal: ${h.vocalQuality}/5, Kotoran: ${h.droppingsCondition}, Napas: ${h.breathingCondition}, Bulu: ${h.featherCondition}, Gejala: ${Array.isArray(h.symptoms) ? h.symptoms.join(', ') : '-'}, Catatan: ${h.notes || '-'}`
        )
        .join('\n')
    : '- Belum ada catatan pemeriksaan kesehatan.'
}
- Siklus Mabung Aktif: ${
      activeMoult
        ? `${activeMoult.cycleName} — Fase: ${activeMoult.phase}, Rontok: ${activeMoult.featherDropIntensity}, Progres Sayap/Ekor: ${activeMoult.wingTailProgressPercent}%`
        : 'Tidak sedang mabung aktif.'
    }`,
    `LOG PERAWATAN TERAKHIR:
${
  recentCare.length > 0
    ? recentCare
        .map((l) => `- [${l.activityDate}] ${l.activityName} (${l.category}) -> ${l.status}`)
        .join('\n')
    : '- Belum ada log rawatan terbaru.'
}`,
    `AGENDA & RIWAYAT LOMBA:
- Jadwal Lomba: ${
      comps.length > 0
        ? comps.map((c) => `${c.eventDate} ${c.eventName} (${c.classCategory}, ${c.status})`).join('; ')
        : 'Belum ada agenda lomba'
    }
- Evaluasi Gantangan Terakhir: ${
      compLogs.length > 0
        ? compLogs
            .map(
              (cl) =>
                `${cl.logDate} ${cl.eventName} (${cl.placement || 'Non-podium'}): Stamina ${cl.staminaScore}/5, Mental ${cl.mentalScore}/5, Vokal ${cl.vocalOutputScore}/5, Gaya ${cl.fieldBehavior}`
            )
            .join('; ')
        : 'Belum ada catatan gantangan'
    }`,
    `KONTEKS CUACA PENGGUNA:\n${weatherSummary || `Kota ${city}`}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    birdName: String(foundBird.name),
    contextSnapshot: {
      userCity: city,
      weatherSummary,
      birdId,
      birdName: String(foundBird.name),
      speciesName: sp?.commonName ?? null,
      latestHealthStatus: birdHealth[0]?.overallStatus ?? null,
      activeMoultingPhase: activeMoult ? String(activeMoult.phase) : null,
    },
    promptContextText,
  };
}

export async function fetchAiConsultations(birdId?: number): Promise<{
  consultations: AiConsultation[];
  geminiConfigured: boolean;
}> {
  const user = requireAuthUser();
  const [docs, healthRes] = await Promise.all([
    listUserSubcollectionDocs(user.uid, 'ai_consultations'),
    fetch('/api/health').then((r) => (r.ok ? r.json() : { geminiConfigured: true })).catch(() => ({ geminiConfigured: true })),
  ]);

  let items: AiConsultation[] = docs.map(({ data }) => ({
    id: Number(data.id),
    userUid: String(data.userUid),
    birdId: typeof data.birdId === 'number' ? data.birdId : null,
    birdName: (data.birdName as string | null) ?? null,
    topic: String(data.topic),
    userQuestion: String(data.userQuestion),
    aiAnswer: String(data.aiAnswer),
    modelUsed: String(data.modelUsed),
    contextSnapshot: (data.contextSnapshot as Record<string, unknown>) ?? null,
    createdAt: tsToIso(data.createdAt),
  }));

  if (birdId) {
    items = items.filter((c) => c.birdId === birdId);
  }
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    consultations: items,
    geminiConfigured: Boolean((healthRes as { geminiConfigured?: boolean })?.geminiConfigured ?? true),
  };
}

export async function askAiBirdAssistant(payload: {
  birdId?: number | null;
  topic: AiTopic;
  question: string;
}): Promise<AiConsultation> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const token = await user.getIdToken();

  const ctx = await buildClientAiContext(user.uid, payload.birdId);
  const res = await fetch('/api/ai/ask', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      birdId: payload.birdId ?? null,
      topic: payload.topic,
      question: payload.question,
      promptContextText: ctx.promptContextText,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    answer?: string;
    modelUsed?: string;
    error?: string;
  };
  if (!res.ok || !data.answer) {
    throw new Error(data.error || `Gagal menghubungi Asisten AI (${res.status}).`);
  }

  const id = nextNumericId();
  const docData = {
    id,
    userUid: user.uid,
    birdId: cleanOptNum(payload.birdId),
    birdName: ctx.birdName,
    topic: payload.topic,
    userQuestion: payload.question.trim().slice(0, 1000),
    aiAnswer: data.answer.slice(0, 15000),
    modelUsed: data.modelUsed || 'gemini-4-hydrogen',
    contextSnapshot: ctx.contextSnapshot,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/ai_consultations/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'ai_consultations', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    id,
    userUid: user.uid,
    birdId: docData.birdId,
    birdName: docData.birdName,
    topic: docData.topic,
    userQuestion: docData.userQuestion,
    aiAnswer: docData.aiAnswer,
    modelUsed: docData.modelUsed,
    contextSnapshot: docData.contextSnapshot,
    createdAt: new Date().toISOString(),
  };
}

export async function deleteAiConsultationRecord(consultationId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/ai_consultations/${consultationId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'ai_consultations', String(consultationId)));
    return { deleted: true, id: consultationId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- Admin CMS ----------------

export async function fetchAdminOverview(): Promise<AdminOverviewStats> {
  const user = requireAuthUser();
  const [speciesList, rulesList, templatesList, usersSnap, adminsSnap, myBirds, myComps, myAi, healthRes] =
    await Promise.all([
      getAllSpeciesCatalog(true),
      getAllWeatherRulesCatalog(true),
      getAllCareTemplatesCatalog(),
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'admins')),
      listUserSubcollectionDocs(user.uid, 'birds'),
      listUserSubcollectionDocs(user.uid, 'competitions'),
      listUserSubcollectionDocs(user.uid, 'ai_consultations'),
      fetch('/api/health').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ]);

  return {
    totalUsers: usersSnap.size,
    totalAdmins: adminsSnap.size + 1,
    totalSpecies: speciesList.length,
    activeSpecies: speciesList.filter((s) => s.isActive).length,
    totalWeatherRules: rulesList.length,
    activeWeatherRules: rulesList.filter((r) => r.isActive).length,
    totalCareTemplates: templatesList.length,
    totalBirds: myBirds.length,
    totalCompetitions: myComps.length,
    totalAiConsultations: myAi.length,
    geminiConfigured: Boolean((healthRes as { geminiConfigured?: boolean })?.geminiConfigured),
  };
}

export async function fetchAdminSpecies(): Promise<BirdSpecies[]> {
  return getAllSpeciesCatalog(true);
}

export type AdminSpeciesPayload = Omit<BirdSpecies, 'id' | 'imageUrl'>;

export async function createAdminSpecies(
  payload: AdminSpeciesPayload
): Promise<BirdSpecies> {
  await getAllSpeciesCatalog(true);
  const id = nextNumericId();
  const docData = {
    id,
    slug: payload.slug.trim().toLowerCase(),
    commonName: payload.commonName.trim(),
    scientificName: payload.scientificName.trim(),
    aliases: (payload.aliases ?? []).slice(0, 20),
    category: payload.category,
    difficultyLevel: payload.difficultyLevel,
    imageUrl: null,
    accentTone: payload.accentTone || '#2D5A3C',
    characteristics: payload.characteristics,
    careGuide: payload.careGuide,
    feedingGuide: payload.feedingGuide,
    healthGuide: payload.healthGuide,
    sunbathingGuide: payload.sunbathingGuide,
    bathingGuide: payload.bathingGuide,
    restGuide: payload.restGuide,
    masteringGuide: payload.masteringGuide,
    competitionGuide: payload.competitionGuide,
    recommendedSunMinutes: Number(payload.recommendedSunMinutes),
    recommendedBathFrequency: payload.recommendedBathFrequency,
    isActive: payload.isActive,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `species/${id}`;
  try {
    await setDoc(doc(db, 'species', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
  return mapSpeciesDoc(docData);
}

export async function updateAdminSpecies(
  speciesId: number,
  payload: Partial<AdminSpeciesPayload>
): Promise<BirdSpecies> {
  const path = `species/${speciesId}`;
  const ref = doc(db, 'species', String(speciesId));
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (payload.slug !== undefined) updates.slug = payload.slug.trim().toLowerCase();
  if (payload.commonName !== undefined) updates.commonName = payload.commonName.trim();
  if (payload.scientificName !== undefined) {
    updates.scientificName = payload.scientificName.trim();
  }
  if (payload.aliases !== undefined) updates.aliases = payload.aliases.slice(0, 20);
  if (payload.category !== undefined) updates.category = payload.category;
  if (payload.difficultyLevel !== undefined) updates.difficultyLevel = payload.difficultyLevel;
  if (payload.accentTone !== undefined) updates.accentTone = payload.accentTone;
  if (payload.characteristics !== undefined) updates.characteristics = payload.characteristics;
  if (payload.careGuide !== undefined) updates.careGuide = payload.careGuide;
  if (payload.feedingGuide !== undefined) updates.feedingGuide = payload.feedingGuide;
  if (payload.healthGuide !== undefined) updates.healthGuide = payload.healthGuide;
  if (payload.sunbathingGuide !== undefined) updates.sunbathingGuide = payload.sunbathingGuide;
  if (payload.bathingGuide !== undefined) updates.bathingGuide = payload.bathingGuide;
  if (payload.restGuide !== undefined) updates.restGuide = payload.restGuide;
  if (payload.masteringGuide !== undefined) updates.masteringGuide = payload.masteringGuide;
  if (payload.competitionGuide !== undefined) updates.competitionGuide = payload.competitionGuide;
  if (payload.recommendedSunMinutes !== undefined) {
    updates.recommendedSunMinutes = Number(payload.recommendedSunMinutes);
  }
  if (payload.recommendedBathFrequency !== undefined) {
    updates.recommendedBathFrequency = payload.recommendedBathFrequency;
  }
  if (payload.isActive !== undefined) updates.isActive = payload.isActive;

  try {
    await updateDoc(ref, updates);
    const snap = await getDoc(ref);
    return mapSpeciesDoc(snap.data()!);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAdminWeatherRules(): Promise<WeatherRuleRecord[]> {
  return getAllWeatherRulesCatalog(true);
}

export type AdminWeatherRulePayload = {
  slug: string;
  title: string;
  description: string;
  category: string;
  severity: 'optimal' | 'caution' | 'warning';
  priority: number;
  matchMode: 'ALL' | 'ANY';
  minTempC?: number | null;
  maxTempC?: number | null;
  minHumidity?: number | null;
  maxHumidity?: number | null;
  minWindKmh?: number | null;
  minPrecipitationProb?: number | null;
  minUvIndex?: number | null;
  sunbathingAction: string;
  bathingAction: string;
  kerodongAction: string;
  recommendationText: string;
  feedingAdjustment?: string | null;
  isActive: boolean;
};

export async function createAdminWeatherRule(
  payload: AdminWeatherRulePayload
): Promise<WeatherRuleRecord> {
  await getAllWeatherRulesCatalog(true);
  const id = nextNumericId();
  const docData = {
    id,
    slug: payload.slug.trim().toLowerCase(),
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: payload.category,
    severity: payload.severity,
    priority: Number(payload.priority),
    matchMode: payload.matchMode,
    minTempC: cleanOptNum(payload.minTempC),
    maxTempC: cleanOptNum(payload.maxTempC),
    minHumidity: cleanOptNum(payload.minHumidity),
    maxHumidity: cleanOptNum(payload.maxHumidity),
    minWindKmh: cleanOptNum(payload.minWindKmh),
    maxWindKmh: null,
    minPrecipitationMm: null,
    minPrecipitationProb: cleanOptNum(payload.minPrecipitationProb),
    minUvIndex: cleanOptNum(payload.minUvIndex),
    weatherCodes: [],
    targetSpeciesSlugs: [],
    appliesToConditions: [],
    appliesToSensitivities: [],
    sunbathingAction: payload.sunbathingAction,
    bathingAction: payload.bathingAction,
    kerodongAction: payload.kerodongAction,
    recommendationText: payload.recommendationText.trim(),
    feedingAdjustment: cleanOptStr(payload.feedingAdjustment),
    isActive: payload.isActive,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `weather_rules/${id}`;
  try {
    await setDoc(doc(db, 'weather_rules', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
  return mapWeatherRuleDoc(docData);
}

export async function updateAdminWeatherRule(
  ruleId: number,
  payload: Partial<AdminWeatherRulePayload>
): Promise<WeatherRuleRecord> {
  const path = `weather_rules/${ruleId}`;
  const ref = doc(db, 'weather_rules', String(ruleId));
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (payload.slug !== undefined) updates.slug = payload.slug.trim().toLowerCase();
  if (payload.title !== undefined) updates.title = payload.title.trim();
  if (payload.description !== undefined) updates.description = payload.description.trim();
  if (payload.category !== undefined) updates.category = payload.category;
  if (payload.severity !== undefined) updates.severity = payload.severity;
  if (payload.priority !== undefined) updates.priority = Number(payload.priority);
  if (payload.matchMode !== undefined) updates.matchMode = payload.matchMode;
  if (payload.minTempC !== undefined) updates.minTempC = cleanOptNum(payload.minTempC);
  if (payload.maxTempC !== undefined) updates.maxTempC = cleanOptNum(payload.maxTempC);
  if (payload.minHumidity !== undefined) updates.minHumidity = cleanOptNum(payload.minHumidity);
  if (payload.maxHumidity !== undefined) updates.maxHumidity = cleanOptNum(payload.maxHumidity);
  if (payload.minWindKmh !== undefined) updates.minWindKmh = cleanOptNum(payload.minWindKmh);
  if (payload.minPrecipitationProb !== undefined) {
    updates.minPrecipitationProb = cleanOptNum(payload.minPrecipitationProb);
  }
  if (payload.minUvIndex !== undefined) updates.minUvIndex = cleanOptNum(payload.minUvIndex);
  if (payload.sunbathingAction !== undefined) updates.sunbathingAction = payload.sunbathingAction;
  if (payload.bathingAction !== undefined) updates.bathingAction = payload.bathingAction;
  if (payload.kerodongAction !== undefined) updates.kerodongAction = payload.kerodongAction;
  if (payload.recommendationText !== undefined) {
    updates.recommendationText = payload.recommendationText.trim();
  }
  if (payload.feedingAdjustment !== undefined) {
    updates.feedingAdjustment = cleanOptStr(payload.feedingAdjustment);
  }
  if (payload.isActive !== undefined) updates.isActive = payload.isActive;

  try {
    await updateDoc(ref, updates);
    const snap = await getDoc(ref);
    return mapWeatherRuleDoc(snap.data()!);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAdminWeatherRule(ruleId: number) {
  const path = `weather_rules/${ruleId}`;
  try {
    await deleteDoc(doc(db, 'weather_rules', String(ruleId)));
    return { deleted: true, id: ruleId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAdminUsers(): Promise<AdminUserItem[]> {
  const [usersSnap, adminsSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'admins')),
  ]);
  const adminUids = new Set(adminsSnap.docs.map((d) => d.id));

  return usersSnap.docs
    .map((d) => {
      const data = d.data();
      const uid = String(data.uid);
      const email = String(data.email || '');
      const isBootstrapAdmin = email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
      const role = isBootstrapAdmin || adminUids.has(uid) ? 'admin' : 'user';
      return {
        id: Number(data.id),
        uid,
        email,
        displayName: (data.displayName as string | null) ?? null,
        role,
        city: String(data.city || 'Jakarta'),
        birdCount: 0,
        createdAt: tsToIso(data.createdAt),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateAdminUserRole(
  uid: string,
  role: 'user' | 'admin'
): Promise<AdminUserItem> {
  const current = requireAuthUser();
  if (uid === current.uid) {
    throw new Error('Anda tidak dapat mengubah peran akun Anda sendiri.');
  }

  const adminRef = doc(db, 'admins', uid);
  const path = `admins/${uid}`;
  try {
    if (role === 'admin') {
      await setDoc(adminRef, {
        uid,
        grantedBy: current.uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(adminRef);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  const profile = await getUserProfileDoc(uid);
  return {
    id: profile?.id ?? 1,
    uid,
    email: profile?.email ?? '',
    displayName: profile?.displayName ?? null,
    role,
    city: profile?.city ?? 'Jakarta',
    birdCount: 0,
    createdAt: profile?.createdAt ?? new Date().toISOString(),
  };
}
