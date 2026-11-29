import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Feather,
  LogIn,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import type { BirdWeatherAdvisory } from '../../types/birdcare';
import { getWeatherSeverityLabel, getWeatherSeverityTextClass } from './WeatherGlyph';

interface BirdWeatherAdvisoriesPanelProps {
  isAuthenticated: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  advisories: BirdWeatherAdvisory[];
  applyingScheduleId: number | null;
  onApplyScheduleAdjustment: (params: {
    scheduleId: number;
    mode: 'skip' | 'shorten';
    adjustedDurationMinutes?: number | null;
    reason: string;
  }) => void;
}

export const BirdWeatherAdvisoriesPanel: React.FC<BirdWeatherAdvisoriesPanelProps> = ({
  isAuthenticated,
  isSigningIn,
  onSignIn,
  advisories,
  applyingScheduleId,
  onApplyScheduleAdjustment,
}) => {
  if (!isAuthenticated) {
    return (
      <Card className="p-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Rekomendasi Per Burung di Koleksi Anda
            </h3>
            <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
              Masuk dengan Google untuk menyesuaikan durasi penjemuran, mandi, kerodong, dan jadwal
              harian secara otomatis untuk setiap burung milik Anda.
            </p>
          </div>
          <Button onClick={onSignIn} disabled={isSigningIn} className="shrink-0">
            <LogIn className="h-4 w-4" />
            <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
            Rekomendasi Cuaca Per Burung
          </h3>
          <p className="text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Dievaluasi dari kondisi cuaca saat ini, karakter spesies, sensitivitas cuaca individu,
            dan status mabung.
          </p>
        </div>
        <Link
          to="/perawatan"
          className="text-sm font-medium text-[#1B4332] hover:underline whitespace-nowrap dark:text-[#52B788]"
        >
          Buka Rawatan Harian
        </Link>
      </div>

      {advisories.length === 0 ? (
        <Card className="p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Feather className="mt-0.5 h-5 w-5 shrink-0 text-[#1B4332] dark:text-[#52B788]" />
              <div>
                <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Belum ada burung aktif di koleksi Anda
                </h4>
                <p className="mt-0.5 text-sm text-[#52665A] dark:text-[#9EB3A6]">
                  Tambahkan burung terlebih dahulu agar aturan cuaca dapat mengevaluasi rawatan
                  per burung.
                </p>
              </div>
            </div>
            <Link to="/burung-saya">
              <Button size="sm">Tambah Burung</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {advisories.map((adv) => {
            const LevelIcon =
              adv.overallLevel === 'warning'
                ? ShieldAlert
                : adv.overallLevel === 'caution'
                  ? AlertTriangle
                  : CheckCircle2;

            return (
              <Card key={adv.birdId} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/burung-saya/${adv.birdId}`}
                        className="font-display text-lg font-semibold text-[#14241B] hover:text-[#1B4332] dark:text-[#F2F5F0] dark:hover:text-[#52B788]"
                      >
                        {adv.birdName}
                      </Link>
                      <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        {adv.speciesName} · Kondisi: {adv.conditionStatus} · Sensitivitas:{' '}
                        {adv.weatherSensitivity}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${getWeatherSeverityTextClass(
                        adv.overallLevel
                      )}`}
                    >
                      <LevelIcon className="h-4 w-4" />
                      <span>{getWeatherSeverityLabel(adv.overallLevel)}</span>
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#14241B] dark:text-[#F2F5F0]">
                    {adv.summaryText}
                  </p>

                  {/* Action Summary Grid */}
                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#DDE5DC] pt-3.5 text-xs dark:border-[#243B2F]">
                    <div>
                      <p className="text-[#52665A] dark:text-[#9EB3A6]">Penjemuran</p>
                      <p className="mt-0.5 font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {adv.sunbathingAction}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                        {adv.recommendedSunMinutesToday > 0
                          ? `Target ${adv.recommendedSunMinutesToday} mnt`
                          : '0 mnt (tunda)'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#52665A] dark:text-[#9EB3A6]">Mandi</p>
                      <p className="mt-0.5 font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {adv.bathingAction}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#52665A] dark:text-[#9EB3A6]">Kerodong</p>
                      <p className="mt-0.5 font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {adv.kerodongAction}
                      </p>
                    </div>
                  </div>

                  {adv.feedingAdjustment && (
                    <p className="mt-3 border-t border-[#DDE5DC] pt-2.5 text-xs text-[#52665A] dark:border-[#243B2F] dark:text-[#9EB3A6]">
                      <strong className="text-[#14241B] dark:text-[#F2F5F0]">
                        Penyesuaian Pakan:
                      </strong>{' '}
                      {adv.feedingAdjustment}
                    </p>
                  )}

                  {adv.matchedRules.length > 0 && (
                    <p className="mt-2 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      Aturan aktif:{' '}
                      {adv.matchedRules.map((r) => r.title).join(' · ')}
                    </p>
                  )}
                </div>

                {/* Today's impacted schedules with 1-click adjustment */}
                {adv.impactedSchedules.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-[#DDE5DC] pt-3.5 dark:border-[#243B2F]">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                      <CalendarClock className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#52B788]" />
                      <span>Jadwal Terkait Hari Ini</span>
                    </p>
                    {adv.impactedSchedules.map((sch) => {
                      const shouldSkip =
                        (sch.category === 'Penjemuran' &&
                          adv.sunbathingAction === 'Tunda / Batalkan') ||
                        (sch.category === 'Mandi' && adv.bathingAction === 'Tunda Mandi');
                      const shouldShorten =
                        sch.category === 'Penjemuran' &&
                        (adv.sunbathingAction === 'Persingkat 50%' ||
                          adv.sunbathingAction === 'Pindah ke Teras Teduh') &&
                        adv.recommendedSunMinutesToday > 0;

                      return (
                        <div
                          key={sch.scheduleId}
                          className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-[#14241B] dark:text-[#F2F5F0]">
                              {sch.activityName}
                            </span>
                            <span className="ml-2 font-mono tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
                              {sch.scheduledTime} · {sch.durationMinutes} mnt
                            </span>
                            {sch.isSkippedToday && (
                              <span className="ml-2 font-medium text-[#B58328] dark:text-[#D4A64A]">
                                (Sudah dilewati)
                              </span>
                            )}
                            {!sch.isSkippedToday && sch.hasAdjustment && (
                              <span className="ml-2 font-medium text-[#1B4332] dark:text-[#52B788]">
                                (Sudah disesuaikan)
                              </span>
                            )}
                          </div>

                          {!sch.isSkippedToday && (shouldSkip || shouldShorten) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={applyingScheduleId === sch.scheduleId}
                              onClick={() =>
                                onApplyScheduleAdjustment({
                                  scheduleId: sch.scheduleId,
                                  mode: shouldSkip ? 'skip' : 'shorten',
                                  adjustedDurationMinutes: shouldShorten
                                    ? adv.recommendedSunMinutesToday
                                    : null,
                                  reason:
                                    adv.matchedRules[0]?.title ||
                                    'Penyesuaian otomatis berdasarkan kondisi cuaca',
                                })
                              }
                            >
                              {applyingScheduleId === sch.scheduleId
                                ? 'Menyimpan...'
                                : shouldSkip
                                  ? 'Tunda Hari Ini'
                                  : `Pangkas ke ${adv.recommendedSunMinutesToday} mnt`}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
};
