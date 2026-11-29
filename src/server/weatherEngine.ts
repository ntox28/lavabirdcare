export type WeatherGlyphKind =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'showers'
  | 'thunderstorm';

export interface WeatherCodeInfo {
  code: number;
  label: string;
  glyph: WeatherGlyphKind;
  isRainy: boolean;
}

export interface WeatherCurrentSnapshot {
  time: string;
  temperatureC: number;
  apparentTempC: number;
  humidityPercent: number;
  precipitationMm: number;
  precipitationProbPercent: number;
  windSpeedKmh: number;
  cloudCoverPercent: number;
  uvIndex: number;
  weatherCode: number;
  weatherLabel: string;
  weatherGlyph: WeatherGlyphKind;
  isDay: boolean;
}

export interface WeatherHourlyPoint {
  time: string;
  hourLabel: string;
  temperatureC: number;
  humidityPercent: number;
  precipitationMm: number;
  precipitationProbPercent: number;
  windSpeedKmh: number;
  cloudCoverPercent: number;
  uvIndex: number;
  weatherCode: number;
  weatherLabel: string;
  weatherGlyph: WeatherGlyphKind;
}

export interface WeatherDailyPoint {
  date: string;
  weatherCode: number;
  weatherLabel: string;
  weatherGlyph: WeatherGlyphKind;
  tempMinC: number;
  tempMaxC: number;
  precipitationSumMm: number;
  precipitationProbMaxPercent: number;
  uvIndexMax: number;
  windSpeedMaxKmh: number;
  sunrise: string;
  sunset: string;
  careSuitability: 'Ideal' | 'Perlu Penyesuaian' | 'Waspada';
}

export interface CareWindowRecommendation {
  activity: 'Penjemuran' | 'Mandi' | 'Pengembunan';
  status: 'Ideal' | 'Terbatas' | 'Tunda';
  windowLabel: string;
  reason: string;
}

export interface WeatherRuleRecord {
  id: number;
  slug: string;
  title: string;
  description: string;
  category: string;
  severity: 'optimal' | 'caution' | 'warning' | string;
  priority: number;
  matchMode: 'ALL' | 'ANY' | string;
  minTempC: number | null;
  maxTempC: number | null;
  minHumidity: number | null;
  maxHumidity: number | null;
  minWindKmh: number | null;
  maxWindKmh: number | null;
  minPrecipitationMm: number | null;
  minPrecipitationProb: number | null;
  minUvIndex: number | null;
  weatherCodes: number[];
  targetSpeciesSlugs: string[];
  appliesToConditions: string[];
  appliesToSensitivities: string[];
  sunbathingAction: string;
  bathingAction: string;
  kerodongAction: string;
  recommendationText: string;
  feedingAdjustment: string | null;
  isActive: boolean;
}

export interface BirdWeatherInput {
  birdId: number;
  birdName: string;
  speciesSlug: string;
  speciesName: string;
  recommendedSunMinutes: number;
  conditionStatus: string;
  weatherSensitivity: string;
  hasActiveMoulting: boolean;
  todayCareSchedules: Array<{
    scheduleId: number;
    activityName: string;
    category: string;
    scheduledTime: string;
    durationMinutes: number;
    hasAdjustment: boolean;
    isSkippedToday: boolean;
  }>;
}

export interface BirdWeatherAdvisory {
  birdId: number;
  birdName: string;
  speciesName: string;
  speciesSlug: string;
  conditionStatus: string;
  weatherSensitivity: string;
  hasActiveMoulting: boolean;
  overallLevel: 'optimal' | 'caution' | 'warning';
  sunbathingAction: string;
  recommendedSunMinutesToday: number;
  bathingAction: string;
  kerodongAction: string;
  feedingAdjustment: string | null;
  matchedRules: Array<{
    id: number;
    slug: string;
    title: string;
    severity: string;
    recommendationText: string;
  }>;
  summaryText: string;
  impactedSchedules: BirdWeatherInput['todayCareSchedules'];
}

