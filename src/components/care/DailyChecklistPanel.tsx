import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchDailyChecklist,
  getLocalHHMM,
  getLocalYmd,
  recordCareLog,
} from '../../services/api';
import type {
  CareCategory,
  ChecklistStatus,
  DailyChecklistItem,
  UserBird,
} from '../../types/birdcare';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Dialog, Skeleton } from '../ui/dialog';
import { Input, Select, Textarea } from '../ui/fields';
import { CareAdjustmentDialog } from './CareAdjustmentDialog';
import {
  CARE_CATEGORY_OPTIONS,
  getChecklistStatusClass,
  getChecklistStatusLabel,
} from './careConstants';

interface DailyChecklistPanelProps {
  birds: UserBird[];
  fixedBirdId?: number;
  selectedDate: string;
  onDateChange: (nextDate: string) => void;
  onOpenCreateSchedule: () => void;
  onOpenApplyTemplate: () => void;
}

export const DailyChecklistPanel: React.FC<DailyChecklistPanelProps> = ({
  birds,
  fixedBirdId,
  selectedDate,
  onDateChange,
  onOpenCreateSchedule,
  onOpenApplyTemplate,
}) => {
  const queryClient = useQueryClient();
  const [filterBirdId, setFilterBirdId] = useState<string>(
    fixedBirdId ? String(fixedBirdId) : 'all'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | ChecklistStatus>('all');
  const [adjustingItem, setAdjustingItem] = useState<DailyChecklistItem | null>(null);
  const [noteTargetItem, setNoteTargetItem] = useState<DailyChecklistItem | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');

  // Manual ad-hoc care log modal
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualBirdId, setManualBirdId] = useState<string>(
    fixedBirdId ? String(fixedBirdId) : String(birds[0]?.id ?? '')
  );
  const [manualCategory, setManualCategory] = useState<CareCategory>('Observasi');
  const [manualName, setManualName] = useState('');
  const [manualDuration, setManualDuration] = useState('15');
  const [manualNotes, setManualNotes] = useState('');

  const effectiveBirdId = fixedBirdId
    ? fixedBirdId
    : filterBirdId !== 'all'
      ? Number(filterBirdId)
      : undefined;

  const { data, isLoading } = useQuery({
    queryKey: ['care-daily', selectedDate, effectiveBirdId ?? 'all'],
    queryFn: () =>
      fetchDailyChecklist({
        date: selectedDate,
        birdId: effectiveBirdId,
      }),
    enabled: birds.length > 0,
  });

  const completeMutation = useMutation({
    mutationFn: (payload: {
      birdId: number;
      scheduleId?: number | null;
      activityName?: string;
      category?: CareCategory;
      scheduledTime?: string | null;
      durationMinutes?: number | null;
      status: 'completed' | 'skipped' | 'postponed';
      userNotes?: string | null;
    }) =>
      recordCareLog({
        ...payload,
        activityDate: selectedDate,
      }),
    onSuccess: (_log, vars) => {
      toast.success(
        vars.status === 'completed'
          ? 'Aktivitas ditandai selesai dan tercatat di riwayat.'
          : 'Status aktivitas diperbarui di riwayat.'
      );
      setNoteTargetItem(null);
      setCompletionNotes('');
      setManualModalOpen(false);
      setManualName('');
      setManualNotes('');
      queryClient.invalidateQueries({ queryKey: ['care-daily'] });
      queryClient.invalidateQueries({ queryKey: ['care-logs'] });
      queryClient.invalidateQueries({ queryKey: ['care-calendar'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal mencatat aktivitas perawatan.');
    },
  });

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    if (statusFilter === 'all') return items;
    return items.filter((item) => item.status === statusFilter);
  }, [data?.items, statusFilter]);

  if (birds.length === 0) {
    return (
      <Card className="p-8 text-center">
        <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Belum Ada Burung di Koleksi
        </h3>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Tambahkan minimal satu burung di menu Burung Saya untuk mulai menyusun jadwal
          perawatan harian.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DDE5DC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B2F] dark:bg-[#13211A]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="w-auto min-w-[155px]"
              aria-label="Tanggal checklist"
            />
            {selectedDate !== getLocalYmd() && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onDateChange(getLocalYmd())}
              >
                Hari Ini
              </Button>
            )}
          </div>

          {!fixedBirdId && (
            <Select
              value={filterBirdId}
              onChange={(e) => setFilterBirdId(e.target.value)}
              className="w-auto min-w-[180px]"
              aria-label="Filter burung"
            >
              <option value="all">Semua Burung ({birds.length})</option>
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.species.commonName})
                </option>
              ))}
            </Select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setManualBirdId(fixedBirdId ? String(fixedBirdId) : String(birds[0]?.id ?? ''));
              setManualModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Log Manual</span>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onOpenApplyTemplate}>
            <Layers className="h-4 w-4" />
            <span>Pakai Template</span>
          </Button>
          <Button type="button" size="sm" onClick={onOpenCreateSchedule}>
            <CalendarClock className="h-4 w-4" />
            <span>Buat Jadwal</span>
          </Button>
        </div>
      </div>

      {/* Progress Overview */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        data && (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card className="p-5">
                <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                  Progres Koleksi
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1B4332] dark:text-[#52B788]">
                  {data.summary.completionPercent}%
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E6ECE5] dark:bg-[#1E3328]">
                  <div
                    className="h-full rounded-full bg-[#1B4332] transition-all dark:bg-[#52B788]"
                    style={{ width: `${data.summary.completionPercent}%` }}
                  />
                </div>
              </Card>

              <Card className="p-5">
                <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                  Aktivitas Selesai
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#16A34A] dark:text-[#52B788]">
                  {data.summary.completed}
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  dari{' '}
                  <span className="font-mono tabular-nums">{data.summary.total}</span>{' '}
                  jadwal tanggal ini
                </p>
              </Card>

              <Card className="p-5">
                <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                  Menunggu / Tertunda
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#B58328] dark:text-[#D4A64A]">
                  {data.summary.pending}
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Perlu dikerjakan sesuai jam
                </p>
              </Card>

              <Card className="p-5">
                <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                  Aktivitas Terlewat
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#DC2626] dark:text-[#F87171]">
                  {data.summary.missed}
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Lewat jam · tetap bisa ditandai
                </p>
              </Card>
            </div>

            {/* Per-Bird Progress Strip (when viewing all birds and >1 bird) */}
            {!fixedBirdId && data.birdProgress.length > 1 && (
              <Card className="p-5">
                <h3 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Progres Per Burung
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.birdProgress.map((bp) => (
                    <div
                      key={bp.birdId}
                      className="border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                            {bp.birdName}
                          </p>
                          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                            {bp.speciesName} ·{' '}
                            <span className="font-mono tabular-nums">
                              {bp.completed}/{bp.total}
                            </span>{' '}
                            selesai
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#1B4332] dark:text-[#52B788]">
                          {bp.completionPercent}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E6ECE5] dark:bg-[#1E3328]">
                        <div
                          className="h-full rounded-full bg-[#1B4332] transition-all dark:bg-[#52B788]"
                          style={{ width: `${bp.completionPercent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Status Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1 dark:bg-[#1A2D23]">
                {(
                  [
                    { key: 'all', label: `Semua (${data.items.length})` },
                    { key: 'pending', label: `Tertunda (${data.summary.pending})` },
                    { key: 'missed', label: `Terlewat (${data.summary.missed})` },
                    { key: 'completed', label: `Selesai (${data.summary.completed})` },
                    { key: 'skipped', label: `Dilewati (${data.summary.skipped})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === tab.key
                        ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                        : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Checklist Items */}
            {data.items.length === 0 ? (
              <Card className="p-8 text-center">
                <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Belum Ada Jadwal untuk Tanggal {selectedDate}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#52665A] dark:text-[#9EB3A6]">
                  Mulai cepat dengan memilih paket template sesuai spesies burung atau buat
                  jadwal khusus sesuai karakter rawatan Anda.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Button type="button" variant="outline" onClick={onOpenApplyTemplate}>
                    <Layers className="h-4 w-4" />
                    <span>Pilih Template Spesies</span>
                  </Button>
                  <Button type="button" onClick={onOpenCreateSchedule}>
                    <Plus className="h-4 w-4" />
                    <span>Buat Jadwal Sendiri</span>
                  </Button>
                </div>
              </Card>
            ) : filteredItems.length === 0 ? (
              <Card className="p-6 text-center text-sm text-[#52665A] dark:text-[#9EB3A6]">
                Tidak ada aktivitas dengan status &ldquo;{getChecklistStatusLabel(statusFilter as ChecklistStatus)}&rdquo; pada tanggal ini.
              </Card>
            ) : (
              <Card className="divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
                {filteredItems.map((item) => {
                  const isDone = item.status === 'completed';
                  return (
                    <div
                      key={`${item.scheduleId}-${selectedDate}`}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                            {item.effectiveTime}
                          </span>
                          <span aria-hidden="true" className="text-[#52665A]">
                            ·
                          </span>
                          <span className="font-medium text-[#52665A] dark:text-[#9EB3A6]">
                            {item.birdName} ({item.speciesName})
                          </span>
                          <span aria-hidden="true" className="text-[#52665A]">
                            ·
                          </span>
                          <span className="text-[#52665A] dark:text-[#9EB3A6]">
                            {item.category} ·{' '}
                            <span className="font-mono tabular-nums">
                              {item.effectiveDurationMinutes}
                            </span>{' '}
                            mnt
                          </span>
                          <span aria-hidden="true" className="text-[#52665A]">
                            ·
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${getChecklistStatusClass(item.status)}`}
                          >
                            {item.status === 'completed' && (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {item.status === 'missed' && (
                              <AlertCircle className="h-3.5 w-3.5" />
                            )}
                            {item.status === 'pending' && <Clock className="h-3.5 w-3.5" />}
                            {item.status === 'skipped' && (
                              <SkipForward className="h-3.5 w-3.5" />
                            )}
                            <span>{getChecklistStatusLabel(item.status)}</span>
                          </span>
                        </div>

                        <p
                          className={`text-sm font-semibold ${
                            isDone
                              ? 'text-[#52665A] line-through dark:text-[#9EB3A6]'
                              : 'text-[#14241B] dark:text-[#F2F5F0]'
                          }`}
                        >
                          {item.activityName}
                        </p>

                        {item.description && (
                          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                            {item.description}
                          </p>
                        )}

                        {item.adjustment?.reason && (
                          <p className="text-xs text-[#B58328] dark:text-[#D4A64A]">
                            Penyesuaian hari ini: {item.adjustment.reason}
                          </p>
                        )}

                        {item.log?.userNotes && (
                          <p className="text-xs text-[#1B4332] dark:text-[#52B788]">
                            Catatan: {item.log.userNotes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!isDone && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={completeMutation.isPending}
                              onClick={() =>
                                completeMutation.mutate({
                                  birdId: item.birdId,
                                  scheduleId: item.scheduleId,
                                  scheduledTime: item.effectiveTime,
                                  durationMinutes: item.effectiveDurationMinutes,
                                  status: 'completed',
                                })
                              }
                            >
                              <Check className="h-4 w-4" />
                              <span>Selesai</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setNoteTargetItem(item);
                                setCompletionNotes(item.log?.userNotes ?? '');
                              }}
                            >
                              <span>+ Catatan</span>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setAdjustingItem(item)}
                              title="Sesuaikan jam atau lewati khusus hari ini"
                            >
                              <SlidersHorizontal className="h-4 w-4" />
                              <span className="hidden sm:inline">Sesuaikan</span>
                            </Button>
                          </>
                        )}
                        {isDone && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setNoteTargetItem(item);
                              setCompletionNotes(item.log?.userNotes ?? '');
                            }}
                          >
                            Edit Catatan
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </Card>
            )}

            {/* Ad-hoc logs recorded today */}
            {data.adHocLogs.length > 0 && (
              <Card className="p-5">
                <h4 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Aktivitas Tambahan Dicatat ({selectedDate})
                </h4>
                <div className="mt-3 divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
                  {data.adHocLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                          {log.activityName} · {log.birdName}
                        </p>
                        <p className="text-[#52665A] dark:text-[#9EB3A6]">
                          {log.category}
                          {log.userNotes ? ` · ${log.userNotes}` : ''}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                        {log.scheduledTime || 'Manual'}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )
      )}

      {/* Adjustment Dialog */}
      <CareAdjustmentDialog
        open={Boolean(adjustingItem)}
        onClose={() => setAdjustingItem(null)}
        item={adjustingItem}
        targetDate={selectedDate}
      />

      {/* Complete with Notes Dialog */}
      <Dialog
        open={Boolean(noteTargetItem)}
        onClose={() => setNoteTargetItem(null)}
        title="Selesaikan dengan Catatan"
        description={
          noteTargetItem
            ? `${noteTargetItem.birdName} · ${noteTargetItem.activityName}`
            : ''
        }
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Catatan Hasil Rawatan
            </label>
            <Textarea
              placeholder="Contoh: Burung lahap makan, mandi keramba tuntas, kotoran normal."
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNoteTargetItem(null)}
            >
              Batal
            </Button>
            {noteTargetItem && noteTargetItem.status !== 'completed' && (
              <Button
                type="button"
                variant="outline"
                disabled={completeMutation.isPending}
                onClick={() =>
                  completeMutation.mutate({
                    birdId: noteTargetItem.birdId,
                    scheduleId: noteTargetItem.scheduleId,
                    scheduledTime: noteTargetItem.effectiveTime,
                    durationMinutes: noteTargetItem.effectiveDurationMinutes,
                    status: 'skipped',
                    userNotes: completionNotes.trim() || null,
                  })
                }
              >
                Lewati
              </Button>
            )}
            <Button
              type="button"
              disabled={completeMutation.isPending}
              onClick={() => {
                if (!noteTargetItem) return;
                completeMutation.mutate({
                  birdId: noteTargetItem.birdId,
                  scheduleId: noteTargetItem.scheduleId,
                  scheduledTime: noteTargetItem.effectiveTime,
                  durationMinutes: noteTargetItem.effectiveDurationMinutes,
                  status: 'completed',
                  userNotes: completionNotes.trim() || null,
                });
              }}
            >
              {completeMutation.isPending ? 'Menyimpan...' : 'Simpan Selesai'}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Ad-Hoc Manual Care Log Dialog */}
      <Dialog
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        title="Catat Aktivitas Rawatan Manual"
        description="Gunakan untuk aktivitas tambahan di luar jadwal rutin pada tanggal ini."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          {!fixedBirdId && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Burung
              </label>
              <Select
                value={manualBirdId}
                onChange={(e) => setManualBirdId(e.target.value)}
              >
                {birds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.species.commonName})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Kategori
              </label>
              <Select
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value as CareCategory)}
              >
                {CARE_CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Durasi (Menit)
              </label>
              <Input
                type="number"
                min={1}
                max={480}
                value={manualDuration}
                onChange={(e) => setManualDuration(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Nama Aktivitas
            </label>
            <Input
              placeholder="Contoh: Tambahan kroto sore / Umbaran kandang"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Catatan
            </label>
            <Textarea
              placeholder="Respon burung atau detail porsi..."
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setManualModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={completeMutation.isPending || manualName.trim().length < 2}
              onClick={() => {
                const dur = Number.parseInt(manualDuration, 10);
                completeMutation.mutate({
                  birdId: Number(manualBirdId),
                  scheduleId: null,
                  scheduledTime: getLocalHHMM(),
                  activityName: manualName.trim(),
                  category: manualCategory,
                  durationMinutes: !Number.isNaN(dur) && dur > 0 ? dur : null,
                  status: 'completed',
                  userNotes: manualNotes.trim() || null,
                });
              }}
            >
              {completeMutation.isPending ? 'Menyimpan...' : 'Simpan Log'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
