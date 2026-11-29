import React, { useMemo, useState } from 'react';
import { Card } from '../ui/card';
import type { WeatherHourlyPoint } from '../../types/birdcare';
import { WeatherGlyph } from './WeatherGlyph';

interface HourlyWeatherChartProps {
  hourly: WeatherHourlyPoint[];
}

export const HourlyWeatherChart: React.FC<HourlyWeatherChartProps> = ({ hourly }) => {
  const points = useMemo(() => hourly.slice(0, 24), [hourly]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const activeIdx = Math.min(selectedIdx, Math.max(0, points.length - 1));
  const activePoint = points[activeIdx];

  const chartStats = useMemo(() => {
    if (points.length === 0) {
      return { minT: 20, maxT: 35 };
    }
    const temps = points.map((p) => p.temperatureC);
    const minVal = Math.floor(Math.min(...temps) - 1);
    const maxVal = Math.ceil(Math.max(...temps) + 1);
    return {
      minT: minVal,
      maxT: Math.max(minVal + 4, maxVal),
    };
  }, [points]);

  if (points.length === 0) {
    return null;
  }

  const width = 760;
  const height = 200;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) =>
    points.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (points.length - 1)) * plotW;

  const getTempY = (temp: number) => {
    const ratio = (temp - chartStats.minT) / (chartStats.maxT - chartStats.minT);
    return padTop + plotH - ratio * plotH;
  };

  const getRainBarH = (prob: number) => (Math.max(0, Math.min(100, prob)) / 100) * (plotH * 0.65);

  const tempLinePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getTempY(pt.temperatureC).toFixed(1)}`)
    .join(' ');

  const barW = Math.max(8, plotW / Math.max(points.length, 1) - 6);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Tren Cuaca 24 Jam ke Depan
          </h3>
          <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            Garis emas menunjukkan suhu udara (°C) dan batang hijau menunjukkan peluang hujan (%).
          </p>
        </div>
        {activePoint && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            <span className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
              {activePoint.hourLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#B58328] dark:text-[#D4A64A]">
              {activePoint.temperatureC}°C
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#1B4332] dark:text-[#52B788]">
              Hujan {activePoint.precipitationProbPercent}%
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Angin {activePoint.windSpeedKmh} km/j
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">UV {activePoint.uvIndex}</span>
          </div>
        )}
      </div>

      {/* Interactive SVG Chart */}
      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-48 w-full min-w-[540px]"
          role="img"
          aria-label="Grafik suhu dan peluang hujan 24 jam"
        >
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((t) => {
            const val = Math.round(chartStats.minT + t * (chartStats.maxT - chartStats.minT));
            const y = padTop + plotH - t * plotH;
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 6}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#52665A] font-mono text-[10px] dark:fill-[#9EB3A6]"
                >
                  {val}°
                </text>
              </g>
            );
          })}

          {/* Rain probability bars */}
          {points.map((pt, idx) => {
            const x = getX(idx);
            const barH = getRainBarH(pt.precipitationProbPercent);
            const y = padTop + plotH - barH;
            const isSelected = idx === activeIdx;
            return (
              <rect
                key={`rain-${pt.time}`}
                x={x - barW / 2}
                y={y}
                width={barW}
                height={Math.max(2, barH)}
                rx={3}
                className={
                  isSelected
                    ? 'fill-[#1B4332]/45 dark:fill-[#52B788]/45'
                    : 'fill-[#1B4332]/20 dark:fill-[#52B788]/20'
                }
              />
            );
          })}

          {/* Temperature curve */}
          <path
            d={tempLinePath}
            fill="none"
            stroke="#B58328"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Interactive nodes + X labels */}
          {points.map((pt, idx) => {
            const x = getX(idx);
            const y = getTempY(pt.temperatureC);
            const isSelected = idx === activeIdx;
            const showLabel = idx % 3 === 0 || idx === points.length - 1;
            return (
              <g
                key={pt.time}
                className="cursor-pointer"
                onClick={() => setSelectedIdx(idx)}
                onMouseEnter={() => setSelectedIdx(idx)}
              >
                <rect
                  x={x - barW}
                  y={padTop}
                  width={barW * 2}
                  height={plotH + 20}
                  fill="transparent"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 5 : 3}
                  className={
                    isSelected
                      ? 'fill-[#B58328] stroke-white stroke-2 dark:fill-[#E6B85C] dark:stroke-[#13211A]'
                      : 'fill-[#B58328] dark:fill-[#D4A64A]'
                  }
                />
                {showLabel && (
                  <text
                    x={x}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-[#52665A] font-mono text-[10px] dark:fill-[#9EB3A6]"
                  >
                    {pt.hourLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Scrollable hourly strip */}
      <div className="mt-4 flex gap-2.5 overflow-x-auto border-t border-[#DDE5DC] pt-4 pb-1 dark:border-[#243B2F]">
        {points.map((pt, idx) => {
          const selected = idx === activeIdx;
          return (
            <button
              key={`slot-${pt.time}`}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`flex min-w-[74px] shrink-0 flex-col items-center gap-1 rounded-xl border px-2.5 py-2 text-center transition-colors ${
                selected
                  ? 'border-[#1B4332] bg-[#F1F5F0] dark:border-[#52B788] dark:bg-[#1A2D23]'
                  : 'border-[#DDE5DC] bg-transparent hover:bg-[#FAF9F5] dark:border-[#243B2F] dark:hover:bg-[#0C1611]'
              }`}
            >
              <span className="font-mono text-[11px] font-medium tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                {pt.hourLabel}
              </span>
              <WeatherGlyph kind={pt.weatherGlyph} className="h-4 w-4" />
              <span className="font-mono text-xs font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                {pt.temperatureC}°C
              </span>
              <span className="font-mono text-[10px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                {pt.precipitationProbPercent}% hujan
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
};
