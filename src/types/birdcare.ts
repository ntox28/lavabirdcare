export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: 'user' | 'admin' | string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  preferredTheme: 'light' | 'dark' | string;
  createdAt: string;
  updatedAt: string;
}

export interface BirdSpecies {
  id: number;
  slug: string;
  commonName: string;
  scientificName: string;
  aliases: string[];
  category: string;
  difficultyLevel: string;
  imageUrl: string | null;
  accentTone: string;
  characteristics: string;
  careGuide: string;
  feedingGuide: string;
  healthGuide: string;
  sunbathingGuide: string;
  bathingGuide: string;
  restGuide: string;
  masteringGuide: string;
  competitionGuide: string;
  recommendedSunMinutes: number;
  recommendedBathFrequency: string;
  isActive: boolean;
}

export interface UserBirdSpeciesSummary {
  id: number;
  slug: string;
  commonName: string;
  scientificName: string;
  category: string;
  imageUrl: string | null;
  accentTone: string;
  recommendedSunMinutes: number;
  recommendedBathFrequency: string;
}

export interface BirdPhoto {
  id: number;
  birdId: number;
  url: string;
  mimeType: string;
  fileSizeBytes: number;
  width: number | null;
  height: number | null;
  caption: string | null;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BirdCareProfile {
  id: number;
  birdId: number;
  userUid: string;
  feedType: string | null;
  feedFrequency: string | null;
  extraFoodSchedule: string | null;
  bathingPattern: string | null;
  bathingPreferredTime: string | null;
  sunbathingMinutes: number | null;
  sunbathingWindow: string | null;
  restStartTime: string | null;
  restEndTime: string | null;
  masteringHabit: string | null;
  careNotes: string | null;
  weatherSensitivity: 'Rendah' | 'Normal' | 'Tinggi' | string;
  competitionTargetNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserBird {
  id: number;
  userUid: string;
  speciesId: number;
  name: string;
  ringNumber: string | null;
  gender: 'Jantan' | 'Betina' | 'Belum Diketahui' | string;
  ageMonths: number | null;
  acquiredDate: string | null;
  birthDate: string | null;
  originSource: string | null;
  ownershipStatus: string;
  conditionStatus: string;
  temperament: string;
  activityLevel: string | null;
  voiceCharacter: string | null;
  habits: string | null;
  strengths: string | null;
  weaknesses: string | null;
  cageEnvironment: string | null;
  restPattern: string | null;
  primaryFeedType: string | null;
  extraFeedType: string | null;
  bathingHabit: string | null;
  sunbathingHabit: string | null;
  customCareNotes: string | null;
  dailyFeedingPlan: string | null;
  sunbathingMinutes: number | null;
  isCompetitionReady: boolean;
  createdAt: string;
  updatedAt: string;
  species: UserBirdSpeciesSummary;
  primaryPhotoId?: number | null;
  primaryPhotoUrl?: string | null;
}

export interface BirdDetail extends Omit<UserBird, 'species'> {
  species: BirdSpecies;
  photos: BirdPhoto[];
  careProfile: BirdCareProfile | null;
}

export interface CareProfileResponse {
  birdId: number;
  birdName: string;
  careProfile: BirdCareProfile | null;
  speciesDefaults: {
    id: number;
    commonName: string;
    careGuide: string;
    feedingGuide: string;
    sunbathingGuide: string;
    bathingGuide: string;
    restGuide: string;
    masteringGuide: string;
    recommendedSunMinutes: number;
    recommendedBathFrequency: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface MeResponse {
  user: UserProfile;
  stats: {
    totalBirds: number;
    readyForCompetition: number;
    moultingBirds: number;
  };
}

// Phase 3: Daily Care & Scheduling Types
export type CareCategory =
  | 'Pengembunan'
  | 'Pakan'
  | 'Air Minum'
  | 'Mandi'
  | 'Penjemuran'
  | 'Kebersihan'
  | 'Istirahat'
  | 'Pemasteran'
  | 'Observasi';

export type RecurrenceType =
  | 'daily'
  | 'every_2_days'
  | 'weekly'
  | 'custom_days'
  | 'once';

export type ChecklistStatus = 'pending' | 'completed' | 'missed' | 'skipped';

export interface CareTemplateItem {
  id: number;
  templateId: number;
  activityName: string;
  description: string;
  category: CareCategory | string;
  durationMinutes: number;
  recommendedTime: string;
  suitableSpeciesSlugs: string[];
  notesAndWarnings: string | null;
  defaultRecurrence: RecurrenceType | string;
  defaultDaysOfWeek: number[];
  sortOrder: number;
}

export interface CareTemplate {
  id: number;
  slug: string;
  title: string;
  description: string;
  speciesCategory: string;
  targetSpeciesSlugs: string[];
  isActive: boolean;
  items: CareTemplateItem[];
}

export interface CareSchedule {
  id: number;
  userUid: string;
  birdId: number;
  templateItemId: number | null;
  activityName: string;
  description: string | null;
  category: CareCategory | string;
  scheduledTime: string;
  durationMinutes: number;
  recurrenceType: RecurrenceType | string;
  recurrenceDays: number[];
  startDate: string;
  endDate: string | null;
  notesAndWarnings: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  bird?: {
    id: number;
    name: string;
    speciesName: string;
    speciesSlug: string;
  };
}

export interface CareAdjustment {
  id: number;
  scheduleId: number;
  targetDate: string;
  adjustmentType: string;
  adjustedTime: string | null;
  adjustedDurationMinutes: number | null;
  reason: string | null;
  isSkipped: boolean;
}

export interface CareLog {
  id: number;
  userUid: string;
  birdId: number;
  scheduleId: number | null;
  activityDate: string;
  scheduledTime: string | null;
  completedAt: string;
  activityName: string;
  category: CareCategory | string;
  durationMinutes: number | null;
  status: 'completed' | 'skipped' | 'postponed' | string;
  userNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CareLogWithBird extends CareLog {
  bird: {
    id: number;
    name: string;
    speciesName: string;
  };
}

export interface DailyChecklistItem {
  scheduleId: number;
  birdId: number;
  birdName: string;
  speciesName: string;
  activityName: string;
  description: string | null;
  category: string;
  scheduledTime: string;
  effectiveTime: string;
  durationMinutes: number;
  effectiveDurationMinutes: number;
  recurrenceType: string;
  notesAndWarnings: string | null;
  status: ChecklistStatus;
  adjustment: CareAdjustment | null;
  log: CareLog | null;
}

export interface BirdDailyProgress {
  birdId: number;
  birdName: string;
  speciesName: string;
  conditionStatus: string;
  total: number;
  completed: number;
  pending: number;
  missed: number;
  skipped: number;
  completionPercent: number;
}

export interface DailyChecklistResponse {
  date: string;
  summary: {
    total: number;
    completed: number;
    pending: number;
    missed: number;
    skipped: number;
    completionPercent: number;
  };
  birdProgress: BirdDailyProgress[];
  items: DailyChecklistItem[];
  adHocLogs: Array<CareLog & { birdName: string }>;
}

export interface CalendarDayItem {
  scheduleId: number;
  birdId: number;
  birdName: string;
  activityName: string;
  category: string;
  effectiveTime: string;
  status: ChecklistStatus;
}

export interface CalendarDaySummary {
  date: string;
  total: number;
  completed: number;
  pending: number;
  missed: number;
  skipped: number;
  items: CalendarDayItem[];
}

// Phase 4: Health Monitoring & Moulting Types
export type HealthOverallStatus =
  | 'Prima'
  | 'Sehat'
  | 'Kurang Fit'
  | 'Sakit'
  | 'Pemulihan'
  | 'Mabung';

export type DroppingsCondition =
  | 'Normal'
  | 'Agak Encer'
  | 'Encer / Diare'
  | 'Kapur Berlebih'
  | 'Hijau Pekat'
  | 'Berdarah / Gelap';

export type BreathingCondition =
  | 'Normal'
  | 'Ngorok Ringan'
  | 'Sesak / Cekik'
  | 'Serak';

export type FeatherCondition =
  | 'Rapi'
  | 'Agak Kusam'
  | 'Rontok Ringan'
  | 'Mabung Aktif'
  | 'Tumbuh Jarum';

export type MoultingPhase =
  | 'Pra-Mabung'
  | 'Rontok Bulu'
  | 'Tumbuh Bulu Jarum'
  | 'Pengeringan & Dokor'
  | 'Selesai / Tuntas';

export interface BirdHealthLog {
  id: number;
  userUid: string;
  birdId: number;
  recordedDate: string;
  recordedTime: string | null;
  overallStatus: HealthOverallStatus | string;
  weightGrams: number | null;
  appetiteLevel: number;
  droppingsCondition: DroppingsCondition | string;
  activityEnergy: number;
  vocalQuality: number;
  breathingCondition: BreathingCondition | string;
  featherCondition: FeatherCondition | string;
  symptoms: string[];
  treatmentGiven: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BirdHealthLogWithBird extends BirdHealthLog {
  bird: {
    id: number;
    name: string;
    speciesName: string;
  };
}

export interface BirdMoultingCycle {
  id: number;
  userUid: string;
  birdId: number;
  cycleName: string;
  phase: MoultingPhase | string;
  startDate: string;
  endDate: string | null;
  featherDropIntensity: 'Ringan' | 'Sedang' | 'Ambrol Total' | string;
  wingTailProgressPercent: number;
  masteringFocus: string | null;
  careAdjustmentsNote: string | null;
  isActive: boolean;
  daysElapsed?: number;
  createdAt: string;
  updatedAt: string;
  bird?: {
    id: number;
    name: string;
    speciesName: string;
  };
}

export interface HealthWarningItem {
  birdId: number;
  birdName: string;
  severity: 'danger' | 'warning';
  reason: string;
  recordedDate: string;
}

export interface BirdHealthSnapshot {
  birdId: number;
  birdName: string;
  speciesName: string;
  conditionStatus: string;
  latestLog: (BirdHealthLog & { birdName: string; speciesName: string }) | null;
  latestWeight: number | null;
  weightDeltaGrams: number | null;
  activeMoulting: (BirdMoultingCycle & { daysElapsed: number }) | null;
}

export interface HealthWeightPoint {
  id: number;
  birdId: number;
  birdName: string;
  date: string;
  weightGrams: number;
}

export interface HealthVitalityPoint {
  id: number;
  birdId: number;
  birdName: string;
  date: string;
  appetiteLevel: number;
  activityEnergy: number;
  vocalQuality: number;
  overallStatus: string;
}

export interface HealthSummaryResponse {
  summary: {
    totalBirds: number;
    monitoredBirds: number;
    healthyCount: number;
    attentionCount: number;
    activeMoultingCount: number;
    totalLogsInPeriod: number;
    warningsCount: number;
  };
  warnings: HealthWarningItem[];
  birdSnapshots: BirdHealthSnapshot[];
  weightSeries: HealthWeightPoint[];
  vitalitySeries: HealthVitalityPoint[];
  droppingsBreakdown: Array<{ condition: string; count: number }>;
}

// Phase 5: Weather Intelligence Types
export type WeatherGlyphKind =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'showers'
  | 'thunderstorm';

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
  impactedSchedules: Array<{
    scheduleId: number;
    activityName: string;
    category: string;
    scheduledTime: string;
    durationMinutes: number;
    hasAdjustment: boolean;
    isSkippedToday: boolean;
  }>;
}

export interface WeatherForecastResponse {
  location: {
    city: string;
    latitude: number;
    longitude: number;
    timezone: string;
    savedUserCity?: string;
  };
  fetchedAt: string;
  fromCache: boolean;
  isStaleFallback: boolean;
  current: WeatherCurrentSnapshot;
  hourlyNext24h: WeatherHourlyPoint[];
  dailyForecast: WeatherDailyPoint[];
  careWindows: CareWindowRecommendation[];
  matchedGlobalRuleIds: number[];
  rules: WeatherRuleRecord[];
}

export interface WeatherIntelligenceResponse extends WeatherForecastResponse {
  summary: {
    totalBirdsEvaluated: number;
    optimalCount: number;
    cautionCount: number;
    warningCount: number;
  };
  birdAdvisories: BirdWeatherAdvisory[];
}

export interface CitySearchResult {
  name: string;
  admin1: string | null;
  country: string;
  latitude: number;
  longitude: number;
}

// Phase 6: Mastering Studio Types
export type MasteringCategory =
  | 'Tembakan'
  | 'Roll Speed'
  | 'Isian Variasi'
  | 'Terapi & Relaksasi';

export type MasteringPhase =
  | 'Harian'
  | 'Mabung'
  | 'Pra-Lomba'
  | 'Pemulihan'
  | 'Semua';

export type MasteringLoopMode = 'repeat_all' | 'repeat_one' | 'once';

export type BirdMasteringResponse =
  | 'Tenang Menyimak'
  | 'Aktif Menirukan'
  | 'Gacor Menyahut'
  | 'Kurang Fokus';

export interface MasteringTrack {
  id: number;
  userUid: string | null;
  slug: string | null;
  title: string;
  sourceBirdName: string;
  category: MasteringCategory | string;
  recommendedPhase: MasteringPhase | string;
  recommendedSpeciesSlugs: string[];
  durationSeconds: number;
  storageKey: string | null;
  mimeType: string;
  fileSizeBytes: number | null;
  synthPreset: string | null;
  notes: string | null;
  isSystemDefault: boolean;
  audioUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface MasteringPlaylistItem {
  id: number;
  playlistId: number;
  trackId: number;
  sortOrder: number;
  repeatCount: number;
  customNotes: string | null;
  track: MasteringTrack;
}

export interface MasteringPlaylist {
  id: number;
  userUid: string;
  birdId: number | null;
  name: string;
  description: string | null;
  targetPhase: MasteringPhase | string;
  defaultVolumePercent: number;
  defaultTimerMinutes: number;
  gapSeconds: number;
  loopMode: MasteringLoopMode | string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  bird: {
    id: number;
    name: string;
    speciesName: string;
  } | null;
  items: MasteringPlaylistItem[];
}

export interface MasteringSession {
  id: number;
  userUid: string;
  birdId: number | null;
  playlistId: number | null;
  playlistName: string;
  trackTitles: string[];
  sessionDate: string;
  plannedMinutes: number;
  actualDurationSeconds: number;
  volumePercent: number;
  birdResponse: BirdMasteringResponse | string;
  notes: string | null;
  createdAt: string;
  bird?: {
    id: number;
    name: string;
    speciesName: string;
  } | null;
}

export interface MasteringSessionsResponse {
  items: MasteringSession[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    totalSessions: number;
    totalMinutes: number;
    positiveResponseCount: number;
  };
}

// Phase 7: Competition Management & Notifications Types
export type CompetitionStatus = 'Terjadwal' | 'Persiapan' | 'Selesai' | 'Batal';

export type CompetitionFieldBehavior =
  | 'Nagen Satu Titik'
  | 'Bongkar Isian'
  | 'Sujud / Gaya Tarung'
  | 'Ngeruji / Turun Tangkringan'
  | 'Kurang Bongkar'
  | 'Stabil Konstan';

export interface CompetitionPrepTask {
  id: string;
  dayOffset: number;
  label: string;
  category: string;
  done: boolean;
  notes?: string;
}

export interface BirdCompetition {
  id: number;
  userUid: string;
  birdId: number;
  birdName: string;
  speciesName: string;
  speciesCategory: string;
  eventName: string;
  organizer: string | null;
  location: string | null;
  eventDate: string;
  eventTime: string | null;
  classCategory: string;
  ticketPrice: number | null;
  gantanganNumber: string | null;
  status: CompetitionStatus | string;
  placement: string | null;
  scoreNotes: string | null;
  preCompNotes: string | null;
  prepChecklist: CompetitionPrepTask[];
  createdAt: string;
  updatedAt: string;
}

export interface CompetitionLog {
  id: number;
  userUid: string;
  birdId: number;
  birdName: string;
  speciesName: string;
  competitionId: number | null;
  logDate: string;
  eventName: string;
  classCategory: string;
  gantanganNumber: string | null;
  placement: string | null;
  staminaScore: number;
  mentalScore: number;
  vocalOutputScore: number;
  fieldBehavior: CompetitionFieldBehavior | string;
  weatherCondition: string | null;
  efSettingUsed: string | null;
  evaluationNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompetitionSummaryResponse {
  upcomingCount: number;
  totalScheduled: number;
  totalGantanganLogs: number;
  podiumCount: number;
  averages: {
    stamina: number | null;
    mental: number | null;
    vocal: number | null;
  };
  recentLogs: CompetitionLog[];
  upcomingCompetitions: BirdCompetition[];
}

export interface NotificationPreference {
  id: number;
  userUid: string;
  enableCareReminders: boolean;
  enableWeatherAlerts: boolean;
  enableCompetitionReminders: boolean;
  enableHealthAlerts: boolean;
  browserPushEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  updatedAt: string;
}

export interface AppNotification {
  id: number;
  userUid: string;
  dedupeKey: string | null;
  category: string;
  severity: 'info' | 'warning' | 'urgent' | string;
  title: string;
  message: string;
  actionUrl: string | null;
  relatedBirdId: number | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsResponse {
  items: AppNotification[];
  unreadCount: number;
  preferences: NotificationPreference;
}

// Phase 8: AI Assistant & Admin CMS Types
export type AiTopic =
  | 'Rawatan Harian'
  | 'Kesehatan & Mabung'
  | 'Setting Lomba'
  | 'Cuaca & Penjemuran'
  | 'Pemasteran'
  | 'Umum';

export interface AiConsultation {
  id: number;
  userUid: string;
  birdId: number | null;
  birdName: string | null;
  topic: AiTopic | string;
  userQuestion: string;
  aiAnswer: string;
  modelUsed: string;
  contextSnapshot: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminOverviewStats {
  totalUsers: number;
  totalAdmins: number;
  totalSpecies: number;
  activeSpecies: number;
  totalWeatherRules: number;
  activeWeatherRules: number;
  totalCareTemplates: number;
  totalBirds: number;
  totalCompetitions: number;
  totalAiConsultations: number;
  geminiConfigured: boolean;
}

export interface AdminUserItem {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin' | string;
  city: string;
  birdCount: number;
  createdAt: string;
}

