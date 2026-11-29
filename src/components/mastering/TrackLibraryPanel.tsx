import React, { useMemo, useState } from 'react';
import {
  AudioLines,
  HardDriveDownload,
  Loader2,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { MasteringTrack } from '../../types/birdcare';
import {
  deleteCustomMasteringTrack,
  downloadTrackForOffline,
} from '../../services/api';
import { removeCachedMasteringAudioBlob } from '../../lib/offlineDb';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Input, Select } from '../ui/fields';
import { TrackUploadDialog } from './TrackUploadDialog';
import {
  MASTERING_CATEGORIES,
  MASTERING_PHASES,
  formatAudioSeconds,
  formatFileSize,
} from './masteringConstants';

interface TrackLibraryPanelProps {
  tracks: MasteringTrack[];
  cachedTrackIds: Set<number>;
  activeTrackId?: number | null;
  isAuthenticated: boolean;
  onPlayTrack: (track: MasteringTrack) => void;
  onCacheChanged: () => void;
}

export const TrackLibraryPanel: React.FC<TrackLibraryPanelProps> = ({
  tracks,
  cachedTrackIds,
  activeTrackId,
  isAuthenticated,
  onPlayTrack,
  onCacheChanged,
}) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [phaseFilter, setPhaseFilter] = useState<string>('Semua');
  const [offlineOnly, setOfflineOnly] = useState(false);
  const [cachingTrackId, setCachingTrackId] = useState<number | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const filteredTracks = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tracks.filter((t) => {
      if (categoryFilter !== 'Semua' && t.category !== categoryFilter) return false;
      if (
        phaseFilter !== 'Semua' &&
        t.recommendedPhase !== phaseFilter &&
        t.recommendedPhase !== 'Semua'
      ) {
        return false;
      }
      if (offlineOnly && !cachedTrackIds.has(t.id)) return false;
      if (
        term &&
        !t.title.toLowerCase().includes(term) &&
        !t.sourceBirdName.toLowerCase().includes(term) &&
        !(t.notes?.toLowerCase().includes(term) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [tracks, search, categoryFilter, phaseFilter, offlineOnly, cachedTrackIds]);

  const deleteTrackMutation = useMutation({
    mutationFn: (trackId: number) => deleteCustomMasteringTrack(trackId),
    onSuccess: () => {
      toast.success('Audio pribadi berhasil dihapus.');
      queryClient.invalidateQueries({ queryKey: ['mastering-tracks'] });
      onCacheChanged();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus audio.');
    },
  });

  const handleToggleOfflineCache = async (track: MasteringTrack) => {
    if (cachedTrackIds.has(track.id)) {
      await removeCachedMasteringAudioBlob(track.id);
      toast.success(`Cache offline "${track.title}" dihapus.`);
      onCacheChanged();
      return;
    }

    setCachingTrackId(track.id);
    try {
      await downloadTrackForOffline(track);
      toast.success(`"${track.title}" siap diputar secara offline.`);
      onCacheChanged();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyimpan audio ke cache offline.'
      );
    } finally {
      setCachingTrackId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Pustaka Audio Pemasteran
          </h3>
          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Simpan materi ke IndexedDB agar tetap dapat diputar di lapangan tanpa sinyal.
          </p>
        </div>

        {isAuthenticated && (
          <Button type="button" size="sm" onClick={() => setUploadOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Unggah Audio Pribadi</span>
          </Button>
        )}
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D9184]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari cililin, kenari, terapi alam..."
              className="pl-9"
            />
          </div>

          <div className="sm:col-span-3">
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter kategori audio"
            >
              <option value="Semua">Semua Kategori</option>
              {MASTERING_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div className="sm:col-span-2">
            <Select
              value={phaseFilter}
              onChange={(e) => setPhaseFilter(e.target.value)}
              aria-label="Filter fase audio"
            >
              <option value="Semua">Semua Fase</option>
              {MASTERING_PHASES.filter((p) => p !== 'Semua').map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </Select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#DDE5DC] px-3 py-2 text-xs font-medium text-[#14241B] sm:col-span-2 dark:border-[#243B2F] dark:text-[#F2F5F0]">
            <input
              type="checkbox"
              checked={offlineOnly}
              onChange={(e) => setOfflineOnly(e.target.checked)}
              className="h-4 w-4 rounded accent-[#1B4332]"
            />
            <span className="truncate">Offline ({cachedTrackIds.size})</span>
          </label>
        </div>
      </Card>

      {/* Track List */}
      {filteredTracks.length === 0 ? (
        <Card className="p-8 text-center">
          <AudioLines className="mx-auto h-9 w-9 text-[#52665A] dark:text-[#9EB3A6]" />
          <p className="mt-3 text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
            Tidak ada audio pemasteran yang sesuai filter.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredTracks.map((track) => {
            const isCached = cachedTrackIds.has(track.id);
            const isCurrent = activeTrackId === track.id;
            const isBusy = cachingTrackId === track.id;

            return (
              <Card
                key={track.id}
                className={`flex flex-col justify-between p-4 transition-colors ${
                  isCurrent
                    ? 'border-[#1B4332] bg-[#F1F5F0]/60 dark:border-[#52B788] dark:bg-[#1A2D23]/60'
                    : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="truncate font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {track.title}
                      </h4>
                      <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        {track.sourceBirdName} · {track.category} · Fase{' '}
                        {track.recommendedPhase}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                      {formatAudioSeconds(track.durationSeconds)}
                    </span>
                  </div>

                  {track.notes && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
                      {track.notes}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
                  <div className="flex items-center gap-2 text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                    <span>
                      {track.isSystemDefault ? 'Bawaan Sistem' : 'Audio Pribadi'}
                    </span>
                    {track.fileSizeBytes && (
                      <>
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {formatFileSize(track.fileSizeBytes)}
                        </span>
                      </>
                    )}
                    {isCached && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-[#1B4332] dark:text-[#52B788]">
                          Tersimpan Offline
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant={isCurrent ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => onPlayTrack(track)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{isCurrent ? 'Aktif' : 'Putar'}</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleToggleOfflineCache(track)}
                      title={
                        isCached
                          ? 'Hapus dari penyimpanan offline'
                          : 'Simpan audio untuk mode offline'
                      }
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <HardDriveDownload
                          className={`h-3.5 w-3.5 ${
                            isCached ? 'text-[#1B4332] dark:text-[#52B788]' : ''
                          }`}
                        />
                      )}
                      <span className="hidden sm:inline">
                        {isCached ? 'Hapus Cache' : 'Offline'}
                      </span>
                    </Button>

                    {!track.isSystemDefault && isAuthenticated && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deleteTrackMutation.isPending}
                        onClick={() => deleteTrackMutation.mutate(track.id)}
                        aria-label={`Hapus audio ${track.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#B91C1C]" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <TrackUploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} />
    </div>
  );
};
