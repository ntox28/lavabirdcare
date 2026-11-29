import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Calendar,
  CheckSquare,
  ClipboardList,
  Plus,
  Square,
  Trash2,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteCompetition,
  deleteCompetitionLog,
  fetchCompetitionLogs,
  fetchCompetitions,
  updateCompetition,
} from '../../services/api';
import type { BirdCompetition, BirdDetail, UserBird } from '../../types/birdcare';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Skeleton } from '../ui/dialog';
import { CompetitionFormDialog } from './CompetitionFormDialog';
import { CompetitionLogDialog } from './CompetitionLogDialog';

interface BirdCompetitionDetailTabProps {
  bird: BirdDetail;
}

export const BirdCompetitionDetailTab: React.FC<BirdCompetitionDetailTabProps> = ({
  bird,
}) => {
  const queryClient = useQueryClient();
  const [compDialogOpen, setCompDialogOpen] = useState(false);
  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [editingComp, setEditingComp] = useState<BirdCompetition | null>(null);
  const [prefillComp, setPrefillComp] = useState<BirdCompetition | null>(null);

  const singleBirdOption: UserBird = {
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

  const { data: competitions = [], isLoading: compsLoading } = useQuery({
    queryKey: ['competitions', bird.id],
    queryFn: () => fetchCompetitions({ birdId: bird.id }),
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ['competition-logs', bird.id],
    queryFn: () => fetchCompetitionLogs({ birdId: bird.id }),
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
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal memperbarui checklist persiapan.');
    },
  });

  const deleteCompMutation = useMutation({
    mutationFn: deleteCompetition,
    onSuccess: () => {
      toast.success('Agenda lomba dihapus.');
      queryClient.invalidateQueries({ queryKey: ['competitions'] });
      queryClient.invalidateQueries({ queryKey: ['competition-summary'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteLogMutation = useMutation({
    mutationFn: deleteCompetitionLog,
    onSuccess: () => {
      toast.success('Catatan gantangan dihapus.');
      queryClient.invalidateQueries({ queryKey: ['competition-logs'] });
      queryClient.invalidateQueries({ queryKey: ['competition-summary'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Program Lomba &amp; Catatan Gantangan — {bird.name}
          </h3>
          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Pantau persiapan H-7 sampai Hari-H serta evaluasi performa lapangan per sesi.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setPrefillComp(null);
              setLogDialogOpen(true);
            }}
          >
            <ClipboardList className="h-4 w-4" />
            <span>Catat Gantangan</span>
          </Button>
          <Button
            type="button"
            size="sm"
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

      {/* Agenda & Persiapan H-7 */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h4 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Agenda Lomba &amp; Checklist Persiapan
          </h4>
          <span className="font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
            {competitions.length} agenda
          </span>
        </div>

        {compsLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : competitions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DDE5DC] p-6 text-center dark:border-[#243B2F]">
            <Trophy className="mx-auto h-7 w-7 text-[#B58328]" />
            <p className="mt-2 text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
              Belum ada jadwal lomba untuk {bird.name}
            </p>
            <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              Buat agenda lomba untuk mendapatkan checklist persiapan H-7 hingga Hari-H.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {competitions.map((comp) => {
              const doneCount = comp.prepChecklist.filter((t) => t.done).length;
              return (
                <div
                  key={comp.id}
                  className="rounded-xl border border-[#DDE5DC] p-4 dark:border-[#243B2F]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
                        {comp.status} · <span className="font-mono tabular-nums">{comp.eventDate}</span>
                        {comp.eventTime ? ` (${comp.eventTime})` : ''}
                      </p>
                      <h5 className="mt-1 font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {comp.eventName}
                      </h5>
                      <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        Kelas {comp.classCategory}
                        {comp.organizer ? ` · EO ${comp.organizer}` : ''}
                        {comp.gantanganNumber ? ` · Gantangan #${comp.gantanganNumber}` : ''}
                        {comp.placement ? ` · Hasil: ${comp.placement}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setPrefillComp(comp);
                          setLogDialogOpen(true);
                        }}
                      >
                        <Award className="h-3.5 w-3.5" />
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
                      >
                        Ubah
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteCompMutation.mutate(comp.id)}
                        aria-label="Hapus agenda lomba"
                      >
                        <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                      </Button>
                    </div>
                  </div>

                  {comp.prepChecklist.length > 0 && (
                    <div className="mt-4 border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-medium text-[#52665A] dark:text-[#9EB3A6]">
                          Checklist Persiapan Pra-Lomba
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#1B4332] dark:text-[#52B788]">
                          {doneCount}/{comp.prepChecklist.length} siap
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {comp.prepChecklist.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() =>
                              toggleChecklistMutation.mutate({ comp, taskId: task.id })
                            }
                            className="flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-[#F1F5F0] dark:hover:bg-[#1A2D23]"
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
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Catatan Gantangan */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h4 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Riwayat &amp; Evaluasi Gantangan
          </h4>
          <span className="font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
            {logs.length} catatan
          </span>
        </div>

        {logsLoading ? (
          <Skeleton className="h-28 w-full" />
        ) : logs.length === 0 ? (
          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Belum ada catatan performa lapangan. Rekam setiap turun latber atau lomba untuk
            memetakan settingan EF paling stabil.
          </p>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-2 rounded-xl border border-[#DDE5DC] p-4 sm:flex-row sm:items-start sm:justify-between dark:border-[#243B2F]"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Calendar className="h-3.5 w-3.5" />
                      {log.logDate}
                    </span>
                    <span>· {log.classCategory}</span>
                    {log.placement && (
                      <span className="font-semibold text-[#B58328] dark:text-[#D4A64A]">
                        · {log.placement}
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-sm text-[#14241B] dark:text-[#F2F5F0]">
                    {log.eventName}
                  </p>
                  <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    Gaya: {log.fieldBehavior} · Stamina{' '}
                    <span className="font-mono tabular-nums font-semibold">
                      {log.staminaScore}/5
                    </span>{' '}
                    · Mental{' '}
                    <span className="font-mono tabular-nums font-semibold">
                      {log.mentalScore}/5
                    </span>{' '}
                    · Vokal{' '}
                    <span className="font-mono tabular-nums font-semibold">
                      {log.vocalOutputScore}/5
                    </span>
                  </p>
                  {log.efSettingUsed && (
                    <p className="text-xs text-[#1B4332] dark:text-[#52B788]">
                      EF: {log.efSettingUsed}
                    </p>
                  )}
                  {log.evaluationNotes && (
                    <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      {log.evaluationNotes}
                    </p>
                  )}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteLogMutation.mutate(log.id)}
                  aria-label="Hapus catatan gantangan"
                >
                  <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <CompetitionFormDialog
        open={compDialogOpen}
        onClose={() => setCompDialogOpen(false)}
        birds={[singleBirdOption]}
        defaultBirdId={bird.id}
        editingCompetition={editingComp}
      />

      <CompetitionLogDialog
        open={logDialogOpen}
        onClose={() => setLogDialogOpen(false)}
        birds={[singleBirdOption]}
        competitions={competitions}
        defaultBirdId={bird.id}
        prefillCompetition={prefillComp}
      />
    </div>
  );
};
