import React, { useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserBird } from '../../types/birdcare';
import {
  deleteMasteringSession,
  fetchMasteringSessions,
} from '../../services/api';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Select } from '../ui/fields';
import { Skeleton } from '../ui/dialog';
import { formatAudioSeconds, getResponseToneClass } from './masteringConstants';

interface MasteringSessionHistoryPanelProps {
  birds: UserBird[];
  fixedBirdId?: number;
}

export const MasteringSessionHistoryPanel: React.FC<
  MasteringSessionHistoryPanelProps
> = ({ birds, fixedBirdId }) => {
  const queryClient = useQueryClient();
  const [birdFilter, setBirdFilter] = useState<string>(
    fixedBirdId ? String(fixedBirdId) : ''
  );
  const [page, setPage] = useState(1);

  const effectiveBirdId = fixedBirdId ?? (birdFilter ? Number(birdFilter) : undefined);

  const { data, isLoading } = useQuery({
    queryKey: ['mastering-sessions', effectiveBirdId ?? 'all', page],
    queryFn: () =>
      fetchMasteringSessions({
        birdId: effectiveBirdId,
        page,
        pageSize: 10,
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteMasteringSession(id),
    onSuccess: () => {
      toast.success('Riwayat sesi pemasteran dihapus.');
      queryClient.invalidateQueries({ queryKey: ['mastering-sessions'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus riwayat sesi.');
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Riwayat Sesi Pemasteran
          </h3>
          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Pantau durasi pemasteran kumulatif dan respons burung terhadap materi suara.
          </p>
        </div>

        {!fixedBirdId && birds.length > 0 && (
          <Select
            value={birdFilter}
            onChange={(e) => {
              setBirdFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter riwayat berdasarkan burung"
            className="w-52"
          >
            <option value="">Semua Burung</option>
            {birds.map((bird) => (
              <option key={bird.id} value={bird.id}>
                {bird.name} ({bird.species.commonName})
              </option>
            ))}
          </Select>
        )}
      </div>

      {/* Summary KPIs */}
      {data && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Total Sesi Tercatat
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
              {data.summary.totalSessions}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Total Durasi Pemasteran
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1B4332] dark:text-[#52B788]">
              {data.summary.totalMinutes} mnt
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Respons Aktif / Gacor
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#B58328] dark:text-[#D4A64A]">
              {data.summary.positiveResponseCount}
            </p>
          </Card>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card className="p-8 text-center">
          <History className="mx-auto h-9 w-9 text-[#52665A] dark:text-[#9EB3A6]" />
          <p className="mt-3 text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
            Belum ada sesi pemasteran yang dicatat.
          </p>
          <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Putar materi di Studio Pemasteran lalu klik &ldquo;Catat Sesi&rdquo; untuk
            merekam perkembangan burung.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.items.map((session) => (
            <Card key={session.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    <span className="font-mono tabular-nums font-medium text-[#14241B] dark:text-[#F2F5F0]">
                      {session.sessionDate}
                    </span>
                    <span>·</span>
                    <span>
                      {session.bird
                        ? `${session.bird.name} (${session.bird.speciesName})`
                        : 'Umum'}
                    </span>
                    <span>·</span>
                    <span className={`font-semibold ${getResponseToneClass(session.birdResponse)}`}>
                      {session.birdResponse}
                    </span>
                  </div>

                  <h4 className="mt-1 font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    {session.playlistName}
                  </h4>

                  {session.trackTitles.length > 0 && (
                    <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      Materi: {session.trackTitles.join(', ')}
                    </p>
                  )}

                  {session.notes && (
                    <p className="mt-1.5 text-xs italic text-[#52665A] dark:text-[#9EB3A6]">
                      &ldquo;{session.notes}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                  <div className="text-right font-mono text-xs tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                    <p className="font-semibold">
                      {formatAudioSeconds(session.actualDurationSeconds)}
                    </p>
                    <p className="text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                      Vol {session.volumePercent}% · Target {session.plannedMinutes} mnt
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(session.id)}
                    aria-label="Hapus catatan sesi"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[#B91C1C]" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {data.total > data.pageSize && (
            <div className="flex items-center justify-between pt-2 text-xs">
              <span className="text-[#52665A] dark:text-[#9EB3A6]">
                Halaman <strong className="font-mono">{page}</strong> dari{' '}
                <strong className="font-mono">
                  {Math.ceil(data.total / data.pageSize)}
                </strong>
              </span>
              <div className="flex gap-2">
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
                  disabled={page * data.pageSize >= data.total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
