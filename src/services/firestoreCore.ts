import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import {
  DEFAULT_CARE_TEMPLATES,
  DEFAULT_SPECIES,
  DEFAULT_WEATHER_RULES,
} from '../data/defaultCatalog';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  BirdSpecies,
  CareTemplate,
  UserProfile,
  WeatherRuleRecord,
} from '../types/birdcare';

export const BOOTSTRAP_ADMIN_EMAIL = 'antokbosok@gmail.com';

let idCounter = 0;

export function nextNumericId(): number {
  idCounter = (idCounter + 1) % 1000;
  return Date.now() * 1000 + idCounter;
}

export function tsToIso(value: unknown, fallback?: string): string {
  if (!value) return fallback ?? new Date().toISOString();
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') {
      return fn().toISOString();
    }
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return fallback ?? new Date().toISOString();
}

export function cleanOptStr(val: string | null | undefined): string | null {
  if (val === undefined || val === null) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function cleanOptNum(val: number | null | undefined): number | null {
  if (val === undefined || val === null || Number.isNaN(val)) return null;
  return val;
}

export function requireAuthUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu.');
  }
  return user;
}

export async function isCallerAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (email && email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function getUserProfileDoc(
  uid: string
): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const admin = await isCallerAdmin(uid, String(data.email || ''));
    return {
      id: Number(data.id),
      uid: String(data.uid),
      email: String(data.email || ''),
      displayName: (data.displayName as string | null) ?? null,
      avatarUrl: (data.avatarUrl as string | null) ?? null,
      role: admin ? 'admin' : 'user',
      city: String(data.city || 'Jakarta'),
      latitude: typeof data.latitude === 'number' ? data.latitude : null,
      longitude: typeof data.longitude === 'number' ? data.longitude : null,
      preferredTheme: (data.preferredTheme as 'light' | 'dark') || 'light',
      createdAt: tsToIso(data.createdAt),
      updatedAt: tsToIso(data.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function ensureCurrentUserProfile(): Promise<UserProfile> {
  const user = requireAuthUser();
  const path = `users/${user.uid}`;
  const existing = await getUserProfileDoc(user.uid);
  if (existing) return existing;

  const newId = nextNumericId();
  const email = user.email || `${user.uid}@user.local`;
  const payload = {
    id: newId,
    uid: user.uid,
    email,
    displayName: cleanOptStr(user.displayName),
    avatarUrl: cleanOptStr(user.photoURL),
    city: 'Jakarta',
    latitude: -6.2088,
    longitude: 106.8456,
    preferredTheme: 'light',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const admin = await isCallerAdmin(user.uid, email);
  const nowIso = new Date().toISOString();
  return {
    id: newId,
    uid: user.uid,
    email,
    displayName: payload.displayName,
    avatarUrl: payload.avatarUrl,
    role: admin ? 'admin' : 'user',
    city: 'Jakarta',
    latitude: -6.2088,
    longitude: 106.8456,
    preferredTheme: 'light',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function listUserSubcollectionDocs<T = DocumentData>(
  uid: string,
  subcollectionName: string
): Promise<Array<{ docId: string; data: T }>> {
  const path = `users/${uid}/${subcollectionName}`;
  try {
    const q = query(
      collection(db, 'users', uid, subcollectionName),
      where('userUid', '==', uid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ docId: d.id, data: d.data() as T }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function mapSpeciesDoc(data: DocumentData): BirdSpecies {
  return {
    id: Number(data.id),
    slug: String(data.slug),
    commonName: String(data.commonName),
    scientificName: String(data.scientificName),
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : [],
    category: String(data.category),
    difficultyLevel: String(data.difficultyLevel || 'Menengah'),
    imageUrl: (data.imageUrl as string | null) ?? null,
    accentTone: String(data.accentTone || '#1B4332'),
    characteristics: String(data.characteristics || ''),
    careGuide: String(data.careGuide || ''),
    feedingGuide: String(data.feedingGuide || ''),
    healthGuide: String(data.healthGuide || ''),
    sunbathingGuide: String(data.sunbathingGuide || ''),
    bathingGuide: String(data.bathingGuide || ''),
    restGuide: String(data.restGuide || ''),
    masteringGuide: String(data.masteringGuide || ''),
    competitionGuide: String(data.competitionGuide || ''),
    recommendedSunMinutes: Number(data.recommendedSunMinutes ?? 45),
    recommendedBathFrequency: String(data.recommendedBathFrequency || 'Setiap pagi'),
    isActive: data.isActive !== false,
  };
}

export function mapWeatherRuleDoc(data: DocumentData): WeatherRuleRecord {
  return {
    id: Number(data.id),
    slug: String(data.slug),
    title: String(data.title),
    description: String(data.description || ''),
    category: String(data.category || 'Penjemuran'),
    severity: (data.severity as 'optimal' | 'caution' | 'warning') || 'caution',
    priority: Number(data.priority ?? 50),
    matchMode: (data.matchMode as 'ALL' | 'ANY') || 'ALL',
    minTempC: typeof data.minTempC === 'number' ? data.minTempC : null,
    maxTempC: typeof data.maxTempC === 'number' ? data.maxTempC : null,
    minHumidity: typeof data.minHumidity === 'number' ? data.minHumidity : null,
    maxHumidity: typeof data.maxHumidity === 'number' ? data.maxHumidity : null,
    minWindKmh: typeof data.minWindKmh === 'number' ? data.minWindKmh : null,
    maxWindKmh: typeof data.maxWindKmh === 'number' ? data.maxWindKmh : null,
    minPrecipitationMm:
      typeof data.minPrecipitationMm === 'number' ? data.minPrecipitationMm : null,
    minPrecipitationProb:
      typeof data.minPrecipitationProb === 'number' ? data.minPrecipitationProb : null,
    minUvIndex: typeof data.minUvIndex === 'number' ? data.minUvIndex : null,
    weatherCodes: Array.isArray(data.weatherCodes) ? data.weatherCodes.map(Number) : [],
    targetSpeciesSlugs: Array.isArray(data.targetSpeciesSlugs)
      ? data.targetSpeciesSlugs.map(String)
      : [],
    appliesToConditions: Array.isArray(data.appliesToConditions)
      ? data.appliesToConditions.map(String)
      : [],
    appliesToSensitivities: Array.isArray(data.appliesToSensitivities)
      ? data.appliesToSensitivities.map(String)
      : [],
    sunbathingAction: String(data.sunbathingAction || 'Lakukan Normal'),
    bathingAction: String(data.bathingAction || 'Normal'),
    kerodongAction: String(data.kerodongAction || 'Buka Penuh'),
    recommendationText: String(data.recommendationText || ''),
    feedingAdjustment: (data.feedingAdjustment as string | null) ?? null,
    isActive: data.isActive !== false,
  };
}

export async function getAllSpeciesCatalog(includeInactive = false): Promise<BirdSpecies[]> {
  try {
    const snap = await getDocs(collection(db, 'species'));
    if (snap.empty) {
      const current = auth.currentUser;
      if (current && (await isCallerAdmin(current.uid, current.email))) {
        await Promise.all(
          DEFAULT_SPECIES.map((sp) =>
            setDoc(doc(db, 'species', String(sp.id)), {
              ...sp,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          )
        );
      }
      return DEFAULT_SPECIES.filter((s) => includeInactive || s.isActive);
    }
    const items = snap.docs.map((d) => mapSpeciesDoc(d.data()));
    items.sort((a, b) => a.commonName.localeCompare(b.commonName, 'id'));
    return includeInactive ? items : items.filter((s) => s.isActive);
  } catch (err) {
    console.warn('Firestore species read fallback to catalog:', err);
    return DEFAULT_SPECIES.filter((s) => includeInactive || s.isActive);
  }
}

export async function getAllCareTemplatesCatalog(): Promise<CareTemplate[]> {
  try {
    const snap = await getDocs(collection(db, 'care_templates'));
    if (snap.empty) {
      const current = auth.currentUser;
      if (current && (await isCallerAdmin(current.uid, current.email))) {
        await Promise.all(
          DEFAULT_CARE_TEMPLATES.map((tpl) =>
            setDoc(doc(db, 'care_templates', String(tpl.id)), {
              ...tpl,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          )
        );
      }
      return DEFAULT_CARE_TEMPLATES;
    }
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: Number(data.id),
          slug: String(data.slug),
          title: String(data.title),
          description: String(data.description || ''),
          speciesCategory: String(data.speciesCategory || 'Petarung'),
          targetSpeciesSlugs: Array.isArray(data.targetSpeciesSlugs)
            ? data.targetSpeciesSlugs.map(String)
            : [],
          isActive: data.isActive !== false,
          items: Array.isArray(data.items) ? data.items : [],
        } as CareTemplate;
      })
      .filter((t) => t.isActive)
      .sort((a, b) => a.id - b.id);
  } catch (err) {
    console.warn('Firestore care_templates read fallback to catalog:', err);
    return DEFAULT_CARE_TEMPLATES;
  }
}

export async function getAllWeatherRulesCatalog(
  includeInactive = false
): Promise<WeatherRuleRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'weather_rules'));
    if (snap.empty) {
      const current = auth.currentUser;
      if (current && (await isCallerAdmin(current.uid, current.email))) {
        await Promise.all(
          DEFAULT_WEATHER_RULES.map((rule) =>
            setDoc(doc(db, 'weather_rules', String(rule.id)), {
              ...rule,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          )
        );
      }
      return DEFAULT_WEATHER_RULES.filter((r) => includeInactive || r.isActive);
    }
    const items = snap.docs.map((d) => mapWeatherRuleDoc(d.data()));
    items.sort((a, b) => b.priority - a.priority);
    return includeInactive ? items : items.filter((r) => r.isActive);
  } catch (err) {
    console.warn('Firestore weather_rules read fallback to catalog:', err);
    return DEFAULT_WEATHER_RULES.filter((r) => includeInactive || r.isActive);
  }
}

export async function getUserBirdsMap(uid: string): Promise<
  Map<
    number,
    {
      id: number;
      name: string;
      speciesId: number;
      speciesName: string;
      speciesSlug: string;
      speciesCategory: string;
      conditionStatus: string;
      ownershipStatus: string;
      isCompetitionReady: boolean;
      recommendedSunMinutes: number;
      primaryPhotoId: number | null;
      primaryPhotoUrl: string | null;
    }
  >
> {
  const [birdDocs, speciesList] = await Promise.all([
    listUserSubcollectionDocs(uid, 'birds'),
    getAllSpeciesCatalog(true),
  ]);
  const speciesMap = new Map(speciesList.map((s) => [s.id, s]));
  const result = new Map();
  for (const { data } of birdDocs) {
    const birdId = Number(data.id);
    const sp = speciesMap.get(Number(data.speciesId)) ?? speciesList[0];
    result.set(birdId, {
      id: birdId,
      name: String(data.name),
      speciesId: Number(data.speciesId),
      speciesName: sp?.commonName ?? 'Burung Kicau',
      speciesSlug: sp?.slug ?? 'murai-batu',
      speciesCategory: sp?.category ?? 'Petarung',
      conditionStatus: String(data.conditionStatus || 'Prima'),
      ownershipStatus: String(data.ownershipStatus || 'Dimiliki'),
      isCompetitionReady: Boolean(data.isCompetitionReady),
      recommendedSunMinutes: sp?.recommendedSunMinutes ?? 45,
      primaryPhotoId: typeof data.primaryPhotoId === 'number' ? data.primaryPhotoId : null,
      primaryPhotoUrl: (data.primaryPhotoUrl as string | null) ?? null,
    });
  }
  return result;
}

export async function syncBirdConditionStatusDoc(
  uid: string,
  birdId: number,
  conditionStatus: string
) {
  const path = `users/${uid}/birds/${birdId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'birds', String(birdId)), {
      conditionStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
