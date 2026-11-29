import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckSquare, Clock, CloudSun, History, LogIn } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { fetchUserBirds, fetchWeatherIntelligence, getLocalYmd } from '../services/api';
import type { CareSchedule } from '../types/birdcare';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Skeleton } from '../components/ui/dialog';
import { getWeatherSeverityTextClass } from '../components/weather/WeatherGlyph';
import { DailyChecklistPanel } from '../components/care/DailyChecklistPanel';
import { ScheduleListPanel } from '../components/care/ScheduleListPanel';
import { ScheduleCalendarPanel } from '../components/care/ScheduleCalendarPanel';
import { CareHistoryPanel } from '../components/care/CareHistoryPanel';
import { ScheduleFormDialog } from '../components/care/ScheduleFormDialog';
import { CareTemplateDialog } from '../components/care/CareTemplateDialog';

const CARE_TABS = [
  { key: 'checklist', label: 'Checklist Harian', icon: CheckSquare },
  { key: 'schedules', label: 'Jadwal & Template', icon: Clock },
  { key: 'calendar', label: 'Kalender', icon: Calendar },
  { key: 'history', label: 'Riwayat', icon: History },
] as const;

type CareTabKey = (typeof CARE_TABS)[number]['key'];

export const DailyCarePage: React.FC = () => {
  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<CareTabKey>('checklist');
  const [selectedDate, setSelectedDate] = useState<string>(getLocalYmd());
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<CareSchedule | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const { profile } = useAuth();

  const { data: birdsData, isLoading: birdsLoading } = useQuery({
    queryKey: ['my-birds', firebaseUser?.uid, 'for-care'],
    queryFn: () => fetchUserBirds({ page: 1, pageSize: 50 }),
    enabled: Boolean(firebaseUser),
  });

  const { data: weatherData } = useQuery({
    queryKey: ['weather-intelligence', firebaseUser?.uid, profile?.city || 'Jakarta'],
    queryFn: () =>
      fetchWeatherIntelligence({
        city: profile?.city || 'Jakarta',
        lat: profile?.latitude ?? undefined,
        lng: profile?.longitude ?? undefined,
      }),
    enabled: Boolean(firebaseUser),
    staleTime: 1000 * 60 * 10,
  });

  if (!isAuthReady || birdsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Masuk untuk Mengelola Rawatan Harian
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Susun jadwal rawatan sesuai karakter spesies, pantau checklist harian, dan
          simpan histori perawatan per burung secara privat.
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

  const birds = birdsData?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
            Fase 3 · Manajemen Rawatan Harian &amp; Penjadwalan
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
            Rawatan Harian &amp; Jadwal Burung
          </h2>
        </div>

        {weatherData && (
          <Link
            to="/cuaca"
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDE5DC] bg-white px-3.5 py-2 text-xs transition-colors hover:border-[#1B4332] dark:border-[#243B2F] dark:bg-[#13211A] dark:hover:border-[#52B788]"
          >
            <CloudSun className="h-4 w-4 text-[#B58328] dark:text-[#D4A64A]" />
            <span className="font-medium text-[#14241B] dark:text-[#F2F5F0]">
              {weatherData.location.city}{' '}
              <span className="font-mono tabular-nums">{weatherData.current.temperatureC}°C</span>
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-semibold ${getWeatherSeverityTextClass(
                weatherData.careWindows[0]?.status || 'Ideal'
              )}`}
            >
              Jemur {weatherData.careWindows[0]?.status || 'Ideal'}
            </span>
          </Link>
        )}
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1.5 dark:bg-[#1A2D23]">
        {CARE_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                  : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'checklist' && (
        <DailyChecklistPanel
          birds={birds}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          onOpenCreateSchedule={() => {
            setEditingSchedule(null);
            setScheduleModalOpen(true);
          }}
          onOpenApplyTemplate={() => setTemplateModalOpen(true)}
        />
      )}

      {activeTab === 'schedules' && (
        <ScheduleListPanel
          birds={birds}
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

      {activeTab === 'calendar' && (
        <ScheduleCalendarPanel
          birds={birds}
          onSelectDayForChecklist={(date) => {
            setSelectedDate(date);
            setActiveTab('checklist');
          }}
        />
      )}

      {activeTab === 'history' && <CareHistoryPanel birds={birds} />}

      <ScheduleFormDialog
        open={scheduleModalOpen}
        onClose={() => {
          setScheduleModalOpen(false);
          setEditingSchedule(null);
        }}
        birds={birds}
        editingSchedule={editingSchedule}
      />

      <CareTemplateDialog
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        birds={birds}
      />
    </div>
  );
};
