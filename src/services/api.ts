import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  cacheSpeciesList,
  cacheUserBirds,
  cacheUserProfile,
  getCachedSpeciesBySlug,
  getCachedSpeciesList,
  getCachedUserBirds,
} from '../lib/offlineDb';
import type {
  BirdCareProfile,
  BirdDetail,
  BirdPhoto,
  BirdSpecies,
  CareProfileResponse,
  MeResponse,
  PaginatedResponse,
  UserBird,
  UserProfile,
} from '../types/birdcare';
import {
  cleanOptNum,
  cleanOptStr,
  ensureCurrentUserProfile,
  getAllSpeciesCatalog,
  listUserSubcollectionDocs,
  nextNumericId,
  requireAuthUser,
  tsToIso,
} from './firestoreCore';

export * from './firestoreCareAndHealth';
export * from './firestoreStudioAndOps';

export interface BirdMutationPayload {
  speciesId: number;
  name: string;
  ringNumber?: string | null;
  gender: 'Jantan' | 'Betina' | 'Belum Diketahui';
  ageMonths?: number | null;
  acquiredDate?: string | null;
  birthDate?: string | null;
  originSource?: string | null;
  ownershipStatus?: 'Dimiliki' | 'Dititipkan' | 'Terjual' | 'Almarhum';
  conditionStatus: 'Prima' | 'Mabung' | 'Birahi' | 'Kurang Fit' | 'Siap Lomba';
  temperament: 'Jinak' | 'Stabil' | 'Agresif' | 'Giras';
  activityLevel?: 'Sangat Aktif' | 'Aktif' | 'Tenang' | 'Pasif' | null;
  voiceCharacter?: string | null;
  habits?: string | null;
  strengths?: string | null;
  weaknesses?: string | null;
  cageEnvironment?: string | null;
  restPattern?: string | null;
  primaryFeedType?: string | null;
  extraFeedType?: string | null;
  bathingHabit?: string | null;
  sunbathingHabit?: string | null;
  customCareNotes?: string | null;
  dailyFeedingPlan?: string | null;
  sunbathingMinutes?: number | null;
  isCompetitionReady: boolean;
}

export interface CareProfilePayload {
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
  weatherSensitivity: 'Rendah' | 'Normal' | 'Tinggi';
  competitionTargetNote?: string | null;
}

