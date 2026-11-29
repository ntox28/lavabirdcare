import type {
  BreathingCondition,
  DroppingsCondition,
  FeatherCondition,
  HealthOverallStatus,
  MoultingPhase,
} from '../../types/birdcare';

export const HEALTH_STATUS_OPTIONS: HealthOverallStatus[] = [
  'Prima',
  'Sehat',
  'Kurang Fit',
  'Sakit',
  'Pemulihan',
  'Mabung',
];

export const DROPPINGS_OPTIONS: DroppingsCondition[] = [
  'Normal',
  'Agak Encer',
  'Encer / Diare',
  'Kapur Berlebih',
  'Hijau Pekat',
  'Berdarah / Gelap',
];

export const BREATHING_OPTIONS: BreathingCondition[] = [
  'Normal',
  'Ngorok Ringan',
  'Sesak / Cekik',
  'Serak',
];

export const FEATHER_OPTIONS: FeatherCondition[] = [
  'Rapi',
  'Agak Kusam',
  'Rontok Ringan',
  'Mabung Aktif',
  'Tumbuh Jarum',
];

export const SYMPTOM_PRESETS: string[] = [
  'Bulu Mengembang',
  'Sering Merem / Lesu',
  'Nafsu Makan Turun',
  'Kaki Diangkat',
  'Napas Berbunyi',
  'Mata Berair',
  'Diare / Basah',
  'Suara Serak / Macet',
];

export const MOULTING_PHASE_OPTIONS: MoultingPhase[] = [
  'Pra-Mabung',
  'Rontok Bulu',
  'Tumbuh Bulu Jarum',
  'Pengeringan & Dokor',
  'Selesai / Tuntas',
];

export const FEATHER_DROP_OPTIONS: Array<'Ringan' | 'Sedang' | 'Ambrol Total'> = [
  'Ringan',
  'Sedang',
  'Ambrol Total',
];

export function getHealthStatusTextClass(status: string): string {
  if (status === 'Prima' || status === 'Sehat') {
    return 'text-[#16A34A] dark:text-[#52B788]';
  }
  if (status === 'Mabung' || status === 'Pemulihan' || status === 'Kurang Fit') {
    return 'text-[#B58328] dark:text-[#D4A64A]';
  }
  if (status === 'Sakit') {
    return 'text-[#DC2626] dark:text-[#F87171]';
  }
  return 'text-[#52665A] dark:text-[#9EB3A6]';
}

export function getDroppingsTextClass(condition: string): string {
  if (condition === 'Normal') {
    return 'text-[#16A34A] dark:text-[#52B788]';
  }
  if (condition === 'Encer / Diare' || condition === 'Berdarah / Gelap') {
    return 'text-[#DC2626] dark:text-[#F87171]';
  }
  return 'text-[#B58328] dark:text-[#D4A64A]';
}

export function formatScoreLabel(score: number): string {
  if (score >= 5) return '5/5 Optimal';
  if (score === 4) return '4/5 Baik';
  if (score === 3) return '3/5 Cukup';
  if (score === 2) return '2/5 Menurun';
  return '1/5 Lemah';
}
