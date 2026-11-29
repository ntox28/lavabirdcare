import type { CareCategory, ChecklistStatus, RecurrenceType } from '../../types/birdcare';

export const CARE_CATEGORY_OPTIONS: CareCategory[] = [
  'Pengembunan',
  'Pakan',
  'Air Minum',
  'Mandi',
  'Penjemuran',
  'Kebersihan',
  'Pemasteran',
  'Observasi',
  'Istirahat',
];

export const RECURRENCE_LABELS: Record<RecurrenceType | string, string> = {
  daily: 'Setiap Hari',
  every_2_days: '2 Hari Sekali',
  weekly: 'Mingguan',
  custom_days: 'Hari Tertentu',
  once: 'Sekali Saja',
};

export const DAY_OF_WEEK_OPTIONS = [
  { value: 1, short: 'Sen', label: 'Senin' },
  { value: 2, short: 'Sel', label: 'Selasa' },
  { value: 3, short: 'Rab', label: 'Rabu' },
  { value: 4, short: 'Kam', label: 'Kamis' },
  { value: 5, short: 'Jum', label: 'Jumat' },
  { value: 6, short: 'Sab', label: 'Sabtu' },
  { value: 0, short: 'Min', label: 'Minggu' },
] as const;

export function formatRecurrenceSummary(
  recurrenceType: string,
  recurrenceDays: number[]
): string {
  if (recurrenceType === 'daily') return 'Setiap hari';
  if (recurrenceType === 'every_2_days') return 'Setiap 2 hari';
  if (recurrenceType === 'once') return 'Sekali saja';
  if (recurrenceType === 'weekly' || recurrenceType === 'custom_days') {
    if (!recurrenceDays || recurrenceDays.length === 0) {
      return RECURRENCE_LABELS[recurrenceType] || recurrenceType;
    }
    const labels = DAY_OF_WEEK_OPTIONS.filter((d) =>
      recurrenceDays.includes(d.value)
    ).map((d) => d.short);
    return labels.length > 0 ? labels.join(', ') : 'Hari tertentu';
  }
  return RECURRENCE_LABELS[recurrenceType] || recurrenceType;
}

export function getChecklistStatusLabel(status: ChecklistStatus): string {
  switch (status) {
    case 'completed':
      return 'Selesai';
    case 'missed':
      return 'Terlewat';
    case 'skipped':
      return 'Dilewati';
    default:
      return 'Tertunda';
  }
}

export function getChecklistStatusClass(status: ChecklistStatus): string {
  switch (status) {
    case 'completed':
      return 'text-[#16A34A] dark:text-[#52B788]';
    case 'missed':
      return 'text-[#DC2626] dark:text-[#F87171]';
    case 'skipped':
      return 'text-[#52665A] dark:text-[#9EB3A6]';
    default:
      return 'text-[#B58328] dark:text-[#D4A64A]';
  }
}

export function getLogStatusLabel(status: string): string {
  if (status === 'completed') return 'Selesai';
  if (status === 'skipped') return 'Dilewati';
  if (status === 'postponed') return 'Ditunda';
  return status;
}
