import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AudioLines,
  CloudLightning,
  Feather,
  Lock,
  LogIn,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import {
  createAdminSpecies,
  createAdminWeatherRule,
  deleteAdminWeatherRule,
  deleteCustomMasteringTrack,
  fetchAdminOverview,
  fetchAdminSpecies,
  fetchAdminUsers,
  fetchAdminWeatherRules,
  fetchMasteringTracks,
  updateAdminSpecies,
  updateAdminUserRole,
  updateAdminWeatherRule,
} from '../services/api';
import type { BirdSpecies, WeatherRuleRecord } from '../types/birdcare';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog, Skeleton } from '../components/ui/dialog';
import { Input, Select, Textarea } from '../components/ui/fields';
import { TrackUploadDialog } from '../components/mastering/TrackUploadDialog';
import {
  formatAudioSeconds,
  formatFileSize,
} from '../components/mastering/masteringConstants';

type AdminTab = 'overview' | 'species' | 'weather' | 'audio' | 'users';

export const AdminCmsPage: React.FC = () => {
  const { firebaseUser, profile, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  // Species modal state
  const [speciesDialogOpen, setSpeciesDialogOpen] = useState(false);
  const [editingSpecies, setEditingSpecies] = useState<BirdSpecies | null>(null);
  const [spForm, setSpForm] = useState({
    slug: '',
    commonName: '',
    scientificName: '',
    aliasesText: '',
    category: 'Kicau Petarung',
    difficultyLevel: 'Menengah' as 'Pemula' | 'Menengah' | 'Mahir',
    accentTone: '#2D5A3C',
    recommendedSunMinutes: 45,
    recommendedBathFrequency: 'Setiap pagi',
    characteristics: '',
    careGuide: '',
    feedingGuide: '',
    healthGuide: '',
    sunbathingGuide: '',
    bathingGuide: '',
    restGuide: '',
    masteringGuide: '',
    competitionGuide: '',
    isActive: true,
  });

  // Weather Rule modal state
  const [ruleDialogOpen, setRuleDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<WeatherRuleRecord | null>(null);
  const [ruleForm, setRuleForm] = useState({
    slug: '',
    title: '',
    description: '',
    category: 'Penjemuran',
    severity: 'caution' as 'optimal' | 'caution' | 'warning',
    priority: 60,
    matchMode: 'ALL' as 'ALL' | 'ANY',
    minTempC: '',
    maxTempC: '',
    minHumidity: '',
    minWindKmh: '',
    minPrecipitationProb: '',
    sunbathingAction: 'Kurangi 50%',
    bathingAction: 'Normal',
    kerodongAction: 'Buka Setengah',
    recommendationText: '',
    feedingAdjustment: '',
    isActive: true,
  });

  const [audioUploadOpen, setAudioUploadOpen] = useState(false);

  const isAdmin = Boolean(firebaseUser && profile?.role === 'admin');

  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: fetchAdminOverview,
    enabled: isAdmin,
  });

  const { data: speciesList = [], isLoading: speciesLoading } = useQuery({
    queryKey: ['admin-species'],
    queryFn: fetchAdminSpecies,
    enabled: isAdmin && activeTab === 'species',
  });

  const { data: weatherRules = [], isLoading: rulesLoading } = useQuery({
    queryKey: ['admin-weather-rules'],
    queryFn: fetchAdminWeatherRules,
    enabled: isAdmin && activeTab === 'weather',
  });

  const { data: masteringTracks = [], isLoading: tracksLoading } = useQuery({
    queryKey: ['admin-mastering-tracks'],
    queryFn: () => fetchMasteringTracks(),
    enabled: isAdmin && activeTab === 'audio',
  });

  const { data: usersList = [], isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: fetchAdminUsers,
    enabled: isAdmin && activeTab === 'users',
  });

  const saveSpeciesMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        slug: spForm.slug.trim(),
        commonName: spForm.commonName.trim(),
        scientificName: spForm.scientificName.trim(),
        aliases: spForm.aliasesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        category: spForm.category,
        difficultyLevel: spForm.difficultyLevel,
        accentTone: spForm.accentTone,
        recommendedSunMinutes: Number(spForm.recommendedSunMinutes) || 45,
        recommendedBathFrequency: spForm.recommendedBathFrequency.trim(),
        characteristics: spForm.characteristics.trim(),
        careGuide: spForm.careGuide.trim(),
        feedingGuide: spForm.feedingGuide.trim(),
        healthGuide: spForm.healthGuide.trim(),
        sunbathingGuide: spForm.sunbathingGuide.trim(),
        bathingGuide: spForm.bathingGuide.trim(),
        restGuide: spForm.restGuide.trim(),
        masteringGuide: spForm.masteringGuide.trim(),
        competitionGuide: spForm.competitionGuide.trim(),
        isActive: spForm.isActive,
      };
      if (editingSpecies) {
        return updateAdminSpecies(editingSpecies.id, payload);
      }
      return createAdminSpecies(payload);
    },
    onSuccess: () => {
      toast.success(
        editingSpecies ? 'Data spesies diperbarui.' : 'Spesies baru ditambahkan.'
      );
      queryClient.invalidateQueries({ queryKey: ['admin-species'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['species'] });
      setSpeciesDialogOpen(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleSpeciesActiveMutation = useMutation({
    mutationFn: (sp: BirdSpecies) =>
      updateAdminSpecies(sp.id, { isActive: !sp.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-species'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['species'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveRuleMutation = useMutation({
    mutationFn: async () => {
      const numOrNull = (v: string) =>
        v.trim() === '' || Number.isNaN(Number(v)) ? null : Number(v);

      const payload = {
        slug: ruleForm.slug.trim(),
        title: ruleForm.title.trim(),
        description: ruleForm.description.trim(),
        category: ruleForm.category.trim(),
        severity: ruleForm.severity,
        priority: Number(ruleForm.priority) || 50,
        matchMode: ruleForm.matchMode,
        minTempC: numOrNull(ruleForm.minTempC),
        maxTempC: numOrNull(ruleForm.maxTempC),
        minHumidity: numOrNull(ruleForm.minHumidity),
        minWindKmh: numOrNull(ruleForm.minWindKmh),
        minPrecipitationProb: numOrNull(ruleForm.minPrecipitationProb),
        sunbathingAction: ruleForm.sunbathingAction.trim(),
        bathingAction: ruleForm.bathingAction.trim(),
        kerodongAction: ruleForm.kerodongAction.trim(),
        recommendationText: ruleForm.recommendationText.trim(),
        feedingAdjustment: ruleForm.feedingAdjustment.trim() || null,
        isActive: ruleForm.isActive,
      };
      if (editingRule) {
        return updateAdminWeatherRule(editingRule.id, payload);
      }
      return createAdminWeatherRule(payload);
    },
    onSuccess: () => {
      toast.success(
        editingRule ? 'Aturan cuaca diperbarui.' : 'Aturan cuaca baru ditambahkan.'
      );
      queryClient.invalidateQueries({ queryKey: ['admin-weather-rules'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      setRuleDialogOpen(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleRuleActiveMutation = useMutation({
    mutationFn: (rule: WeatherRuleRecord) =>
      updateAdminWeatherRule(rule.id, { isActive: !rule.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-weather-rules'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteRuleMutation = useMutation({
    mutationFn: deleteAdminWeatherRule,
    onSuccess: () => {
      toast.success('Aturan cuaca dihapus.');
      queryClient.invalidateQueries({ queryKey: ['admin-weather-rules'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateUserRoleMutation = useMutation({
    mutationFn: (params: { uid: string; role: 'user' | 'admin' }) =>
      updateAdminUserRole(params.uid, params.role),
    onSuccess: () => {
      toast.success('Peran pengguna diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteTrackMutation = useMutation({
    mutationFn: (trackId: number) => deleteCustomMasteringTrack(trackId),
    onSuccess: () => {
      toast.success('Audio masteran berhasil dihapus.');
      queryClient.invalidateQueries({ queryKey: ['admin-mastering-tracks'] });
      queryClient.invalidateQueries({ queryKey: ['mastering-tracks'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!isAuthReady) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <Lock className="mx-auto h-10 w-10 text-[#B58328]" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Panel Admin Konten
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Masuk dengan akun Administrator untuk mengelola ensiklopedia spesies, aturan
          cuaca global, dan hak akses pengguna.
        </p>
        <div className="mt-6 flex justify-center">
          <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
            <LogIn className="h-4 w-4" />
            <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
          </Button>
        </div>
      </Card>
    );
  }

  if (profile && profile.role !== 'admin') {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[#B91C1C]" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Akses Terbatas Administrator
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Akun <span className="font-mono">{profile.email}</span> terdaftar dengan peran{' '}
          <strong>{profile.role}</strong>. Hubungi administrator utama untuk peningkatan hak
          akses.
        </p>
      </Card>
    );
  }

  const openNewSpeciesModal = () => {
    setEditingSpecies(null);
    setSpForm({
      slug: '',
      commonName: '',
      scientificName: '',
      aliasesText: '',
      category: 'Kicau Petarung',
      difficultyLevel: 'Menengah',
      accentTone: '#2D5A3C',
      recommendedSunMinutes: 45,
      recommendedBathFrequency: 'Setiap pagi',
      characteristics: '',
      careGuide: '',
      feedingGuide: '',
      healthGuide: '',
      sunbathingGuide: 'Jemur pagi pukul 07.00 - 08.00.',
      bathingGuide: 'Mandi keramba atau semprot halus pagi hari.',
      restGuide: 'Kerodong istirahat pukul 17.30 - 05.30.',
      masteringGuide: 'Putar suara masteran volume pelan saat istirahat.',
      competitionGuide: 'Stabilkan EF sejak H-3 dan jauhkan dari burung sejenis.',
      isActive: true,
    });
    setSpeciesDialogOpen(true);
  };

  const openEditSpeciesModal = (sp: BirdSpecies) => {
    setEditingSpecies(sp);
    setSpForm({
      slug: sp.slug,
      commonName: sp.commonName,
      scientificName: sp.scientificName,
      aliasesText: (sp.aliases || []).join(', '),
      category: sp.category,
      difficultyLevel:
        (sp.difficultyLevel as 'Pemula' | 'Menengah' | 'Mahir') || 'Menengah',
      accentTone: sp.accentTone || '#2D5A3C',
      recommendedSunMinutes: sp.recommendedSunMinutes,
      recommendedBathFrequency: sp.recommendedBathFrequency,
      characteristics: sp.characteristics,
      careGuide: sp.careGuide,
      feedingGuide: sp.feedingGuide,
      healthGuide: sp.healthGuide,
      sunbathingGuide: sp.sunbathingGuide,
      bathingGuide: sp.bathingGuide,
      restGuide: sp.restGuide,
      masteringGuide: sp.masteringGuide,
      competitionGuide: sp.competitionGuide,
      isActive: sp.isActive,
    });
    setSpeciesDialogOpen(true);
  };

  const openNewRuleModal = () => {
    setEditingRule(null);
    setRuleForm({
      slug: '',
      title: '',
      description: '',
      category: 'Penjemuran',
      severity: 'caution',
      priority: 60,
      matchMode: 'ALL',
      minTempC: '',
      maxTempC: '',
      minHumidity: '',
      minWindKmh: '',
      minPrecipitationProb: '',
      sunbathingAction: 'Kurangi 50%',
      bathingAction: 'Normal',
      kerodongAction: 'Buka Setengah',
      recommendationText: '',
      feedingAdjustment: '',
      isActive: true,
    });
    setRuleDialogOpen(true);
  };

  const openEditRuleModal = (rule: WeatherRuleRecord) => {
    setEditingRule(rule);
    setRuleForm({
      slug: rule.slug,
      title: rule.title,
      description: rule.description,
      category: rule.category,
      severity: (rule.severity as 'optimal' | 'caution' | 'warning') || 'caution',
      priority: rule.priority,
      matchMode: (rule.matchMode as 'ALL' | 'ANY') || 'ALL',
      minTempC: rule.minTempC !== null ? String(rule.minTempC) : '',
      maxTempC: rule.maxTempC !== null ? String(rule.maxTempC) : '',
      minHumidity: rule.minHumidity !== null ? String(rule.minHumidity) : '',
      minWindKmh: rule.minWindKmh !== null ? String(rule.minWindKmh) : '',
      minPrecipitationProb:
        rule.minPrecipitationProb !== null ? String(rule.minPrecipitationProb) : '',
      sunbathingAction: rule.sunbathingAction,
      bathingAction: rule.bathingAction,
      kerodongAction: rule.kerodongAction,
      recommendationText: rule.recommendationText,
      feedingAdjustment: rule.feedingAdjustment ?? '',
      isActive: rule.isActive,
    });
    setRuleDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
            Administrasi Sistem
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
            Panel Admin LaVa BirdCare
          </h2>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Kelola ensiklopedia spesies, aturan cuaca, materi audio masteran, dan peran pengguna.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1B4332] dark:text-[#52B788]">
          <ShieldCheck className="h-4 w-4" />
          <span>Admin Aktif: {profile?.email}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1.5 dark:bg-[#1A2D23]">
        {[
          { key: 'overview', label: 'Ringkasan' },
          { key: 'species', label: 'Kelola Spesies' },
          { key: 'weather', label: 'Aturan Cuaca' },
          { key: 'audio', label: 'Audio Masteran' },
          { key: 'users', label: 'Pengguna & Peran' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as AdminTab)}
            className={`min-h-[40px] rounded-lg px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                : 'text-[#52665A] dark:text-[#9EB3A6]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {overviewLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : overview ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card className="p-5">
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Pengguna Terdaftar
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                  {overview.totalUsers}
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  {overview.totalAdmins} Administrator
                </p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Spesies Ensiklopedia
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1B4332] dark:text-[#52B788]">
                  {overview.activeSpecies}/{overview.totalSpecies}
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Aktif / Total spesies
                </p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Aturan Cuaca Cerdas
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                  {overview.activeWeatherRules}/{overview.totalWeatherRules}
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  {overview.totalCareTemplates} template rawatan
                </p>
              </Card>
              <Card className="p-5">
                <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  Data Operasional
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#B58328] dark:text-[#D4A64A]">
                  {overview.totalBirds} burung
                </p>
                <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                  {overview.totalCompetitions} lomba · {overview.totalAiConsultations} konsultasi AI
                </p>
              </Card>
            </div>
          ) : null}
        </div>
      )}

      {/* Tab 2: Species CMS */}
      {activeTab === 'species' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Manajemen Ensiklopedia Spesies ({speciesList.length})
            </h3>
            <Button size="sm" onClick={openNewSpeciesModal}>
              <Plus className="h-4 w-4" />
              <span>Tambah Spesies</span>
            </Button>
          </div>

          {speciesLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {speciesList.map((sp) => (
                <Card key={sp.id} className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A] dark:text-[#9EB3A6]">
                      {sp.category} · {sp.difficultyLevel} ·{' '}
                      <span
                        className={
                          sp.isActive
                            ? 'text-[#1B4332] dark:text-[#52B788]'
                            : 'text-[#B91C1C]'
                        }
                      >
                        {sp.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </p>
                    <h4 className="mt-1 font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                      {sp.commonName}{' '}
                      <span className="font-normal italic text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        ({sp.scientificName})
                      </span>
                    </h4>
                    <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      Jemur <span className="font-mono">{sp.recommendedSunMinutes}</span> mnt ·
                      Mandi: {sp.recommendedBathFrequency}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditSpeciesModal(sp)}
                    >
                      Ubah
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleSpeciesActiveMutation.mutate(sp)}
                    >
                      {sp.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Weather Rules CMS */}
      {activeTab === 'weather' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Aturan Evaluasi Cuaca ({weatherRules.length})
            </h3>
            <Button size="sm" onClick={openNewRuleModal}>
              <Plus className="h-4 w-4" />
              <span>Tambah Aturan</span>
            </Button>
          </div>

          {rulesLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <div className="space-y-3">
              {weatherRules.map((rule) => (
                <Card key={rule.id} className="p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A] dark:text-[#9EB3A6]">
                      Prioritas <span className="font-mono">{rule.priority}</span> ·{' '}
                      {rule.category} · {rule.severity} ·{' '}
                      <span
                        className={
                          rule.isActive
                            ? 'text-[#1B4332] dark:text-[#52B788]'
                            : 'text-[#B91C1C]'
                        }
                      >
                        {rule.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </p>
                    <h4 className="mt-1 font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                      {rule.title}
                    </h4>
                    <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      {rule.recommendationText}
                    </p>
                    <p className="mt-1 text-xs text-[#1B4332] dark:text-[#52B788]">
                      Jemur: {rule.sunbathingAction} · Mandi: {rule.bathingAction} · Kerodong:{' '}
                      {rule.kerodongAction}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditRuleModal(rule)}
                    >
                      Ubah
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleRuleActiveMutation.mutate(rule)}
                    >
                      {rule.isActive ? 'Matikan' : 'Aktifkan'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteRuleMutation.mutate(rule.id)}
                      aria-label="Hapus aturan cuaca"
                    >
                      <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Audio Masteran */}
      {activeTab === 'audio' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Manajemen Audio Masteran ({masteringTracks.length})
              </h3>
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Unggah dan kelola materi suara tambahan untuk pustaka Mastering Studio.
              </p>
            </div>
            <Button size="sm" onClick={() => setAudioUploadOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Unggah Audio Masteran</span>
            </Button>
          </div>

          {tracksLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : masteringTracks.length === 0 ? (
            <Card className="p-8 text-center">
              <AudioLines className="mx-auto h-9 w-9 text-[#52665A] dark:text-[#9EB3A6]" />
              <p className="mt-3 text-sm font-medium text-[#14241B] dark:text-[#F2F5F0]">
                Belum ada materi audio masteran tersedia.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {masteringTracks.map((track) => (
                <Card key={track.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A] dark:text-[#9EB3A6]">
                      {track.isSystemDefault ? 'Bawaan Sistem' : 'Audio Tambahan'} · {track.category} · Fase {track.recommendedPhase}
                    </p>
                    <h4 className="mt-1 truncate font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                      {track.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                      {track.sourceBirdName} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatAudioSeconds(track.durationSeconds)}
                      </span>
                      {track.fileSizeBytes ? (
                        <>
                          {' · '}
                          <span className="font-mono tabular-nums">
                            {formatFileSize(track.fileSizeBytes)}
                          </span>
                        </>
                      ) : null}
                    </p>
                    {track.notes && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        {track.notes}
                      </p>
                    )}
                  </div>

                  {!track.isSystemDefault && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={deleteTrackMutation.isPending}
                      onClick={() => deleteTrackMutation.mutate(track.id)}
                      aria-label={`Hapus audio ${track.title}`}
                      className="shrink-0"
                    >
                      <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          )}

          <TrackUploadDialog
            open={audioUploadOpen}
            onClose={() => setAudioUploadOpen(false)}
          />
        </div>
      )}

      {/* Tab 5: Users & Roles */}
      {activeTab === 'users' && (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#1B4332] dark:text-[#52B788]" />
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Daftar Pengguna &amp; Peran ({usersList.length})
            </h3>
          </div>

          {usersLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <div className="divide-y divide-[#DDE5DC] dark:divide-[#243B2F]">
              {usersList.map((u) => {
                const isSelf = u.uid === profile?.uid;
                return (
                  <div
                    key={u.uid}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                        {u.displayName || u.email}{' '}
                        {isSelf && (
                          <span className="text-xs font-normal text-[#1B4332] dark:text-[#52B788]">
                            (Anda)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                        {u.email} · {u.city} ·{' '}
                        <span className="font-mono tabular-nums">{u.birdCount}</span> burung
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Select
                        aria-label={`Peran untuk ${u.email}`}
                        value={u.role}
                        disabled={isSelf || updateUserRoleMutation.isPending}
                        onChange={(e) =>
                          updateUserRoleMutation.mutate({
                            uid: u.uid,
                            role: e.target.value as 'user' | 'admin',
                          })
                        }
                        className="w-36"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </Select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Species Modal */}
      <Dialog
        open={speciesDialogOpen}
        onClose={() => setSpeciesDialogOpen(false)}
        title={editingSpecies ? `Ubah Spesies: ${editingSpecies.commonName}` : 'Tambah Spesies Baru'}
        maxWidthClass="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSpeciesMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Slug Unik</label>
              <Input
                required
                placeholder="murai-batu"
                value={spForm.slug}
                onChange={(e) => setSpForm({ ...spForm, slug: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Nama Umum</label>
              <Input
                required
                placeholder="Murai Batu"
                value={spForm.commonName}
                onChange={(e) => setSpForm({ ...spForm, commonName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Nama Ilmiah</label>
              <Input
                required
                placeholder="Copsychus malabaricus"
                value={spForm.scientificName}
                onChange={(e) => setSpForm({ ...spForm, scientificName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Kategori</label>
              <Select
                value={spForm.category}
                onChange={(e) => setSpForm({ ...spForm, category: e.target.value })}
              >
                <option value="Kicau Petarung">Kicau Petarung</option>
                <option value="Kicau Ocehan">Kicau Ocehan</option>
                <option value="Paruh Bengkok">Paruh Bengkok</option>
                <option value="Perkutut & Anggungan">Perkutut &amp; Anggungan</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Tingkat Kesulitan</label>
              <Select
                value={spForm.difficultyLevel}
                onChange={(e) =>
                  setSpForm({
                    ...spForm,
                    difficultyLevel: e.target.value as 'Pemula' | 'Menengah' | 'Mahir',
                  })
                }
              >
                <option value="Pemula">Pemula</option>
                <option value="Menengah">Menengah</option>
                <option value="Mahir">Mahir</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Target Jemur (Menit)</label>
              <Input
                type="number"
                min={0}
                max={180}
                value={spForm.recommendedSunMinutes}
                onChange={(e) =>
                  setSpForm({
                    ...spForm,
                    recommendedSunMinutes: Number(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Frekuensi Mandi</label>
              <Input
                required
                value={spForm.recommendedBathFrequency}
                onChange={(e) =>
                  setSpForm({ ...spForm, recommendedBathFrequency: e.target.value })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Alias (Pisah Koma)</label>
              <Input
                placeholder="Murai Medan, Kucica Hutan"
                value={spForm.aliasesText}
                onChange={(e) => setSpForm({ ...spForm, aliasesText: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Karakteristik</label>
              <Textarea
                required
                value={spForm.characteristics}
                onChange={(e) => setSpForm({ ...spForm, characteristics: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Panduan Rawatan</label>
              <Textarea
                required
                value={spForm.careGuide}
                onChange={(e) => setSpForm({ ...spForm, careGuide: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Panduan Pakan</label>
              <Textarea
                required
                value={spForm.feedingGuide}
                onChange={(e) => setSpForm({ ...spForm, feedingGuide: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Panduan Kesehatan</label>
              <Textarea
                required
                value={spForm.healthGuide}
                onChange={(e) => setSpForm({ ...spForm, healthGuide: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSpeciesDialogOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saveSpeciesMutation.isPending}>
              <Feather className="h-4 w-4" />
              <span>{saveSpeciesMutation.isPending ? 'Menyimpan...' : 'Simpan Spesies'}</span>
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Weather Rule Modal */}
      <Dialog
        open={ruleDialogOpen}
        onClose={() => setRuleDialogOpen(false)}
        title={editingRule ? `Ubah Aturan: ${editingRule.title}` : 'Tambah Aturan Cuaca'}
        maxWidthClass="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveRuleMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Slug Aturan</label>
              <Input
                required
                placeholder="panas-ekstrem-siang"
                value={ruleForm.slug}
                onChange={(e) => setRuleForm({ ...ruleForm, slug: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Judul Aturan</label>
              <Input
                required
                placeholder="Panas Ekstrem Siang Hari"
                value={ruleForm.title}
                onChange={(e) => setRuleForm({ ...ruleForm, title: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Kategori</label>
              <Input
                required
                value={ruleForm.category}
                onChange={(e) => setRuleForm({ ...ruleForm, category: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Keparahan</label>
                <Select
                  value={ruleForm.severity}
                  onChange={(e) =>
                    setRuleForm({
                      ...ruleForm,
                      severity: e.target.value as 'optimal' | 'caution' | 'warning',
                    })
                  }
                >
                  <option value="optimal">optimal</option>
                  <option value="caution">caution</option>
                  <option value="warning">warning</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Prioritas (1-100)</label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={ruleForm.priority}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, priority: Number(e.target.value) || 50 })
                  }
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Suhu Min (°C)</label>
              <Input
                type="number"
                step="0.5"
                placeholder="Opsional"
                value={ruleForm.minTempC}
                onChange={(e) => setRuleForm({ ...ruleForm, minTempC: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Peluang Hujan Min (%)</label>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="Opsional"
                value={ruleForm.minPrecipitationProb}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, minPrecipitationProb: e.target.value })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Aksi Jemur</label>
              <Input
                required
                value={ruleForm.sunbathingAction}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, sunbathingAction: e.target.value })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Aksi Kerodong</label>
              <Input
                required
                value={ruleForm.kerodongAction}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, kerodongAction: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Deskripsi Kondisi</label>
            <Textarea
              required
              value={ruleForm.description}
              onChange={(e) => setRuleForm({ ...ruleForm, description: e.target.value })}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Teks Rekomendasi</label>
            <Textarea
              required
              value={ruleForm.recommendationText}
              onChange={(e) =>
                setRuleForm({ ...ruleForm, recommendationText: e.target.value })
              }
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
            <Button type="button" variant="outline" onClick={() => setRuleDialogOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saveRuleMutation.isPending}>
              <CloudLightning className="h-4 w-4" />
              <span>{saveRuleMutation.isPending ? 'Menyimpan...' : 'Simpan Aturan'}</span>
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
