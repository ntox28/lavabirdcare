import type {
  BirdMasteringResponse,
  MasteringCategory,
  MasteringLoopMode,
  MasteringPhase,
} from '../../types/birdcare';

export const MASTERING_CATEGORIES: readonly MasteringCategory[] = [
  'Tembakan',
  'Roll Speed',
  'Isian Variasi',
  'Terapi & Relaksasi',
] as const;

export const MASTERING_PHASES: readonly MasteringPhase[] = [
  'Harian',
  'Mabung',
  'Pra-Lomba',
  'Pemulihan',
  'Semua',
] as const;

export const MASTERING_LOOP_MODES: Array<{
  value: MasteringLoopMode;
  label: string;
}> = [
  { value: 'repeat_all', label: 'Ulangi Semua' },
  { value: 'repeat_one', label: 'Ulangi 1 Trek' },
  { value: 'once', label: 'Putar Sekali' },
];

export const BIRD_MASTERING_RESPONSES: readonly BirdMasteringResponse[] = [
  'Tenang Menyimak',
  'Aktif Menirukan',
  'Gacor Menyahut',
  'Kurang Fokus',
] as const;

export const TIMER_PRESETS = [15, 30, 45, 60, 90] as const;

export function formatAudioSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getLoopModeLabel(mode: string): string {
  const found = MASTERING_LOOP_MODES.find((m) => m.value === mode);
  return found ? found.label : 'Ulangi Semua';
}

export function getResponseToneClass(response: string): string {
  if (response === 'Aktif Menirukan' || response === 'Gacor Menyahut') {
    return 'text-[#1B4332] dark:text-[#52B788]';
  }
  if (response === 'Kurang Fokus') {
    return 'text-[#B58328] dark:text-[#D4A64A]';
  }
  return 'text-[#52665A] dark:text-[#9EB3A6]';
}
