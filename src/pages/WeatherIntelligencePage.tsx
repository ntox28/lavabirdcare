import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CloudRain,
  Compass,
  Droplets,
  MapPin,
  RefreshCw,
  Search,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import {
  applyWeatherAdjustment,
  fetchPublicWeatherForecast,
  fetchWeatherIntelligence,
  getLocalYmd,
  searchWeatherCities,
  updateMe,
} from '../services/api';
import type { CitySearchResult, WeatherIntelligenceResponse } from '../types/birdcare';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/fields';
import { Skeleton } from '../components/ui/dialog';
import {
  WeatherGlyph,
  formatIndonesianDayShort,
  getWeatherSeverityTextClass,
} from '../components/weather/WeatherGlyph';
import { HourlyWeatherChart } from '../components/weather/HourlyWeatherChart';
import { BirdWeatherAdvisoriesPanel } from '../components/weather/BirdWeatherAdvisoriesPanel';
import { WeatherRulesReferencePanel } from '../components/weather/WeatherRulesReferencePanel';

const QUICK_CITIES: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Jakarta', lat: -6.2088, lng: 106.8456 },
  { name: 'Bandung', lat: -6.9175, lng: 107.6191 },
  { name: 'Surabaya', lat: -7.2575, lng: 112.7521 },
  { name: 'Yogyakarta', lat: -7.7956, lng: 110.3695 },
  { name: 'Semarang', lat: -6.9932, lng: 110.4203 },
  { name: 'Solo', lat: -7.5755, lng: 110.8243 },
  { name: 'Malang', lat: -7.9666, lng: 112.6326 },
  { name: 'Medan', lat: 3.5952, lng: 98.6722 },
  { name: 'Denpasar', lat: -8.6705, lng: 115.2126 },
];

