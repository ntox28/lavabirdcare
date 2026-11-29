import React, { useMemo, useState } from 'react';
import { Scale, TrendingUp } from 'lucide-react';
import type {
  HealthVitalityPoint,
  HealthWeightPoint,
} from '../../types/birdcare';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { getDroppingsTextClass } from './healthConstants';

interface HealthProgressionChartsProps {
  weightSeries: HealthWeightPoint[];
  vitalitySeries: HealthVitalityPoint[];
  droppingsBreakdown: Array<{ condition: string; count: number }>;
  onLogClick?: () => void;
}

function formatShortDate(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}`;
}

export const HealthProgressionCharts: React.FC<HealthProgressionChartsProps> = ({
  weightSeries,
  vitalitySeries,
  droppingsBreakdown,
  onLogClick,
}) => {
  const [hoveredWeightIdx, setHoveredWeightIdx] = useState<number | null>(null);
  const [hoveredVitalityIdx, setHoveredVitalityIdx] = useState<number | null>(null);
  const [visibleSeries, setVisibleSeries] = useState<{
    appetite: boolean;
    energy: boolean;
    vocal: boolean;
  }>({
    appetite: true,
    energy: true,
    vocal: true,
  });

  const weightChart = useMemo(() => {
    const W = 640;
    const H = 220;
    const padL = 44;
    const padR = 18;
    const padT = 18;
    const padB = 34;

    if (weightSeries.length === 0) return null;

    const values = weightSeries.map((p) => p.weightGrams);
    const minRaw = Math.min(...values);
    const maxRaw = Math.max(...values);
    const span = Math.max(2, maxRaw - minRaw);
    const minVal = Math.max(0, Math.floor(minRaw - span * 0.2));
    const maxVal = Math.ceil(maxRaw + span * 0.2);
    const range = Math.max(1, maxVal - minVal);

    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const pts = weightSeries.map((p, idx) => {
      const x =
        weightSeries.length === 1
          ? padL + innerW / 2
          : padL + (idx / (weightSeries.length - 1)) * innerW;
      const y = padT + ((maxVal - p.weightGrams) / range) * innerH;
      return { ...p, x, y };
    });

    const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath =
      pts.length >= 2
        ? `M ${pts[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} L ${pts
            .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
            .join(' L ')} L ${pts[pts.length - 1].x.toFixed(1)},${(
            padT + innerH
          ).toFixed(1)} Z`
        : '';

    const yTicks = [minVal, Math.round((minVal + maxVal) / 2), maxVal].map((val) => ({
      val,
      y: padT + ((maxVal - val) / range) * innerH,
    }));

    return { W, H, padL, padT, innerW, innerH, pts, polyline, areaPath, yTicks };
  }, [weightSeries]);

  const vitalityChart = useMemo(() => {
    const W = 640;
    const H = 220;
    const padL = 36;
    const padR = 18;
    const padT = 18;
    const padB = 34;

    if (vitalitySeries.length === 0) return null;

    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const mapY = (score: number) => padT + ((5 - score) / 4) * innerH;
    const pts = vitalitySeries.map((p, idx) => {
      const x =
        vitalitySeries.length === 1
          ? padL + innerW / 2
          : padL + (idx / (vitalitySeries.length - 1)) * innerW;
      return {
        ...p,
        x,
        yAppetite: mapY(p.appetiteLevel),
        yEnergy: mapY(p.activityEnergy),
        yVocal: mapY(p.vocalQuality),
      };
    });

    const buildLine = (key: 'yAppetite' | 'yEnergy' | 'yVocal') =>
      pts.map((p) => `${p.x.toFixed(1)},${p[key].toFixed(1)}`).join(' ');

    return {
      W,
      H,
      padL,
      padT,
      innerW,
      innerH,
      pts,
      lineAppetite: buildLine('yAppetite'),
      lineEnergy: buildLine('yEnergy'),
      lineVocal: buildLine('yVocal'),
      yTicks: [1, 2, 3, 4, 5].map((v) => ({ val: v, y: mapY(v) })),
    };
  }, [vitalitySeries]);

  const activeWeightPoint =
    weightChart && hoveredWeightIdx !== null
      ? weightChart.pts[hoveredWeightIdx] ?? null
      : weightChart?.pts[weightChart.pts.length - 1] ?? null;

  const activeVitalityPoint =
    vitalityChart && hoveredVitalityIdx !== null
      ? vitalityChart.pts[hoveredVitalityIdx] ?? null
      : vitalityChart?.pts[vitalityChart.pts.length - 1] ?? null;

  const totalDroppingsCount = droppingsBreakdown.reduce((acc, d) => acc + d.count, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Weight Progression SVG Chart */}
        <Card className="p-5 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Grafik Bobot Badan
              </h3>
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Pemantauan berat badan berkala (gram) untuk deteksi dini stres atau sakit
              </p>
            </div>
            {activeWeightPoint && (
              <div className="text-right">
                <p className="font-mono text-lg font-bold tabular-nums text-[#1B4332] dark:text-[#52B788]">
                  {activeWeightPoint.weightGrams.toFixed(1)} g
                </p>
                <p className="font-mono text-[11px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                  {activeWeightPoint.birdName} · {activeWeightPoint.date}
                </p>
              </div>
            )}
          </div>

          {!weightChart ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DDE5DC] px-4 py-10 text-center dark:border-[#243B2F]">
              <Scale className="h-6 w-6 text-[#52665A] dark:text-[#9EB3A6]" />
              <p className="mt-2 text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
                Belum Ada Data Bobot Badan
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Isi kolom bobot (gram) saat mencatat pemeriksaan kesehatan untuk melihat kurva perkembangan.
              </p>
              {onLogClick && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-4"
                  onClick={onLogClick}
                >
                  Catat Bobot Pertama
                </Button>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <svg
                viewBox={`0 0 ${weightChart.W} ${weightChart.H}`}
                className="h-56 w-full overflow-visible"
                role="img"
                aria-label="Grafik tren bobot badan burung dalam gram"
              >
                <defs>
                  <linearGradient id="weightAreaGrad" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#2D6A4F" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#2D6A4F" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {weightChart.yTicks.map((t) => (
                  <g key={t.val}>
                    <line
                      x1={weightChart.padL}
                      x2={weightChart.padL + weightChart.innerW}
                      y1={t.y}
                      y2={t.y}
                      stroke="currentColor"
                      className="text-[#DDE5DC] dark:text-[#243B2F]"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={weightChart.padL - 8}
                      y={t.y + 4}
                      textAnchor="end"
                      className="fill-[#52665A] dark:fill-[#9EB3A6] font-mono text-[10px]"
                    >
                      {t.val}g
                    </text>
                  </g>
                ))}

                {weightChart.areaPath && (
                  <path d={weightChart.areaPath} fill="url(#weightAreaGrad)" />
                )}

                {weightChart.pts.length >= 2 && (
                  <polyline
                    fill="none"
                    stroke="#2D6A4F"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={weightChart.polyline}
                  />
                )}

                {weightChart.pts.map((pt, idx) => {
                  const isActive = activeWeightPoint?.id === pt.id;
                  const showLabel =
                    weightChart.pts.length <= 7 ||
                    idx === 0 ||
                    idx === weightChart.pts.length - 1 ||
                    idx % Math.ceil(weightChart.pts.length / 5) === 0;
                  return (
                    <g key={pt.id}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6 : 4}
                        className="cursor-pointer fill-[#FAF9F5] stroke-[#1B4332] dark:fill-[#13211A] dark:stroke-[#52B788]"
                        strokeWidth={isActive ? 3 : 2}
                        onMouseEnter={() => setHoveredWeightIdx(idx)}
                        onClick={() => setHoveredWeightIdx(idx)}
                      />
                      {showLabel && (
                        <text
                          x={pt.x}
                          y={weightChart.H - 8}
                          textAnchor="middle"
                          className="fill-[#52665A] dark:fill-[#9EB3A6] font-mono text-[10px]"
                        >
                          {formatShortDate(pt.date)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </Card>

        {/* Vitality Multi-Series SVG Chart */}
        <Card className="p-5 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Grafik Nafsu Makan, Energi &amp; Suara
              </h3>
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Skala skor 1 (lemah) hingga 5 (optimal) sepanjang periode
              </p>
            </div>
            {activeVitalityPoint && (
              <div className="text-right">
                <p className="font-mono text-xs font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                  Makan {activeVitalityPoint.appetiteLevel}/5 · Energi{' '}
                  {activeVitalityPoint.activityEnergy}/5 · Suara{' '}
                  {activeVitalityPoint.vocalQuality}/5
                </p>
                <p className="font-mono text-[11px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                  {activeVitalityPoint.birdName} · {activeVitalityPoint.date}
                </p>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setVisibleSeries((prev) => ({ ...prev, appetite: !prev.appetite }))
              }
              className={`min-h-[34px] rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                visibleSeries.appetite
                  ? 'border-[#1B4332] bg-[#1B4332]/10 text-[#1B4332] dark:border-[#52B788] dark:bg-[#52B788]/15 dark:text-[#52B788]'
                  : 'border-[#DDE5DC] text-[#52665A] opacity-60 dark:border-[#243B2F] dark:text-[#9EB3A6]'
              }`}
            >
              Nafsu Makan
            </button>
            <button
              type="button"
              onClick={() =>
                setVisibleSeries((prev) => ({ ...prev, energy: !prev.energy }))
              }
              className={`min-h-[34px] rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                visibleSeries.energy
                  ? 'border-[#B58328] bg-[#B58328]/10 text-[#B58328] dark:border-[#D4A64A] dark:bg-[#D4A64A]/15 dark:text-[#D4A64A]'
                  : 'border-[#DDE5DC] text-[#52665A] opacity-60 dark:border-[#243B2F] dark:text-[#9EB3A6]'
              }`}
            >
              Energi &amp; Gerak
            </button>
            <button
              type="button"
              onClick={() =>
                setVisibleSeries((prev) => ({ ...prev, vocal: !prev.vocal }))
              }
              className={`min-h-[34px] rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                visibleSeries.vocal
                  ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-[#60A5FA]'
                  : 'border-[#DDE5DC] text-[#52665A] opacity-60 dark:border-[#243B2F] dark:text-[#9EB3A6]'
              }`}
            >
              Kualitas Suara
            </button>
          </div>

          {!vitalityChart ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DDE5DC] px-4 py-10 text-center dark:border-[#243B2F]">
              <TrendingUp className="h-6 w-6 text-[#52665A] dark:text-[#9EB3A6]" />
              <p className="mt-2 text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
                Belum Ada Catatan Pemeriksaan
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Catat pemeriksaan kesehatan harian untuk memetakan tren nafsu makan, energi, dan kicauan.
              </p>
            </div>
          ) : (
            <div className="mt-3">
              <svg
                viewBox={`0 0 ${vitalityChart.W} ${vitalityChart.H}`}
                className="h-52 w-full overflow-visible"
                role="img"
                aria-label="Grafik tren nafsu makan, energi, dan kualitas suara burung"
              >
                {vitalityChart.yTicks.map((t) => (
                  <g key={t.val}>
                    <line
                      x1={vitalityChart.padL}
                      x2={vitalityChart.padL + vitalityChart.innerW}
                      y1={t.y}
                      y2={t.y}
                      stroke="currentColor"
                      className="text-[#DDE5DC] dark:text-[#243B2F]"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={vitalityChart.padL - 8}
                      y={t.y + 4}
                      textAnchor="end"
                      className="fill-[#52665A] dark:fill-[#9EB3A6] font-mono text-[10px]"
                    >
                      {t.val}
                    </text>
                  </g>
                ))}

                {vitalityChart.pts.length >= 2 && visibleSeries.appetite && (
                  <polyline
                    fill="none"
                    stroke="#2D6A4F"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={vitalityChart.lineAppetite}
                  />
                )}
                {vitalityChart.pts.length >= 2 && visibleSeries.energy && (
                  <polyline
                    fill="none"
                    stroke="#B58328"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={vitalityChart.lineEnergy}
                  />
                )}
                {vitalityChart.pts.length >= 2 && visibleSeries.vocal && (
                  <polyline
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.2"
                    strokeDasharray="5 3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={vitalityChart.lineVocal}
                  />
                )}

                {vitalityChart.pts.map((pt, idx) => {
                  const isActive = activeVitalityPoint?.id === pt.id;
                  const showLabel =
                    vitalityChart.pts.length <= 7 ||
                    idx === 0 ||
                    idx === vitalityChart.pts.length - 1 ||
                    idx % Math.ceil(vitalityChart.pts.length / 5) === 0;
                  return (
                    <g key={pt.id}>
                      {visibleSeries.appetite && (
                        <circle
                          cx={pt.x}
                          cy={pt.yAppetite}
                          r={isActive ? 5 : 3.5}
                          fill="#2D6A4F"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredVitalityIdx(idx)}
                          onClick={() => setHoveredVitalityIdx(idx)}
                        />
                      )}
                      {visibleSeries.energy && (
                        <circle
                          cx={pt.x}
                          cy={pt.yEnergy}
                          r={isActive ? 5 : 3.5}
                          fill="#B58328"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredVitalityIdx(idx)}
                          onClick={() => setHoveredVitalityIdx(idx)}
                        />
                      )}
                      {visibleSeries.vocal && (
                        <circle
                          cx={pt.x}
                          cy={pt.yVocal}
                          r={isActive ? 5 : 3.5}
                          fill="#2563EB"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredVitalityIdx(idx)}
                          onClick={() => setHoveredVitalityIdx(idx)}
                        />
                      )}
                      {showLabel && (
                        <text
                          x={pt.x}
                          y={vitalityChart.H - 8}
                          textAnchor="middle"
                          className="fill-[#52665A] dark:fill-[#9EB3A6] font-mono text-[10px]"
                        >
                          {formatShortDate(pt.date)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </Card>
      </div>

      {/* Droppings Breakdown Bar */}
      {totalDroppingsCount > 0 && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Distribusi Kondisi Kotoran
              </h3>
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Ringkasan kondisi kotoran dari{' '}
                <span className="font-mono tabular-nums">{totalDroppingsCount}</span>{' '}
                pemeriksaan dalam rentang waktu terpilih
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {droppingsBreakdown.map((item) => {
              const pct = Math.round((item.count / totalDroppingsCount) * 100);
              return (
                <div key={item.condition} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-semibold ${getDroppingsTextClass(item.condition)}`}>
                      {item.condition}
                    </span>
                    <span className="font-mono tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                      {item.count}x ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F0] dark:bg-[#1A2D23]">
                    <div
                      className={`h-full rounded-full ${
                        item.condition === 'Normal'
                          ? 'bg-[#2D6A4F] dark:bg-[#52B788]'
                          : item.condition === 'Encer / Diare' ||
                              item.condition === 'Berdarah / Gelap'
                            ? 'bg-[#DC2626]'
                            : 'bg-[#B58328]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
};
