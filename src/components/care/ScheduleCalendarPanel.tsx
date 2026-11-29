import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchCareCalendar, getLocalYmd } from '../../services/api';
import type { CalendarDaySummary, UserBird } from '../../types/birdcare';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Select } from '../ui/fields';
import { Skeleton } from '../ui/dialog';
import { getChecklistStatusClass, getChecklistStatusLabel } from './careConstants';

interface ScheduleCalendarPanelProps {
  birds: UserBird[];
  fixedBirdId?: number;
  onSelectDayForChecklist?: (date: string) => void;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const WEEKDAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function formatYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const ScheduleCalendarPanel: React.FC<ScheduleCalendarPanelProps> = ({
  birds,
  fixedBirdId,
  onSelectDayForChecklist,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [filterBirdId, setFilterBirdId] = useState<string>(
    fixedBirdId ? String(fixedBirdId) : 'all'
  );
  const [selectedDay, setSelectedDay] = useState<string>(getLocalYmd());

  const { startDate, endDate, leadingEmptyCells, totalDays } = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const lastDay = new Date(viewYear, viewMonth + 1, 0).getDate();
    return {
      startDate: formatYmd(viewYear, viewMonth, 1),
      endDate: formatYmd(viewYear, viewMonth, lastDay),
      leadingEmptyCells: first.getDay(),
      totalDays: lastDay,
    };
  }, [viewYear, viewMonth]);

  const effectiveBirdId = fixedBirdId
    ? fixedBirdId
    : filterBirdId !== 'all'
      ? Number(filterBirdId)
      : undefined;

  const { data, isLoading } = useQuery({
    queryKey: ['care-calendar', startDate, endDate, effectiveBirdId ?? 'all'],
    queryFn: () =>
      fetchCareCalendar({
        startDate,
        endDate,
        birdId: effectiveBirdId,
      }),
    enabled: birds.length > 0,
  });

  const dayMap = useMemo(() => {
    const map = new Map<string, CalendarDaySummary>();
    for (const d of data?.days ?? []) {
      map.set(d.date, d);
    }
    return map;
  }, [data?.days]);

  const selectedDayData = dayMap.get(selectedDay) ?? null;
  const todayYmd = getLocalYmd();

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Calendar Grid */}
      <Card className="p-5 lg:col-span-8">
        <div className="flex flex-col gap-3 border-b border-[#DDE5DC] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B2F]">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => shiftMonth(-1)}
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h3 className="min-w-[155px] text-center font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => shiftMonth(1)}
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {!fixedBirdId && (
            <Select
              value={filterBirdId}
              onChange={(e) => setFilterBirdId(e.target.value)}
              className="w-auto min-w-[180px]"
            >
              <option value="all">Semua Burung</option>
              {birds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
        </div>

        {isLoading ? (
          <Skeleton className="mt-4 h-72 w-full" />
        ) : (
          <div className="mt-4">
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#52665A] dark:text-[#9EB3A6]">
              {WEEKDAY_HEADERS.map((wd) => (
                <div key={wd} className="py-1.5">
                  {wd}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
                <div key={`empty-${idx}`} className="min-h-[68px]" />
              ))}

              {Array.from({ length: totalDays }).map((_, idx) => {
                const dayNum = idx + 1;
                const ymd = formatYmd(viewYear, viewMonth, dayNum);
                const summary = dayMap.get(ymd);
                const isSelected = selectedDay === ymd;
                const isToday = ymd === todayYmd;

                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => setSelectedDay(ymd)}
                    className={`flex min-h-[68px] flex-col justify-between rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#1B4332] bg-[#F1F5F0] dark:border-[#52B788] dark:bg-[#1A2D23]'
                        : 'border-[#DDE5DC] bg-white hover:border-[#52796F] dark:border-[#243B2F] dark:bg-[#0C1611]'
                    }`}
                  >
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'text-[#B58328] dark:text-[#D4A64A]'
                          : 'text-[#14241B] dark:text-[#F2F5F0]'
                      }`}
                    >
                      {dayNum}
                    </span>

                    {summary && summary.total > 0 ? (
                      <div className="space-y-0.5 text-[10px] font-mono tabular-nums">
                        <p className="text-[#14241B] dark:text-[#F2F5F0]">
                          {summary.completed}/{summary.total}
                        </p>
                        {summary.missed > 0 && (
                          <p className="text-[#DC2626] dark:text-[#F87171]">
                            {summary.missed} lewat
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-[10px] text-[#52665A]/50">—</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Selected Day Agenda */}
      <Card className="p-5 lg:col-span-4">
        <div className="flex items-center justify-between gap-2 border-b border-[#DDE5DC] pb-3 dark:border-[#243B2F]">
          <div>
            <h4 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Agenda Tanggal
            </h4>
            <p className="font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
              {selectedDay}
            </p>
          </div>
          {onSelectDayForChecklist && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSelectDayForChecklist(selectedDay)}
            >
              Buka Checklist
            </Button>
          )}
        </div>

        {!selectedDayData || selectedDayData.items.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Tidak ada jadwal aktif pada tanggal {selectedDay}.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#52665A] dark:text-[#9EB3A6]">
              <span>
                Total{' '}
                <strong className="font-mono tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                  {selectedDayData.total}
                </strong>{' '}
                aktivitas
              </span>
              <span className="font-mono tabular-nums text-[#16A34A] dark:text-[#52B788]">
                {selectedDayData.completed} selesai
              </span>
            </div>

            <div className="max-h-96 divide-y divide-[#DDE5DC] overflow-y-auto dark:divide-[#243B2F]">
              {selectedDayData.items.map((item) => (
                <div key={`${item.scheduleId}-${selectedDay}`} className="py-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                      {item.effectiveTime}
                    </span>
                    <span
                      className={`font-semibold ${getChecklistStatusClass(item.status)}`}
                    >
                      {getChecklistStatusLabel(item.status)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
                    {item.activityName}
                  </p>
                  <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    {item.birdName} · {item.category}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