export const WeatherIntelligencePage: React.FC = () => {
  const { firebaseUser, profile, isSigningIn, signInWithGoogle } = useAuth();
  const queryClient = useQueryClient();

  const [selectedCity, setSelectedCity] = useState<{
    city: string;
    lat?: number;
    lng?: number;
  } | null>(null);
  const [citySearch, setCitySearch] = useState('');
  const [searchResults, setSearchResults] = useState<CitySearchResult[]>([]);
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [forceRefreshToken, setForceRefreshToken] = useState(0);
  const [applyingScheduleId, setApplyingScheduleId] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedCity && profile?.city) {
      setSelectedCity({
        city: profile.city,
        lat: profile.latitude ?? undefined,
        lng: profile.longitude ?? undefined,
      });
    }
  }, [profile, selectedCity]);

  const activeCityName = selectedCity?.city || profile?.city || 'Jakarta';
  const activeLat = selectedCity?.lat ?? profile?.latitude ?? -6.2088;
  const activeLng = selectedCity?.lng ?? profile?.longitude ?? 106.8456;

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      'weather-intelligence',
      firebaseUser?.uid || 'public',
      activeCityName,
      activeLat,
      activeLng,
      forceRefreshToken,
    ],
    queryFn: async (): Promise<WeatherIntelligenceResponse> => {
      const refresh = forceRefreshToken > 0;
      if (firebaseUser) {
        return fetchWeatherIntelligence({
          city: activeCityName,
          lat: activeLat,
          lng: activeLng,
          refresh,
        });
      }
      const pub = await fetchPublicWeatherForecast({
        city: activeCityName,
        lat: activeLat,
        lng: activeLng,
        refresh,
      });
      return {
        ...pub,
        summary: {
          totalBirdsEvaluated: 0,
          optimalCount: 0,
          cautionCount: 0,
          warningCount: 0,
        },
        birdAdvisories: [],
      };
    },
    staleTime: 1000 * 60 * 10,
  });

  const savePrimaryCityMutation = useMutation({
    mutationFn: (payload: { city: string; latitude: number; longitude: number }) =>
      updateMe(payload),
    onSuccess: (res) => {
      toast.success(`Kota utama disimpan ke ${res.user.city}.`);
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['weather-intelligence'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan kota utama.');
    },
  });

  const adjustmentMutation = useMutation({
    mutationFn: applyWeatherAdjustment,
    onSuccess: () => {
      toast.success('Penyesuaian cuaca diterapkan ke jadwal hari ini.');
      queryClient.invalidateQueries({ queryKey: ['weather-intelligence'] });
      queryClient.invalidateQueries({ queryKey: ['care-daily'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menerapkan penyesuaian cuaca.');
    },
    onSettled: () => {
      setApplyingScheduleId(null);
    },
  });

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (citySearch.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setIsSearchingCity(true);
    try {
      const found = await searchWeatherCities(citySearch);
      setSearchResults(found);
      if (found.length === 0) {
        toast.info('Kota tidak ditemukan. Coba nama kota atau kabupaten lain.');
      }
    } catch {
      toast.error('Gagal mencari koordinat kota.');
    } finally {
      setIsSearchingCity(false);
    }
  };

  const isViewingDifferentCity =
    Boolean(firebaseUser) &&
    profile?.city &&
    activeCityName.toLowerCase() !== profile.city.toLowerCase();

  return (
    <div className="space-y-6">
      {/* Header + Location Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
            Fase 5 · Open-Meteo &amp; Aturan Cuaca Database
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
            Weather Intelligence &amp; Saran Rawatan
          </h2>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Pantau suhu, kelembapan, curah hujan, angin, dan indeks UV untuk menentukan jadwal
            penjemuran, mandi, pengembunan, dan kerodong setiap burung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isViewingDifferentCity && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={savePrimaryCityMutation.isPending}
              onClick={() =>
                savePrimaryCityMutation.mutate({
                  city: activeCityName,
                  latitude: activeLat,
                  longitude: activeLng,
                })
              }
            >
              <MapPin className="h-4 w-4" />
              <span>
                {savePrimaryCityMutation.isPending
                  ? 'Menyimpan...'
                  : `Jadikan ${activeCityName} Kota Utama`}
              </span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => {
              setForceRefreshToken((n) => n + 1);
              setTimeout(() => refetch(), 0);
            }}
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            <span>{isFetching ? 'Memperbarui...' : 'Perbarui Cuaca'}</span>
          </Button>
        </div>
      </div>

      {/* Location Selector Card */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleCitySearch} className="flex w-full max-w-md items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52665A] dark:text-[#9EB3A6]" />
              <Input
                value={citySearch}
                onChange={(e) => setCitySearch(e.target.value)}
                placeholder="Cari kota / kabupaten (mis. Bogor, Sidoarjo, Bali)..."
                className="pl-9"
              />
            </div>
            <Button type="submit" size="sm" disabled={isSearchingCity}>
              {isSearchingCity ? 'Cari...' : 'Cari Kota'}
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_CITIES.map((c) => {
              const isSelected = activeCityName.toLowerCase() === c.name.toLowerCase();
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => {
                    setSelectedCity({ city: c.name, lat: c.lat, lng: c.lng });
                    setSearchResults([]);
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-[#1B4332] text-[#FAF9F5] dark:bg-[#3B825E] dark:text-[#0C1611]'
                      : 'bg-[#F1F5F0] text-[#52665A] hover:text-[#14241B] dark:bg-[#1A2D23] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        {searchResults.length > 0 && (
          <div className="mt-4 border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
            <p className="mb-2 text-xs font-semibold text-[#52665A] dark:text-[#9EB3A6]">
              Hasil pencarian lokasi:
            </p>
            <div className="flex flex-wrap gap-2">
              {searchResults.map((res, idx) => (
                <button
                  key={`${res.name}-${res.latitude}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedCity({
                      city: res.name,
                      lat: res.latitude,
                      lng: res.longitude,
                    });
                    setSearchResults([]);
                    setCitySearch('');
                  }}
                  className="rounded-lg border border-[#DDE5DC] bg-[#FAF9F5] px-3 py-1.5 text-left text-xs transition-colors hover:border-[#1B4332] dark:border-[#243B2F] dark:bg-[#0C1611] dark:hover:border-[#52B788]"
                >
                  <span className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    {res.name}
                  </span>
                  <span className="text-[#52665A] dark:text-[#9EB3A6]">
                    {res.admin1 ? `, ${res.admin1}` : ''} · {res.country}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : isError || !data ? (
        <Card className="p-6">
          <h3 className="font-display text-lg font-semibold text-[#B91C1C] dark:text-[#F87171]">
            Prakiraan Cuaca Sementara Tidak Tersedia
          </h3>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            {error instanceof Error
              ? error.message
              : 'Gagal terhubung ke layanan prakiraan Open-Meteo.'}
          </p>
          <div className="mt-4">
            <Button type="button" size="sm" onClick={() => refetch()}>
              Coba Lagi
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {/* Current Weather Hero + 3 Recommended Daily Care Windows */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="flex flex-col justify-between p-6 lg:col-span-5">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                      <MapPin className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#52B788]" />
                      <span>
                        {data.location.city} ·{' '}
                        <span className="font-mono tabular-nums">
                          {data.location.latitude.toFixed(2)}, {data.location.longitude.toFixed(2)}
                        </span>
                      </span>
                    </p>
                    <div className="mt-3 flex items-baseline gap-3">
                      <span className="font-mono text-4xl font-bold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                        {data.current.temperatureC}°C
                      </span>
                      <span className="text-sm font-medium text-[#52665A] dark:text-[#9EB3A6]">
                        {data.current.weatherLabel}
                      </span>
                    </div>
                  </div>
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F0] dark:bg-[#1A2D23]">
                    <WeatherGlyph kind={data.current.weatherGlyph} className="h-7 w-7" />
                  </div>
                </div>

                <p className="mt-3 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Terasa seperti{' '}
                  <span className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                    {data.current.apparentTempC}°C
                  </span>{' '}
                  · Zona waktu {data.location.timezone}
                  {data.isStaleFallback && ' · Menampilkan arsip cuaca terakhir (offline/fallback)'}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#DDE5DC] pt-4 text-xs dark:border-[#243B2F]">
                <div className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
                  <div>
                    <p className="text-[#52665A] dark:text-[#9EB3A6]">Kelembapan</p>
                    <p className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                      {data.current.humidityPercent}%
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Wind className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
                  <div>
                    <p className="text-[#52665A] dark:text-[#9EB3A6]">Angin</p>
                    <p className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                      {data.current.windSpeedKmh} km/j
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CloudRain className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
                  <div>
                    <p className="text-[#52665A] dark:text-[#9EB3A6]">Peluang Hujan</p>
                    <p className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                      {data.current.precipitationProbPercent}% ({data.current.precipitationMm} mm)
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Sun className="h-4 w-4 text-[#B58328] dark:text-[#D4A64A]" />
                  <div>
                    <p className="text-[#52665A] dark:text-[#9EB3A6]">Indeks UV · Awan</p>
                    <p className="font-mono font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
                      UV {data.current.uvIndex} · {data.current.cloudCoverPercent}%
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            {/* Optimal Daily Care Windows */}
            <Card className="p-6 lg:col-span-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    Jendela Rawatan Optimal Hari Ini
                  </h3>
                  <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    Rekomendasi waktu terbaik berdasarkan prakiraan jam demi jam di{' '}
                    {data.location.city}.
                  </p>
                </div>
                {firebaseUser && data.summary.totalBirdsEvaluated > 0 && (
                  <p className="font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6] whitespace-nowrap">
                    {data.summary.optimalCount} optimal · {data.summary.cautionCount} perhatian ·{' '}
                    {data.summary.warningCount} waspada
                  </p>
                )}
              </div>

              <div className="mt-4 divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
                {data.careWindows.map((win) => (
                  <div
                    key={win.activity}
                    className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                          {win.activity}
                        </span>
                        <span
                          className={`text-xs font-semibold ${getWeatherSeverityTextClass(
                            win.status
                          )}`}
                        >
                          · {win.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        {win.reason}
                      </p>
                    </div>
                    <div className="shrink-0 font-mono text-sm font-semibold tabular-nums text-[#14241B] sm:text-right dark:text-[#F2F5F0]">
                      {win.windowLabel}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* 24-Hour Interactive Weather Chart */}
          <HourlyWeatherChart hourly={data.hourlyNext24h} />

          {/* Per-Bird Advisories & 1-Click Daily Schedule Adjustments */}
          <BirdWeatherAdvisoriesPanel
            isAuthenticated={Boolean(firebaseUser)}
            isSigningIn={isSigningIn}
            onSignIn={() => signInWithGoogle()}
            advisories={data.birdAdvisories}
            applyingScheduleId={applyingScheduleId}
            onApplyScheduleAdjustment={(params) => {
              setApplyingScheduleId(params.scheduleId);
              adjustmentMutation.mutate({
                scheduleId: params.scheduleId,
                targetDate: getLocalYmd(),
                mode: params.mode,
                adjustedDurationMinutes: params.adjustedDurationMinutes ?? null,
                reason: params.reason,
              });
            }}
          />

          {/* 7-Day Forecast Grid */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Prakiraan Cuaca 7 Hari
                </h3>
                <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Perencanaan penjemuran, pemandian, dan perjalanan gantangan mingguan.
                </p>
              </div>
              <Compass className="h-5 w-5 text-[#52665A] dark:text-[#9EB3A6]" />
            </div>

            <div className="mt-4 divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
              {data.dailyForecast.map((day, idx) => (
                <div
                  key={day.date}
                  className="grid grid-cols-1 gap-2 py-3 text-xs sm:grid-cols-12 sm:items-center sm:gap-4"
                >
                  <div className="flex items-center gap-3 sm:col-span-3">
                    <WeatherGlyph kind={day.weatherGlyph} className="h-5 w-5 shrink-0" />
                    <div>
                      <p className="font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {idx === 0 ? 'Hari Ini' : formatIndonesianDayShort(day.date)}
                      </p>
                      <p className="text-[#52665A] dark:text-[#9EB3A6]">{day.weatherLabel}</p>
                    </div>
                  </div>

                  <div className="font-mono tabular-nums text-[#14241B] sm:col-span-2 dark:text-[#F2F5F0]">
                    {day.tempMinC}° – {day.tempMaxC}°C
                  </div>

                  <div className="font-mono tabular-nums text-[#52665A] sm:col-span-3 dark:text-[#9EB3A6]">
                    Hujan {day.precipitationProbMaxPercent}% ({day.precipitationSumMm} mm) ·
                    Angin {day.windSpeedMaxKmh} km/j
                  </div>

                  <div className="flex items-center gap-3 font-mono tabular-nums text-[#52665A] sm:col-span-2 dark:text-[#9EB3A6]">
                    <span className="inline-flex items-center gap-1">
                      <Sunrise className="h-3.5 w-3.5" />
                      {day.sunrise}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sunset className="h-3.5 w-3.5" />
                      {day.sunset}
                    </span>
                  </div>

                  <div
                    className={`font-semibold sm:col-span-2 sm:text-right ${getWeatherSeverityTextClass(
                      day.careSuitability
                    )}`}
                  >
                    {day.careSuitability}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Database Rules Reference */}
          <WeatherRulesReferencePanel
            rules={data.rules}
            matchedGlobalRuleIds={data.matchedGlobalRuleIds}
          />
        </>
      )}
    </div>
  );
};
