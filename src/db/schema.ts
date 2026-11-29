import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  avatarUrl: text('avatar_url'),
  role: text('role').notNull().default('user'),
  city: text('city').notNull().default('Jakarta'),
  latitude: doublePrecision('latitude').default(-6.2088),
  longitude: doublePrecision('longitude').default(106.8456),
  preferredTheme: text('preferred_theme').notNull().default('light'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const birdSpecies = pgTable('bird_species', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  commonName: text('common_name').notNull(),
  scientificName: text('scientific_name').notNull(),
  aliases: jsonb('aliases').$type<string[]>().notNull().default([]),
  category: text('category').notNull(),
  difficultyLevel: text('difficulty_level').notNull(),
  imageUrl: text('image_url'),
  accentTone: text('accent_tone').notNull().default('#2D5A3C'),
  characteristics: text('characteristics').notNull(),
  careGuide: text('care_guide').notNull(),
  feedingGuide: text('feeding_guide').notNull(),
  healthGuide: text('health_guide').notNull(),
  sunbathingGuide: text('sunbathing_guide').notNull(),
  bathingGuide: text('bathing_guide').notNull(),
  restGuide: text('rest_guide').notNull(),
  masteringGuide: text('mastering_guide').notNull(),
  competitionGuide: text('competition_guide').notNull(),
  recommendedSunMinutes: integer('recommended_sun_minutes').notNull().default(45),
  recommendedBathFrequency: text('recommended_bath_frequency').notNull().default('Setiap pagi'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const birds = pgTable(
  'birds',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    speciesId: integer('species_id')
      .references(() => birdSpecies.id)
      .notNull(),
    name: text('name').notNull(),
    ringNumber: text('ring_number'),
    gender: text('gender').notNull().default('Jantan'),
    ageMonths: integer('age_months'),
    acquiredDate: text('acquired_date'),
    birthDate: text('birth_date'),
    originSource: text('origin_source'),
    ownershipStatus: text('ownership_status').notNull().default('Dimiliki'),
    conditionStatus: text('condition_status').notNull().default('Prima'),
    temperament: text('temperament').notNull().default('Stabil'),
    activityLevel: text('activity_level'),
    voiceCharacter: text('voice_character'),
    habits: text('habits'),
    strengths: text('strengths'),
    weaknesses: text('weaknesses'),
    cageEnvironment: text('cage_environment'),
    restPattern: text('rest_pattern'),
    primaryFeedType: text('primary_feed_type'),
    extraFeedType: text('extra_feed_type'),
    bathingHabit: text('bathing_habit'),
    sunbathingHabit: text('sunbathing_habit'),
    customCareNotes: text('custom_care_notes'),
    dailyFeedingPlan: text('daily_feeding_plan'),
    sunbathingMinutes: integer('sunbathing_minutes'),
    isCompetitionReady: boolean('is_competition_ready').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('birds_user_uid_idx').on(table.userUid),
    index('birds_species_id_idx').on(table.speciesId),
  ]
);

export const birdPhotos = pgTable(
  'bird_photos',
  {
    id: serial('id').primaryKey(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    storageKey: text('storage_key').notNull().unique(),
    mimeType: text('mime_type').notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull(),
    width: integer('width'),
    height: integer('height'),
    caption: text('caption'),
    isPrimary: boolean('is_primary').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('bird_photos_bird_id_idx').on(table.birdId),
    index('bird_photos_user_uid_idx').on(table.userUid),
  ]
);

export const birdCareProfiles = pgTable(
  'bird_care_profiles',
  {
    id: serial('id').primaryKey(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    feedType: text('feed_type'),
    feedFrequency: text('feed_frequency'),
    extraFoodSchedule: text('extra_food_schedule'),
    bathingPattern: text('bathing_pattern'),
    bathingPreferredTime: text('bathing_preferred_time'),
    sunbathingMinutes: integer('sunbathing_minutes'),
    sunbathingWindow: text('sunbathing_window'),
    restStartTime: text('rest_start_time'),
    restEndTime: text('rest_end_time'),
    masteringHabit: text('mastering_habit'),
    careNotes: text('care_notes'),
    weatherSensitivity: text('weather_sensitivity').notNull().default('Normal'),
    competitionTargetNote: text('competition_target_note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('bird_care_profiles_user_uid_idx').on(table.userUid)]
);

// Phase 3: Daily Care & Scheduling
export const careTemplates = pgTable('care_templates', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  speciesCategory: text('species_category').notNull().default('Semua'),
  targetSpeciesSlugs: jsonb('target_species_slugs').$type<string[]>().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const careTemplateItems = pgTable(
  'care_template_items',
  {
    id: serial('id').primaryKey(),
    templateId: integer('template_id')
      .references(() => careTemplates.id, { onDelete: 'cascade' })
      .notNull(),
    activityName: text('activity_name').notNull(),
    description: text('description').notNull(),
    category: text('category').notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(15),
    recommendedTime: text('recommended_time').notNull(),
    suitableSpeciesSlugs: jsonb('suitable_species_slugs').$type<string[]>().notNull().default([]),
    notesAndWarnings: text('notes_and_warnings'),
    defaultRecurrence: text('default_recurrence').notNull().default('daily'),
    defaultDaysOfWeek: jsonb('default_days_of_week').$type<number[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('care_template_items_template_id_idx').on(table.templateId)]
);

export const careSchedules = pgTable(
  'care_schedules',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull(),
    templateItemId: integer('template_item_id').references(
      () => careTemplateItems.id,
      { onDelete: 'set null' }
    ),
    activityName: text('activity_name').notNull(),
    description: text('description'),
    category: text('category').notNull(),
    scheduledTime: text('scheduled_time').notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(15),
    recurrenceType: text('recurrence_type').notNull().default('daily'),
    recurrenceDays: jsonb('recurrence_days').$type<number[]>().notNull().default([]),
    startDate: text('start_date').notNull(),
    endDate: text('end_date'),
    notesAndWarnings: text('notes_and_warnings'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('care_schedules_user_uid_idx').on(table.userUid),
    index('care_schedules_bird_id_idx').on(table.birdId),
  ]
);

export const careLogs = pgTable(
  'care_logs',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull(),
    scheduleId: integer('schedule_id').references(() => careSchedules.id, {
      onDelete: 'set null',
    }),
    activityDate: text('activity_date').notNull(),
    scheduledTime: text('scheduled_time'),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
    activityName: text('activity_name').notNull(),
    category: text('category').notNull(),
    durationMinutes: integer('duration_minutes'),
    status: text('status').notNull().default('completed'),
    userNotes: text('user_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('care_logs_user_date_idx').on(table.userUid, table.activityDate),
    index('care_logs_bird_date_idx').on(table.birdId, table.activityDate),
    index('care_logs_schedule_date_idx').on(table.scheduleId, table.activityDate),
  ]
);

export const careAdjustments = pgTable(
  'care_adjustments',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull(),
    scheduleId: integer('schedule_id')
      .references(() => careSchedules.id, { onDelete: 'cascade' })
      .notNull(),
    targetDate: text('target_date').notNull(),
    adjustmentType: text('adjustment_type').notNull().default('reschedule'),
    adjustedTime: text('adjusted_time'),
    adjustedDurationMinutes: integer('adjusted_duration_minutes'),
    reason: text('reason'),
    isSkipped: boolean('is_skipped').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('care_adjustments_user_date_idx').on(table.userUid, table.targetDate),
    index('care_adjustments_schedule_date_idx').on(table.scheduleId, table.targetDate),
  ]
);

// Phase 4: Health Monitoring & Moulting Tracking
export const birdHealthLogs = pgTable(
  'bird_health_logs',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull(),
    recordedDate: text('recorded_date').notNull(),
    recordedTime: text('recorded_time'),
    overallStatus: text('overall_status').notNull().default('Sehat'),
    weightGrams: doublePrecision('weight_grams'),
    appetiteLevel: integer('appetite_level').notNull().default(4),
    droppingsCondition: text('droppings_condition').notNull().default('Normal'),
    activityEnergy: integer('activity_energy').notNull().default(4),
    vocalQuality: integer('vocal_quality').notNull().default(4),
    breathingCondition: text('breathing_condition').notNull().default('Normal'),
    featherCondition: text('feather_condition').notNull().default('Rapi'),
    symptoms: jsonb('symptoms').$type<string[]>().notNull().default([]),
    treatmentGiven: text('treatment_given'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('bird_health_logs_user_date_idx').on(table.userUid, table.recordedDate),
    index('bird_health_logs_bird_date_idx').on(table.birdId, table.recordedDate),
  ]
);

export const birdMoultingCycles = pgTable(
  'bird_moulting_cycles',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull(),
    cycleName: text('cycle_name').notNull(),
    phase: text('phase').notNull().default('Rontok Bulu'),
    startDate: text('start_date').notNull(),
    endDate: text('end_date'),
    featherDropIntensity: text('feather_drop_intensity').notNull().default('Sedang'),
    wingTailProgressPercent: integer('wing_tail_progress_percent').notNull().default(0),
    masteringFocus: text('mastering_focus'),
    careAdjustmentsNote: text('care_adjustments_note'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('bird_moulting_cycles_user_bird_idx').on(table.userUid, table.birdId),
    index('bird_moulting_cycles_bird_active_idx').on(table.birdId, table.isActive),
  ]
);

// Phase 5: Weather Intelligence Rules & Cached Snapshots
export const weatherRules = pgTable(
  'weather_rules',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    category: text('category').notNull(),
    severity: text('severity').notNull().default('caution'),
    priority: integer('priority').notNull().default(50),
    matchMode: text('match_mode').notNull().default('ALL'),
    minTempC: doublePrecision('min_temp_c'),
    maxTempC: doublePrecision('max_temp_c'),
    minHumidity: integer('min_humidity'),
    maxHumidity: integer('max_humidity'),
    minWindKmh: doublePrecision('min_wind_kmh'),
    maxWindKmh: doublePrecision('max_wind_kmh'),
    minPrecipitationMm: doublePrecision('min_precipitation_mm'),
    minPrecipitationProb: integer('min_precipitation_prob'),
    minUvIndex: doublePrecision('min_uv_index'),
    weatherCodes: jsonb('weather_codes').$type<number[]>().notNull().default([]),
    targetSpeciesSlugs: jsonb('target_species_slugs').$type<string[]>().notNull().default([]),
    appliesToConditions: jsonb('applies_to_conditions').$type<string[]>().notNull().default([]),
    appliesToSensitivities: jsonb('applies_to_sensitivities').$type<string[]>().notNull().default([]),
    sunbathingAction: text('sunbathing_action').notNull().default('Lakukan Normal'),
    bathingAction: text('bathing_action').notNull().default('Normal'),
    kerodongAction: text('kerodong_action').notNull().default('Buka Penuh'),
    recommendationText: text('recommendation_text').notNull(),
    feedingAdjustment: text('feeding_adjustment'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('weather_rules_active_priority_idx').on(table.isActive, table.priority)]
);

export const weatherSnapshots = pgTable(
  'weather_snapshots',
  {
    id: serial('id').primaryKey(),
    locationKey: text('location_key').notNull().unique(),
    cityName: text('city_name').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    timezone: text('timezone').notNull().default('Asia/Jakarta'),
    currentPayload: jsonb('current_payload').$type<Record<string, unknown>>().notNull(),
    hourlyPayload: jsonb('hourly_payload').$type<Array<Record<string, unknown>>>().notNull(),
    dailyPayload: jsonb('daily_payload').$type<Array<Record<string, unknown>>>().notNull(),
    fetchedAt: timestamp('fetched_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  }
);

// Phase 6: Mastering Studio
export const masteringTracks = pgTable(
  'mastering_tracks',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').references(() => users.uid, { onDelete: 'cascade' }),
    slug: text('slug').unique(),
    title: text('title').notNull(),
    sourceBirdName: text('source_bird_name').notNull(),
    category: text('category').notNull(),
    recommendedPhase: text('recommended_phase').notNull().default('Semua'),
    recommendedSpeciesSlugs: jsonb('recommended_species_slugs')
      .$type<string[]>()
      .notNull()
      .default([]),
    durationSeconds: integer('duration_seconds').notNull().default(16),
    storageKey: text('storage_key').unique(),
    mimeType: text('mime_type').notNull().default('audio/wav'),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    synthPreset: text('synth_preset'),
    notes: text('notes'),
    isSystemDefault: boolean('is_system_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('mastering_tracks_user_uid_idx').on(table.userUid),
    index('mastering_tracks_category_idx').on(table.category),
  ]
);

export const masteringPlaylists = pgTable(
  'mastering_playlists',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id').references(() => birds.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    description: text('description'),
    targetPhase: text('target_phase').notNull().default('Harian'),
    defaultVolumePercent: integer('default_volume_percent').notNull().default(45),
    defaultTimerMinutes: integer('default_timer_minutes').notNull().default(30),
    gapSeconds: integer('gap_seconds').notNull().default(5),
    loopMode: text('loop_mode').notNull().default('repeat_all'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('mastering_playlists_user_uid_idx').on(table.userUid),
    index('mastering_playlists_bird_id_idx').on(table.birdId),
  ]
);

export const masteringPlaylistItems = pgTable(
  'mastering_playlist_items',
  {
    id: serial('id').primaryKey(),
    playlistId: integer('playlist_id')
      .references(() => masteringPlaylists.id, { onDelete: 'cascade' })
      .notNull(),
    trackId: integer('track_id')
      .references(() => masteringTracks.id, { onDelete: 'cascade' })
      .notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    repeatCount: integer('repeat_count').notNull().default(1),
    customNotes: text('custom_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('mastering_playlist_items_playlist_idx').on(table.playlistId, table.sortOrder),
  ]
);

export const masteringSessions = pgTable(
  'mastering_sessions',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id').references(() => birds.id, { onDelete: 'set null' }),
    playlistId: integer('playlist_id').references(() => masteringPlaylists.id, {
      onDelete: 'set null',
    }),
    playlistName: text('playlist_name').notNull(),
    trackTitles: jsonb('track_titles').$type<string[]>().notNull().default([]),
    sessionDate: text('session_date').notNull(),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    plannedMinutes: integer('planned_minutes').notNull().default(30),
    actualDurationSeconds: integer('actual_duration_seconds').notNull().default(0),
    volumePercent: integer('volume_percent').notNull().default(45),
    birdResponse: text('bird_response').notNull().default('Tenang Menyimak'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('mastering_sessions_user_date_idx').on(table.userUid, table.sessionDate),
    index('mastering_sessions_bird_idx').on(table.birdId),
  ]
);

// Phase 7: Competition Management & Notifications
export interface CompetitionPrepTask {
  id: string;
  dayOffset: number;
  label: string;
  category: string;
  done: boolean;
  notes?: string;
}

export const competitions = pgTable(
  'competitions',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull(),
    eventName: text('event_name').notNull(),
    organizer: text('organizer'),
    location: text('location'),
    eventDate: text('event_date').notNull(),
    eventTime: text('event_time'),
    classCategory: text('class_category').notNull(),
    ticketPrice: integer('ticket_price'),
    gantanganNumber: text('gantangan_number'),
    status: text('status').notNull().default('Terjadwal'),
    placement: text('placement'),
    scoreNotes: text('score_notes'),
    preCompNotes: text('pre_comp_notes'),
    prepChecklist: jsonb('prep_checklist')
      .$type<CompetitionPrepTask[]>()
      .notNull()
      .default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('competitions_user_date_idx').on(table.userUid, table.eventDate),
    index('competitions_bird_date_idx').on(table.birdId, table.eventDate),
  ]
);

export const competitionLogs = pgTable(
  'competition_logs',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id')
      .references(() => birds.id, { onDelete: 'cascade' })
      .notNull(),
    competitionId: integer('competition_id').references(() => competitions.id, {
      onDelete: 'set null',
    }),
    logDate: text('log_date').notNull(),
    eventName: text('event_name').notNull(),
    classCategory: text('class_category').notNull(),
    gantanganNumber: text('gantangan_number'),
    placement: text('placement'),
    staminaScore: integer('stamina_score').notNull().default(4),
    mentalScore: integer('mental_score').notNull().default(4),
    vocalOutputScore: integer('vocal_output_score').notNull().default(4),
    fieldBehavior: text('field_behavior').notNull().default('Nagen Satu Titik'),
    weatherCondition: text('weather_condition'),
    efSettingUsed: text('ef_setting_used'),
    evaluationNotes: text('evaluation_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('competition_logs_user_date_idx').on(table.userUid, table.logDate),
    index('competition_logs_bird_date_idx').on(table.birdId, table.logDate),
  ]
);

export const notificationPreferences = pgTable('notification_preferences', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  enableCareReminders: boolean('enable_care_reminders').notNull().default(true),
  enableWeatherAlerts: boolean('enable_weather_alerts').notNull().default(true),
  enableCompetitionReminders: boolean('enable_competition_reminders')
    .notNull()
    .default(true),
  enableHealthAlerts: boolean('enable_health_alerts').notNull().default(true),
  browserPushEnabled: boolean('browser_push_enabled').notNull().default(false),
  quietHoursStart: text('quiet_hours_start').notNull().default('21:00'),
  quietHoursEnd: text('quiet_hours_end').notNull().default('05:00'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    dedupeKey: text('dedupe_key'),
    category: text('category').notNull().default('Sistem'),
    severity: text('severity').notNull().default('info'),
    title: text('title').notNull(),
    message: text('message').notNull(),
    actionUrl: text('action_url'),
    relatedBirdId: integer('related_bird_id').references(() => birds.id, {
      onDelete: 'set null',
    }),
    isRead: boolean('is_read').notNull().default(false),
    readAt: timestamp('read_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('notifications_user_read_idx').on(table.userUid, table.isRead, table.createdAt),
    index('notifications_user_dedupe_idx').on(table.userUid, table.dedupeKey),
  ]
);

// Phase 8: AI Bird Assistant Consultation History
export const aiConsultations = pgTable(
  'ai_consultations',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    birdId: integer('bird_id').references(() => birds.id, { onDelete: 'set null' }),
    topic: text('topic').notNull().default('Umum'),
    userQuestion: text('user_question').notNull(),
    aiAnswer: text('ai_answer').notNull(),
    modelUsed: text('model_used').notNull().default('gemini-4-hydrogen'),
    contextSnapshot: jsonb('context_snapshot').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('ai_consultations_user_created_idx').on(table.userUid, table.createdAt),
    index('ai_consultations_bird_created_idx').on(table.birdId, table.createdAt),
  ]
);

export const usersRelations = relations(users, ({ many, one }) => ({
  birds: many(birds),
  birdPhotos: many(birdPhotos),
  careProfiles: many(birdCareProfiles),
  careSchedules: many(careSchedules),
  careLogs: many(careLogs),
  careAdjustments: many(careAdjustments),
  healthLogs: many(birdHealthLogs),
  moultingCycles: many(birdMoultingCycles),
  masteringTracks: many(masteringTracks),
  masteringPlaylists: many(masteringPlaylists),
  masteringSessions: many(masteringSessions),
  competitions: many(competitions),
  competitionLogs: many(competitionLogs),
  notificationPreference: one(notificationPreferences, {
    fields: [users.uid],
    references: [notificationPreferences.userUid],
  }),
  notifications: many(notifications),
  aiConsultations: many(aiConsultations),
}));

export const birdSpeciesRelations = relations(birdSpecies, ({ many }) => ({
  birds: many(birds),
}));

export const birdsRelations = relations(birds, ({ one, many }) => ({
  owner: one(users, {
    fields: [birds.userUid],
    references: [users.uid],
  }),
  species: one(birdSpecies, {
    fields: [birds.speciesId],
    references: [birdSpecies.id],
  }),
  photos: many(birdPhotos),
  careProfile: one(birdCareProfiles, {
    fields: [birds.id],
    references: [birdCareProfiles.birdId],
  }),
  careSchedules: many(careSchedules),
  careLogs: many(careLogs),
  careAdjustments: many(careAdjustments),
  healthLogs: many(birdHealthLogs),
  moultingCycles: many(birdMoultingCycles),
}));

export const birdPhotosRelations = relations(birdPhotos, ({ one }) => ({
  bird: one(birds, {
    fields: [birdPhotos.birdId],
    references: [birds.id],
  }),
  owner: one(users, {
    fields: [birdPhotos.userUid],
    references: [users.uid],
  }),
}));

export const birdCareProfilesRelations = relations(birdCareProfiles, ({ one }) => ({
  bird: one(birds, {
    fields: [birdCareProfiles.birdId],
    references: [birds.id],
  }),
  owner: one(users, {
    fields: [birdCareProfiles.userUid],
    references: [users.uid],
  }),
}));

export const careTemplatesRelations = relations(careTemplates, ({ many }) => ({
  items: many(careTemplateItems),
}));

export const careTemplateItemsRelations = relations(
  careTemplateItems,
  ({ one, many }) => ({
    template: one(careTemplates, {
      fields: [careTemplateItems.templateId],
      references: [careTemplates.id],
    }),
    schedules: many(careSchedules),
  })
);

export const careSchedulesRelations = relations(careSchedules, ({ one, many }) => ({
  owner: one(users, {
    fields: [careSchedules.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [careSchedules.birdId],
    references: [birds.id],
  }),
  templateItem: one(careTemplateItems, {
    fields: [careSchedules.templateItemId],
    references: [careTemplateItems.id],
  }),
  logs: many(careLogs),
  adjustments: many(careAdjustments),
}));

export const careLogsRelations = relations(careLogs, ({ one }) => ({
  owner: one(users, {
    fields: [careLogs.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [careLogs.birdId],
    references: [birds.id],
  }),
  schedule: one(careSchedules, {
    fields: [careLogs.scheduleId],
    references: [careSchedules.id],
  }),
}));

export const careAdjustmentsRelations = relations(careAdjustments, ({ one }) => ({
  owner: one(users, {
    fields: [careAdjustments.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [careAdjustments.birdId],
    references: [birds.id],
  }),
  schedule: one(careSchedules, {
    fields: [careAdjustments.scheduleId],
    references: [careSchedules.id],
  }),
}));

export const birdHealthLogsRelations = relations(birdHealthLogs, ({ one }) => ({
  owner: one(users, {
    fields: [birdHealthLogs.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [birdHealthLogs.birdId],
    references: [birds.id],
  }),
}));

export const birdMoultingCyclesRelations = relations(
  birdMoultingCycles,
  ({ one }) => ({
    owner: one(users, {
      fields: [birdMoultingCycles.userUid],
      references: [users.uid],
    }),
    bird: one(birds, {
      fields: [birdMoultingCycles.birdId],
      references: [birds.id],
    }),
  })
);

export const masteringTracksRelations = relations(masteringTracks, ({ one, many }) => ({
  owner: one(users, {
    fields: [masteringTracks.userUid],
    references: [users.uid],
  }),
  playlistItems: many(masteringPlaylistItems),
}));

export const masteringPlaylistsRelations = relations(
  masteringPlaylists,
  ({ one, many }) => ({
    owner: one(users, {
      fields: [masteringPlaylists.userUid],
      references: [users.uid],
    }),
    bird: one(birds, {
      fields: [masteringPlaylists.birdId],
      references: [birds.id],
    }),
    items: many(masteringPlaylistItems),
    sessions: many(masteringSessions),
  })
);

export const masteringPlaylistItemsRelations = relations(
  masteringPlaylistItems,
  ({ one }) => ({
    playlist: one(masteringPlaylists, {
      fields: [masteringPlaylistItems.playlistId],
      references: [masteringPlaylists.id],
    }),
    track: one(masteringTracks, {
      fields: [masteringPlaylistItems.trackId],
      references: [masteringTracks.id],
    }),
  })
);

export const masteringSessionsRelations = relations(masteringSessions, ({ one }) => ({
  owner: one(users, {
    fields: [masteringSessions.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [masteringSessions.birdId],
    references: [birds.id],
  }),
  playlist: one(masteringPlaylists, {
    fields: [masteringSessions.playlistId],
    references: [masteringPlaylists.id],
  }),
}));

export const competitionsRelations = relations(competitions, ({ one, many }) => ({
  owner: one(users, {
    fields: [competitions.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [competitions.birdId],
    references: [birds.id],
  }),
  logs: many(competitionLogs),
}));

export const competitionLogsRelations = relations(competitionLogs, ({ one }) => ({
  owner: one(users, {
    fields: [competitionLogs.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [competitionLogs.birdId],
    references: [birds.id],
  }),
  competition: one(competitions, {
    fields: [competitionLogs.competitionId],
    references: [competitions.id],
  }),
}));

export const notificationPreferencesRelations = relations(
  notificationPreferences,
  ({ one }) => ({
    owner: one(users, {
      fields: [notificationPreferences.userUid],
      references: [users.uid],
    }),
  })
);

export const notificationsRelations = relations(notifications, ({ one }) => ({
  owner: one(users, {
    fields: [notifications.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [notifications.relatedBirdId],
    references: [birds.id],
  }),
}));

export const aiConsultationsRelations = relations(aiConsultations, ({ one }) => ({
  owner: one(users, {
    fields: [aiConsultations.userUid],
    references: [users.uid],
  }),
  bird: one(birds, {
    fields: [aiConsultations.birdId],
    references: [birds.id],
  }),
}));
