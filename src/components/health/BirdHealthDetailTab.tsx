import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Feather, Stethoscope } from 'lucide-react';
import { fetchHealthSummary } from '../../services/api';
import type {
  BirdDetail,
  BirdHealthLogWithBird,
  BirdMoultingCycle,
  UserBird,
} from '../../types/birdcare';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/dialog';
import { HealthProgressionCharts } from './HealthProgressionCharts';
import { HealthHistoryPanel } from './HealthHistoryPanel';
import { MoultingTrackerPanel } from './MoultingTrackerPanel';
import { HealthLogFormDialog } from './HealthLogFormDialog';
import { MoultingCycleDialog } from './MoultingCycleDialog';
import { getHealthStatusTextClass } from './healthConstants';

interface BirdHealthDetailTabProps {
  bird: BirdDetail;
}

export const BirdHealthDetailTab: React.FC<BirdHealthDetailTabProps> = ({ bird }) => {
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<BirdHealthLogWithBird | null>(null);
  const [moultDialogOpen, setMoultDialogOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState<BirdMoultingCycle | null>(null);

  const birdAsUserBird: UserBird = {
    ...bird,
    species: {
      id: bird.species.id,
      slug: bird.species.slug,
      commonName: bird.species.commonName,
      scientificName: bird.species.scientificName,
      category: bird.species.category,
      imageUrl: bird.species.imageUrl,
      accentTone: bird.species.accentTone,
      recommendedSunMinutes: bird.species.recommendedSunMinutes,
      recommendedBathFrequency: bird.species.recommendedBathFrequency,
    },
  };

  const { data: summaryData, isLoading } = useQuery({
    queryKey: ['health-summary', bird.id, periodDays],
    queryFn: () => fetchHealthSummary({ birdId: bird.id, days: periodDays }),
  });

  const snapshot = summaryData?.birdSnapshots[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DDE5DC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B2F] dark:bg-[#13211A]">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Pemantauan Kesehatan &amp; Grafik {bird.name}
          </h3>
          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Pantau tren bobot badan, kondisi kotoran, vitalitas harian, dan siklus mabung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F0] p-1 dark:bg-[#1A2D23]">
            {[
              { label: '14H', days: 14 },
              { label: '30H', days: 30 },
              { label: '90H', days: 90 },
              { label: 'Semua', days: 3650 },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setPeriodDays(opt.days)}
                className={`min-h-[34px] rounded-md px-2.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
                  periodDays === opt.days
                    ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                    : 'text-[#52665A] dark:text-[#9EB3A6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingCycle(null);
              setMoultDialogOpen(true);
            }}
          >
            <Feather className="h-4 w-4" />
            <span>Catat Mabung</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingLog(null);
              setLogDialogOpen(true);
            }}
          >
            <Stethoscope className="h-4 w-4" />
            <span>Catat Pemeriksaan</span>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <>
          {/* Bird Snapshot Row */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">Status Terakhir</p>
              <p
                className={`mt-1.5 font-display text-xl font-bold ${getHealthStatusTextClass(
                  snapshot?.latestLog?.overallStatus || bird.conditionStatus
                )}`}
              >
                {snapshot?.latestLog?.overallStatus || bird.conditionStatus}
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                {snapshot?.latestLog?.recordedDate || 'Belum diperiksa'}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">Bobot Terakhir</p>
              <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                {snapshot?.latestWeight !== null && snapshot?.latestWeight !== undefined
                  ? `${snapshot.latestWeight.toFixed(1)} g`
                  : '—'}
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                {snapshot?.weightDeltaGrams !== null &&
                snapshot?.weightDeltaGrams !== undefined
                  ? `${snapshot.weightDeltaGrams >= 0 ? '+' : ''}${snapshot.weightDeltaGrams.toFixed(1)} g dari sebelumnya`
                  : 'Belum ada pembanding'}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">Kotoran Terakhir</p>
              <p className="mt-1.5 text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                {snapshot?.latestLog?.droppingsCondition || '—'}
              </p>
              <p className="mt-1 text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                {snapshot?.latestLog
                  ? `Napas ${snapshot.latestLog.breathingCondition}`
                  : 'Belum ada observasi'}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">Fase Mabung</p>
              <p className="mt-1.5 text-base font-semibold text-[#B58328] dark:text-[#D4A64A]">
                {snapshot?.activeMoulting
                  ? snapshot.activeMoulting.phase
                  : 'Tidak Sedang Mabung'}
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                {snapshot?.activeMoulting
                  ? `${snapshot.activeMoulting.wingTailProgressPercent}% · Hari ke-${snapshot.activeMoulting.daysElapsed}`
                  : `${summaryData?.summary.totalLogsInPeriod ?? 0} pemeriksaan tercatat`}
              </p>
            </Card>
          </div>

          {/* Early warnings if any */}
          {summaryData && summaryData.warnings.length > 0 && (
            <Card className="p-4 bg-[#B58328]/5 dark:bg-[#D4A64A]/10">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B58328] dark:text-[#D4A64A]" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    Peringatan Dini Kesehatan
                  </p>
                  {summaryData.warnings.map((w, idx) => (
                    <p
                      key={idx}
                      className={`text-xs ${
                        w.severity === 'danger'
                          ? 'font-medium text-[#DC2626] dark:text-[#F87171]'
                          : 'text-[#52665A] dark:text-[#9EB3A6]'
                      }`}
                    >
                      {w.reason} ({w.recordedDate})
                    </p>
                  ))}
                </div>
              </div>
            </Card>
          )}

          {/* Charts */}
          <HealthProgressionCharts
            weightSeries={summaryData?.weightSeries ?? []}
            vitalitySeries={summaryData?.vitalitySeries ?? []}
            droppingsBreakdown={summaryData?.droppingsBreakdown ?? []}
            onLogClick={() => {
              setEditingLog(null);
              setLogDialogOpen(true);
            }}
          />
        </>
      )}

      {/* Moulting Tracker for this bird */}
      <div className="space-y-3">
        <h4 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Riwayat &amp; Siklus Mabung {bird.name}
        </h4>
        <MoultingTrackerPanel
          birds={[birdAsUserBird]}
          fixedBirdId={bird.id}
          onAddCycle={() => {
            setEditingCycle(null);
            setMoultDialogOpen(true);
          }}
          onEditCycle={(c) => {
            setEditingCycle(c);
            setMoultDialogOpen(true);
          }}
        />
      </div>

      {/* Health Logs History for this bird */}
      <div className="space-y-3">
        <h4 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Riwayat Pemeriksaan {bird.name}
        </h4>
        <HealthHistoryPanel
          birds={[birdAsUserBird]}
          fixedBirdId={bird.id}
          onAddLog={() => {
            setEditingLog(null);
            setLogDialogOpen(true);
          }}
          onEditLog={(log) => {
            setEditingLog(log);
            setLogDialogOpen(true);
          }}
        />
      </div>

      <HealthLogFormDialog
        open={logDialogOpen}
        onClose={() => {
          setLogDialogOpen(false);
          setEditingLog(null);
        }}
        birds={[birdAsUserBird]}
        defaultBirdId={bird.id}
        editingLog={editingLog}
      />

      <MoultingCycleDialog
        open={moultDialogOpen}
        onClose={() => {
          setMoultDialogOpen(false);
          setEditingCycle(null);
        }}
        birds={[birdAsUserBird]}
        defaultBirdId={bird.id}
        editingCycle={editingCycle}
      />
    </div>
  );
};