export const PRESET_INDONESIAN_CITIES = [
  { name: 'Jakarta', province: 'DKI Jakarta', latitude: -6.2088, longitude: 106.8456 },
  { name: 'Bandung', province: 'Jawa Barat', latitude: -6.9175, longitude: 107.6191 },
  { name: 'Surabaya', province: 'Jawa Timur', latitude: -7.2575, longitude: 112.7521 },
  { name: 'Yogyakarta', province: 'DI Yogyakarta', latitude: -7.7956, longitude: 110.3695 },
  { name: 'Semarang', province: 'Jawa Tengah', latitude: -6.9932, longitude: 110.4203 },
  { name: 'Solo', province: 'Jawa Tengah', latitude: -7.5755, longitude: 110.8243 },
  { name: 'Malang', province: 'Jawa Timur', latitude: -7.9666, longitude: 112.6326 },
  { name: 'Medan', province: 'Sumatera Utara', latitude: 3.5952, longitude: 98.6722 },
  { name: 'Denpasar', province: 'Bali', latitude: -8.6705, longitude: 115.2126 },
  { name: 'Makassar', province: 'Sulawesi Selatan', latitude: -5.1477, longitude: 119.4327 },
  { name: 'Palembang', province: 'Sumatera Selatan', latitude: -2.9761, longitude: 104.7754 },
  { name: 'Balikpapan', province: 'Kalimantan Timur', latitude: -1.2379, longitude: 116.8529 },
] as const;

