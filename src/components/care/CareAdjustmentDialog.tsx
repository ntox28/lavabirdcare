import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { upsertScheduleAdjustment } from '../../services/api';
import type { DailyChecklistItem } from '../../types/birdcare';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Textarea } from '../ui/fields';

interface CareAdjustmentDialogProps {
  open: boolean;
  onClose: () => void;
  item: DailyChecklistItem | null;
  targetDate: string;
}

export const CareAdjustmentDialog: React.FC<CareAdjustmentDialogProps> = ({
  open,
  onClose,
  item,
  targetDate,
}) => {
  const queryClient = useQueryClient();
  const [adjustedTime, setAdjustedTime] = useState('08:00');
  const [adjustedDuration, setAdjustedDuration] = useState('20');
  const [isSkipped, setIsSkipped] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open || !item) return;
    setAdjustedTime(item.adjustment?.adjustedTime || item.effectiveTime);
    setAdjustedDuration(
      String(
        item.adjustment?.adjustedDurationMinutes ?? item.effectiveDurationMinutes
      )
    );
    setIsSkipped(item.adjustment?.isSkipped ?? false);
    setReason(item.adjustment?.reason ?? '');
  }, [open, item]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!item) throw new Error('Aktivitas tidak ditemukan.');
      const parsedDuration = Number.parseInt(adjustedDuration, 10);
      return upsertScheduleAdjustment(item.scheduleId, {
        targetDate,
        adjustmentType: isSkipped ? 'skip' : 'reschedule',
        adjustedTime: isSkipped ? null : adjustedTime,
        adjustedDurationMinutes:
          !isSkipped && !Number.isNaN(parsedDuration) && parsedDuration > 0
            ? parsedDuration
            : null,
        reason: reason.trim() || null,
        isSkipped,
      });
    },
    onSuccess: () => {
      toast.success(`Penyesuaian khusus tanggal ${targetDate} disimpan.`);
      queryClient.invalidateQueries({ queryKey: ['care-daily'] });
      queryClient.invalidateQueries({ queryKey: ['care-calendar'] });
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan penyesuaian.');
    },
  });

  if (!item) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Sesuaikan Aktivitas Khusus Tanggal Ini"
      description={`${item.birdName} · ${item.activityName} (${targetDate}). Tidak mengubah jadwal rutin maupun riwayat lama.`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#DDE5DC] bg-[#F1F5F0]/60 px-3.5 py-2.5 dark:border-[#243B2F] dark:bg-[#1A2D23]/60">
          <input
            type="checkbox"
            checked={isSkipped}
            onChange={(e) => setIsSkipped(e.target.checked)}
            className="h-4 w-4 rounded accent-[#1B4332]"
          />
          <span className="text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
            Lewati aktivitas ini khusus pada tanggal {targetDate}
          </span>
        </label>

        {!isSkipped && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Jam Pengganti
              </label>
              <Input
                type="time"
                value={adjustedTime}
                onChange={(e) => setAdjustedTime(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Durasi Pengganti (Menit)
              </label>
              <Input
                type="number"
                min={1}
                max={480}
                value={adjustedDuration}
                onChange={(e) => setAdjustedDuration(e.target.value)}
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Alasan Penyesuaian
          </label>
          <Textarea
            placeholder="Contoh: Cuaca mendung/gerimis pagi, jemur dimundurkan atau dilewati"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Menyimpan...' : 'Simpan Penyesuaian'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
