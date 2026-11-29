import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Search, Stethoscope, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteHealthLog, fetchHealthLogs } from '../../services/api';
import type { BirdHealthLogWithBird, UserBird } from '../../types/birdcare';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Input, Select } from '../ui/fields';
import { Skeleton } from '../ui/dialog';
import {
  DROPPINGS_OPTIONS,
  HEALTH_STATUS_OPTIONS,
  getDroppingsTextClass,
  getHealthStatusTextClass,
} from './healthConstants';

interface HealthHistoryPanelProps {
  birds: UserBird[];
  fixedBirdId?: number;
  onEditLog: (log: BirdHealthLogWithBird) => void;
  onAddLog: () => void;
}

export const HealthHistoryPanel: React.FC<HealthHistoryPanelProps> = ({
  birds,
  fixedBirdId,
  onEditLog,
  onAddLog,
}) => {
  const queryClient = useQueryClient();
  const [birdFilter, setBirdFilter] = useState<string>(
    fixedBirdId ? String(fixedBirdId) : 'all'
  );
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [droppingsFilter, setDroppingsFilter] = useState<string>('Semua');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const pageSize = 15;

  const effectiveBirdId = fixedBirdId
    ? fixedBirdId
    : birdFilter !== 'all'
      ? Number(birdFilter)
      : undefined;

  const { data, isLoading } = useQuery({
    queryKey: [
      'health-logs',
      effectiveBirdId ?? 'all',
      statusFilter,
      droppingsFilter,
      dateFrom,
      dateTo,
      search,
      page,
    ],
    queryFn: () =>
      fetchHealthLogs({
        birdId: effectiveBirdId,
        status: statusFilter,
        droppings: droppingsFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        search: search.trim() || undefined,
        page,
        pageSize,
      }),
    enabled: birds.length > 0,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteHealthLog(id),
    onSuccess: () => {
      toast.success('Catatan pemeriksaan kesehatan dihapus.');
      setConfirmDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ['health-logs'] });
      queryClient.invalidateQueries({ queryKey: ['health-summary'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus catatan kesehatan.');
    },
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {!fixedBirdId && (
            <Select
              value={birdFilter}
              onChange={(e) => {
                setBirdFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Semua Burung</option>
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}

          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="Semua">Semua Status</option>
            {HEALTH_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>

          <Select
            value={droppingsFilter}
            onChange={(e) => {
              setDroppingsFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="Semua">Semua Kotoran</option>
            {DROPPINGS_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>

          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Dari tanggal"
          />

          <Input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Sampai tanggal"
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52665A]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari tindakan, vitamin, atau catatan observasi..."
              className="pl-9"
            />
          </div>
          <Button type="button" size="sm" onClick={onAddLog}>
            <Stethoscope className="h-4 w-4" />
            <span>Catat Pemeriksaan</span>
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : items.length === 0 ? (
        <Card className="p-8 text-center">
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Belum Ada Riwayat Pemeriksaan
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Belum ada catatan kesehatan yang cocok dengan filter ini. Catat pemeriksaan
            pertama untuk mulai memantau perkembangan burung.
          </p>
        </Card>
      ) : (
        <Card className="divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
          {items.map((log) => (
            <div
              key={log.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:px-6"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                    {log.recordedDate}
                    {log.recordedTime ? ` · ${log.recordedTime}` : ''}
                  </span>
                  <span aria-hidden="true" className="text-[#52665A]">
                    ·
                  </span>
                  {!fixedBirdId && (
                    <>
                      <span className="font-medium text-[#14241B] dark:text-[#F2F5F0]">
                        {log.bird.name} ({log.bird.speciesName})
                      </span>
                      <span aria-hidden="true" className="text-[#52665A]">
                        ·
                      </span>
                    </>
                  )}
                  <span className={`font-semibold ${getHealthStatusTextClass(log.overallStatus)}`}>
                    {log.overallStatus}
                  </span>
                  {log.weightGrams !== null && (
                    <>
                      <span aria-hidden="true" className="text-[#52665A]">
                        ·
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                        {log.weightGrams.toFixed(1)} g
                      </span>
                    </>
                  )}
                </div>

                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Kotoran:{' '}
                  <span className={`font-medium ${getDroppingsTextClass(log.droppingsCondition)}`}>
                    {log.droppingsCondition}
                  </span>
                  {' · '}Napas: {log.breathingCondition}
                  {' · '}Bulu: {log.featherCondition}
                  {' · '}
                  <span className="font-mono tabular-nums">
                    Makan {log.appetiteLevel}/5 · Energi {log.activityEnergy}/5 · Suara{' '}
                    {log.vocalQuality}/5
                  </span>
                </p>

                {log.symptoms && log.symptoms.length > 0 && (
                  <p className="text-xs font-medium text-[#B58328] dark:text-[#D4A64A]">
                    Gejala: {log.symptoms.join(', ')}
                  </p>
                )}

                {log.treatmentGiven && (
                  <p className="text-xs text-[#14241B] dark:text-[#F2F5F0]">
                    <span className="font-semibold">Tindakan:</span> {log.treatmentGiven}
                  </p>
                )}

                {log.notes && (
                  <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    {log.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEditLog(log)}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Button>

                {confirmDeleteId === log.id ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(log.id)}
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
                    onClick={() => setConfirmDeleteId(log.id)}
                    aria-label={`Hapus pemeriksaan ${log.recordedDate}`}
                  >
                    <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      {total > pageSize && (
        <div className="flex items-center justify-between text-xs text-[#52665A] dark:text-[#9EB3A6]">
          <span className="font-mono tabular-nums">
            Halaman {page} dari {totalPages} · {total} catatan
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
