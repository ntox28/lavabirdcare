import React from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Sun,
} from 'lucide-react';
import type { WeatherGlyphKind } from '../../types/birdcare';

export const WeatherGlyph: React.FC<{
  kind: WeatherGlyphKind | string;
  className?: string;
}> = ({ kind, className = 'h-6 w-6' }) => {
  switch (kind) {
    case 'clear':
      return <Sun className={`${className} text-[#B58328] dark:text-[#E6B85C]`} />;
    case 'partly_cloudy':
      return <CloudSun className={`${className} text-[#B58328] dark:text-[#D4A64A]`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-[#52665A] dark:text-[#9EB3A6]`} />;
    case 'fog':
      return <CloudFog className={`${className} text-[#52665A] dark:text-[#9EB3A6]`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-[#1B4332] dark:text-[#52B788]`} />;
    case 'rain':
    case 'showers':
      return <CloudRain className={`${className} text-[#1B4332] dark:text-[#52B788]`} />;
    case 'thunderstorm':
      return <CloudLightning className={`${className} text-[#B91C1C] dark:text-[#F87171]`} />;
    default:
      return <CloudSun className={`${className} text-[#52665A] dark:text-[#9EB3A6]`} />;
  }
};

export function formatIndonesianDayShort(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

export function getWeatherSeverityTextClass(level: string): string {
  if (level === 'warning' || level === 'Waspada' || level === 'Tunda') {
    return 'text-[#B91C1C] dark:text-[#F87171]';
  }
  if (level === 'caution' || level === 'Perlu Penyesuaian' || level === 'Terbatas') {
    return 'text-[#B58328] dark:text-[#D4A64A]';
  }
  return 'text-[#1B4332] dark:text-[#52B788]';
}

export function getWeatherSeverityLabel(level: string): string {
  if (level === 'warning') return 'Waspada Cuaca';
  if (level === 'caution') return 'Perlu Penyesuaian';
  return 'Kondisi Optimal';
}
