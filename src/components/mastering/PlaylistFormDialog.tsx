import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type {
  MasteringLoopMode,
  MasteringPhase,
  MasteringPlaylist,
  MasteringTrack,
  UserBird,
} from '../../types/birdcare';
import {
  createMasteringPlaylist,
  updateMasteringPlaylist,
} from '../../services/api';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Select, Textarea } from '../ui/fields';
import {
  MASTERING_LOOP_MODES,
  MASTERING_PHASES,
  formatAudioSeconds,
} from './masteringConstants';

const playlistFormSchema = z.object({
  birdId: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(2, 'Nama playlist minimal 2 karakter')
    .max(80, 'Maksimal 80 karakter'),
  description: z.string().trim().max(300, 'Maksimal 300 karakter').optional(),
  targetPhase: z.enum(['Harian', 'Mabung', 'Pra-Lomba', 'Pemulihan', 'Semua']),
  defaultVolumePercent: z.number().int().min(5).max(100),
  defaultTimerMinutes: z.number().int().min(5).max(240),
  gapSeconds: z.number().int().min(0).max(60),
  loopMode: z.enum(['repeat_all', 'repeat_one', 'once']),
});

type PlaylistFormValues = z.infer<typeof playlistFormSchema>;

interface DraftPlaylistItem {
  track: MasteringTrack;
  repeatCount: number;
}

interface PlaylistFormDialogProps {
  open: boolean;
  onClose: () => void;
  editingPlaylist: MasteringPlaylist | null;
  tracks: MasteringTrack[];
  birds: UserBird[];
  defaultBirdId?: number | null;
}

