import React, { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  Check,
  ImagePlus,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteBirdPhoto,
  updateBirdPhoto,
  uploadBirdPhotos,
} from '../services/api';
import {
  optimizeImageForUpload,
  validateImageFileClient,
} from '../lib/imageOptimize';
import type { BirdPhoto } from '../types/birdcare';
import { ProtectedBirdPhoto } from './ProtectedBirdPhoto';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { Input } from './ui/fields';

interface PendingFileItem {
  id: string;
  file: File;
  previewUrl: string;
}

interface BirdPhotoGalleryProps {
  birdId: number;
  birdName: string;
  photos: BirdPhoto[];
}

export const BirdPhotoGallery: React.FC<BirdPhotoGalleryProps> = ({
  birdId,
  birdName,
  photos,
}) => {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingFiles, setPendingFiles] = useState<PendingFileItem[]>([]);
  const [caption, setCaption] = useState('');
  const [setAsPrimary, setSetAsPrimary] = useState(photos.length === 0);
  const [isOptimizing, setIsOptimizing] = useState(false);

  const [replacingPhotoId, setReplacingPhotoId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<BirdPhoto | null>(null);
  const [editingCaptionId, setEditingCaptionId] = useState<number | null>(null);
  const [editingCaptionValue, setEditingCaptionValue] = useState('');

  const invalidateBirdQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['bird-detail', birdId] });
    queryClient.invalidateQueries({ queryKey: ['my-birds'] });
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const files = pendingFiles.map((item) => item.file);
      return uploadBirdPhotos(birdId, files, {
        isPrimary: setAsPrimary,
        caption: caption.trim() || undefined,
      });
    },
    onSuccess: (uploaded) => {
      toast.success(`${uploaded.length} foto berhasil diunggah.`);
      for (const item of pendingFiles) {
        URL.revokeObjectURL(item.previewUrl);
      }
      setPendingFiles([]);
      setCaption('');
      setSetAsPrimary(false);
      invalidateBirdQueries();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal mengunggah foto.');
    },
  });

  const updatePhotoMutation = useMutation({
    mutationFn: (params: {
      photoId: number;
      isPrimary?: boolean;
      caption?: string | null;
      replacementFile?: File;
    }) =>
      updateBirdPhoto(birdId, params.photoId, {
        isPrimary: params.isPrimary,
        caption: params.caption,
        replacementFile: params.replacementFile,
      }),
    onSuccess: (_data, vars) => {
      if (vars.isPrimary) {
        toast.success('Foto utama burung berhasil diperbarui.');
      } else if (vars.replacementFile) {
        toast.success('Foto berhasil diganti.');
      } else {
        toast.success('Keterangan foto berhasil disimpan.');
      }
      setEditingCaptionId(null);
      setReplacingPhotoId(null);
      invalidateBirdQueries();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal memperbarui foto.');
      setReplacingPhotoId(null);
    },
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (photoId: number) => deleteBirdPhoto(birdId, photoId),
    onSuccess: () => {
      toast.success('Foto berhasil dihapus.');
      setConfirmDeleteId(null);
      invalidateBirdQueries();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus foto.');
      setConfirmDeleteId(null);
    },
  });

  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;

    const remainingSlots = Math.max(0, 12 - photos.length - pendingFiles.length);
    if (remainingSlots <= 0) {
      toast.error('Maksimal 12 foto per burung.');
      return;
    }

    const slice = selected.slice(0, Math.min(5, remainingSlots));
    setIsOptimizing(true);
    try {
      const prepared: PendingFileItem[] = [];
      for (const file of slice) {
        const err = validateImageFileClient(file);
        if (err) {
          toast.error(err);
          continue;
        }
        const optimized = await optimizeImageForUpload(file);
        prepared.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file: optimized,
          previewUrl: URL.createObjectURL(optimized),
        });
      }
      if (prepared.length > 0) {
        setPendingFiles((prev) => [...prev, ...prepared].slice(0, 5));
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleRemovePending = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleReplaceFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !replacingPhotoId) return;

    const err = validateImageFileClient(file);
    if (err) {
      toast.error(err);
      setReplacingPhotoId(null);
      return;
    }

    try {
      const optimized = await optimizeImageForUpload(file);
      await updatePhotoMutation.mutateAsync({
        photoId: replacingPhotoId,
        replacementFile: optimized,
      });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengganti foto.');
      setReplacingPhotoId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Unggah Foto {birdName}
            </h3>
            <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              Mendukung JPG, PNG, atau WebP (maks. 5 MB per foto, otomatis dioptimalkan
              untuk tampilan seluler). Total tersimpan:{' '}
              <span className="font-mono tabular-nums">{photos.length}/12</span>
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={handleSelectFiles}
          />
          <input
            ref={replaceInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleReplaceFileSelected}
          />

          <Button
            type="button"
            variant="outline"
            disabled={isOptimizing || photos.length >= 12}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="h-4 w-4" />
            <span>{isOptimizing ? 'Mengoptimalkan...' : 'Pilih Foto'}</span>
          </Button>
        </div>

        {/* Preview Queue Before Upload */}
        {pendingFiles.length > 0 && (
          <div className="mt-5 space-y-4 border-t border-[#DDE5DC] pt-5 dark:border-[#243B2F]">
            <p className="text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Pratinjau Sebelum Unggah ({pendingFiles.length} foto siap)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {pendingFiles.map((item, index) => (
                <div
                  key={item.id}
                  className="relative aspect-square overflow-hidden rounded-lg border border-[#DDE5DC] bg-[#F1F5F0] dark:border-[#243B2F] dark:bg-[#1A2D23]"
                >
                  <img
                    src={item.previewUrl}
                    alt={`Pratinjau foto ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label="Hapus dari antrean unggah"
                    onClick={() => handleRemovePending(item.id)}
                    className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <span className="absolute bottom-1.5 left-1.5 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-white tabular-nums">
                    {Math.round(item.file.size / 1024)} KB
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Keterangan Foto Pertama (Opsional)
                </label>
                <Input
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={160}
                  placeholder="Contoh: Kondisi bulu setelah mabung ke-2"
                />
              </div>

              <div className="flex items-end">
                <label className="flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/60 px-3.5 py-2 dark:border-[#243B2F] dark:bg-[#1A2D23]/60">
                  <input
                    type="checkbox"
                    checked={setAsPrimary}
                    onChange={(e) => setSetAsPrimary(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#1B4332]"
                  />
                  <span className="text-xs font-medium text-[#14241B] dark:text-[#F2F5F0]">
                    Jadikan foto pertama sebagai foto utama
                  </span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  for (const item of pendingFiles) URL.revokeObjectURL(item.previewUrl);
                  setPendingFiles([]);
                }}
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={uploadMutation.isPending}
                onClick={() => uploadMutation.mutate()}
              >
                <Camera className="h-4 w-4" />
                <span>
                  {uploadMutation.isPending ? 'Mengunggah...' : 'Unggah ke Galeri'}
                </span>
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Gallery Grid */}
      {photos.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F0] text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]">
            <Camera className="h-6 w-6" />
          </div>
          <h4 className="mt-4 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Belum ada foto tersimpan
          </h4>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Unggah foto burung untuk mendokumentasikan postur, warna bulu, nomor ring,
            dan perkembangan kondisinya.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo) => (
            <Card key={photo.id} className="flex flex-col overflow-hidden">
              <button
                type="button"
                onClick={() => setPreviewPhoto(photo)}
                className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F5F0] text-left cursor-pointer dark:bg-[#1A2D23]"
              >
                <ProtectedBirdPhoto
                  src={photo.url}
                  alt={photo.caption || `Foto ${birdName}`}
                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                />
              </button>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={
                        photo.isPrimary
                          ? 'font-semibold text-[#B58328] dark:text-[#D4A64A]'
                          : 'text-[#52665A] dark:text-[#9EB3A6]'
                      }
                    >
                      {photo.isPrimary ? 'Foto Utama' : 'Foto Galeri'}
                    </span>
                    <span className="font-mono text-[#52665A] tabular-nums dark:text-[#9EB3A6]">
                      {Math.round(photo.fileSizeBytes / 1024)} KB
                    </span>
                  </div>

                  {editingCaptionId === photo.id ? (
                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        value={editingCaptionValue}
                        onChange={(e) => setEditingCaptionValue(e.target.value)}
                        maxLength={160}
                        placeholder="Keterangan foto..."
                        className="min-h-[36px] text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          updatePhotoMutation.mutate({
                            photoId: photo.id,
                            caption: editingCaptionValue.trim() || null,
                          })
                        }
                        disabled={updatePhotoMutation.isPending}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCaptionId(photo.id);
                        setEditingCaptionValue(photo.caption ?? '');
                      }}
                      className="mt-2 block w-full text-left text-xs text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0] cursor-pointer"
                    >
                      {photo.caption || 'Tambah keterangan foto...'}
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
                  <div className="flex items-center gap-1.5">
                    {!photo.isPrimary && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={updatePhotoMutation.isPending}
                        onClick={() =>
                          updatePhotoMutation.mutate({
                            photoId: photo.id,
                            isPrimary: true,
                          })
                        }
                      >
                        <Star className="h-3.5 w-3.5 text-[#B58328]" />
                        <span>Jadikan Utama</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={updatePhotoMutation.isPending}
                      onClick={() => {
                        setReplacingPhotoId(photo.id);
                        replaceInputRef.current?.click();
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Ganti</span>
                    </Button>
                  </div>

                  {confirmDeleteId === photo.id ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={deletePhotoMutation.isPending}
                        onClick={() => deletePhotoMutation.mutate(photo.id)}
                      >
                        Hapus
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Batal
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDeleteId(photo.id)}
                      className="text-[#B91C1C] hover:text-[#991B1B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      <Dialog
        open={Boolean(previewPhoto)}
        onClose={() => setPreviewPhoto(null)}
        title={previewPhoto?.caption || `Foto ${birdName}`}
        maxWidthClass="max-w-3xl"
      >
        {previewPhoto && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-[#DDE5DC] bg-[#0C1611] dark:border-[#243B2F]">
              <ProtectedBirdPhoto
                src={previewPhoto.url}
                alt={previewPhoto.caption || birdName}
                className="max-h-[70vh] w-full object-contain"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-[#52665A] dark:text-[#9EB3A6]">
              <span>
                {previewPhoto.isPrimary ? 'Foto Utama' : 'Foto Galeri'} ·{' '}
                {previewPhoto.mimeType}
              </span>
              <span className="font-mono tabular-nums">
                {Math.round(previewPhoto.fileSizeBytes / 1024)} KB
              </span>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
