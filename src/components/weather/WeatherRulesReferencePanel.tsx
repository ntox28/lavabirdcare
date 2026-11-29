import React, { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Card } from '../ui/card';
import type { WeatherRuleRecord } from '../../types/birdcare';
import { getWeatherSeverityTextClass } from './WeatherGlyph';

interface WeatherRulesReferencePanelProps {
  rules: WeatherRuleRecord[];
  matchedGlobalRuleIds: number[];
}

type RuleFilterKey = 'all' | 'matched' | 'warning' | 'caution' | 'optimal';

function formatThresholds(rule: WeatherRuleRecord): string {
  const parts: string[] = [];
  if (rule.minTempC !== null && rule.maxTempC !== null) {
    parts.push(`Suhu ${rule.minTempC}–${rule.maxTempC}°C`);
  } else if (rule.minTempC !== null) {
    parts.push(`Suhu ≥ ${rule.minTempC}°C`);
  } else if (rule.maxTempC !== null) {
    parts.push(`Suhu ≤ ${rule.maxTempC}°C`);
  }
  if (rule.minHumidity !== null) parts.push(`Lembap ≥ ${rule.minHumidity}%`);
  if (rule.maxHumidity !== null) parts.push(`Lembap ≤ ${rule.maxHumidity}%`);
  if (rule.minWindKmh !== null) parts.push(`Angin ≥ ${rule.minWindKmh} km/j`);
  if (rule.maxWindKmh !== null) parts.push(`Angin ≤ ${rule.maxWindKmh} km/j`);
  if (rule.minPrecipitationProb !== null) {
    parts.push(`Hujan ≥ ${rule.minPrecipitationProb}%`);
  }
  if (rule.minUvIndex !== null) parts.push(`UV ≥ ${rule.minUvIndex}`);
  if (rule.appliesToConditions.length > 0) {
    parts.push(`Kondisi: ${rule.appliesToConditions.join(', ')}`);
  }
  if (rule.appliesToSensitivities.length > 0) {
    parts.push(`Sensitivitas: ${rule.appliesToSensitivities.join(', ')}`);
  }
  if (rule.targetSpeciesSlugs.length > 0) {
    parts.push(`Spesies: ${rule.targetSpeciesSlugs.join(', ')}`);
  }
  return parts.join(' · ') || 'Berlaku umum';
}

export const WeatherRulesReferencePanel: React.FC<WeatherRulesReferencePanelProps> = ({
  rules,
  matchedGlobalRuleIds,
}) => {
  const [filter, setFilter] = useState<RuleFilterKey>('all');
  const matchedSet = useMemo(() => new Set(matchedGlobalRuleIds), [matchedGlobalRuleIds]);

  const filteredRules = useMemo(() => {
    return rules.filter((r) => {
      if (filter === 'matched') return matchedSet.has(r.id);
      if (filter === 'warning') return r.severity === 'warning';
      if (filter === 'caution') return r.severity === 'caution';
      if (filter === 'optimal') return r.severity === 'optimal';
      return true;
    });
  }, [rules, filter, matchedSet]);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <SlidersHorizontal className="mt-0.5 h-5 w-5 shrink-0 text-[#1B4332] dark:text-[#52B788]" />
          <div>
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Panduan Evaluasi Kondisi Cuaca
            </h3>
            <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              Aturan terstruktur yang menyesuaikan anjuran jemur, mandi, kerodong, dan pakan
              berdasarkan kondisi cuaca terkini.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F5F0] p-1 dark:bg-[#1A2D23]">
          {(
            [
              { key: 'all', label: `Semua (${rules.length})` },
              { key: 'matched', label: `Cocok Sekarang (${matchedGlobalRuleIds.length})` },
              { key: 'warning', label: 'Waspada' },
              { key: 'caution', label: 'Perhatian' },
              { key: 'optimal', label: 'Optimal' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                filter === tab.key
                  ? 'bg-white text-[#14241B] shadow-sm dark:bg-[#13211A] dark:text-[#F2F5F0]'
                  : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
        {filteredRules.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Tidak ada aturan pada filter ini.
          </p>
        ) : (
          filteredRules.map((rule) => {
            const isMatchedNow = matchedSet.has(rule.id);
            return (
              <div key={rule.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                      {rule.title}
                    </h4>
                    {isMatchedNow && (
                      <span className="text-xs font-semibold text-[#1B4332] dark:text-[#52B788]">
                        · Aktif Saat Ini
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-xs font-semibold ${getWeatherSeverityTextClass(
                      rule.severity
                    )}`}
                  >
                    {rule.category} ·{' '}
                    {rule.severity === 'warning'
                      ? 'Waspada'
                      : rule.severity === 'caution'
                        ? 'Perhatian'
                        : 'Optimal'}
                  </span>
                </div>

                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  {rule.recommendationText}
                </p>

                <p className="mt-2 font-mono text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                  Parameter: {formatThresholds(rule)} · Jemur: {rule.sunbathingAction} · Mandi:{' '}
                  {rule.bathingAction} · Kerodong: {rule.kerodongAction}
                </p>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
};