export const PlaylistFormDialog: React.FC<PlaylistFormDialogProps> = ({
  open,
  onClose,
  editingPlaylist,
  tracks,
  birds,
  defaultBirdId,
}) => {
  const queryClient = useQueryClient();
  const [selectedTracks, setSelectedTracks] = useState<DraftPlaylistItem[]>([]);
  const [trackToAddId, setTrackToAddId] = useState<string>('');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<PlaylistFormValues>({
    resolver: zodResolver(playlistFormSchema),
    defaultValues: {
      birdId: defaultBirdId ? String(defaultBirdId) : '',
      name: '',
      description: '',
      targetPhase: 'Harian',
      defaultVolumePercent: 45,
      defaultTimerMinutes: 30,
      gapSeconds: 5,
      loopMode: 'repeat_all',
    },
  });

  const watchedVolume = watch('defaultVolumePercent');

  useEffect(() => {
    if (!open) return;
    if (editingPlaylist) {
      reset({
        birdId: editingPlaylist.birdId ? String(editingPlaylist.birdId) : '',
        name: editingPlaylist.name,
        description: editingPlaylist.description ?? '',
        targetPhase: (editingPlaylist.targetPhase as MasteringPhase) || 'Harian',
        defaultVolumePercent: editingPlaylist.defaultVolumePercent,
        defaultTimerMinutes: editingPlaylist.defaultTimerMinutes,
        gapSeconds: editingPlaylist.gapSeconds,
        loopMode: (editingPlaylist.loopMode as MasteringLoopMode) || 'repeat_all',
      });
      setSelectedTracks(
        editingPlaylist.items.map((item) => ({
          track: item.track,
          repeatCount: item.repeatCount || 1,
        }))
      );
    } else {
      reset({
        birdId: defaultBirdId ? String(defaultBirdId) : '',
        name: '',
        description: '',
        targetPhase: 'Harian',
        defaultVolumePercent: 45,
        defaultTimerMinutes: 30,
        gapSeconds: 5,
        loopMode: 'repeat_all',
      });
      setSelectedTracks([]);
    }
    if (tracks.length > 0) {
      setTrackToAddId(String(tracks[0].id));
    }
  }, [open, editingPlaylist, defaultBirdId, reset, tracks]);

  const mutation = useMutation({
    mutationFn: (values: PlaylistFormValues) => {
      const payload = {
        birdId: values.birdId ? Number(values.birdId) : null,
        name: values.name,
        description: values.description || null,
        targetPhase: values.targetPhase as MasteringPhase,
        defaultVolumePercent: values.defaultVolumePercent,
        defaultTimerMinutes: values.defaultTimerMinutes,
        gapSeconds: values.gapSeconds,
        loopMode: values.loopMode as MasteringLoopMode,
        trackItems: selectedTracks.map((item) => ({
          trackId: item.track.id,
          repeatCount: item.repeatCount,
        })),
      };
      if (editingPlaylist) {
        return updateMasteringPlaylist(editingPlaylist.id, payload);
      }
      return createMasteringPlaylist(payload);
    },
    onSuccess: () => {
      toast.success(
        editingPlaylist
          ? 'Playlist pemasteran berhasil diperbarui.'
          : 'Playlist pemasteran baru berhasil dibuat.'
      );
      queryClient.invalidateQueries({ queryKey: ['mastering-playlists'] });
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan playlist.');
    },
  });

  const handleAddTrack = () => {
    const id = Number(trackToAddId);
    const found = tracks.find((t) => t.id === id);
    if (!found) return;
    setSelectedTracks((prev) => [...prev, { track: found, repeatCount: 1 }]);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= selectedTracks.length) return;
    setSelectedTracks((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingPlaylist ? 'Edit Playlist Pemasteran' : 'Buat Playlist Pemasteran'}
      description="Susun urutan materi masteran, jeda alami antar lagu, volume aman, dan target burung."
      maxWidthClass="max-w-2xl"
    >
      <form
        onSubmit={handleSubmit((values) => {
          if (selectedTracks.length === 0) {
            toast.error('Tambahkan minimal satu trek audio ke dalam playlist.');
            return;
          }
          mutation.mutate(values);
        })}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Nama Playlist
            </label>
            <Input
              placeholder="Contoh: Kombinasi Tembakan Mabung"
              {...register('name')}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Burung Target
            </label>
            <Select {...register('birdId')}>
              <option value="">Umum (Semua Burung)</option>
              {birds.map((bird) => (
                <option key={bird.id} value={bird.id}>
                  {bird.name} ({bird.species.commonName})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Fase Pemasteran
            </label>
            <Select {...register('targetPhase')}>
              {MASTERING_PHASES.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Mode Pengulangan
            </label>
            <Select {...register('loopMode')}>
              {MASTERING_LOOP_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Volume Bawaan ({watchedVolume}%)
            </label>
            <Input
              type="number"
              min={5}
              max={100}
              {...register('defaultVolumePercent', { valueAsNumber: true })}
            />
            {Number(watchedVolume) > 70 && (
              <p className="mt-1 text-[11px] text-[#B58328] dark:text-[#D4A64A]">
                Disarankan maksimal 50–65% agar burung tenang menyimak.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Timer (Menit)
              </label>
              <Input
                type="number"
                min={5}
                max={240}
                {...register('defaultTimerMinutes', { valueAsNumber: true })}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Jeda (Detik)
              </label>
              <Input
                type="number"
                min={0}
                max={60}
                {...register('gapSeconds', { valueAsNumber: true })}
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Deskripsi Singkat (Opsional)
          </label>
          <Textarea
            rows={2}
            placeholder="Catatan pengaturan krodong atau jarak speaker..."
            {...register('description')}
            className="min-h-[68px]"
          />
        </div>

        {/* Track Sequence Builder */}
        <div className="rounded-xl border border-[#DDE5DC] bg-[#FAF9F5] p-4 dark:border-[#243B2F] dark:bg-[#0C1611]">
          <p className="text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Daftar Materi Audio ({selectedTracks.length} trek)
          </p>

          <div className="mt-2.5 flex gap-2">
            <Select
              value={trackToAddId}
              onChange={(e) => setTrackToAddId(e.target.value)}
              className="flex-1"
            >
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} — {t.category} ({formatAudioSeconds(t.durationSeconds)})
                </option>
              ))}
            </Select>
            <Button type="button" variant="outline" size="sm" onClick={handleAddTrack}>
              <Plus className="h-4 w-4" />
              <span>Tambah</span>
            </Button>
          </div>

          {selectedTracks.length === 0 ? (
            <p className="mt-3 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              Belum ada materi ditambahkan. Pilih audio di atas lalu klik Tambah.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {selectedTracks.map((item, idx) => (
                <li
                  key={`${item.track.id}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DDE5DC] bg-white px-3 py-2 text-xs dark:border-[#243B2F] dark:bg-[#13211A]"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-mono font-semibold text-[#52665A] dark:text-[#9EB3A6]">
                      #{idx + 1}
                    </span>{' '}
                    <span className="font-medium text-[#14241B] dark:text-[#F2F5F0]">
                      {item.track.title}
                    </span>
                    <span className="ml-1.5 text-[#52665A] dark:text-[#9EB3A6]">
                      ({item.track.sourceBirdName})
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                      Ulang
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={item.repeatCount}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                        setSelectedTracks((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, repeatCount: val } : row
                          )
                        );
                      }}
                      className="min-h-[34px] w-14 px-2 py-1 text-center font-mono text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      aria-label="Naikkan urutan"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={idx === selectedTracks.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      aria-label="Turunkan urutan"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setSelectedTracks((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Hapus trek dari playlist"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#B91C1C]" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            <Save className="h-4 w-4" />
            <span>
              {mutation.isPending
                ? 'Menyimpan...'
                : editingPlaylist
                  ? 'Perbarui Playlist'
                  : 'Simpan Playlist'}
            </span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