export async function fetchAuthenticatedPhotoBlobUrl(url: string): Promise<string> {
  if (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:') ||
    url.startsWith('/src/') ||
    url.startsWith('/assets/')
  ) {
    return url;
  }
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk terlebih dahulu.');
  const token = await user.getIdToken();
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Gagal memuat foto burung.');
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

// ---------------- Phase 1: Species & User Profile ----------------

export async function fetchSpeciesList(params?: {
  search?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<BirdSpecies>> {
  let items: BirdSpecies[];
  try {
    items = await getAllSpeciesCatalog(false);
    await cacheSpeciesList(items);
  } catch (err) {
    if (!navigator.onLine) {
      items = await getCachedSpeciesList();
    } else {
      throw err;
    }
  }

  const term = params?.search?.trim().toLowerCase();
  const filtered = items.filter((item) => {
    const matchCategory =
      !params?.category ||
      params.category === 'Semua' ||
      item.category === params.category;
    const matchSearch =
      !term ||
      item.commonName.toLowerCase().includes(term) ||
      item.scientificName.toLowerCase().includes(term) ||
      item.characteristics.toLowerCase().includes(term) ||
      item.aliases.some((a) => a.toLowerCase().includes(term));
    return matchCategory && matchSearch;
  });

  const page = Math.max(1, params?.page ?? 1);
  const pageSize = Math.max(1, Math.min(50, params?.pageSize ?? 20));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
}

export async function fetchSpeciesDetail(slug: string): Promise<BirdSpecies> {
  try {
    const items = await getAllSpeciesCatalog(false);
    const found = items.find((s) => s.slug === slug);
    if (found) {
      await cacheSpeciesList([found]);
      return found;
    }
    throw new Error('Spesies burung tidak ditemukan.');
  } catch (err) {
    if (!navigator.onLine) {
      const cached = await getCachedSpeciesBySlug(slug);
      if (cached) return cached;
    }
    throw err;
  }
}

export async function fetchMe(): Promise<MeResponse> {
  const userProfile = await ensureCurrentUserProfile();
  await cacheUserProfile(userProfile);

  const birdDocs = await listUserSubcollectionDocs(userProfile.uid, 'birds');
  const activeBirds = birdDocs
    .map(({ data }) => data)
    .filter((b) => b.ownershipStatus !== 'Terjual' && b.ownershipStatus !== 'Almarhum');

  const readyCount = activeBirds.filter((b) => Boolean(b.isCompetitionReady)).length;
  const moultingCount = activeBirds.filter((b) => b.conditionStatus === 'Mabung').length;

  return {
    user: userProfile,
    stats: {
      totalBirds: birdDocs.length,
      readyForCompetition: readyCount,
      moultingBirds: moultingCount,
    },
  };
}

export async function updateMe(payload: {
  displayName?: string;
  city?: string;
  latitude?: number | null;
  longitude?: number | null;
  preferredTheme?: 'light' | 'dark';
}): Promise<{ user: UserProfile }> {
  const profile = await ensureCurrentUserProfile();
  const path = `users/${profile.uid}`;
  const ref = doc(db, 'users', profile.uid);

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (payload.displayName !== undefined) updates.displayName = cleanOptStr(payload.displayName);
  if (payload.city !== undefined && payload.city.trim()) updates.city = payload.city.trim();
  if (payload.latitude !== undefined) updates.latitude = cleanOptNum(payload.latitude);
  if (payload.longitude !== undefined) updates.longitude = cleanOptNum(payload.longitude);
  if (payload.preferredTheme !== undefined) updates.preferredTheme = payload.preferredTheme;

  try {
    await updateDoc(ref, updates);
    const updatedUser = await ensureCurrentUserProfile();
    await cacheUserProfile(updatedUser);
    return { user: updatedUser };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------- Phase 1 & 2: User Birds, Photos, Care Profiles ----------------

function mapUserBirdDoc(
  data: DocumentData,
  speciesMap: Map<number, BirdSpecies>
): UserBird {
  const sp =
    speciesMap.get(Number(data.speciesId)) ??
    Array.from(speciesMap.values())[0];

  return {
    id: Number(data.id),
    userUid: String(data.userUid),
    speciesId: Number(data.speciesId),
    name: String(data.name),
    ringNumber: (data.ringNumber as string | null) ?? null,
    gender: String(data.gender || 'Belum Diketahui'),
    ageMonths: typeof data.ageMonths === 'number' ? data.ageMonths : null,
    acquiredDate: (data.acquiredDate as string | null) ?? null,
    birthDate: (data.birthDate as string | null) ?? null,
    originSource: (data.originSource as string | null) ?? null,
    ownershipStatus: String(data.ownershipStatus || 'Dimiliki'),
    conditionStatus: String(data.conditionStatus || 'Prima'),
    temperament: String(data.temperament || 'Stabil'),
    activityLevel: (data.activityLevel as string | null) ?? null,
    voiceCharacter: (data.voiceCharacter as string | null) ?? null,
    habits: (data.habits as string | null) ?? null,
    strengths: (data.strengths as string | null) ?? null,
    weaknesses: (data.weaknesses as string | null) ?? null,
    cageEnvironment: (data.cageEnvironment as string | null) ?? null,
    restPattern: (data.restPattern as string | null) ?? null,
    primaryFeedType: (data.primaryFeedType as string | null) ?? null,
    extraFeedType: (data.extraFeedType as string | null) ?? null,
    bathingHabit: (data.bathingHabit as string | null) ?? null,
    sunbathingHabit: (data.sunbathingHabit as string | null) ?? null,
    customCareNotes: (data.customCareNotes as string | null) ?? null,
    dailyFeedingPlan: (data.dailyFeedingPlan as string | null) ?? null,
    sunbathingMinutes:
      typeof data.sunbathingMinutes === 'number' ? data.sunbathingMinutes : null,
    isCompetitionReady: Boolean(data.isCompetitionReady),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    species: {
      id: sp.id,
      slug: sp.slug,
      commonName: sp.commonName,
      scientificName: sp.scientificName,
      category: sp.category,
      imageUrl: sp.imageUrl,
      accentTone: sp.accentTone,
      recommendedSunMinutes: sp.recommendedSunMinutes,
      recommendedBathFrequency: sp.recommendedBathFrequency,
    },
    primaryPhotoId: typeof data.primaryPhotoId === 'number' ? data.primaryPhotoId : null,
    primaryPhotoUrl: (data.primaryPhotoUrl as string | null) ?? null,
  };
}

function mapBirdPhotoDoc(data: DocumentData): BirdPhoto {
  return {
    id: Number(data.id),
    birdId: Number(data.birdId),
    url: String(data.url),
    mimeType: String(data.mimeType),
    fileSizeBytes: Number(data.fileSizeBytes),
    width: typeof data.width === 'number' ? data.width : null,
    height: typeof data.height === 'number' ? data.height : null,
    caption: (data.caption as string | null) ?? null,
    isPrimary: Boolean(data.isPrimary),
    sortOrder: Number(data.sortOrder ?? 0),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapCareProfileDoc(data: DocumentData): BirdCareProfile {
  return {
    id: Number(data.id),
    birdId: Number(data.birdId),
    userUid: String(data.userUid),
    feedType: (data.feedType as string | null) ?? null,
    feedFrequency: (data.feedFrequency as string | null) ?? null,
    extraFoodSchedule: (data.extraFoodSchedule as string | null) ?? null,
    bathingPattern: (data.bathingPattern as string | null) ?? null,
    bathingPreferredTime: (data.bathingPreferredTime as string | null) ?? null,
    sunbathingMinutes:
      typeof data.sunbathingMinutes === 'number' ? data.sunbathingMinutes : null,
    sunbathingWindow: (data.sunbathingWindow as string | null) ?? null,
    restStartTime: (data.restStartTime as string | null) ?? null,
    restEndTime: (data.restEndTime as string | null) ?? null,
    masteringHabit: (data.masteringHabit as string | null) ?? null,
    careNotes: (data.careNotes as string | null) ?? null,
    weatherSensitivity: String(data.weatherSensitivity || 'Normal'),
    competitionTargetNote: (data.competitionTargetNote as string | null) ?? null,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export async function fetchUserBirds(params?: {
  search?: string;
  condition?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<UserBird>> {
  const user = requireAuthUser();
  let allBirds: UserBird[];

  try {
    const [birdDocs, speciesList] = await Promise.all([
      listUserSubcollectionDocs(user.uid, 'birds'),
      getAllSpeciesCatalog(true),
    ]);
    const speciesMap = new Map(speciesList.map((s) => [s.id, s]));
    allBirds = birdDocs.map(({ data }) => mapUserBirdDoc(data, speciesMap));
    allBirds.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    await cacheUserBirds(user.uid, allBirds);
  } catch (err) {
    if (!navigator.onLine) {
      allBirds = await getCachedUserBirds(user.uid);
    } else {
      throw err;
    }
  }

  const term = params?.search?.trim().toLowerCase();
  const filtered = allBirds.filter((item) => {
    const matchCondition =
      !params?.condition ||
      params.condition === 'Semua' ||
      item.conditionStatus === params.condition;
    const matchSearch =
      !term ||
      item.name.toLowerCase().includes(term) ||
      (item.ringNumber?.toLowerCase().includes(term) ?? false) ||
      item.species.commonName.toLowerCase().includes(term);
    return matchCondition && matchSearch;
  });

  const page = Math.max(1, params?.page ?? 1);
  const pageSize = Math.max(1, Math.min(50, params?.pageSize ?? 24));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
}

export async function fetchBirdDetail(birdId: number): Promise<BirdDetail> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/birds/${birdId}`;
  const [birdSnap, speciesList, photoDocs, cpSnap] = await Promise.all([
    getDoc(doc(db, 'users', user.uid, 'birds', String(birdId))),
    getAllSpeciesCatalog(true),
    listUserSubcollectionDocs(user.uid, 'bird_photos'),
    getDoc(doc(db, 'users', user.uid, 'bird_care_profiles', String(birdId))),
  ]);

  if (!birdSnap.exists()) {
    handleFirestoreError(
      new Error('Data burung tidak ditemukan atau bukan milik Anda.'),
      OperationType.GET,
      path
    );
  }

  const data = birdSnap.data();
  const speciesMap = new Map(speciesList.map((s) => [s.id, s]));
  const baseBird = mapUserBirdDoc(data, speciesMap);
  const fullSpecies =
    speciesMap.get(baseBird.speciesId) ?? speciesList[0];

  const photos = photoDocs
    .map(({ data: p }) => mapBirdPhotoDoc(p))
    .filter((p) => p.birdId === birdId)
    .sort((a, b) => (a.isPrimary === b.isPrimary ? a.sortOrder - b.sortOrder : a.isPrimary ? -1 : 1));

  const careProfile = cpSnap.exists() ? mapCareProfileDoc(cpSnap.data()) : null;

  return {
    ...baseBird,
    species: fullSpecies,
    photos,
    careProfile,
  };
}

export async function createBird(payload: BirdMutationPayload): Promise<{ bird: UserBird }> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const speciesList = await getAllSpeciesCatalog(true);
  const speciesMap = new Map(speciesList.map((s) => [s.id, s]));
  if (!speciesMap.has(payload.speciesId)) {
    throw new Error('Spesies burung tidak valid.');
  }

  const id = nextNumericId();
  const docData = {
    id,
    userUid: user.uid,
    speciesId: payload.speciesId,
    name: payload.name.trim(),
    ringNumber: cleanOptStr(payload.ringNumber),
    gender: payload.gender,
    ageMonths: cleanOptNum(payload.ageMonths),
    acquiredDate: cleanOptStr(payload.acquiredDate),
    birthDate: cleanOptStr(payload.birthDate),
    originSource: cleanOptStr(payload.originSource),
    ownershipStatus: payload.ownershipStatus || 'Dimiliki',
    conditionStatus: payload.conditionStatus,
    temperament: payload.temperament,
    activityLevel: cleanOptStr(payload.activityLevel),
    voiceCharacter: cleanOptStr(payload.voiceCharacter),
    habits: cleanOptStr(payload.habits),
    strengths: cleanOptStr(payload.strengths),
    weaknesses: cleanOptStr(payload.weaknesses),
    cageEnvironment: cleanOptStr(payload.cageEnvironment),
    restPattern: cleanOptStr(payload.restPattern),
    primaryFeedType: cleanOptStr(payload.primaryFeedType),
    extraFeedType: cleanOptStr(payload.extraFeedType),
    bathingHabit: cleanOptStr(payload.bathingHabit),
    sunbathingHabit: cleanOptStr(payload.sunbathingHabit),
    customCareNotes: cleanOptStr(payload.customCareNotes),
    dailyFeedingPlan: cleanOptStr(payload.dailyFeedingPlan),
    sunbathingMinutes: cleanOptNum(payload.sunbathingMinutes),
    isCompetitionReady: Boolean(payload.isCompetitionReady),
    primaryPhotoId: null,
    primaryPhotoUrl: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `users/${user.uid}/birds/${id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'birds', String(id)), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return {
    bird: mapUserBirdDoc({ ...docData, createdAt: nowIso, updatedAt: nowIso }, speciesMap),
  };
}

export async function updateBird(
  id: number,
  payload: Partial<BirdMutationPayload>
): Promise<{ bird: UserBird }> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/birds/${id}`;
  const ref = doc(db, 'users', user.uid, 'birds', String(id));
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (payload.speciesId !== undefined) updates.speciesId = payload.speciesId;
  if (payload.name !== undefined) updates.name = payload.name.trim();
  if (payload.ringNumber !== undefined) updates.ringNumber = cleanOptStr(payload.ringNumber);
  if (payload.gender !== undefined) updates.gender = payload.gender;
  if (payload.ageMonths !== undefined) updates.ageMonths = cleanOptNum(payload.ageMonths);
  if (payload.acquiredDate !== undefined) {
    updates.acquiredDate = cleanOptStr(payload.acquiredDate);
  }
  if (payload.birthDate !== undefined) updates.birthDate = cleanOptStr(payload.birthDate);
  if (payload.originSource !== undefined) updates.originSource = cleanOptStr(payload.originSource);
  if (payload.ownershipStatus !== undefined) updates.ownershipStatus = payload.ownershipStatus;
  if (payload.conditionStatus !== undefined) updates.conditionStatus = payload.conditionStatus;
  if (payload.temperament !== undefined) updates.temperament = payload.temperament;
  if (payload.activityLevel !== undefined) {
    updates.activityLevel = cleanOptStr(payload.activityLevel);
  }
  if (payload.voiceCharacter !== undefined) {
    updates.voiceCharacter = cleanOptStr(payload.voiceCharacter);
  }
  if (payload.habits !== undefined) updates.habits = cleanOptStr(payload.habits);
  if (payload.strengths !== undefined) updates.strengths = cleanOptStr(payload.strengths);
  if (payload.weaknesses !== undefined) updates.weaknesses = cleanOptStr(payload.weaknesses);
  if (payload.cageEnvironment !== undefined) {
    updates.cageEnvironment = cleanOptStr(payload.cageEnvironment);
  }
  if (payload.restPattern !== undefined) updates.restPattern = cleanOptStr(payload.restPattern);
  if (payload.primaryFeedType !== undefined) {
    updates.primaryFeedType = cleanOptStr(payload.primaryFeedType);
  }
  if (payload.extraFeedType !== undefined) {
    updates.extraFeedType = cleanOptStr(payload.extraFeedType);
  }
  if (payload.bathingHabit !== undefined) updates.bathingHabit = cleanOptStr(payload.bathingHabit);
  if (payload.sunbathingHabit !== undefined) {
    updates.sunbathingHabit = cleanOptStr(payload.sunbathingHabit);
  }
  if (payload.customCareNotes !== undefined) {
    updates.customCareNotes = cleanOptStr(payload.customCareNotes);
  }
  if (payload.dailyFeedingPlan !== undefined) {
    updates.dailyFeedingPlan = cleanOptStr(payload.dailyFeedingPlan);
  }
  if (payload.sunbathingMinutes !== undefined) {
    updates.sunbathingMinutes = cleanOptNum(payload.sunbathingMinutes);
  }
  if (payload.isCompetitionReady !== undefined) {
    updates.isCompetitionReady = Boolean(payload.isCompetitionReady);
  }

  try {
    await updateDoc(ref, updates);
    const [snap, speciesList] = await Promise.all([
      getDoc(ref),
      getAllSpeciesCatalog(true),
    ]);
    const speciesMap = new Map(speciesList.map((s) => [s.id, s]));
    return { bird: mapUserBirdDoc(snap.data()!, speciesMap) };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBird(id: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/birds/${id}`;
  try {
    const [photoDocs, schedDocs, healthDocs, moultDocs, compDocs, compLogDocs] =
      await Promise.all([
        listUserSubcollectionDocs(user.uid, 'bird_photos'),
        listUserSubcollectionDocs(user.uid, 'care_schedules'),
        listUserSubcollectionDocs(user.uid, 'health_logs'),
        listUserSubcollectionDocs(user.uid, 'moulting_cycles'),
        listUserSubcollectionDocs(user.uid, 'competitions'),
        listUserSubcollectionDocs(user.uid, 'competition_logs'),
      ]);

    const deletes: Promise<unknown>[] = [
      deleteDoc(doc(db, 'users', user.uid, 'birds', String(id))),
      deleteDoc(doc(db, 'users', user.uid, 'bird_care_profiles', String(id))).catch(
        () => undefined
      ),
    ];

    for (const { docId, data } of photoDocs) {
      if (Number(data.birdId) === id) {
        if (typeof data.storagePath === 'string') {
          deletes.push(
            deleteObject(storageRef(storage, data.storagePath)).catch(() => undefined)
          );
        }
        deletes.push(deleteDoc(doc(db, 'users', user.uid, 'bird_photos', docId)));
      }
    }

    const childCols: Array<[string, Array<{ docId: string; data: DocumentData }>]> = [
      ['care_schedules', schedDocs],
      ['health_logs', healthDocs],
      ['moulting_cycles', moultDocs],
      ['competitions', compDocs],
      ['competition_logs', compLogDocs],
    ];
    for (const [colName, docs] of childCols) {
      for (const { docId, data } of docs) {
        if (Number(data.birdId) === id) {
          deletes.push(deleteDoc(doc(db, 'users', user.uid, colName, docId)));
        }
      }
    }

    await Promise.all(deletes);
    return { deleted: true, id };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- Bird Photos (Firebase Storage + Firestore) ----------------

export async function fetchBirdPhotos(birdId: number): Promise<BirdPhoto[]> {
  const user = requireAuthUser();
  const docs = await listUserSubcollectionDocs(user.uid, 'bird_photos');
  return docs
    .map(({ data }) => mapBirdPhotoDoc(data))
    .filter((p) => p.birdId === birdId)
    .sort((a, b) => (a.isPrimary === b.isPrimary ? a.sortOrder - b.sortOrder : a.isPrimary ? -1 : 1));
}

export async function uploadBirdPhotos(
  birdId: number,
  files: File[],
  options?: { isPrimary?: boolean; caption?: string }
): Promise<BirdPhoto[]> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const existing = await fetchBirdPhotos(birdId);
  if (existing.length + files.length > 12) {
    throw new Error('Maksimum 12 foto per burung. Hapus foto lama terlebih dahulu.');
  }

  const shouldSetPrimaryFirst = Boolean(options?.isPrimary) || existing.length === 0;
  const createdPhotos: BirdPhoto[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const photoId = nextNumericId();
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const storagePath = `users/${user.uid}/bird-photos/${birdId}/${photoId}.${ext}`;

    let downloadUrl: string;
    try {
      const ref = storageRef(storage, storagePath);
      await uploadBytes(ref, file, { contentType: file.type || 'image/jpeg' });
      downloadUrl = await getDownloadURL(ref);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Gagal mengunggah foto ke Firebase Storage (${msg}). Pastikan Firebase Storage sudah diaktifkan pada Firebase Console.`
      );
    }

    const isPrimary = shouldSetPrimaryFirst && i === 0;
    const sortOrder = existing.length + i;
    const docData = {
      id: photoId,
      userUid: user.uid,
      birdId,
      url: downloadUrl,
      storagePath,
      mimeType: file.type || 'image/jpeg',
      fileSizeBytes: Math.max(1, Math.min(5242880, file.size)),
      width: null,
      height: null,
      caption: i === 0 ? cleanOptStr(options?.caption) : null,
      isPrimary,
      sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const path = `users/${user.uid}/bird_photos/${photoId}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'bird_photos', String(photoId)), docData);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }

    if (isPrimary) {
      const batch = writeBatch(db);
      for (const old of existing) {
        if (old.isPrimary) {
          batch.update(doc(db, 'users', user.uid, 'bird_photos', String(old.id)), {
            isPrimary: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.update(doc(db, 'users', user.uid, 'birds', String(birdId)), {
        primaryPhotoId: photoId,
        primaryPhotoUrl: downloadUrl,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }

    const nowIso = new Date().toISOString();
    createdPhotos.push(mapBirdPhotoDoc({ ...docData, createdAt: nowIso, updatedAt: nowIso }));
  }

  return createdPhotos;
}

export async function updateBirdPhoto(
  birdId: number,
  photoId: number,
  payload: {
    caption?: string | null;
    isPrimary?: boolean;
    replacementFile?: File;
  }
): Promise<BirdPhoto> {
  const user = requireAuthUser();
  const path = `users/${user.uid}/bird_photos/${photoId}`;
  const ref = doc(db, 'users', user.uid, 'bird_photos', String(photoId));
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Foto tidak ditemukan atau bukan milik Anda.');
  }
  const existing = snap.data();

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  let nextUrl = String(existing.url);

  if (payload.replacementFile) {
    const file = payload.replacementFile;
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const newPath = `users/${user.uid}/bird-photos/${birdId}/${photoId}_${Date.now()}.${ext}`;
    const sRef = storageRef(storage, newPath);
    await uploadBytes(sRef, file, { contentType: file.type || 'image/jpeg' });
    nextUrl = await getDownloadURL(sRef);

    if (typeof existing.storagePath === 'string') {
      await deleteObject(storageRef(storage, existing.storagePath)).catch(() => undefined);
    }
    updates.url = nextUrl;
    updates.storagePath = newPath;
    updates.mimeType = file.type || 'image/jpeg';
    updates.fileSizeBytes = Math.max(1, Math.min(5242880, file.size));
  }

  if (payload.caption !== undefined) updates.caption = cleanOptStr(payload.caption);
  if (payload.isPrimary !== undefined) updates.isPrimary = payload.isPrimary;

  try {
    await updateDoc(ref, updates);

    if (payload.isPrimary) {
      const allPhotos = await fetchBirdPhotos(birdId);
      const batch = writeBatch(db);
      for (const p of allPhotos) {
        if (p.id !== photoId && p.isPrimary) {
          batch.update(doc(db, 'users', user.uid, 'bird_photos', String(p.id)), {
            isPrimary: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.update(doc(db, 'users', user.uid, 'birds', String(birdId)), {
        primaryPhotoId: photoId,
        primaryPhotoUrl: nextUrl,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else if (payload.replacementFile && existing.isPrimary) {
      await updateDoc(doc(db, 'users', user.uid, 'birds', String(birdId)), {
        primaryPhotoUrl: nextUrl,
        updatedAt: serverTimestamp(),
      });
    }

    const updatedSnap = await getDoc(ref);
    return mapBirdPhotoDoc(updatedSnap.data()!);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBirdPhoto(birdId: number, photoId: number) {
  const user = requireAuthUser();
  const path = `users/${user.uid}/bird_photos/${photoId}`;
  const ref = doc(db, 'users', user.uid, 'bird_photos', String(photoId));
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Foto tidak ditemukan.');
  }
  const existing = snap.data();

  if (typeof existing.storagePath === 'string') {
    await deleteObject(storageRef(storage, existing.storagePath)).catch(() => undefined);
  }

  try {
    await deleteDoc(ref);
    if (existing.isPrimary) {
      const remaining = await fetchBirdPhotos(birdId);
      const nextPrimary = remaining[0] ?? null;
      if (nextPrimary) {
        await updateDoc(doc(db, 'users', user.uid, 'bird_photos', String(nextPrimary.id)), {
          isPrimary: true,
          updatedAt: serverTimestamp(),
        });
      }
      await updateDoc(doc(db, 'users', user.uid, 'birds', String(birdId)), {
        primaryPhotoId: nextPrimary ? nextPrimary.id : null,
        primaryPhotoUrl: nextPrimary ? nextPrimary.url : null,
        updatedAt: serverTimestamp(),
      });
    }
    return { deleted: true, id: photoId };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- Bird Individual Care Profile ----------------

export async function fetchBirdCareProfile(birdId: number): Promise<CareProfileResponse> {
  const user = requireAuthUser();
  const [birdSnap, cpSnap, speciesList] = await Promise.all([
    getDoc(doc(db, 'users', user.uid, 'birds', String(birdId))),
    getDoc(doc(db, 'users', user.uid, 'bird_care_profiles', String(birdId))),
    getAllSpeciesCatalog(true),
  ]);
  if (!birdSnap.exists()) {
    throw new Error('Data burung tidak ditemukan atau bukan milik Anda.');
  }
  const bData = birdSnap.data();
  const sp =
    speciesList.find((s) => s.id === Number(bData.speciesId)) ?? speciesList[0];

  return {
    birdId,
    birdName: String(bData.name),
    careProfile: cpSnap.exists() ? mapCareProfileDoc(cpSnap.data()) : null,
    speciesDefaults: {
      id: sp.id,
      commonName: sp.commonName,
      careGuide: sp.careGuide,
      feedingGuide: sp.feedingGuide,
      sunbathingGuide: sp.sunbathingGuide,
      bathingGuide: sp.bathingGuide,
      restGuide: sp.restGuide,
      masteringGuide: sp.masteringGuide,
      recommendedSunMinutes: sp.recommendedSunMinutes,
      recommendedBathFrequency: sp.recommendedBathFrequency,
    },
  };
}

export async function saveBirdCareProfile(
  birdId: number,
  payload: CareProfilePayload
): Promise<BirdCareProfile> {
  await ensureCurrentUserProfile();
  const user = requireAuthUser();
  const path = `users/${user.uid}/bird_care_profiles/${birdId}`;
  const ref = doc(db, 'users', user.uid, 'bird_care_profiles', String(birdId));
  const existing = await getDoc(ref);

  if (existing.exists()) {
    const updates = {
      feedType: cleanOptStr(payload.feedType),
      feedFrequency: cleanOptStr(payload.feedFrequency),
      extraFoodSchedule: cleanOptStr(payload.extraFoodSchedule),
      bathingPattern: cleanOptStr(payload.bathingPattern),
      bathingPreferredTime: cleanOptStr(payload.bathingPreferredTime),
      sunbathingMinutes: cleanOptNum(payload.sunbathingMinutes),
      sunbathingWindow: cleanOptStr(payload.sunbathingWindow),
      restStartTime: cleanOptStr(payload.restStartTime),
      restEndTime: cleanOptStr(payload.restEndTime),
      masteringHabit: cleanOptStr(payload.masteringHabit),
      careNotes: cleanOptStr(payload.careNotes),
      weatherSensitivity: payload.weatherSensitivity || 'Normal',
      competitionTargetNote: cleanOptStr(payload.competitionTargetNote),
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(ref, updates);
      const updatedSnap = await getDoc(ref);
      return mapCareProfileDoc(updatedSnap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  const docData = {
    id: birdId,
    birdId,
    userUid: user.uid,
    feedType: cleanOptStr(payload.feedType),
    feedFrequency: cleanOptStr(payload.feedFrequency),
    extraFoodSchedule: cleanOptStr(payload.extraFoodSchedule),
    bathingPattern: cleanOptStr(payload.bathingPattern),
    bathingPreferredTime: cleanOptStr(payload.bathingPreferredTime),
    sunbathingMinutes: cleanOptNum(payload.sunbathingMinutes),
    sunbathingWindow: cleanOptStr(payload.sunbathingWindow),
    restStartTime: cleanOptStr(payload.restStartTime),
    restEndTime: cleanOptStr(payload.restEndTime),
    masteringHabit: cleanOptStr(payload.masteringHabit),
    careNotes: cleanOptStr(payload.careNotes),
    weatherSensitivity: payload.weatherSensitivity || 'Normal',
    competitionTargetNote: cleanOptStr(payload.competitionTargetNote),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return mapCareProfileDoc({ ...docData, createdAt: nowIso, updatedAt: nowIso });
}
