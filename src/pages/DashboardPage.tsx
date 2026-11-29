import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  AudioLines,
  Bird,
  BookOpen,
  Bot,
  CalendarCheck2,
  CloudSun,
  HeartPulse,
  LogIn,
  Plus,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  fetchDailyChecklist,
  fetchPublicWeatherForecast,
  fetchSpeciesList,
  fetchUserBirds,
  fetchWeatherIntelligence,
  getLocalYmd,
} from '../services/api';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Skeleton } from '../components/ui/dialog';
import { SpeciesVisual } from '../components/SpeciesVisual';
import { WeatherGlyph, getWeatherSeverityTextClass } from '../components/weather/WeatherGlyph';

const ROADMAP_PHASES = [
  { phase: 'Fase 1', title: 'Fondasi, Auth, Database Spesies & Koleksi Dasar', status: 'Selesai' },
  { phase: 'Fase 2', title: 'Profil Burung Lanjutan, Galeri Foto & Perawatan Individu', status: 'Selesai' },
  { phase: 'Fase 3', title: 'Log Perawatan Harian & Jadwal Rawatan', status: 'Selesai' },
  { phase: 'Fase 4', title: 'Pemantauan Kesehatan, Mabung & Grafik Perkembangan', status: 'Selesai' },
  { phase: 'Fase 5', title: 'Weather Intelligence (Open-Meteo & Aturan Cuaca)', status: 'Selesai' },
  { phase: 'Fase 6', title: 'Mastering Studio (Audio Pemasteran, Playlist & Offline)', status: 'Selesai' },
  { phase: 'Fase 7', title: 'Manajemen Lomba, Catatan Gantangan & Notifikasi', status: 'Selesai' },
  { phase: 'Fase 8', title: 'Asisten AI Gemini & Panel Admin Konten', status: 'Selesai' },
];

