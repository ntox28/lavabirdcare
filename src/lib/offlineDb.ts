import Dexie, { type Table } from 'dexie';
import type {
  BirdSpecies,
  MasteringTrack,
  UserBird,
  UserProfile,
  WeatherForecastResponse,
} from '../types/birdcare';

export interface OfflineWeatherEntry {
  cacheKey: string;
  fetchedAt: string;
  payload: WeatherForecastResponse;
}

export interface OfflineMasteringAudioEntry {
  trackId: number;
  title: string;
  mimeType: string;
  fileSizeBytes: number;
  cachedAt: string;
  blob: Blob;
}

class LaVaBirdCareOfflineDB extends Dexie {
  species!: Table<BirdSpecies, number>;
  birds!: Table<UserBird, number>;
  profiles!: Table<UserProfile, string>;
  weatherCache!: Table<OfflineWeatherEntry, string>;
  masteringTracks!: Table<MasteringTrack, number>;
  masteringAudio!: Table<OfflineMasteringAudioEntry, number>;

  constructor() {
    super('LaVaBirdCareDB');
    this.version(1).stores({
      species: 'id, slug, commonName, category',
      birds: 'id, userUid, speciesId, conditionStatus',
      profiles: 'uid',
    });
    this.version(2).stores({
      species: 'id, slug, commonName, category',
      birds: 'id, userUid, speciesId, conditionStatus',
      profiles: 'uid',
      weatherCache: 'cacheKey, fetchedAt',
    });
    this.version(3).stores({
      species: 'id, slug, commonName, category',
      birds: 'id, userUid, speciesId, conditionStatus',
      profiles: 'uid',
      weatherCache: 'cacheKey, fetchedAt',
      masteringTracks: 'id, category, recommendedPhase',
      masteringAudio: 'trackId, cachedAt',
    });
  }
}

export const offlineDb = new LaVaBirdCareOfflineDB();

export async function cacheSpeciesList(items: BirdSpecies[]) {
  try {
    if (items.length > 0) {
      await offlineDb.species.bulkPut(items);
    }
  } catch (err) {
    console.warn('IndexedDB species cache skipped:', err);
  }
}

export async function getCachedSpeciesList(): Promise<BirdSpecies[]> {
  try {
    return await offlineDb.species.orderBy('commonName').toArray();
  } catch {
    return [];
  }
}

export async function getCachedSpeciesBySlug(slug: string): Promise<BirdSpecies | null> {
  try {
    const found = await offlineDb.species.where('slug').equals(slug).first();
    return found ?? null;
  } catch {
    return null;
  }
}

export async function cacheUserBirds(userUid: string, items: UserBird[]) {
  try {
    await offlineDb.transaction('rw', offlineDb.birds, async () => {
      await offlineDb.birds.where('userUid').equals(userUid).delete();
      if (items.length > 0) {
        await offlineDb.birds.bulkPut(items);
      }
    });
  } catch (err) {
    console.warn('IndexedDB birds cache skipped:', err);
  }
}

export async function getCachedUserBirds(userUid: string): Promise<UserBird[]> {
  try {
    return await offlineDb.birds.where('userUid').equals(userUid).toArray();
  } catch {
    return [];
  }
}

export async function cacheUserProfile(profile: UserProfile) {
  try {
    await offlineDb.profiles.put(profile);
  } catch (err) {
    console.warn('IndexedDB profile cache skipped:', err);
  }
}

export async function cacheWeatherForecast(
  cacheKey: string,
  payload: WeatherForecastResponse
) {
  try {
    await offlineDb.weatherCache.put({
      cacheKey,
      fetchedAt: payload.fetchedAt,
      payload,
    });
  } catch (err) {
    console.warn('IndexedDB weather cache skipped:', err);
  }
}

export async function getCachedWeatherForecast(
  cacheKey: string
): Promise<WeatherForecastResponse | null> {
  try {
    const found = await offlineDb.weatherCache.get(cacheKey);
    return found?.payload ?? null;
  } catch {
    return null;
  }
}

export async function cacheMasteringTracksList(tracks: MasteringTrack[]) {
  try {
    if (tracks.length > 0) {
      await offlineDb.masteringTracks.bulkPut(tracks);
    }
  } catch (err) {
    console.warn('IndexedDB masteringTracks cache skipped:', err);
  }
}

export async function getCachedMasteringTracksList(): Promise<MasteringTrack[]> {
  try {
    return await offlineDb.masteringTracks.toArray();
  } catch {
    return [];
  }
}

export async function cacheMasteringAudioBlob(entry: {
  trackId: number;
  title: string;
  mimeType: string;
  blob: Blob;
}) {
  await offlineDb.masteringAudio.put({
    trackId: entry.trackId,
    title: entry.title,
    mimeType: entry.mimeType || entry.blob.type || 'audio/wav',
    fileSizeBytes: entry.blob.size,
    cachedAt: new Date().toISOString(),
    blob: entry.blob,
  });
}

export async function getCachedMasteringAudioBlob(
  trackId: number
): Promise<OfflineMasteringAudioEntry | null> {
  try {
    const found = await offlineDb.masteringAudio.get(trackId);
    return found ?? null;
  } catch {
    return null;
  }
}

export async function listCachedMasteringAudioEntries(): Promise<
  Array<Omit<OfflineMasteringAudioEntry, 'blob'>>
> {
  try {
    const rows = await offlineDb.masteringAudio.toArray();
    return rows.map(({ blob: _blob, ...meta }) => meta);
  } catch {
    return [];
  }
}

export async function removeCachedMasteringAudioBlob(trackId: number) {
  try {
    await offlineDb.masteringAudio.delete(trackId);
  } catch (err) {
    console.warn('Failed to remove cached mastering audio:', err);
  }
}

export async function clearOfflineCache() {
  await Promise.all([
    offlineDb.species.clear(),
    offlineDb.birds.clear(),
    offlineDb.profiles.clear(),
    offlineDb.weatherCache.clear(),
    offlineDb.masteringTracks.clear(),
    offlineDb.masteringAudio.clear(),
  ]);
}

