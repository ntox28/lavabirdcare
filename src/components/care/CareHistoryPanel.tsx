import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { fetchCareLogs } from '../../services/api';
import type { UserBird } from '../../types/birdcare';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Input, Select } from '../ui/fields';
import { Skeleton } from '../ui/dialog';
import { CARE_CATEGORY_OPTIONS, getLogStatusLabel } from './careConstants';

interface CareHistoryPanelProps {
  birds: UserBird[];
  fixedBirdId?: number;
}

export const CareHistoryPanel: React.FC<CareHistoryPanelProps> = ({
  birds,
  fixedBirdId,
}) => {
  const [birdFilter, setBirdFilter] = useState<string>(
    fixedBirdId ? String(fixedBirdId) : 'all'
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = 15;

  const effectiveBirdId = fixedBirdId
    ? fixedBirdId
    : birdFilter !== 'all'
      ? Number(birdFilter)
      : undefined;

  const { data, isLoading } = useQuery({
    queryKey: [
      'care-logs',
      effectiveBirdId ?? 'all',
      categoryFilter,
      statusFilter,
      dateFrom,
      dateTo,
      search,
      page,
    ],
    queryFn: () =>
      fetchCareLogs({
        birdId: effectiveBirdId,
        category: categoryFilter,
        status: statusFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        search: search.trim() || undefined,
        page,
        pageSize,
      }),
    enabled: birds.length > 0,
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52665A]" />
            <Input
              placeholder="Cari aktivitas atau catatan..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>

          {!fixedBirdId && (
            <Select
              value={birdFilter}
              onChange={(e) => {
                setBirdFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter burung riwayat"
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
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter kategori riwayat"
          >
            <option value="Semua">Semua Kategori</option>
            {CARE_CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter status riwayat"
          >
            <option value="Semua">Semua Status</option>
            <option value="completed">Selesai</option>
            <option value="skipped">Dilewati</option>
            <option value="postponed">Ditunda</option>
          </Select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#DDE5DC] pt-3 text-xs dark:border-[#243B2F]">
          <span className="font-medium text-[#52665A] dark:text-[#9EB3A6]">
            Rentang Tanggal:
          </span>
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="w-auto"
            aria-label="Dari tanggal"
          />
          <span className="text-[#52665A]">s.d.</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="w-auto"
            aria-label="Sampai tanggal"
          />
          {(dateFrom || dateTo || categoryFilter !== 'Semua' || statusFilter !== 'Semua' || search) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setCategoryFilter('Semua');
                setStatusFilter('Semua');
                setSearch('');
                if (!fixedBirdId) setBirdFilter('all');
                setPage(1);
              }}
              className="font-medium text-[#1B4332] hover:underline cursor-pointer dark:text-[#52B788]"
            >
              Reset Filter
            </button>
          )}
        </div>
      </Card>

      {/* History Table / List */}
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data || data.items.length === 0 ? (
        <Card className="p-8 text-center">
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Belum Ada Riwayat Perawatan
          </h3>
          <p className="mt-1.5 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Setiap aktivitas yang ditandai selesai pada Checklist Harian otomatis tercatat
            di sini secara permanen.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DDE5DC] bg-[#F1F5F0]/70 text-xs text-[#52665A] dark:border-[#243B2F] dark:bg-[#1A2D23]/60 dark:text-[#9EB3A6]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tanggal &amp; Jam</th>
                  {!fixedBirdId && <th className="px-4 py-3 font-semibold">Burung</th>}
                  <th className="px-4 py-3 font-semibold">Aktivitas</th>
                  <th className="px-4 py-3 font-semibold">Kategori</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
                {data.items.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-[#F1F5F0]/40 dark:hover:bg-[#1A2D23]/40"
                  >
                    <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap text-[#14241B] dark:text-[#F2F5F0]">
                      {row.activityDate}
                      {row.scheduledTime ? ` · ${row.scheduledTime}` : ''}
                    </td>
                    {!fixedBirdId && (
                      <td className="px-4 py-3 text-xs font-medium text-[#14241B] dark:text-[#F2F5F0]">
                        {row.bird.name}
                      </td>
                    )}
                    <td className="px-4 py-3 font-medium text-[#14241B] dark:text-[#F2F5F0]">
                      {row.activityName}
                      {row.durationMinutes ? (
                        <span className="ml-1.5 font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                          ({row.durationMinutes} mnt)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      {row.category}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span
                        className={
                          row.status === 'completed'
                            ? 'text-[#16A34A] dark:text-[#52B788]'
                            : row.status === 'skipped'
                              ? 'text-[#52665A] dark:text-[#9EB3A6]'
                              : 'text-[#B58328] dark:text-[#D4A64A]'
                        }
                      >
                        {getLogStatusLabel(row.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      {row.userNotes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between border-t border-[#DDE5DC] px-4 py-3 text-xs dark:border-[#243B2F]">
            <span className="font-mono tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
              Total {data.total} catatan · Hal {page}/{totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Sebelumnya</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
