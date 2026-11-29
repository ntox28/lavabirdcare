import React, { useState } from 'react';
import {
  HardDriveDownload,
  ListMusic,
  Loader2,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  MasteringPlaylist,
  MasteringTrack,
  UserBird,
} from '../../types/birdcare';
import {
  deleteMasteringPlaylist,
  downloadTrackForOffline,
} from '../../services/api';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Select } from '../ui/fields';
import { PlaylistFormDialog } from './PlaylistFormDialog';
import { getLoopModeLabel } from './masteringConstants';

interface PlaylistManagerPanelProps {
  playlists: MasteringPlaylist[];
  tracks: MasteringTrack[];
  birds: UserBird[];
  cachedTrackIds: Set<number>;
  selectedBirdFilter?: number | null;
  onSelectBirdFilter?: (birdId: number | null) => void;
  onPlayPlaylist: (playlist: MasteringPlaylist) => void;
  onCacheChanged: () => void;
}

export const PlaylistManagerPanel: React.FC<PlaylistManagerPanelProps> = ({
  playlists,
  tracks,
  birds,
  cachedTrackIds,
  selectedBirdFilter,
  onSelectBirdFilter,
  onPlayPlaylist,
  onCacheChanged,
}) => {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<MasteringPlaylist | null>(null);
  const [cachingPlaylistId, setCachingPlaylistId] = useState<number | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteMasteringPlaylist(id),
    onSuccess: () => {
      toast.success('Playlist pemasteran berhasil dihapus.');
      queryClient.invalidateQueries({ queryKey: ['mastering-playlists'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus playlist.');
    },
  });

  const handleDownloadPlaylistOffline = async (playlist: MasteringPlaylist) => {
    const missingTracks = playlist.items
      .map((i) => i.track)
      .filter((t) => !cachedTrackIds.has(t.id));

    if (missingTracks.length === 0) {
      toast.info('Seluruh materi di playlist ini sudah tersimpan offline.');
      return;
    }

    setCachingPlaylistId(playlist.id);
    try {
      const seen = new Set<number>();
      for (const track of missingTracks) {
        if (seen.has(track.id)) continue;
        seen.add(track.id);
        await downloadTrackForOffline(track);
      }
      toast.success(`Seluruh audio "${playlist.name}" siap diputar offline.`);
      onCacheChanged();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyimpan playlist ke cache offline.'
      );
    } finally {
      setCachingPlaylistId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Playlist Pemasteran Per Burung
          </h3>
          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Sesuaikan kombinasi suara isian, volume, jeda, dan fase perawatan setiap burung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSelectBirdFilter && birds.length > 0 && (
            <Select
              value={selectedBirdFilter ? String(selectedBirdFilter) : ''}
              onChange={(e) =>
                onSelectBirdFilter(e.target.value ? Number(e.target.value) : null)
              }
              aria-label="Filter playlist berdasarkan burung"
              className="w-48"
            >
              <option value="">Semua Burung</option>
              {birds.map((bird) => (
                <option key={bird.id} value={bird.id}>
                  {bird.name}
                </option>
              ))}
            </Select>
          )}

          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingPlaylist(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Buat Playlist</span>
          </Button>
        </div>
      </div>

      {playlists.length === 0 ? (
        <Card className="p-8 text-center">
          <ListMusic className="mx-auto h-9 w-9 text-[#52665A] dark:text-[#9EB3A6]" />
          <h4 className="mt-3 font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Belum Ada Playlist Pemasteran
          </h4>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Buat playlist khusus untuk burung mabung, persiapan lomba, atau pemasteran harian
            agar materi bisa diputar dalam satu klik.
          </p>
          <div className="mt-4 flex justify-center">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingPlaylist(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Buat Playlist Pertama</span>
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {playlists.map((pl) => {
            const allCached =
              pl.items.length > 0 &&
              pl.items.every((item) => cachedTrackIds.has(item.track.id));
            const isCaching = cachingPlaylistId === pl.id;

            return (
              <Card key={pl.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#B58328] dark:text-[#D4A64A]">
                        {pl.bird ? `${pl.bird.name} (${pl.bird.speciesName})` : 'Playlist Umum'} · Fase{' '}
                        {pl.targetPhase}
                      </p>
                      <h4 className="mt-1 truncate font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {pl.name}
                      </h4>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                      {pl.items.length} materi
                    </span>
                  </div>

                  {pl.description && (
                    <p className="mt-2 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      {pl.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    <span>
                      Vol:{' '}
                      <strong className="font-mono tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                        {pl.defaultVolumePercent}%
                      </strong>
                    </span>
                    <span>
                      Timer:{' '}
                      <strong className="font-mono tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                        {pl.defaultTimerMinutes} mnt
                      </strong>
                    </span>
                    <span>
                      Jeda:{' '}
                      <strong className="font-mono tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                        {pl.gapSeconds} dtk
                      </strong>
                    </span>
                    <span>{getLoopModeLabel(pl.loopMode)}</span>
                  </div>

                  {pl.items.length > 0 && (
                    <ol className="mt-3 space-y-1 border-t border-[#DDE5DC] pt-3 text-xs dark:border-[#243B2F]">
                      {pl.items.slice(0, 4).map((item, idx) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-[#14241B] dark:text-[#F2F5F0]"
                        >
                          <span className="truncate">
                            <span className="font-mono text-[#52665A] dark:text-[#9EB3A6]">
                              {idx + 1}.
                            </span>{' '}
                            {item.track.title}
                          </span>
                          <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                            {item.repeatCount}x
                          </span>
                        </li>
                      ))}
                      {pl.items.length > 4 && (
                        <li className="text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                          +{pl.items.length - 4} materi lainnya
                        </li>
                      )}
                    </ol>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={pl.items.length === 0}
                      onClick={() => onPlayPlaylist(pl)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Putar di Studio</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pl.items.length === 0 || isCaching || allCached}
                      onClick={() => handleDownloadPlaylistOffline(pl)}
                    >
                      {isCaching ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <HardDriveDownload
                          className={`h-3.5 w-3.5 ${
                            allCached ? 'text-[#1B4332] dark:text-[#52B788]' : ''
                          }`}
                        />
                      )}
                      <span>{allCached ? 'Sudah Offline' : 'Simpan Offline'}</span>
                    </Button>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingPlaylist(pl);
                        setDialogOpen(true);
                      }}
                      aria-label={`Edit playlist ${pl.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(pl.id)}
                      aria-label={`Hapus playlist ${pl.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#B91C1C]" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <PlaylistFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        editingPlaylist={editingPlaylist}
        tracks={tracks}
        birds={birds}
        defaultBirdId={selectedBirdFilter ?? null}
      />
    </div>
  );
};
