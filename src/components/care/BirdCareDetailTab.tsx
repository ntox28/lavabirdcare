import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getLocalYmd } from '../../services/api';
import type { BirdDetail, CareSchedule, UserBird } from '../../types/birdcare';
import { DailyChecklistPanel } from './DailyChecklistPanel';
import { ScheduleListPanel } from './ScheduleListPanel';
import { CareHistoryPanel } from './CareHistoryPanel';
import { ScheduleFormDialog } from './ScheduleFormDialog';
import { CareTemplateDialog } from './CareTemplateDialog';

interface BirdCareDetailTabProps {
  bird: BirdDetail;
}

export const BirdCareDetailTab: React.FC<BirdCareDetailTabProps> = ({ bird }) => {
  const [subTab, setSubTab] = useState<'checklist' | 'schedules' | 'history'>(
    'checklist'
  );
  const [selectedDate, setSelectedDate] = useState<string>(getLocalYmd());
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<CareSchedule | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const singleBirdArray: UserBird[] = [
    {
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
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1 dark:bg-[#1A2D23]">
          {(
            [
              { key: 'checklist', label: 'Checklist Hari Ini' },
              { key: 'schedules', label: 'Daftar Jadwal' },
              { key: 'history', label: 'Riwayat Rawatan' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === t.key
                  ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                  : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Link
          to="/perawatan"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4332] hover:underline dark:text-[#52B788]"
        >
          <span>Buka Kalender &amp; Semua Burung</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {subTab === 'checklist' && (
        <DailyChecklistPanel
          birds={singleBirdArray}
          fixedBirdId={bird.id}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          onOpenCreateSchedule={() => {
            setEditingSchedule(null);
            setScheduleModalOpen(true);
          }}
          onOpenApplyTemplate={() => setTemplateModalOpen(true)}
        />
      )}

      {subTab === 'schedules' && (
        <ScheduleListPanel
          birds={singleBirdArray}
          fixedBirdId={bird.id}
          onCreateSchedule={() => {
            setEditingSchedule(null);
            setScheduleModalOpen(true);
          }}
          onEditSchedule={(sch) => {
            setEditingSchedule(sch);
            setScheduleModalOpen(true);
          }}
          onApplyTemplate={() => setTemplateModalOpen(true)}
        />
      )}

      {subTab === 'history' && (
        <CareHistoryPanel birds={singleBirdArray} fixedBirdId={bird.id} />
      )}

      <ScheduleFormDialog
        open={scheduleModalOpen}
        onClose={() => {
          setScheduleModalOpen(false);
          setEditingSchedule(null);
        }}
        birds={singleBirdArray}
        defaultBirdId={bird.id}
        editingSchedule={editingSchedule}
      />

      <CareTemplateDialog
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        birds={singleBirdArray}
        defaultBirdId={bird.id}
      />
    </div>
  );
};
