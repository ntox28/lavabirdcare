import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Calendar,
  CheckSquare,
  ClipboardList,
  LogIn,
  MapPin,
  Pencil,
  Plus,
  Square,
  Trash2,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import {
  deleteCompetition,
  deleteCompetitionLog,
  fetchCompetitionLogs,
  fetchCompetitionSummary,
  fetchCompetitions,
  fetchUserBirds,
  updateCompetition,
} from '../services/api';
import type { BirdCompetition, CompetitionLog } from '../types/birdcare';
import { CompetitionFormDialog } from '../components/competition/CompetitionFormDialog';
import { CompetitionLogDialog } from '../components/competition/CompetitionLogDialog';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Skeleton } from '../components/ui/dialog';
import { Select } from '../components/ui/fields';

export const CompetitionPage: React.FC = () => {
  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const queryClient = useQueryClient();

  const [selectedBirdId, setSelectedBirdId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [activeSection, setActiveSection] = useState<'agenda' | 'logs'>('agenda');

  const [compDialogOpen, setCompDialogOpen] = useState(false);
  const [editingComp, setEditingComp] = useState<BirdCompetition | null>(null);

  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<CompetitionLog | null>(null);
  const [prefillComp, setPrefillComp] = useState<BirdCompetition | null>(null);

  const numericBirdId =
    selectedBirdId !== 'all' ? Number.parseInt(selectedBirdId, 10) : undefined;

  const { data: birdsData, isLoading: birdsLoading } = useQuery({
    queryKey: ['my-birds', firebaseUser?.uid, 'for-comp'],
    queryFn: () => fetchUserBirds({ page: 1, pageSize: 50 }),
    enabled: Boolean(firebaseUser),
  });

  const birds = birdsData?.items ?? [];

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['competition-summary', numericBirdId ?? 'all'],
    queryFn: () => fetchCompetitionSummary(numericBirdId),
    enabled: Boolean(firebaseUser),
  });

  const { data: competitions = [], isLoading: compsLoading } = useQuery({
    queryKey: ['competitions', numericBirdId ?? 'all', statusFilter],
    queryFn: () =>
      fetchCompetitions({
        birdId: numericBirdId,
        status: statusFilter,
      }),
    enabled: Boolean(firebaseUser),
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ['competition-logs', numericBirdId ?? 'all'],
    queryFn: () => fetchCompetitionLogs({ birdId: numericBirdId }),
    enabled: Boolean(firebaseUser),
  });

  const toggleChecklistMutation = useMutation({
    mutationFn: async (params: { comp: BirdCompetition; taskId: string }) => {
      const nextChecklist = params.comp.prepChecklist.map((t) =>
        t.id === params.taskId ? { ...t, done: !t.done } : t
      );
      return updateCompetition(params.comp.id, {
        prepChecklist: nextChecklist,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competitions'] });
      queryClient.invalidateQueries({ queryKey: ['competition-summary'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteCompMutation = useMutation({
    mutationFn: deleteCompetition,
    onSuccess: () => {
      toast.success('Agenda lomba berhasil dihapus.');
      queryClient.invalidateQueries({ queryKey: ['competitions'] });
      queryClient.invalidateQueries({ queryKey: ['competition-summary'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteLogMutation = useMutation({
    mutationFn: deleteCompetitionLog,
    onSuccess: () => {
      toast.success('Catatan gantangan berhasil dihapus.');
      queryClient.invalidateQueries({ queryKey: ['competition-logs'] });
      queryClient.invalidateQueries({ queryKey: ['competition-summary'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!isAuthReady || birdsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <Trophy className="mx-auto h-10 w-10 text-[#B58328]" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Manajemen Lomba &amp; Catatan Gantangan
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Masuk dengan akun Google Anda untuk menjadwalkan agenda lomba, memantau checklist
          H-7, dan mencatat evaluasi settingan gantangan.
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

  const avgCombined =
    summary?.averages.stamina && summary?.averages.mental && summary?.averages.vocal
      ? (
          (summary.averages.stamina +
            summary.averages.mental +
            summary.averages.vocal) /
          3
        ).toFixed(1)
      : '—';

  return (
    <div className="space-y-6">
      {/* Header & Primary Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
            Competition Management
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
            Persiapan Lomba &amp; Catatan Gantangan
          </h2>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Kelola target lomba, checklist H-7 sampai Hari-H, dan evaluasi performa lapangan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={birds.length === 0}
            onClick={() => {
              setEditingLog(null);
              setPrefillComp(null);
              setLogDialogOpen(true);
            }}
          >
            <ClipboardList className="h-4 w-4" />
            <span>Catat Gantangan</span>
          </Button>
          <Button
            type="button"
            disabled={birds.length === 0}
            onClick={() => {
              setEditingComp(null);
              setCompDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Jadwalkan Lomba</span>
          </Button>
        </div>
      </div>

      {birds.length === 0 && (
        <Card className="p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tambahkan Burung Terlebih Dahulu
            </h3>
            <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
              Agenda lomba dan log gantangan terhubung ke masing-masing burung di koleksi Anda.
            </p>
          </div>
          <Link to="/burung-saya">
            <Button size="sm">Buka Koleksi Burung</Button>
          </Link>
        </Card>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
            Agenda Mendatang
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
            {summaryLoading ? '...' : (summary?.upcomingCount ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Dari total {summary?.totalScheduled ?? 0} agenda
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
            Turun Gantangan
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1B4332] dark:text-[#52B788]">
            {summaryLoading ? '...' : (summary?.totalGantanganLogs ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Sesi latber &amp; lomba tercatat
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
            Podium / Koncer
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#B58328] dark:text-[#D4A64A]">
            {summaryLoading ? '...' : (summary?.podiumCount ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Prestasi 1–3 atau koncer
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
            Rata-Rata Skor Lapangan
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
            {summaryLoading ? '...' : `${avgCombined}/5`}
          </p>
          <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Stamina · Mental · Vokal
          </p>
        </Card>
      </div>

      {/* Filters & Section Switcher */}
      <Card className="p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-1 rounded-xl bg-[#F1F5F0] p-1 dark:bg-[#1A2D23]">
          <button
            type="button"
            onClick={() => setActiveSection('agenda')}
            className={`min-h-[40px] rounded-lg px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeSection === 'agenda'
                ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                : 'text-[#52665A] dark:text-[#9EB3A6]'
            }`}
          >
            Agenda &amp; Checklist H-7 ({competitions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('logs')}
            className={`min-h-[40px] rounded-lg px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeSection === 'logs'
                ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                : 'text-[#52665A] dark:text-[#9EB3A6]'
            }`}
          >
            Catatan Gantangan ({logs.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            aria-label="Filter burung"
            value={selectedBirdId}
            onChange={(e) => setSelectedBirdId(e.target.value)}
            className="w-full sm:w-52"
          >
            <option value="all">Semua Burung</option>
            {birds.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.species.commonName})
              </option>
            ))}
          </Select>

          {activeSection === 'agenda' && (
            <Select
              aria-label="Filter status lomba"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-40"
            >
              <option value="Semua">Semua Status</option>
              <option value="Terjadwal">Terjadwal</option>
              <option value="Persiapan">Persiapan</option>
              <option value="Selesai">Selesai</option>
              <option value="Batal">Batal</option>
            </Select>
          )}
        </div>
      </Card>

      {/* Section 1: Agenda & Checklist H-7 */}
      {activeSection === 'agenda' && (
        <div className="space-y-4">
          {compsLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : competitions.length === 0 ? (
            <Card className="p-8 text-center">
              <Trophy className="mx-auto h-9 w-9 text-[#B58328]" />
              <h3 className="mt-3 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Belum Ada Agenda Lomba
              </h3>
              <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
                Jadwalkan lomba atau latber berikutnya agar persiapan H-7 tercatat rapi.
              </p>
            </Card>
          ) : (
            competitions.map((comp) => {
              const doneCount = comp.prepChecklist.filter((t) => t.done).length;
              return (
                <Card key={comp.id} className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
                        {comp.status} · {comp.birdName} ({comp.speciesName})
                      </p>
                      <h3 className="mt-1 font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {comp.eventName}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Calendar className="h-3.5 w-3.5" />
                          {comp.eventDate}
                          {comp.eventTime ? ` ${comp.eventTime}` : ''}
                        </span>
                        <span>Kelas: {comp.classCategory}</span>
                        {comp.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {comp.location}
                          </span>
                        )}
                        {comp.gantanganNumber && (
                          <span className="font-mono tabular-nums">
                            No. Gantangan #{comp.gantanganNumber}
                          </span>
                        )}
                      </div>
                      {comp.placement && (
                        <p className="mt-2 text-xs font-semibold text-[#1B4332] dark:text-[#52B788]">
                          Hasil: {comp.placement}
                          {comp.scoreNotes ? ` — ${comp.scoreNotes}` : ''}
                        </p>
                      )}
                      {comp.preCompNotes && (
                        <p className="mt-1.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                          Settingan Pra-Lomba: {comp.preCompNotes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingLog(null);
                          setPrefillComp(comp);
                          setLogDialogOpen(true);
                        }}
                      >
                        <Award className="h-4 w-4" />
                        <span>Catat Hasil</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingComp(comp);
                          setCompDialogOpen(true);
                        }}
                        aria-label="Ubah agenda"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteCompMutation.mutate(comp.id)}
                        aria-label="Hapus agenda"
                      >
                        <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                      </Button>
                    </div>
                  </div>

                  {comp.prepChecklist.length > 0 && (
                    <div className="border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
                      <div className="mb-2.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                          Checklist Persiapan H-7 hingga Hari-H
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#1B4332] dark:text-[#52B788]">
                          {doneCount}/{comp.prepChecklist.length} selesai
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
                        {comp.prepChecklist.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() =>
                              toggleChecklistMutation.mutate({ comp, taskId: task.id })
                            }
                            className="flex items-start gap-2.5 rounded-lg border border-transparent px-2.5 py-2 text-left text-xs transition-colors hover:border-[#DDE5DC] hover:bg-[#F1F5F0]/60 dark:hover:border-[#243B2F] dark:hover:bg-[#1A2D23]/60"
                          >
                            {task.done ? (
                              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4332] dark:text-[#52B788]" />
                            ) : (
                              <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#52665A] dark:text-[#9EB3A6]" />
                            )}
                            <span
                              className={
                                task.done
                                  ? 'line-through text-[#7D9184]'
                                  : 'text-[#14241B] dark:text-[#F2F5F0]'
                              }
                            >
                              <strong className="font-mono mr-1.5 text-[11px] text-[#B58328] dark:text-[#D4A64A]">
                                {task.dayOffset === 0 ? 'Hari-H' : `H${task.dayOffset}`}
                              </strong>
                              {task.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Section 2: Gantangan Evaluation Logs */}
      {activeSection === 'logs' && (
        <div className="space-y-4">
          {logsLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : logs.length === 0 ? (
            <Card className="p-8 text-center">
              <ClipboardList className="mx-auto h-9 w-9 text-[#1B4332] dark:text-[#52B788]" />
              <h3 className="mt-3 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Belum Ada Catatan Gantangan
              </h3>
              <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
                Catat setiap sesi latber maupun lomba untuk membandingkan settingan EF dan
                skor mental burung.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {logs.map((log) => (
                <Card key={log.id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A] dark:text-[#9EB3A6]">
                        <span className="font-mono tabular-nums">{log.logDate}</span> ·{' '}
                        {log.birdName} ({log.speciesName})
                      </p>
                      <h4 className="mt-1 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {log.eventName}
                      </h4>
                      <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        Kelas {log.classCategory}
                        {log.gantanganNumber ? ` · No. ${log.gantanganNumber}` : ''}
                        {log.weatherCondition ? ` · ${log.weatherCondition}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingLog(log);
                          setPrefillComp(null);
                          setLogDialogOpen(true);
                        }}
                        aria-label="Ubah catatan"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteLogMutation.mutate(log.id)}
                        aria-label="Hapus catatan"
                      >
                        <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                      </Button>
                    </div>
                  </div>

                  {log.placement && (
                    <p className="text-xs font-semibold text-[#B58328] dark:text-[#D4A64A]">
                      Prestasi: {log.placement}
                    </p>
                  )}

                  <div className="grid grid-cols-3 gap-2 border-y border-[#DDE5DC] py-2.5 text-center dark:border-[#243B2F]">
                    <div>
                      <p className="text-[11px] text-[#52665A] dark:text-[#9EB3A6]">Stamina</p>
                      <p className="font-mono text-sm font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                        {log.staminaScore}/5
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#52665A] dark:text-[#9EB3A6]">Mental</p>
                      <p className="font-mono text-sm font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                        {log.mentalScore}/5
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#52665A] dark:text-[#9EB3A6]">Vokal</p>
                      <p className="font-mono text-sm font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                        {log.vocalOutputScore}/5
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs">
                    <p className="text-[#14241B] dark:text-[#F2F5F0]">
                      <span className="text-[#52665A] dark:text-[#9EB3A6]">
                        Gaya Lapangan:{' '}
                      </span>
                      {log.fieldBehavior}
                    </p>
                    {log.efSettingUsed && (
                      <p className="text-[#1B4332] dark:text-[#52B788]">
                        <span className="text-[#52665A] dark:text-[#9EB3A6]">
                          Settingan EF:{' '}
                        </span>
                        {log.efSettingUsed}
                      </p>
                    )}
                    {log.evaluationNotes && (
                      <p className="text-[#52665A] dark:text-[#9EB3A6]">
                        {log.evaluationNotes}
                      </p>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <CompetitionFormDialog
        open={compDialogOpen}
        onClose={() => setCompDialogOpen(false)}
        birds={birds}
        defaultBirdId={numericBirdId}
        editingCompetition={editingComp}
      />

      <CompetitionLogDialog
        open={logDialogOpen}
        onClose={() => setLogDialogOpen(false)}
        birds={birds}
        competitions={competitions}
        defaultBirdId={numericBirdId}
        prefillCompetition={prefillComp}
        editingLog={editingLog}
      />
    </div>
  );
};
