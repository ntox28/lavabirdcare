import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  Edit2,
  Layers,
  Power,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteCareSchedule,
  fetchCareSchedules,
  updateCareSchedule,
} from '../../services/api';
import type { CareSchedule, UserBird } from '../../types/birdcare';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Select } from '../ui/fields';
import { Skeleton } from '../ui/dialog';
import {
  CARE_CATEGORY_OPTIONS,
  formatRecurrenceSummary,
} from './careConstants';

interface ScheduleListPanelProps {
  birds: UserBird[];
  fixedBirdId?: number;
  onCreateSchedule: () => void;
  onEditSchedule: (schedule: CareSchedule) => void;
  onApplyTemplate: () => void;
}

export const ScheduleListPanel: React.FC<ScheduleListPanelProps> = ({
  birds,
  fixedBirdId,
  onCreateSchedule,
  onEditSchedule,
  onApplyTemplate,
}) => {
  const queryClient = useQueryClient();
  const [birdFilter, setBirdFilter] = useState<string>(
    fixedBirdId ? String(fixedBirdId) : 'all'
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const effectiveBirdId = fixedBirdId
    ? fixedBirdId
    : birdFilter !== 'all'
      ? Number(birdFilter)
      : undefined;

  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ['care-schedules', effectiveBirdId ?? 'all', categoryFilter],
    queryFn: () =>
      fetchCareSchedules({
        birdId: effectiveBirdId,
        category: categoryFilter,
      }),
    enabled: birds.length > 0,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      updateCareSchedule(id, { isActive }),
    onSuccess: (_res, vars) => {
      toast.success(vars.isActive ? 'Jadwal diaktifkan.' : 'Jadwal dinonaktifkan.');
      queryClient.invalidateQueries({ queryKey: ['care-schedules'] });
      queryClient.invalidateQueries({ queryKey: ['care-daily'] });
      queryClient.invalidateQueries({ queryKey: ['care-calendar'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal mengubah status jadwal.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteCareSchedule(id),
    onSuccess: () => {
      toast.success('Jadwal dihapus. Riwayat aktivitas lama tetap tersimpan.');
      setConfirmDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ['care-schedules'] });
      queryClient.invalidateQueries({ queryKey: ['care-daily'] });
      queryClient.invalidateQueries({ queryKey: ['care-calendar'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus jadwal.');
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DDE5DC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B2F] dark:bg-[#13211A]">
        <div className="flex flex-wrap items-center gap-3">
          {!fixedBirdId && (
            <Select
              value={birdFilter}
              onChange={(e) => setBirdFilter(e.target.value)}
              className="w-auto min-w-[180px]"
            >
              <option value="all">Semua Burung</option>
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.species.commonName})
                </option>
              ))}
            </Select>
          )}
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-auto min-w-[170px]"
          >
            <option value="Semua">Semua Kategori</option>
            {CARE_CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onApplyTemplate}>
            <Layers className="h-4 w-4" />
            <span>Pakai Template Spesies</span>
          </Button>
          <Button type="button" size="sm" onClick={onCreateSchedule}>
            <CalendarClock className="h-4 w-4" />
            <span>Buat Jadwal Sendiri</span>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : schedules.length === 0 ? (
        <Card className="p-8 text-center">
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Belum Ada Jadwal Perawatan
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Pilih template perawatan sesuai spesies atau buat jadwal khusus untuk
            burung Anda.
          </p>
        </Card>
      ) : (
        <Card className="divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
          {schedules.map((sch) => (
            <div
              key={sch.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                    {sch.scheduledTime}
                  </span>
                  <span aria-hidden="true" className="text-[#52665A]">
                    ·
                  </span>
                  {!fixedBirdId && sch.bird && (
                    <>
                      <span className="font-medium text-[#14241B] dark:text-[#F2F5F0]">
                        {sch.bird.name} ({sch.bird.speciesName})
                      </span>
                      <span aria-hidden="true" className="text-[#52665A]">
                        ·
                      </span>
                    </>
                  )}
                  <span className="text-[#52665A] dark:text-[#9EB3A6]">
                    {sch.category} ·{' '}
                    <span className="font-mono tabular-nums">{sch.durationMinutes}</span>{' '}
                    mnt · {formatRecurrenceSummary(sch.recurrenceType, sch.recurrenceDays)}
                  </span>
                  <span aria-hidden="true" className="text-[#52665A]">
                    ·
                  </span>
                  <span
                    className={
                      sch.isActive
                        ? 'font-semibold text-[#16A34A] dark:text-[#52B788]'
                        : 'font-semibold text-[#52665A] dark:text-[#9EB3A6]'
                    }
                  >
                    {sch.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>

                <p
                  className={`text-sm font-semibold ${
                    sch.isActive
                      ? 'text-[#14241B] dark:text-[#F2F5F0]'
                      : 'text-[#52665A] dark:text-[#9EB3A6]'
                  }`}
                >
                  {sch.activityName}
                </p>

                {sch.description && (
                  <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    {sch.description}
                  </p>
                )}

                {sch.notesAndWarnings && (
                  <p className="flex items-start gap-1.5 text-xs text-[#B58328] dark:text-[#D4A64A]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{sch.notesAndWarnings}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={toggleMutation.isPending}
                  onClick={() =>
                    toggleMutation.mutate({ id: sch.id, isActive: !sch.isActive })
                  }
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{sch.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEditSchedule(sch)}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Button>

                {confirmDeleteId === sch.id ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(sch.id)}
                    >
                      Hapus
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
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
                    onClick={() => setConfirmDeleteId(sch.id)}
                    aria-label={`Hapus jadwal ${sch.activityName}`}
                  >
                    <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};
