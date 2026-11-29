import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Feather,
  HeartPulse,
  LogIn,
  Plus,
  Stethoscope,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { fetchHealthSummary, fetchUserBirds } from '../services/api';
import type {
  BirdHealthLogWithBird,
  BirdMoultingCycle,
} from '../types/birdcare';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Select } from '../components/ui/fields';
import { Skeleton } from '../components/ui/dialog';
import { HealthProgressionCharts } from '../components/health/HealthProgressionCharts';
import { HealthHistoryPanel } from '../components/health/HealthHistoryPanel';
import { MoultingTrackerPanel } from '../components/health/MoultingTrackerPanel';
import { HealthLogFormDialog } from '../components/health/HealthLogFormDialog';
import { MoultingCycleDialog } from '../components/health/MoultingCycleDialog';
import { getHealthStatusTextClass } from '../components/health/healthConstants';

type HealthTabKey = 'ringkasan' | 'riwayat' | 'mabung';

const HEALTH_TABS: Array<{ key: HealthTabKey; label: string }> = [
  { key: 'ringkasan', label: 'Ringkasan & Grafik' },
  { key: 'riwayat', label: 'Riwayat Pemeriksaan' },
  { key: 'mabung', label: 'Pelacak Mabung' },
];

export const HealthMonitoringPage: React.FC = () => {
  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<HealthTabKey>('ringkasan');
  const [selectedBirdId, setSelectedBirdId] = useState<string>('all');
  const [periodDays, setPeriodDays] = useState<number>(30);

  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<BirdHealthLogWithBird | null>(null);
  const [moultDialogOpen, setMoultDialogOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState<BirdMoultingCycle | null>(null);

  const { data: birdsData, isLoading: birdsLoading } = useQuery({
    queryKey: ['my-birds', firebaseUser?.uid, 'all-for-health'],
    queryFn: () => fetchUserBirds({ page: 1, pageSize: 50 }),
    enabled: Boolean(firebaseUser),
  });

  const birds = birdsData?.items ?? [];
  const parsedBirdId =
    selectedBirdId !== 'all' ? Number(selectedBirdId) : undefined;

  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ['health-summary', parsedBirdId ?? 'all', periodDays],
    queryFn: () => fetchHealthSummary({ birdId: parsedBirdId, days: periodDays }),
    enabled: Boolean(firebaseUser) && birds.length > 0,
  });

  if (!isAuthReady || (firebaseUser && birdsLoading)) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <HeartPulse className="mx-auto h-10 w-10 text-[#1B4332] dark:text-[#52B788]" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Masuk untuk Memantau Kesehatan Burung
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Catat bobot badan berkala, observasi kotoran, grafik vitalitas, dan siklus
          mabung secara aman untuk setiap burung koleksi Anda.
        </p>
        <div className="mt-6 flex justify-center">
          <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
            <LogIn className="h-4 w-4" />
            <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
          </Button>
        </div>
      </Card>
    );
  }

  if (birds.length === 0) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <Activity className="mx-auto h-10 w-10 text-[#1B4332] dark:text-[#52B788]" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Belum Ada Burung Terdaftar
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Tambahkan burung pertama di koleksi Anda untuk mulai mencatat pemeriksaan
          kesehatan dan melihat grafik perkembangan.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/burung-saya">
            <Button>
              <Plus className="h-4 w-4" />
              <span>Tambah Burung Pertama</span>
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#DDE5DC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B2F] dark:bg-[#13211A]">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
            Pemantauan Kesehatan &amp; Grafik Perkembangan
          </h2>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Pantau bobot badan, nafsu makan, kualitas kotoran, suara, dan fase mabung burung Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Tab Navigation & Period / Bird Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1.5 dark:bg-[#1A2D23]">
          {HEALTH_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                  : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'ringkasan' && (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedBirdId}
              onChange={(e) => setSelectedBirdId(e.target.value)}
              className="w-auto min-w-[180px]"
            >
              <option value="all">Semua Burung</option>
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.species.commonName})
                </option>
              ))}
            </Select>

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
                  className={`min-h-[36px] rounded-md px-2.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
                    periodDays === opt.days
                      ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                      : 'text-[#52665A] dark:text-[#9EB3A6]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Tab 1: Ringkasan & Grafik */}
      {activeTab === 'ringkasan' && (
        <div className="space-y-6">
          {summaryLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : summaryData ? (
            <>
              {/* 4 KPI Strip */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Card className="p-5">
                  <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                    Kondisi Prima / Sehat
                  </p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#16A34A] dark:text-[#52B788]">
                    {summaryData.summary.healthyCount}/{summaryData.summary.totalBirds}
                  </p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                    {summaryData.summary.monitoredBirds} burung sudah diperiksa
                  </p>
                </Card>

                <Card className="p-5">
                  <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                    Perlu Perhatian
                  </p>
                  <p
                    className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                      summaryData.summary.attentionCount > 0
                        ? 'text-[#DC2626] dark:text-[#F87171]'
                        : 'text-[#14241B] dark:text-[#F2F5F0]'
                    }`}
                  >
                    {summaryData.summary.attentionCount}
                  </p>
                  <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    Status Sakit / Kurang Fit / Pemulihan
                  </p>
                </Card>

                <Card className="p-5">
                  <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                    Mabung Aktif
                  </p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#B58328] dark:text-[#D4A64A]">
                    {summaryData.summary.activeMoultingCount}
                  </p>
                  <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    Sedang menjalani siklus ganti bulu
                  </p>
                </Card>

                <Card className="p-5">
                  <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                    Catatan Periode Ini
                  </p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                    {summaryData.summary.totalLogsInPeriod}
                  </p>
                  <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    {summaryData.summary.warningsCount > 0
                      ? `${summaryData.summary.warningsCount} temuan perlu diperhatikan`
                      : 'Tidak ada indikasi bahaya'}
                  </p>
                </Card>
              </div>

              {/* Early Warning Alerts */}
              {summaryData.warnings.length > 0 && (
                <Card className="p-5 bg-[#B58328]/5 dark:bg-[#D4A64A]/10">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B58328] dark:text-[#D4A64A]" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <h3 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        Peringatan Dini Kondisi Burung
                      </h3>
                      <div className="divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
                        {summaryData.warnings.map((w, idx) => (
                          <div
                            key={`${w.birdId}-${idx}`}
                            className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <p className="text-xs text-[#14241B] dark:text-[#F2F5F0]">
                              <span
                                className={`font-semibold ${
                                  w.severity === 'danger'
                                    ? 'text-[#DC2626] dark:text-[#F87171]'
                                    : 'text-[#B58328] dark:text-[#D4A64A]'
                                }`}
                              >
                                {w.severity === 'danger' ? 'Prioritas Tinggi' : 'Perhatian'} ·{' '}
                                {w.birdName}:
                              </span>{' '}
                              {w.reason}
                            </p>
                            <span className="font-mono text-[11px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                              {w.recordedDate}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {/* Charts */}
              <HealthProgressionCharts
                weightSeries={summaryData.weightSeries}
                vitalitySeries={summaryData.vitalitySeries}
                droppingsBreakdown={summaryData.droppingsBreakdown}
                onLogClick={() => {
                  setEditingLog(null);
                  setLogDialogOpen(true);
                }}
              />

              {/* Per-Bird Latest Snapshot Table */}
              <Card className="overflow-hidden">
                <div className="border-b border-[#DDE5DC] px-5 py-4 dark:border-[#243B2F]">
                  <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    Status Kesehatan Terbaru Per Burung
                  </h3>
                </div>
                <div className="divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
                  {summaryData.birdSnapshots.map((snap) => (
                    <div
                      key={snap.birdId}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <Link
                            to={`/burung-saya/${snap.birdId}`}
                            className="font-semibold text-[#14241B] hover:text-[#1B4332] hover:underline dark:text-[#F2F5F0] dark:hover:text-[#52B788]"
                          >
                            {snap.birdName}
                          </Link>
                          <span aria-hidden="true" className="text-[#52665A]">
                            ·
                          </span>
                          <span className="text-[#52665A] dark:text-[#9EB3A6]">
                            {snap.speciesName}
                          </span>
                          <span aria-hidden="true" className="text-[#52665A]">
                            ·
                          </span>
                          <span
                            className={`font-semibold ${getHealthStatusTextClass(
                              snap.latestLog?.overallStatus || snap.conditionStatus
                            )}`}
                          >
                            {snap.latestLog?.overallStatus || snap.conditionStatus}
                          </span>
                        </div>

                        <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                          {snap.latestLog ? (
                            <>
                              Terakhir diperiksa{' '}
                              <span className="font-mono tabular-nums">
                                {snap.latestLog.recordedDate}
                              </span>
                              {' · '}Kotoran {snap.latestLog.droppingsCondition}
                              {snap.latestWeight !== null && (
                                <>
                                  {' · '}Bobot{' '}
                                  <span className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                                    {snap.latestWeight.toFixed(1)} g
                                  </span>
                                  {snap.weightDeltaGrams !== null && (
                                    <span className="font-mono tabular-nums">
                                      {' '}
                                      ({snap.weightDeltaGrams >= 0 ? '+' : ''}
                                      {snap.weightDeltaGrams.toFixed(1)} g)
                                    </span>
                                  )}
                                </>
                              )}
                            </>
                          ) : (
                            'Belum ada catatan pemeriksaan kesehatan.'
                          )}
                          {snap.activeMoulting && (
                            <>
                              {' · '}Mabung: {snap.activeMoulting.phase} (
                              <span className="font-mono tabular-nums">
                                {snap.activeMoulting.wingTailProgressPercent}%
                              </span>
                              )
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link to={`/burung-saya/${snap.birdId}`}>
                          <Button type="button" variant="outline" size="sm">
                            <span>Detail</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          ) : null}
        </div>
      )}

      {/* Tab 2: Riwayat Pemeriksaan */}
      {activeTab === 'riwayat' && (
        <HealthHistoryPanel
          birds={birds}
          onAddLog={() => {
            setEditingLog(null);
            setLogDialogOpen(true);
          }}
          onEditLog={(log) => {
            setEditingLog(log);
            setLogDialogOpen(true);
          }}
        />
      )}

      {/* Tab 3: Pelacak Mabung */}
      {activeTab === 'mabung' && (
        <MoultingTrackerPanel
          birds={birds}
          onAddCycle={() => {
            setEditingCycle(null);
            setMoultDialogOpen(true);
          }}
          onEditCycle={(cycle) => {
            setEditingCycle(cycle);
            setMoultDialogOpen(true);
          }}
        />
      )}

      <HealthLogFormDialog
        open={logDialogOpen}
        onClose={() => {
          setLogDialogOpen(false);
          setEditingLog(null);
        }}
        birds={birds}
        defaultBirdId={parsedBirdId}
        editingLog={editingLog}
      />

      <MoultingCycleDialog
        open={moultDialogOpen}
        onClose={() => {
          setMoultDialogOpen(false);
          setEditingCycle(null);
        }}
        birds={birds}
        defaultBirdId={parsedBirdId}
        editingCycle={editingCycle}
      />
    </div>
  );
};
