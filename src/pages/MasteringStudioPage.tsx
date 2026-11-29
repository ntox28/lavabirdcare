import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AudioLines,
  HardDriveDownload,
  History,
  ListMusic,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  fetchMasteringPlaylists,
  fetchMasteringTracks,
  fetchUserBirds,
} from '../services/api';
import { listCachedMasteringAudioEntries } from '../lib/offlineDb';
import type { MasteringPlaylist, MasteringTrack } from '../types/birdcare';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Skeleton } from '../components/ui/dialog';
import {
  MasteringPlayerPanel,
  playlistToPlaybackQueue,
  type ActivePlaybackQueue,
} from '../components/mastering/MasteringPlayerPanel';
import { TrackLibraryPanel } from '../components/mastering/TrackLibraryPanel';
import { PlaylistManagerPanel } from '../components/mastering/PlaylistManagerPanel';
import { MasteringSessionHistoryPanel } from '../components/mastering/MasteringSessionHistoryPanel';

type StudioTabKey = 'tracks' | 'playlists' | 'sessions';

export const MasteringStudioPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialBirdParam = Number.parseInt(searchParams.get('birdId') || '', 10);
  const initialBirdId =
    !Number.isNaN(initialBirdParam) && initialBirdParam > 0
      ? initialBirdParam
      : null;

  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<StudioTabKey>(
    initialBirdId ? 'playlists' : 'tracks'
  );
  const [selectedBirdFilter, setSelectedBirdFilter] = useState<number | null>(
    initialBirdId
  );
  const [activeQueue, setActiveQueue] = useState<ActivePlaybackQueue | null>(null);
  const [cachedTrackIds, setCachedTrackIds] = useState<Set<number>>(new Set());

  const refreshCachedIds = useCallback(async () => {
    const entries = await listCachedMasteringAudioEntries();
    setCachedTrackIds(new Set(entries.map((e) => e.trackId)));
  }, []);

  useEffect(() => {
    refreshCachedIds();
  }, [refreshCachedIds]);

  const { data: tracks = [], isLoading: tracksLoading } = useQuery({
    queryKey: ['mastering-tracks', firebaseUser?.uid ?? 'public'],
    queryFn: () => fetchMasteringTracks(),
    enabled: isAuthReady,
  });

  const { data: birdsData } = useQuery({
    queryKey: ['my-birds', firebaseUser?.uid, 'for-mastering'],
    queryFn: () => fetchUserBirds({ page: 1, pageSize: 50 }),
    enabled: Boolean(firebaseUser),
  });
  const birds = birdsData?.items ?? [];

  const { data: playlists = [], isLoading: playlistsLoading } = useQuery({
    queryKey: ['mastering-playlists', firebaseUser?.uid, selectedBirdFilter ?? 'all'],
    queryFn: () => fetchMasteringPlaylists(selectedBirdFilter ?? undefined),
    enabled: Boolean(firebaseUser),
  });

  const handlePlaySingleTrack = (track: MasteringTrack) => {
    setActiveQueue({
      playlistId: null,
      name: `Materi Tunggal · ${track.title}`,
      birdId: selectedBirdFilter,
      tracks: [{ track, repeatCount: 1 }],
      volumePercent: 45,
      timerMinutes: 30,
      gapSeconds: 5,
      loopMode: 'repeat_one',
    });
  };

  const handlePlayPlaylist = (playlist: MasteringPlaylist) => {
    setActiveQueue(playlistToPlaybackQueue(playlist));
  };

  const currentSingleTrackId =
    activeQueue && activeQueue.tracks.length === 1
      ? activeQueue.tracks[0].track.id
      : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#B58328] dark:text-[#D4A64A]">
            Fase 6 · Audio Pemasteran &amp; Mode Offline
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#14241B] sm:text-3xl dark:text-[#F2F5F0]">
            Mastering Studio
          </h2>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Putar audio masteran berkualitas dengan jeda alami, playlist per burung,
            timer sesi, serta simpan offline di perangkat.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#52665A] dark:text-[#9EB3A6]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AudioLines className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
            <span className="font-mono tabular-nums font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              {tracks.length}
            </span>{' '}
            materi
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <HardDriveDownload className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
            <span className="font-mono tabular-nums font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              {cachedTrackIds.size}
            </span>{' '}
            tersimpan offline
          </span>
        </div>
      </div>

      {/* Active Audio Studio Deck */}
      <MasteringPlayerPanel
        queue={activeQueue}
        birds={birds}
        isAuthenticated={Boolean(firebaseUser)}
        defaultBirdId={selectedBirdFilter}
      />

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1.5 dark:bg-[#1A2D23]">
        <button
          type="button"
          onClick={() => setActiveTab('tracks')}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'tracks'
              ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
              : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
          }`}
        >
          <AudioLines className="h-4 w-4" />
          <span>Pustaka Audio ({tracks.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('playlists')}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'playlists'
              ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
              : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
          }`}
        >
          <ListMusic className="h-4 w-4" />
          <span>
            Playlist Burung{firebaseUser ? ` (${playlists.length})` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sessions')}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'sessions'
              ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
              : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
          }`}
        >
          <History className="h-4 w-4" />
          <span>Riwayat Sesi</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'tracks' &&
        (tracksLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        ) : (
          <TrackLibraryPanel
            tracks={tracks}
            cachedTrackIds={cachedTrackIds}
            activeTrackId={currentSingleTrackId}
            isAuthenticated={Boolean(firebaseUser)}
            onPlayTrack={handlePlaySingleTrack}
            onCacheChanged={refreshCachedIds}
          />
        ))}

      {activeTab === 'playlists' &&
        (!firebaseUser ? (
          <Card className="mx-auto max-w-lg p-8 text-center">
            <ListMusic className="mx-auto h-10 w-10 text-[#1B4332] dark:text-[#52B788]" />
            <h3 className="mt-4 font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Masuk untuk Mengelola Playlist Burung
            </h3>
            <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
              Susun playlist khusus per burung, simpan volume aman, dan unduh seluruh materi
              ke perangkat untuk pemasteran offline.
            </p>
            <div className="mt-6 flex justify-center">
              <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
                <LogIn className="h-4 w-4" />
                <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              </Button>
            </div>
          </Card>
        ) : playlistsLoading ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : (
          <PlaylistManagerPanel
            playlists={playlists}
            tracks={tracks}
            birds={birds}
            cachedTrackIds={cachedTrackIds}
            selectedBirdFilter={selectedBirdFilter}
            onSelectBirdFilter={setSelectedBirdFilter}
            onPlayPlaylist={handlePlayPlaylist}
            onCacheChanged={refreshCachedIds}
          />
        ))}

      {activeTab === 'sessions' &&
        (!firebaseUser ? (
          <Card className="mx-auto max-w-lg p-8 text-center">
            <History className="mx-auto h-10 w-10 text-[#1B4332] dark:text-[#52B788]" />
            <h3 className="mt-4 font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Masuk untuk Melihat Riwayat Sesi
            </h3>
            <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
              Catat durasi sesi pemasteran dan respons burung setiap hari untuk mengukur
              efektivitas materi suara.
            </p>
            <div className="mt-6 flex justify-center">
              <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
                <LogIn className="h-4 w-4" />
                <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              </Button>
            </div>
          </Card>
        ) : (
          <MasteringSessionHistoryPanel
            birds={birds}
            fixedBirdId={selectedBirdFilter ?? undefined}
          />
        ))}
    </div>
  );
};