export function describeWeatherCode(code: number): WeatherCodeInfo {
  if (code === 0) {
    return { code, label: 'Cerah', glyph: 'clear', isRainy: false };
  }
  if (code === 1 || code === 2) {
    return { code, label: 'Cerah Berawan', glyph: 'partly_cloudy', isRainy: false };
  }
  if (code === 3) {
    return { code, label: 'Berawan / Mendung', glyph: 'cloudy', isRainy: false };
  }
  if (code === 45 || code === 48) {
    return { code, label: 'Berkabut', glyph: 'fog', isRainy: false };
  }
  if ([51, 53, 55, 56, 57].includes(code)) {
    return { code, label: 'Gerimis', glyph: 'drizzle', isRainy: true };
  }
  if ([61, 63, 65, 66, 67].includes(code)) {
    return { code, label: 'Hujan', glyph: 'rain', isRainy: true };
  }
  if ([80, 81, 82].includes(code)) {
    return { code, label: 'Hujan Lokal / Deras', glyph: 'showers', isRainy: true };
  }
  if ([95, 96, 99].includes(code)) {
    return { code, label: 'Badai Petir', glyph: 'thunderstorm', isRainy: true };
  }
  return { code, label: 'Berawan', glyph: 'cloudy', isRainy: false };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function buildLocationKey(lat: number, lng: number): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

export function evaluateDailyCareRating(day: {
  precipitationProbMaxPercent: number;
  precipitationSumMm: number;
  windSpeedMaxKmh: number;
  tempMaxC: number;
  tempMinC: number;
  uvIndexMax: number;
  weatherCode: number;
}): 'Ideal' | 'Perlu Penyesuaian' | 'Waspada' {
  const codeInfo = describeWeatherCode(day.weatherCode);
  if (
    codeInfo.isRainy ||
    day.precipitationProbMaxPercent >= 65 ||
    day.precipitationSumMm >= 5 ||
    day.windSpeedMaxKmh >= 24 ||
    day.tempMaxC >= 34
  ) {
    return 'Waspada';
  }
  if (
    day.precipitationProbMaxPercent >= 35 ||
    day.windSpeedMaxKmh >= 17 ||
    day.uvIndexMax >= 8 ||
    day.tempMinC <= 21
  ) {
    return 'Perlu Penyesuaian';
  }
  return 'Ideal';
}

export async function fetchOpenMeteoForecast(params: {
  latitude: number;
  longitude: number;
}): Promise<{
  timezone: string;
  current: WeatherCurrentSnapshot;
  hourly: WeatherHourlyPoint[];
  daily: WeatherDailyPoint[];
}> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', params.latitude.toFixed(4));
  url.searchParams.set('longitude', params.longitude.toFixed(4));
  url.searchParams.set(
    'current',
    [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'wind_speed_10m',
    ].join(',')
  );
  url.searchParams.set(
    'hourly',
    [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'wind_speed_10m',
      'uv_index',
    ].join(',')
  );
  url.searchParams.set(
    'daily',
    [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'uv_index_max',
      'wind_speed_10m_max',
      'sunrise',
      'sunset',
    ].join(',')
  );
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', '7');

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(8500),
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo mengembalikan status ${response.status}`);
  }

  const raw = (await response.json()) as {
    timezone?: string;
    current?: {
      time: string;
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      is_day: number;
      precipitation: number;
      weather_code: number;
      cloud_cover: number;
      wind_speed_10m: number;
    };
    hourly?: {
      time: string[];
      temperature_2m: number[];
      relative_humidity_2m: number[];
      precipitation_probability: number[];
      precipitation: number[];
      weather_code: number[];
      cloud_cover: number[];
      wind_speed_10m: number[];
      uv_index: number[];
    };
    daily?: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      precipitation_sum: number[];
      precipitation_probability_max: number[];
      uv_index_max: number[];
      wind_speed_10m_max: number[];
      sunrise: string[];
      sunset: string[];
    };
  };

  if (!raw.current || !raw.hourly || !raw.daily) {
    throw new Error('Respons prakiraan cuaca Open-Meteo tidak lengkap.');
  }

  const hourly: WeatherHourlyPoint[] = raw.hourly.time.slice(0, 48).map((t, idx) => {
    const code = Number(raw.hourly?.weather_code[idx] ?? 0);
    const info = describeWeatherCode(code);
    return {
      time: t,
      hourLabel: t.slice(11, 16),
      temperatureC: round1(Number(raw.hourly?.temperature_2m[idx] ?? 28)),
      humidityPercent: Math.round(Number(raw.hourly?.relative_humidity_2m[idx] ?? 75)),
      precipitationMm: round1(Number(raw.hourly?.precipitation[idx] ?? 0)),
      precipitationProbPercent: Math.round(
        Number(raw.hourly?.precipitation_probability[idx] ?? 0)
      ),
      windSpeedKmh: round1(Number(raw.hourly?.wind_speed_10m[idx] ?? 5)),
      cloudCoverPercent: Math.round(Number(raw.hourly?.cloud_cover[idx] ?? 40)),
      uvIndex: round1(Number(raw.hourly?.uv_index[idx] ?? 0)),
      weatherCode: code,
      weatherLabel: info.label,
      weatherGlyph: info.glyph,
    };
  });

  const currentHourPrefix = raw.current.time.slice(0, 13);
  const matchingHour =
    hourly.find((h) => h.time.startsWith(currentHourPrefix)) || hourly[0];
  const currentCode = Number(raw.current.weather_code ?? 0);
  const currentInfo = describeWeatherCode(currentCode);

  const current: WeatherCurrentSnapshot = {
    time: raw.current.time,
    temperatureC: round1(Number(raw.current.temperature_2m)),
    apparentTempC: round1(Number(raw.current.apparent_temperature)),
    humidityPercent: Math.round(Number(raw.current.relative_humidity_2m)),
    precipitationMm: round1(Number(raw.current.precipitation)),
    precipitationProbPercent: matchingHour?.precipitationProbPercent ?? 0,
    windSpeedKmh: round1(Number(raw.current.wind_speed_10m)),
    cloudCoverPercent: Math.round(Number(raw.current.cloud_cover)),
    uvIndex: matchingHour?.uvIndex ?? 0,
    weatherCode: currentCode,
    weatherLabel: currentInfo.label,
    weatherGlyph: currentInfo.glyph,
    isDay: Number(raw.current.is_day) === 1,
  };

  const daily: WeatherDailyPoint[] = raw.daily.time.map((d, idx) => {
    const code = Number(raw.daily?.weather_code[idx] ?? 0);
    const info = describeWeatherCode(code);
    const tempMaxC = round1(Number(raw.daily?.temperature_2m_max[idx] ?? 31));
    const tempMinC = round1(Number(raw.daily?.temperature_2m_min[idx] ?? 24));
    const precipitationSumMm = round1(Number(raw.daily?.precipitation_sum[idx] ?? 0));
    const precipitationProbMaxPercent = Math.round(
      Number(raw.daily?.precipitation_probability_max[idx] ?? 0)
    );
    const uvIndexMax = round1(Number(raw.daily?.uv_index_max[idx] ?? 6));
    const windSpeedMaxKmh = round1(Number(raw.daily?.wind_speed_10m_max[idx] ?? 12));

    return {
      date: d,
      weatherCode: code,
      weatherLabel: info.label,
      weatherGlyph: info.glyph,
      tempMinC,
      tempMaxC,
      precipitationSumMm,
      precipitationProbMaxPercent,
      uvIndexMax,
      windSpeedMaxKmh,
      sunrise: (raw.daily?.sunrise[idx] || '').slice(11, 16) || '05:45',
      sunset: (raw.daily?.sunset[idx] || '').slice(11, 16) || '17:55',
      careSuitability: evaluateDailyCareRating({
        precipitationProbMaxPercent,
        precipitationSumMm,
        windSpeedMaxKmh,
        tempMaxC,
        tempMinC,
        uvIndexMax,
        weatherCode: code,
      }),
    };
  });

  return {
    timezone: raw.timezone || 'Asia/Jakarta',
    current,
    hourly,
    daily,
  };
}

export async function searchOpenMeteoCities(query: string): Promise<
  Array<{
    name: string;
    admin1: string | null;
    country: string;
    latitude: number;
    longitude: number;
  }>
> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  try {
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.searchParams.set('name', clean);
    url.searchParams.set('count', '8');
    url.searchParams.set('language', 'id');
    url.searchParams.set('format', 'json');

    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(6000),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error('Geocoding failed');
    }

    const data = (await res.json()) as {
      results?: Array<{
        name: string;
        admin1?: string;
        country?: string;
        latitude: number;
        longitude: number;
      }>;
    };

    if (data.results && data.results.length > 0) {
      return data.results.map((item) => ({
        name: item.name,
        admin1: item.admin1 ?? null,
        country: item.country || 'Indonesia',
        latitude: item.latitude,
        longitude: item.longitude,
      }));
    }
  } catch {
    // fallback to preset Indonesian cities below
  }

  const lower = clean.toLowerCase();
  return PRESET_INDONESIAN_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(lower) || c.province.toLowerCase().includes(lower)
  ).map((c) => ({
    name: c.name,
    admin1: c.province,
    country: 'Indonesia',
    latitude: c.latitude,
    longitude: c.longitude,
  }));
}

export function evaluateCareWindows(
  current: WeatherCurrentSnapshot,
  hourly: WeatherHourlyPoint[]
): CareWindowRecommendation[] {
  const todayStr = current.time.slice(0, 10);
  const todayHours = hourly.filter((h) => h.time.startsWith(todayStr));
  const morningSunHours = todayHours.filter((h) => {
    const hr = Number.parseInt(h.hourLabel.slice(0, 2), 10);
    return hr >= 6 && hr <= 10;
  });

  const idealSunHours = morningSunHours.filter(
    (h) =>
      !describeWeatherCode(h.weatherCode).isRainy &&
      h.precipitationProbPercent < 40 &&
      h.windSpeedKmh < 20 &&
      h.temperatureC >= 23 &&
      h.temperatureC <= 32.5 &&
      h.uvIndex < 8
  );

  let sunbathingRec: CareWindowRecommendation;
  if (idealSunHours.length > 0) {
    const first = idealSunHours[0].hourLabel;
    const lastHour = Number.parseInt(
      idealSunHours[idealSunHours.length - 1].hourLabel.slice(0, 2),
      10
    );
    const endLabel = `${String(Math.min(11, lastHour + 1)).padStart(2, '0')}:00`;
    sunbathingRec = {
      activity: 'Penjemuran',
      status: idealSunHours.length >= 2 ? 'Ideal' : 'Terbatas',
      windowLabel: `${first} – ${endLabel}`,
      reason:
        idealSunHours.length >= 2
          ? 'Sinar matahari cukup hangat tanpa risiko hujan atau UV ekstrem.'
          : 'Jendela cerah singkat; jemur secukupnya dan awasi suhu.',
    };
  } else {
    sunbathingRec = {
      activity: 'Penjemuran',
      status: 'Tunda',
      windowLabel: 'Teras teduh / tunda hari ini',
      reason: 'Peluang hujan, angin kencang, atau suhu ekstrem mendominasi jam jemur.',
    };
  }

  const bathHours = todayHours.filter((h) => {
    const hr = Number.parseInt(h.hourLabel.slice(0, 2), 10);
    return hr >= 7 && hr <= 11;
  });
  const idealBathHours = bathHours.filter(
    (h) =>
      !describeWeatherCode(h.weatherCode).isRainy &&
      h.humidityPercent <= 82 &&
      h.temperatureC >= 23.5 &&
      h.windSpeedKmh < 20
  );

  const bathingRec: CareWindowRecommendation =
    idealBathHours.length > 0
      ? {
          activity: 'Mandi',
          status: 'Ideal',
          windowLabel: `${idealBathHours[0].hourLabel} – ${String(
            Number.parseInt(
              idealBathHours[idealBathHours.length - 1].hourLabel.slice(0, 2),
              10
            ) + 1
          ).padStart(2, '0')}:00`,
          reason: 'Kelembapan dan suhu mendukung bulu kering alami setelah mandi.',
        }
      : {
          activity: 'Mandi',
          status: current.humidityPercent > 84 || current.temperatureC < 23 ? 'Tunda' : 'Terbatas',
          windowLabel:
            current.humidityPercent > 84 ? 'Tunda mandi basah' : 'Semprot halus seperlunya',
          reason:
            'Udara lembap, berangin, atau hujan memperlambat pengeringan bulu.',
        };

  const dewHours = todayHours.filter((h) => {
    const hr = Number.parseInt(h.hourLabel.slice(0, 2), 10);
    return hr >= 5 && hr <= 6;
  });
  const badDew = dewHours.some(
    (h) =>
      describeWeatherCode(h.weatherCode).isRainy ||
      h.windSpeedKmh >= 18 ||
      h.temperatureC < 20.5
  );

  const pengembunanRec: CareWindowRecommendation = badDew
    ? {
        activity: 'Pengembunan',
        status: 'Tunda',
        windowLabel: 'Gantung teras dalam',
        reason: 'Angin subuh kencang atau hujan ringan; hindari paparan udara terbuka.',
      }
    : {
        activity: 'Pengembunan',
        status: 'Ideal',
        windowLabel: '05:00 – 06:30',
        reason: 'Udara pagi tenang dan segar untuk merangsang birahi alami & kicauan.',
      };

  return [sunbathingRec, bathingRec, pengembunanRec];
}

export function doesRuleMatchWeatherAndBird(
  rule: WeatherRuleRecord,
  context: {
    current: WeatherCurrentSnapshot;
    next6HoursMaxPrecipProb: number;
    speciesSlug?: string;
    conditionStatus?: string;
    weatherSensitivity?: string;
    hasActiveMoulting?: boolean;
  }
): boolean {
  if (!rule.isActive) return false;

  if (
    rule.targetSpeciesSlugs.length > 0 &&
    (!context.speciesSlug || !rule.targetSpeciesSlugs.includes(context.speciesSlug))
  ) {
    return false;
  }

  if (rule.appliesToConditions.length > 0) {
    const effectiveCond = context.hasActiveMoulting
      ? 'Mabung'
      : context.conditionStatus;
    if (!effectiveCond || !rule.appliesToConditions.includes(effectiveCond)) {
      return false;
    }
  }

  if (
    rule.appliesToSensitivities.length > 0 &&
    (!context.weatherSensitivity ||
      !rule.appliesToSensitivities.includes(context.weatherSensitivity))
  ) {
    return false;
  }

  const checks: boolean[] = [];
  const { current, next6HoursMaxPrecipProb } = context;

  if (rule.minTempC !== null) checks.push(current.temperatureC >= rule.minTempC);
  if (rule.maxTempC !== null) checks.push(current.temperatureC <= rule.maxTempC);
  if (rule.minHumidity !== null) checks.push(current.humidityPercent >= rule.minHumidity);
  if (rule.maxHumidity !== null) checks.push(current.humidityPercent <= rule.maxHumidity);
  if (rule.minWindKmh !== null) checks.push(current.windSpeedKmh >= rule.minWindKmh);
  if (rule.maxWindKmh !== null) checks.push(current.windSpeedKmh <= rule.maxWindKmh);
  if (rule.minPrecipitationMm !== null) {
    checks.push(current.precipitationMm >= rule.minPrecipitationMm);
  }
  if (rule.minPrecipitationProb !== null) {
    checks.push(
      Math.max(current.precipitationProbPercent, next6HoursMaxPrecipProb) >=
        rule.minPrecipitationProb
    );
  }
  if (rule.minUvIndex !== null) checks.push(current.uvIndex >= rule.minUvIndex);
  if (rule.weatherCodes.length > 0) {
    checks.push(rule.weatherCodes.includes(current.weatherCode));
  }

  if (checks.length === 0) return true;
  return rule.matchMode === 'ANY' ? checks.some(Boolean) : checks.every(Boolean);
}

export function evaluateBirdsAgainstWeather(params: {
  rules: WeatherRuleRecord[];
  current: WeatherCurrentSnapshot;
  hourly: WeatherHourlyPoint[];
  birds: BirdWeatherInput[];
}): {
  matchedGlobalRuleIds: number[];
  advisories: BirdWeatherAdvisory[];
} {
  const { rules, current, hourly, birds } = params;
  const next6HoursMaxPrecipProb = hourly
    .slice(0, 6)
    .reduce((max, h) => Math.max(max, h.precipitationProbPercent), current.precipitationProbPercent);

  const sortedRules = [...rules].sort((a, b) => b.priority - a.priority);

  const matchedGlobalRuleIds = sortedRules
    .filter((r) =>
      doesRuleMatchWeatherAndBird(r, {
        current,
        next6HoursMaxPrecipProb,
      })
    )
    .map((r) => r.id);

  const advisories: BirdWeatherAdvisory[] = birds.map((bird) => {
    const matched = sortedRules.filter((rule) =>
      doesRuleMatchWeatherAndBird(rule, {
        current,
        next6HoursMaxPrecipProb,
        speciesSlug: bird.speciesSlug,
        conditionStatus: bird.conditionStatus,
        weatherSensitivity: bird.weatherSensitivity,
        hasActiveMoulting: bird.hasActiveMoulting,
      })
    );

    const hasWarning = matched.some((r) => r.severity === 'warning');
    const hasCaution = matched.some((r) => r.severity === 'caution');
    const overallLevel: 'optimal' | 'caution' | 'warning' = hasWarning
      ? 'warning'
      : hasCaution
        ? 'caution'
        : 'optimal';

    const primary = matched[0];
    let sunbathingAction = primary?.sunbathingAction ?? 'Lakukan Normal';
    let bathingAction = primary?.bathingAction ?? 'Normal';
    let kerodongAction = primary?.kerodongAction ?? 'Buka Penuh';

    if (matched.some((r) => r.sunbathingAction === 'Tunda / Batalkan')) {
      sunbathingAction = 'Tunda / Batalkan';
    } else if (matched.some((r) => r.sunbathingAction === 'Persingkat 50%')) {
      sunbathingAction = 'Persingkat 50%';
    }

    if (matched.some((r) => r.bathingAction === 'Tunda Mandi')) {
      bathingAction = 'Tunda Mandi';
    }

    if (matched.some((r) => r.kerodongAction === 'Kerodong Penuh / Hangatkan')) {
      kerodongAction = 'Kerodong Penuh / Hangatkan';
    } else if (matched.some((r) => r.kerodongAction === 'Lindungi dari Angin')) {
      kerodongAction = 'Lindungi dari Angin';
    }

    let recommendedSunMinutesToday = bird.recommendedSunMinutes;
    if (sunbathingAction === 'Tunda / Batalkan') {
      recommendedSunMinutesToday = 0;
    } else if (sunbathingAction === 'Persingkat 50%') {
      recommendedSunMinutesToday = Math.max(10, Math.round(bird.recommendedSunMinutes * 0.5));
    } else if (sunbathingAction === 'Pindah ke Teras Teduh') {
      recommendedSunMinutesToday = Math.min(20, bird.recommendedSunMinutes);
    }

    const feedingAdjustment =
      matched.find((r) => r.feedingAdjustment)?.feedingAdjustment ?? null;

    const summaryText =
      primary?.recommendationText ??
      'Cuaca tergolong kondusif; jalankan pola rawatan harian sesuai setelan normal burung.';

    const impactedSchedules = bird.todayCareSchedules.filter((s) =>
      ['Penjemuran', 'Mandi', 'Pengembunan'].includes(s.category)
    );

    return {
      birdId: bird.birdId,
      birdName: bird.birdName,
      speciesName: bird.speciesName,
      speciesSlug: bird.speciesSlug,
      conditionStatus: bird.conditionStatus,
      weatherSensitivity: bird.weatherSensitivity,
      hasActiveMoulting: bird.hasActiveMoulting,
      overallLevel,
      sunbathingAction,
      recommendedSunMinutesToday,
      bathingAction,
      kerodongAction,
      feedingAdjustment,
      matchedRules: matched.slice(0, 3).map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        severity: r.severity,
        recommendationText: r.recommendationText,
      })),
      summaryText,
      impactedSchedules,
    };
  });

  return {
    matchedGlobalRuleIds,
    advisories,
  };
}
