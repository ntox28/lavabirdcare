import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AudioLines, ExternalLink, ListMusic, Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import type { BirdDetail, MasteringPlaylist } from '../../types/birdcare';
import {
  fetchMasteringPlaylists,
  fetchMasteringTracks,
} from '../../services/api';
import { listCachedMasteringAudioEntries } from '../../lib/offlineDb';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/dialog';
import { PlaylistManagerPanel } from './PlaylistManagerPanel';
import { MasteringSessionHistoryPanel } from './MasteringSessionHistoryPanel';
import {
  MasteringPlayerPanel,
  playlistToPlaybackQueue,
  type ActivePlaybackQueue,
} from './MasteringPlayerPanel';

interface BirdMasteringDetailTabProps {
  bird: BirdDetail;
}

export const BirdMasteringDetailTab: React.FC<BirdMasteringDetailTabProps> = ({
  bird,
}) => {
  const [activeQueue, setActiveQueue] = useState<ActivePlaybackQueue | null>(null);
  const [cachedTrackIds, setCachedTrackIds] = useState<Set<number>>(new Set());

  const refreshCachedIds = useCallback(async () => {
    const entries = await listCachedMasteringAudioEntries();
    setCachedTrackIds(new Set(entries.map((e) => e.trackId)));
  }, []);

  useEffect(() => {
    refreshCachedIds();
  }, [refreshCachedIds]);

  const { data: tracks = [] } = useQuery({
    queryKey: ['mastering-tracks'],
    queryFn: () => fetchMasteringTracks(),
  });

  const { data: playlists = [], isLoading: playlistsLoading } = useQuery({
    queryKey: ['mastering-playlists', bird.id],
    queryFn: () => fetchMasteringPlaylists(bird.id),
  });

  return (
    <div className="space-y-6">
      {/* Summary & Quick Launch Header */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#B58328] dark:text-[#D4A64A]">
              Program Pemasteran · {bird.name} ({bird.species.commonName})
            </p>
            <h3 className="mt-1 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kebiasaan &amp; Fokus Materi Suara
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
              {bird.careProfile?.masteringHabit ||
                bird.species.masteringGuide}
            </p>
          </div>

          <Link to={`/mastering?birdId=${bird.id}`} className="shrink-0">
            <Button variant="outline" size="sm">
              <AudioLines className="h-4 w-4" />
              <span>Buka Mastering Studio</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </Card>

      {/* Inline Player if a playlist is launched from Bird Detail */}
      {activeQueue && (
        <MasteringPlayerPanel
          queue={activeQueue}
          birds={[bird]}
          isAuthenticated
          defaultBirdId={bird.id}
        />
      )}

      {/* Bird Playlists */}
      {playlistsLoading ? (
        <Skeleton className="h-44 w-full" />
      ) : playlists.length === 0 ? (
        <Card className="p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F0] text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]">
                <ListMusic className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Belum ada playlist khusus untuk {bird.name}
                </h4>
                <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Susun daftar materi cililin, kenari, atau terapi alam agar mudah diputar
                  setiap sesi perawatan.
                </p>
              </div>
            </div>
            <Link to={`/mastering?birdId=${bird.id}`}>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                <span>Atur Playlist di Studio</span>
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <PlaylistManagerPanel
          playlists={playlists}
          tracks={tracks}
          birds={[bird]}
          cachedTrackIds={cachedTrackIds}
          selectedBirdFilter={bird.id}
          onPlayPlaylist={(pl: MasteringPlaylist) =>
            setActiveQueue(playlistToPlaybackQueue(pl))
          }
          onCacheChanged={refreshCachedIds}
        />
      )}

      {/* Bird Session History */}
      <MasteringSessionHistoryPanel birds={[bird]} fixedBirdId={bird.id} />
    </div>
  );
};
