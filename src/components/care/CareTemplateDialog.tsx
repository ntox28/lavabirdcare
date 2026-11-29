import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckSquare, Clock, Layers, Square } from 'lucide-react';
import { toast } from 'sonner';
import {
  applyCareTemplate,
  fetchCareTemplates,
  getLocalYmd,
} from '../../services/api';
import type { CareTemplate, UserBird } from '../../types/birdcare';
import { Dialog, Skeleton } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Select } from '../ui/fields';
import { formatRecurrenceSummary } from './careConstants';

interface CareTemplateDialogProps {
  open: boolean;
  onClose: () => void;
  birds: UserBird[];
  defaultBirdId?: number;
}

export const CareTemplateDialog: React.FC<CareTemplateDialogProps> = ({
  open,
  onClose,
  birds,
  defaultBirdId,
}) => {
  const queryClient = useQueryClient();
  const [selectedBirdId, setSelectedBirdId] = useState<number>(
    defaultBirdId || birds[0]?.id || 0
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [startDate, setStartDate] = useState<string>(getLocalYmd());
  const [onlyMatchingSpecies, setOnlyMatchingSpecies] = useState<boolean>(true);

  useEffect(() => {
    if (!open) return;
    setSelectedBirdId(defaultBirdId || birds[0]?.id || 0);
    setStartDate(getLocalYmd());
  }, [open, defaultBirdId, birds]);

  const selectedBird = useMemo(
    () => birds.find((b) => b.id === selectedBirdId) ?? null,
    [birds, selectedBirdId]
  );

  const { data: allTemplates = [], isLoading } = useQuery({
    queryKey: ['care-templates'],
    queryFn: () => fetchCareTemplates(),
    enabled: open,
    staleTime: 1000 * 60 * 10,
  });

  const visibleTemplates = useMemo(() => {
    const slug = selectedBird?.species.slug;
    const sorted = [...allTemplates].sort((a, b) => {
      const aMatch = slug && a.targetSpeciesSlugs.includes(slug) ? 1 : 0;
      const bMatch = slug && b.targetSpeciesSlugs.includes(slug) ? 1 : 0;
      return bMatch - aMatch;
    });
    if (onlyMatchingSpecies && slug) {
      const matched = sorted.filter(
        (t) =>
          t.targetSpeciesSlugs.length === 0 || t.targetSpeciesSlugs.includes(slug)
      );
      return matched.length > 0 ? matched : sorted;
    }
    return sorted;
  }, [allTemplates, selectedBird, onlyMatchingSpecies]);

  const activeTemplate: CareTemplate | null = useMemo(() => {
    return (
      visibleTemplates.find((t) => t.id === selectedTemplateId) ??
      visibleTemplates[0] ??
      null
    );
  }, [visibleTemplates, selectedTemplateId]);

  useEffect(() => {
    if (activeTemplate) {
      setSelectedTemplateId(activeTemplate.id);
      setSelectedItemIds(activeTemplate.items.map((i) => i.id));
    }
  }, [activeTemplate?.id]);

  const toggleItem = (id: number) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const applyMutation = useMutation({
    mutationFn: () => {
      if (!selectedBirdId || !activeTemplate) {
        throw new Error('Pilih burung dan template perawatan terlebih dahulu.');
      }
      if (selectedItemIds.length === 0) {
        throw new Error('Pilih minimal satu aktivitas dari template.');
      }
      return applyCareTemplate({
        birdId: selectedBirdId,
        templateId: activeTemplate.id,
        selectedItemIds,
        startDate,
      });
    },
    onSuccess: (created) => {
      toast.success(
        `${created.length} jadwal perawatan dari template diterapkan untuk ${selectedBird?.name || 'burung'}.`
      );
      queryClient.invalidateQueries({ queryKey: ['care-schedules'] });
      queryClient.invalidateQueries({ queryKey: ['care-daily'] });
      queryClient.invalidateQueries({ queryKey: ['care-calendar'] });
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menerapkan template.');
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Terapkan Template Perawatan Spesies"
      description="Template dari database menyesuaikan karakter tiap spesies. Setelah diterapkan, Anda bebas mengubah jadwal individu tanpa memengaruhi template global."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Pilih Burung Tujuan
            </label>
            <Select
              value={String(selectedBirdId)}
              onChange={(e) => setSelectedBirdId(Number(e.target.value))}
            >
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.species.commonName})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tanggal Mulai Berlaku
            </label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDE5DC] pb-3 dark:border-[#243B2F]">
          <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
            {selectedBird
              ? `Rekomendasi untuk spesies ${selectedBird.species.commonName}`
              : 'Daftar template perawatan'}
          </p>
          <button
            type="button"
            onClick={() => setOnlyMatchingSpecies((v) => !v)}
            className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer dark:text-[#52B788]"
          >
            {onlyMatchingSpecies
              ? 'Tampilkan semua template spesies lain'
              : 'Fokus ke spesies burung ini'}
          </button>
        </div>

        {isLoading ? (
          <Skeleton className="h-56 w-full" />
        ) : visibleTemplates.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Belum ada template perawatan tersedia.
          </p>
        ) : (
          <div className="space-y-4">
            {/* Template selector buttons */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {visibleTemplates.map((tpl) => {
                const isSelected = activeTemplate?.id === tpl.id;
                const matchesSpecies =
                  selectedBird &&
                  tpl.targetSpeciesSlugs.includes(selectedBird.species.slug);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTemplateId(tpl.id);
                      setSelectedItemIds(tpl.items.map((i) => i.id));
                    }}
                    className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#1B4332] bg-[#F1F5F0] dark:border-[#52B788] dark:bg-[#1A2D23]'
                        : 'border-[#DDE5DC] bg-white hover:border-[#52796F] dark:border-[#243B2F] dark:bg-[#0C1611]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {tpl.title}
                      </span>
                      {matchesSpecies && (
                        <span className="text-[11px] font-semibold text-[#1B4332] whitespace-nowrap dark:text-[#52B788]">
                          Sesuai Spesies
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      {tpl.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Template items checklist */}
            {activeTemplate && (
              <div className="border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    <Layers className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
                    <span>
                      Aktivitas dalam Paket ({selectedItemIds.length}/
                      {activeTemplate.items.length} dipilih)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedItemIds(
                        selectedItemIds.length === activeTemplate.items.length
                          ? []
                          : activeTemplate.items.map((i) => i.id)
                      )
                    }
                    className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer dark:text-[#52B788]"
                  >
                    {selectedItemIds.length === activeTemplate.items.length
                      ? 'Kosongkan pilihan'
                      : 'Pilih semua'}
                  </button>
                </div>

                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {activeTemplate.items.map((item) => {
                    const checked = selectedItemIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        onClick={() => toggleItem(item.id)}
                        className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#DDE5DC] bg-white p-3 transition-colors hover:border-[#1B4332] dark:border-[#243B2F] dark:bg-[#0C1611] dark:hover:border-[#52B788]"
                      >
                        <div className="mt-0.5 text-[#1B4332] dark:text-[#52B788]">
                          {checked ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4 text-[#52665A]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                              {item.activityName}
                            </p>
                            <p className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                              <Clock className="h-3.5 w-3.5" />
                              <span>{item.recommendedTime}</span>
                              <span>·</span>
                              <span>{item.durationMinutes} mnt</span>
                            </p>
                          </div>
                          <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                            {item.category} ·{' '}
                            {formatRecurrenceSummary(
                              item.defaultRecurrence,
                              item.defaultDaysOfWeek
                            )}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#14241B]/80 dark:text-[#F2F5F0]/80">
                            {item.description}
                          </p>
                          {item.notesAndWarnings && (
                            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-[#B58328] dark:text-[#D4A64A]">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{item.notesAndWarnings}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="button"
            disabled={
              applyMutation.isPending ||
              !activeTemplate ||
              selectedItemIds.length === 0
            }
            onClick={() => applyMutation.mutate()}
          >
            {applyMutation.isPending
              ? 'Menerapkan...'
              : `Terapkan ${selectedItemIds.length} Aktivitas`}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
