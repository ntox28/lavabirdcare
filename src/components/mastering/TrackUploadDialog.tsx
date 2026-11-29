import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { uploadCustomMasteringTrack } from '../../services/api';
import type { MasteringCategory, MasteringPhase } from '../../types/birdcare';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Select, Textarea } from '../ui/fields';
import {
  MASTERING_CATEGORIES,
  MASTERING_PHASES,
  formatFileSize,
} from './masteringConstants';

const MAX_CLIENT_AUDIO_BYTES = 15 * 1024 * 1024;

const uploadSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Judul audio minimal 2 karakter')
    .max(100, 'Maksimal 100 karakter'),
  sourceBirdName: z
    .string()
    .trim()
    .min(2, 'Nama sumber suara minimal 2 karakter')
    .max(60, 'Maksimal 60 karakter'),
  category: z.enum(['Tembakan', 'Roll Speed', 'Isian Variasi', 'Terapi & Relaksasi']),
  recommendedPhase: z.enum(['Harian', 'Mabung', 'Pra-Lomba', 'Pemulihan', 'Semua']),
  durationSeconds: z
    .number({ message: 'Durasi harus berupa angka detik' })
    .int()
    .min(1, 'Durasi minimal 1 detik')
    .max(3600, 'Durasi maksimal 3600 detik'),
  notes: z.string().trim().max(400, 'Maksimal 400 karakter').optional(),
});

type UploadFormValues = z.infer<typeof uploadSchema>;

interface TrackUploadDialogProps {
  open: boolean;
  onClose: () => void;
  onUploaded?: () => void;
}

export const TrackUploadDialog: React.FC<TrackUploadDialogProps> = ({
  open,
  onClose,
  onUploaded,
}) => {
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<UploadFormValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      title: '',
      sourceBirdName: '',
      category: 'Isian Variasi',
      recommendedPhase: 'Semua',
      durationSeconds: 30,
      notes: '',
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setFileError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_CLIENT_AUDIO_BYTES) {
      setFileError('Ukuran file maksimal 15 MB.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    const cleanBase = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (cleanBase.length >= 2) {
      setValue('title', cleanBase.slice(0, 100));
    }

    // Detect real duration from audio file metadata in browser
    const tempUrl = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.src = tempUrl;
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration >= 1) {
        setValue('durationSeconds', Math.min(3600, Math.round(probe.duration)));
      }
      URL.revokeObjectURL(tempUrl);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(tempUrl);
    };
  };

  const uploadMutation = useMutation({
    mutationFn: (values: UploadFormValues) => {
      if (!selectedFile) {
        throw new Error('Pilih file audio MP3, WAV, OGG, M4A, atau WebM.');
      }
      return uploadCustomMasteringTrack({
        file: selectedFile,
        title: values.title,
        sourceBirdName: values.sourceBirdName,
        category: values.category as MasteringCategory,
        recommendedPhase: values.recommendedPhase as MasteringPhase,
        durationSeconds: values.durationSeconds,
        notes: values.notes || null,
      });
    },
    onSuccess: (createdTrack) => {
      if (createdTrack.audioUrl.startsWith('local-idb://')) {
        toast.success('Audio masteran berhasil ditambahkan ke pustaka perangkat.');
      } else {
        toast.success('Audio masteran berhasil diunggah ke pustaka studio.');
      }
      queryClient.invalidateQueries({ queryKey: ['mastering-tracks'] });
      queryClient.invalidateQueries({ queryKey: ['admin-mastering-tracks'] });
      onUploaded?.();
      reset();
      setSelectedFile(null);
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal mengunggah audio.');
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Unggah Audio Masteran"
      description="Tambahkan berkas audio masteran (MP3, WAV, OGG, M4A, WebM, maksimal 15 MB) ke pustaka studio."
    >
      <form
        onSubmit={handleSubmit((values) => {
          if (!selectedFile) {
            setFileError('Pilih berkas audio terlebih dahulu.');
            return;
          }
          uploadMutation.mutate(values);
        })}
        className="space-y-4"
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Berkas Audio
          </label>
          <input
            type="file"
            accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac,audio/webm,.mp3,.wav,.ogg,.m4a,.webm"
            onChange={handleFileChange}
            className="block w-full rounded-lg border border-[#DDE5DC] bg-white px-3 py-2 text-xs text-[#14241B] file:mr-3 file:rounded-md file:border-0 file:bg-[#1B4332] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#FAF9F5] dark:border-[#243B2F] dark:bg-[#0C1611] dark:text-[#F2F5F0]"
          />
          {selectedFile && (
            <p className="mt-1 font-mono text-xs text-[#52665A] dark:text-[#9EB3A6]">
              {selectedFile.name} · {formatFileSize(selectedFile.size)}
            </p>
          )}
          {fileError && <p className="mt-1 text-xs text-[#B91C1C]">{fileError}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Judul Materi
            </label>
            <Input
              placeholder="Contoh: Cililin Tembakan Rapat"
              {...register('title')}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Sumber Suara Burung
            </label>
            <Input
              placeholder="Contoh: Burung Cililin"
              {...register('sourceBirdName')}
            />
            {errors.sourceBirdName && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {errors.sourceBirdName.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Kategori Materi
            </label>
            <Select {...register('category')}>
              {MASTERING_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Fase Rekomendasi
            </label>
            <Select {...register('recommendedPhase')}>
              {MASTERING_PHASES.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Durasi (Detik)
            </label>
            <Input
              type="number"
              min={1}
              max={3600}
              {...register('durationSeconds', { valueAsNumber: true })}
            />
            {errors.durationSeconds && (
              <p className="mt-1 text-xs text-[#B91C1C]">
                {errors.durationSeconds.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Catatan Penggunaan (Opsional)
          </label>
          <Textarea
            rows={2}
            placeholder="Catatan kapan waktu paling efektif untuk memutar audio ini..."
            {...register('notes')}
            className="min-h-[72px]"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={uploadMutation.isPending}>
            <Upload className="h-4 w-4" />
            <span>{uploadMutation.isPending ? 'Mengunggah...' : 'Unggah Audio'}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
