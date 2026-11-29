import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Database, LogIn, Moon, Sun, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import { updateMe } from '../services/api';
import { clearOfflineCache } from '../lib/offlineDb';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input, Select } from '../components/ui/fields';

const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Jakarta: { lat: -6.2088, lng: 106.8456 },
  Bandung: { lat: -6.9175, lng: 107.6191 },
  Surabaya: { lat: -7.2575, lng: 112.7521 },
  Yogyakarta: { lat: -7.7956, lng: 110.3695 },
  Semarang: { lat: -6.9932, lng: 110.4203 },
  Medan: { lat: 3.5952, lng: 98.6722 },
  Denpasar: { lat: -8.6705, lng: 115.2126 },
  Solo: { lat: -7.5755, lng: 110.8243 },
};

const settingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Nama tampilan minimal 2 karakter')
    .max(60, 'Maksimal 60 karakter'),
  city: z.string().trim().min(2, 'Pilih atau isi nama kota'),
});

type SettingsValues = z.infer<typeof settingsSchema>;

export const SettingsPage: React.FC = () => {
  const {
    firebaseUser,
    profile,
    isSigningIn,
    signInWithGoogle,
    signOut,
    theme,
    setThemeLocal,
  } = useAuth();
  const queryClient = useQueryClient();
  const [clearingCache, setClearingCache] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      displayName: profile?.displayName || firebaseUser?.displayName || '',
      city: profile?.city || 'Jakarta',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        displayName: profile.displayName || '',
        city: profile.city || 'Jakarta',
      });
    }
  }, [profile, reset]);

  const updateProfileMutation = useMutation({
    mutationFn: updateMe,
    onSuccess: () => {
      toast.success('Pengaturan akun berhasil disimpan.');
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal menyimpan pengaturan.');
    },
  });

  const handleToggleTheme = async (nextTheme: 'light' | 'dark') => {
    setThemeLocal(nextTheme);
    if (firebaseUser) {
      try {
        await updateProfileMutation.mutateAsync({ preferredTheme: nextTheme });
      } catch {
        // local preference already applied
      }
    }
  };

  const handleClearCache = async () => {
    setClearingCache(true);
    try {
      await clearOfflineCache();
      toast.success('Cache offline lokal berhasil dibersihkan.');
    } catch {
      toast.error('Gagal membersihkan cache lokal.');
    } finally {
      setClearingCache(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
          Pengaturan Akun &amp; Aplikasi
        </h2>
        <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Atur profil pribadi, lokasi referensi cuaca, tampilan, serta penyimpanan offline
          aplikasi.
        </p>
      </div>

      {/* Account & Location */}
      <Card className="p-6">
        <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Profil &amp; Lokasi Pengguna
        </h3>

        {!firebaseUser ? (
          <div className="mt-4 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <p className="text-sm text-[#52665A] dark:text-[#9EB3A6]">
              Masuk dengan Google untuk menyinkronkan profil, lokasi kota, dan koleksi burung
              Anda antar perangkat.
            </p>
            <Button onClick={() => signInWithGoogle()} disabled={isSigningIn}>
              <LogIn className="h-4 w-4" />
              <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </Button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit((values) => {
              const coords = CITY_COORDINATES[values.city];
              updateProfileMutation.mutate({
                displayName: values.displayName,
                city: values.city,
                latitude: coords?.lat ?? profile?.latitude ?? -6.2088,
                longitude: coords?.lng ?? profile?.longitude ?? 106.8456,
              });
            })}
            className="mt-4 space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Nama Tampilan
                </label>
                <Input {...register('displayName')} placeholder="Nama Anda" />
                {errors.displayName && (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {errors.displayName.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                  Kota Utama (Referensi Cuaca)
                </label>
                <Select {...register('city')}>
                  {Object.keys(CITY_COORDINATES).map((cityName) => (
                    <option key={cityName} value={cityName}>
                      {cityName}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE5DC] pt-4 text-xs text-[#52665A] dark:border-[#243B2F] dark:text-[#9EB3A6]">
              <span>
                Email: {profile?.email || firebaseUser.email} · Peran:{' '}
                {profile?.role === 'admin' ? 'Administrator' : 'Pengguna'}
              </span>
              <div className="flex items-center gap-3">
                <Button type="button" variant="outline" size="sm" onClick={signOut}>
                  Keluar
                </Button>
                <Button type="submit" size="sm" disabled={updateProfileMutation.isPending}>
                  {updateProfileMutation.isPending ? 'Menyimpan...' : 'Simpan Profil'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Card>

      {/* Appearance */}
      <Card className="p-6">
        <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Tema Tampilan
        </h3>
        <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Pilih mode terang Ivory alami atau mode gelap Forest Slate yang nyaman di malam hari.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            type="button"
            variant={theme === 'light' ? 'default' : 'outline'}
            onClick={() => handleToggleTheme('light')}
          >
            <Sun className="h-4 w-4" />
            <span>Mode Terang (Ivory)</span>
          </Button>
          <Button
            type="button"
            variant={theme === 'dark' ? 'default' : 'outline'}
            onClick={() => handleToggleTheme('dark')}
          >
            <Moon className="h-4 w-4" />
            <span>Mode Gelap (Forest)</span>
          </Button>
        </div>
      </Card>

      {/* PWA & Offline Cache */}
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-[#1B4332] dark:text-[#52B788]" />
          <div className="flex-1">
            <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              Aplikasi &amp; Penyimpanan Offline
            </h3>
            <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
              LaVa BirdCare menyimpan data spesies, prakiraan cuaca, dan materi audio pilihan
              secara lokal di perangkat agar tetap dapat diakses saat sinyal lemah di arena lomba.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <PWAInstallButton variant="full" />
              <Button
                type="button"
                variant="outline"
                onClick={handleClearCache}
                disabled={clearingCache}
              >
                <Trash2 className="h-4 w-4" />
                <span>{clearingCache ? 'Membersihkan...' : 'Bersihkan Cache Lokal'}</span>
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};