export const DashboardPage: React.FC = () => {
  const { firebaseUser, profile, stats, isSigningIn, signInWithGoogle } = useAuth();

  const { data: speciesData, isLoading: speciesLoading } = useQuery({
    queryKey: ['species', 'featured'],
    queryFn: () => fetchSpeciesList({ page: 1, pageSize: 4 }),
    staleTime: 1000 * 60 * 10,
  });

  const { data: myBirdsData, isLoading: birdsLoading } = useQuery({
    queryKey: ['my-birds', firebaseUser?.uid, 'recent'],
    queryFn: () => fetchUserBirds({ page: 1, pageSize: 4 }),
    enabled: Boolean(firebaseUser),
    staleTime: 1000 * 60 * 2,
  });

  const { data: dailyData } = useQuery({
    queryKey: ['care-daily', getLocalYmd(), 'all'],
    queryFn: () => fetchDailyChecklist({ date: getLocalYmd() }),
    enabled: Boolean(firebaseUser),
    staleTime: 1000 * 60 * 2,
  });

  const { data: weatherSummary } = useQuery({
    queryKey: ['dashboard-weather', firebaseUser?.uid || 'public', profile?.city || 'Jakarta'],
    queryFn: async () => {
      if (firebaseUser) {
        return fetchWeatherIntelligence({
          city: profile?.city || 'Jakarta',
          lat: profile?.latitude ?? undefined,
          lng: profile?.longitude ?? undefined,
        });
      }
      const pub = await fetchPublicWeatherForecast({ city: 'Jakarta' });
      return { ...pub, summary: null, birdAdvisories: [] };
    },
    staleTime: 1000 * 60 * 10,
  });

  return (
    <div className="space-y-10">
      {/* Hero Split */}
      <section className="overflow-hidden rounded-2xl border border-[#DDE5DC] bg-white dark:border-[#243B2F] dark:bg-[#13211A]">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-10">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#B58328] dark:text-[#D4A64A]">
                LaVa BirdCare · Manajemen Burung Kicau Terstruktur
              </p>
              <h2
                className="mt-3 font-display text-3xl font-bold leading-tight text-[#14241B] sm:text-4xl dark:text-[#F2F5F0]"
                style={{ textWrap: 'balance' }}
              >
                {firebaseUser
                  ? `Selamat datang, ${profile?.displayName || firebaseUser.displayName || 'Kicau Mania'}`
                  : 'Rawat koleksi burung kicau Anda lebih konsisten dan terukur.'}
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#52665A] sm:text-base dark:text-[#9EB3A6]">
                Kelola profil individu burung, akses panduan resmi spesies Nusantara, dan
                simpan data rawatan Anda secara aman dengan dukungan offline PWA.
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {firebaseUser ? (
                <>
                  <Link to="/perawatan">
                    <Button>
                      <CalendarCheck2 className="h-4 w-4" />
                      <span>Checklist Rawatan Hari Ini</span>
                    </Button>
                  </Link>
                  <Link to="/kesehatan">
                    <Button variant="outline">
                      <HeartPulse className="h-4 w-4" />
                      <span>Kesehatan &amp; Grafik</span>
                    </Button>
                  </Link>
                  <Link to="/burung-saya">
                    <Button variant="outline">
                      <Plus className="h-4 w-4" />
                      <span>Kelola Koleksi Burung</span>
                    </Button>
                  </Link>
                  <Link to="/mastering">
                    <Button variant="outline">
                      <AudioLines className="h-4 w-4" />
                      <span>Mastering Studio</span>
                    </Button>
                  </Link>
                  <Link to="/lomba">
                    <Button variant="outline">
                      <Trophy className="h-4 w-4" />
                      <span>Lomba &amp; Gantangan</span>
                    </Button>
                  </Link>
                  <Link to="/asisten-ai">
                    <Button variant="outline">
                      <Bot className="h-4 w-4" />
                      <span>Asisten AI</span>
                    </Button>
                  </Link>
                  <Link to="/spesies">
                    <Button variant="outline">
                      <BookOpen className="h-4 w-4" />
                      <span>Panduan Spesies</span>
                    </Button>
                  </Link>
                  {profile?.role === 'admin' && (
                    <Link to="/admin">
                      <Button variant="outline">
                        <ShieldCheck className="h-4 w-4" />
                        <span>Panel Admin</span>
                      </Button>
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
                    <LogIn className="h-4 w-4" />
                    <span>
                      {isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}
                    </span>
                  </Button>
                  <Link to="/mastering">
                    <Button variant="outline">
                      <AudioLines className="h-4 w-4" />
                      <span>Mastering Studio</span>
                    </Button>
                  </Link>
                  <Link to="/spesies">
                    <Button variant="outline">
                      <BookOpen className="h-4 w-4" />
                      <span>Jelajahi 10 Spesies Awal</span>
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="relative min-h-[220px] bg-[#1B4332] lg:col-span-5 lg:min-h-[320px]">
            <img
              src="/src/assets/images/lava_aviary_hero_1795871730925.jpg"
              alt="Suasana penangkaran dan sangkar burung kicau alami"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14241B]/70 via-transparent to-transparent lg:bg-gradient-to-l lg:from-transparent lg:to-[#13211A]/10" />
          </div>
        </div>
      </section>

      {/* 4-Column Summary Row */}
      <section aria-label="Ringkasan koleksi">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card className="p-5">
            <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Koleksi Burung
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
              {firebaseUser ? (stats?.totalBirds ?? myBirdsData?.total ?? 0) : '—'}
            </p>
            <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              {firebaseUser ? 'Tersimpan di akun Anda' : 'Masuk untuk mulai mencatat'}
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Siap Gantangan
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1B4332] dark:text-[#52B788]">
              {firebaseUser ? (stats?.readyForCompetition ?? 0) : '—'}
            </p>
            <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              Burung bertanda siap lomba
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Fase Mabung
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#B58328] dark:text-[#D4A64A]">
              {firebaseUser ? (stats?.moultingBirds ?? 0) : '—'}
            </p>
            <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              Butuh istirahat &amp; pemasteran
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Rawatan Hari Ini
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
              {firebaseUser && dailyData
                ? `${dailyData.summary.completed}/${dailyData.summary.total}`
                : '—'}
            </p>
            <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
              {firebaseUser && dailyData
                ? `${dailyData.summary.completionPercent}% selesai · ${profile?.city || 'Jakarta'}`
                : `${speciesData?.total ?? 10} basis spesies tersedia`}
            </p>
          </Card>
        </div>
      </section>

      {/* Weather Intelligence Snapshot */}
      {weatherSummary && (
        <section aria-label="Cuaca dan saran rawatan">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F0] dark:bg-[#1A2D23]">
                  <WeatherGlyph
                    kind={weatherSummary.current.weatherGlyph}
                    className="h-6 w-6"
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                    Cuaca {weatherSummary.location.city} ·{' '}
                    <span className="font-mono tabular-nums">
                      {weatherSummary.current.temperatureC}°C
                    </span>{' '}
                    · Lembap{' '}
                    <span className="font-mono tabular-nums">
                      {weatherSummary.current.humidityPercent}%
                    </span>{' '}
                    · Hujan{' '}
                    <span className="font-mono tabular-nums">
                      {weatherSummary.current.precipitationProbPercent}%
                    </span>
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    {weatherSummary.current.weatherLabel} —{' '}
                    <span
                      className={getWeatherSeverityTextClass(
                        weatherSummary.careWindows[0]?.status || 'Ideal'
                      )}
                    >
                      Jemur {weatherSummary.careWindows[0]?.status || 'Ideal'} (
                      {weatherSummary.careWindows[0]?.windowLabel || '07:00 – 09:00'})
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    {weatherSummary.careWindows[0]?.reason}
                    {firebaseUser && weatherSummary.summary && weatherSummary.summary.warningCount > 0
                      ? ` · ${weatherSummary.summary.warningCount} burung berstatus waspada cuaca.`
                      : ''}
                  </p>
                </div>
              </div>

              <Link to="/cuaca" className="shrink-0">
                <Button variant="outline" size="sm">
                  <CloudSun className="h-4 w-4" />
                  <span>Analisis Cuaca</span>
                </Button>
              </Link>
            </div>
          </Card>
        </section>
      )}

      {/* User's Recent Birds (if logged in) */}
      {firebaseUser && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Koleksi Terbaru Anda
              </h3>
              <p className="text-sm text-[#52665A] dark:text-[#9EB3A6]">
                Terisolasi khusus untuk akun Anda di database PostgreSQL.
              </p>
            </div>
            <Link
              to="/burung-saya"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:underline whitespace-nowrap shrink-0 dark:text-[#52B788]"
            >
              <span>Lihat semua</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {birdsLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-36 w-full" />
              ))}
            </div>
          ) : myBirdsData && myBirdsData.items.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {myBirdsData.items.map((bird) => (
                <Link key={bird.id} to={`/burung-saya/${bird.id}`} className="group block">
                  <Card className="flex h-full flex-col justify-between p-5 transition-colors hover:border-[#1B4332] dark:hover:border-[#52B788]">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="truncate font-semibold text-[#14241B] group-hover:text-[#1B4332] dark:text-[#F2F5F0] dark:group-hover:text-[#52B788]">
                          {bird.name}
                        </h4>
                        {bird.isCompetitionReady && (
                          <span className="text-xs font-medium text-[#B58328] dark:text-[#D4A64A] whitespace-nowrap">
                            Siap Lomba
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        {bird.species.commonName} · {bird.gender}
                      </p>
                    </div>
                    <div className="mt-4 border-t border-[#DDE5DC] pt-3 text-xs text-[#52665A] dark:border-[#243B2F] dark:text-[#9EB3A6]">
                      <span>Kondisi: {bird.conditionStatus}</span>
                      <span className="mx-1.5">·</span>
                      <span>{bird.temperament}</span>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <Card className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F0] text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]">
                  <Bird className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    Belum ada burung tercatat
                  </h4>
                  <p className="mt-0.5 text-sm text-[#52665A] dark:text-[#9EB3A6]">
                    Tambahkan burung pertama Anda untuk mulai mencatat setelan pakan dan jemur.
                  </p>
                </div>
              </div>
              <Link to="/burung-saya">
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  <span>Tambah Burung</span>
                </Button>
              </Link>
            </Card>
          )}
        </section>
      )}

      {/* Featured Species */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Ensiklopedia Spesies Kicau
            </h3>
            <p className="text-sm text-[#52665A] dark:text-[#9EB3A6]">
              Panduan pakan, penjemuran, mandi, pemasteran, dan persiapan lomba berbasis data.
            </p>
          </div>
          <Link
            to="/spesies"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:underline whitespace-nowrap shrink-0 dark:text-[#52B788]"
          >
            <span>Semua spesies</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {speciesLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-64 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(speciesData?.items ?? []).map((sp) => (
              <Link key={sp.id} to={`/spesies/${sp.slug}`} className="group block">
                <Card className="h-full overflow-hidden transition-colors hover:border-[#1B4332] dark:hover:border-[#52B788]">
                  <SpeciesVisual
                    commonName={sp.commonName}
                    scientificName={sp.scientificName}
                    imageUrl={sp.imageUrl}
                    accentTone={sp.accentTone}
                  />
                  <div className="p-4">
                    <h4 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                      {sp.commonName}
                    </h4>
                    <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      {sp.category} · {sp.difficultyLevel} · Jemur{' '}
                      <span className="font-mono tabular-nums">
                        {sp.recommendedSunMinutes}
                      </span>{' '}
                      mnt
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 8-Phase Build Transparency */}
      <section className="rounded-2xl border border-[#DDE5DC] bg-white p-6 dark:border-[#243B2F] dark:bg-[#13211A]">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1B4332] dark:text-[#52B788]" />
          <div>
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Tahapan Pengembangan LaVa BirdCare (8 Fase)
            </h3>
            <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
              Seluruh 8 fase LaVa BirdCare telah aktif: Fondasi, Profil Individu, Rawatan
              Harian, Kesehatan &amp; Mabung, Weather Intelligence, Mastering Studio,
              Manajemen Lomba &amp; Notifikasi, serta Asisten AI &amp; Admin CMS.
            </p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-2 border-t border-[#DDE5DC] pt-4 sm:grid-cols-2 dark:border-[#243B2F]">
          {ROADMAP_PHASES.map((item) => (
            <div
              key={item.phase}
              className="flex items-center justify-between gap-4 py-1.5 text-sm"
            >
              <span className="text-[#14241B] dark:text-[#F2F5F0]">
                <strong className="font-mono text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  {item.phase}
                </strong>{' '}
                — {item.title}
              </span>
              <span className="text-xs font-semibold text-[#1B4332] whitespace-nowrap dark:text-[#52B788]">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
