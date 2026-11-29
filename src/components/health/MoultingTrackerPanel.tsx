import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Edit2, Feather, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteMoultingCycle,
  fetchMoultingCycles,
  getLocalYmd,
  updateMoultingCycle,
} from '../../services/api';
import type { BirdMoultingCycle, UserBird } from '../../types/birdcare';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Select } from '../ui/fields';
import { Skeleton } from '../ui/dialog';

interface MoultingTrackerPanelProps {
  birds: UserBird[];
  fixedBirdId?: number;
  onAddCycle: () => void;
  onEditCycle: (cycle: BirdMoultingCycle) => void;
}

export const MoultingTrackerPanel: React.FC<MoultingTrackerPanelProps> = ({
  birds,
  fixedBirdId,
  onAddCycle,
  onEditCycle,
}) => {
  const queryClient = useQueryClient();
  const [birdFilter, setBirdFilter] = useState<string>(
    fixedBirdId ? String(fixedBirdId) : 'all'
  );
  const [activeOnly, setActiveOnly] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const effectiveBirdId = fixedBirdId
    ? fixedBirdId
    : birdFilter !== 'all'
      ? Number(birdFilter)
      : undefined;

  const { data: cycles = [], isLoading } = useQuery({
    queryKey: ['moulting-cycles', effectiveBirdId ?? 'all', activeOnly],
    queryFn: () =>
      fetchMoultingCycles({
        birdId: effectiveBirdId,
        activeOnly,
      }),
    enabled: birds.length > 0,
  });

  const completeMutation = useMutation({
    mutationFn: (cycle: BirdMoultingCycle) =>
      updateMoultingCycle(cycle.id, {
        phase: 'Selesai / Tuntas',
        wingTailProgressPercent: 100,
        endDate: getLocalYmd(),
        isActive: false,
        syncBirdCondition: true,
      }),
    onSuccess: () => {
      toast.success('Siklus mabung ditandai selesai dan kondisi burung diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['moulting-cycles'] });
      queryClient.invalidateQueries({ queryKey: ['health-summary'] });
      queryClient.invalidateQueries({ queryKey: ['my-birds'] });
      queryClient.invalidateQueries({ queryKey: ['bird-detail'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyelesaikan siklus mabung.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteMoultingCycle(id),
    onSuccess: () => {
      toast.success('Catatan siklus mabung dihapus.');
      setConfirmDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ['moulting-cycles'] });
      queryClient.invalidateQueries({ queryKey: ['health-summary'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menghapus siklus mabung.');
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
          <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F0] p-1 dark:bg-[#1A2D23]">
            <button
              type="button"
              onClick={() => setActiveOnly(false)}
              className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                !activeOnly
                  ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                  : 'text-[#52665A] dark:text-[#9EB3A6]'
              }`}
            >
              Semua Siklus
            </button>
            <button
              type="button"
              onClick={() => setActiveOnly(true)}
              className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                activeOnly
                  ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                  : 'text-[#52665A] dark:text-[#9EB3A6]'
              }`}
            >
              Sedang Mabung
            </button>
          </div>
        </div>

        <Button type="button" size="sm" onClick={onAddCycle}>
          <Plus className="h-4 w-4" />
          <span>Catat Siklus Mabung</span>
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : cycles.length === 0 ? (
        <Card className="p-8 text-center">
          <Feather className="mx-auto h-7 w-7 text-[#52665A] dark:text-[#9EB3A6]" />
          <h3 className="mt-3 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Belum Ada Catatan Siklus Mabung
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Catat fase rontok bulu, pertumbuhan bulu jarum, penyesuaian krodong, dan fokus
            pemasteran saat burung memasuki masa mabung.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {cycles.map((cycle) => (
            <Card key={cycle.id} className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {!fixedBirdId && cycle.bird && (
                      <>
                        <span className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                          {cycle.bird.name} ({cycle.bird.speciesName})
                        </span>
                        <span aria-hidden="true" className="text-[#52665A]">
                          ·
                        </span>
                      </>
                    )}
                    <span
                      className={`font-semibold ${
                        cycle.isActive
                          ? 'text-[#B58328] dark:text-[#D4A64A]'
                          : 'text-[#16A34A] dark:text-[#52B788]'
                      }`}
                    >
                      {cycle.isActive ? `Aktif · ${cycle.phase}` : `Selesai · ${cycle.phase}`}
                    </span>
                    <span aria-hidden="true" className="text-[#52665A]">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                      Mulai {cycle.startDate}
                      {cycle.endDate ? ` — ${cycle.endDate}` : ''}
                      {cycle.daysElapsed !== undefined ? ` (${cycle.daysElapsed} hari)` : ''}
                    </span>
                  </div>

                  <h4 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    {cycle.cycleName}
                  </h4>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#52665A] dark:text-[#9EB3A6]">
                        Pertumbuhan Sayap &amp; Ekor · Rontok {cycle.featherDropIntensity}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#1B4332] dark:text-[#52B788]">
                        {cycle.wingTailProgressPercent}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F0] dark:bg-[#1A2D23]">
                      <div
                        className="h-full rounded-full bg-[#2D6A4F] transition-all dark:bg-[#52B788]"
                        style={{ width: `${cycle.wingTailProgressPercent}%` }}
                      />
                    </div>
                  </div>

                  {(cycle.masteringFocus || cycle.careAdjustmentsNote) && (
                    <dl className="grid grid-cols-1 gap-3 border-t border-[#DDE5DC] pt-3 text-xs sm:grid-cols-2 dark:border-[#243B2F]">
                      {cycle.masteringFocus && (
                        <div>
                          <dt className="font-semibold text-[#52665A] dark:text-[#9EB3A6]">
                            Fokus Pemasteran
                          </dt>
                          <dd className="mt-0.5 text-[#14241B] dark:text-[#F2F5F0]">
                            {cycle.masteringFocus}
                          </dd>
                        </div>
                      )}
                      {cycle.careAdjustmentsNote && (
                        <div>
                          <dt className="font-semibold text-[#52665A] dark:text-[#9EB3A6]">
                            Penyesuaian Rawatan
                          </dt>
                          <dd className="mt-0.5 text-[#14241B] dark:text-[#F2F5F0]">
                            {cycle.careAdjustmentsNote}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {cycle.isActive && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={completeMutation.isPending}
                      onClick={() => completeMutation.mutate(cycle)}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Tandai Tuntas</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onEditCycle(cycle)}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>Perbarui</span>
                  </Button>

                  {confirmDeleteId === cycle.id ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(cycle.id)}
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
                      onClick={() => setConfirmDeleteId(cycle.id)}
                      aria-label={`Hapus siklus ${cycle.cycleName}`}
                    >
                      <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
