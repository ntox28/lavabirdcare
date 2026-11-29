import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  LogIn,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import {
  clearReadAppNotifications,
  deleteAppNotification,
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  updateNotificationPreferences,
} from '../services/api';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Skeleton } from '../components/ui/dialog';
import { Input } from '../components/ui/fields';

const FILTER_TABS = ['Semua', 'Belum Dibaca', 'Rawatan', 'Lomba', 'Kesehatan', 'Cuaca'] as const;

export const NotificationsPage: React.FC = () => {
  const { firebaseUser, isAuthReady, isSigningIn, signInWithGoogle } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<(typeof FILTER_TABS)[number]>('Semua');

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => fetchNotifications(false),
    enabled: Boolean(firebaseUser),
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const markAllReadMutation = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: (res) => {
      toast.success(`${res.updatedCount} notifikasi ditandai terbaca.`);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const clearReadMutation = useMutation({
    mutationFn: clearReadAppNotifications,
    onSuccess: (res) => {
      toast.success(`${res.deletedCount} notifikasi terbaca dibersihkan.`);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAppNotification,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updatePrefsMutation = useMutation({
    mutationFn: updateNotificationPreferences,
    onSuccess: () => {
      toast.success('Preferensi notifikasi disimpan.');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!isAuthReady || isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <Bell className="mx-auto h-10 w-10 text-[#1B4332] dark:text-[#52B788]" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#14241B] dark:text-[#F2F5F0]">
          Pusat Notifikasi &amp; Pengingat
        </h2>
        <p className="mt-2 text-sm text-[#52665A] dark:text-[#9EB3A6]">
          Masuk untuk menerima pengingat jadwal rawatan, persiapan lomba H-3 hingga Hari-H,
          peringatan kesehatan, dan alert cuaca harian.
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

  const items = data?.items ?? [];
  const prefs = data?.preferences;
  const unreadCount = data?.unreadCount ?? 0;

  const filteredItems = items.filter((item) => {
    if (filter === 'Semua') return true;
    if (filter === 'Belum Dibaca') return !item.isRead;
    return item.category === filter;
  });

  const handleToggleBrowserPush = async (checked: boolean) => {
    if (checked && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          toast.error('Izin notifikasi browser ditolak oleh perangkat Anda.');
          return;
        }
      } else if (Notification.permission === 'denied') {
        toast.error(
          'Izin notifikasi browser diblokir. Aktifkan lewat pengaturan situs di browser.'
        );
        return;
      }
    }
    updatePrefsMutation.mutate({ browserPushEnabled: checked });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B58328] dark:text-[#D4A64A]">
            Notifications &amp; Smart Reminders
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#14241B] dark:text-[#F2F5F0]">
            Pusat Notifikasi
            {unreadCount > 0 && (
              <span className="ml-2 font-mono text-base font-semibold tabular-nums text-[#B58328] dark:text-[#D4A64A]">
                ({unreadCount} belum dibaca)
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            Pengingat otomatis dari rawatan harian, agenda lomba, kesehatan, dan cuaca kota Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Sinkronkan</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={unreadCount === 0 || markAllReadMutation.isPending}
            onClick={() => markAllReadMutation.mutate()}
          >
            <CheckCheck className="h-4 w-4" />
            <span>Tandai Semua Terbaca</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={
              items.every((i) => !i.isRead) || clearReadMutation.isPending
            }
            onClick={() => clearReadMutation.mutate()}
          >
            <Trash2 className="h-4 w-4" />
            <span>Bersihkan Terbaca</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Feed Column */}
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap gap-1 rounded-xl bg-[#F1F5F0] p-1.5 dark:bg-[#1A2D23]">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-white text-[#14241B] shadow-xs dark:bg-[#13211A] dark:text-[#F2F5F0]'
                    : 'text-[#52665A] dark:text-[#9EB3A6]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <Card className="p-8 text-center">
              <BellOff className="mx-auto h-9 w-9 text-[#52665A] dark:text-[#9EB3A6]" />
              <h3 className="mt-3 font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Tidak Ada Notifikasi di Filter Ini
              </h3>
              <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Semua pengingat rawatan, lomba, kesehatan, dan cuaca dalam keadaan terkendali.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((notif) => {
                const severityClass =
                  notif.severity === 'urgent'
                    ? 'text-[#B91C1C] dark:text-[#F87171]'
                    : notif.severity === 'warning'
                      ? 'text-[#B58328] dark:text-[#D4A64A]'
                      : 'text-[#1B4332] dark:text-[#52B788]';

                return (
                  <Card
                    key={notif.id}
                    className={`p-5 transition-colors ${
                      !notif.isRead
                        ? 'border-[#1B4332]/40 bg-[#FAF9F5] dark:border-[#52B788]/40 dark:bg-[#16281F]'
                        : 'opacity-85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                          <span className={severityClass}>{notif.category}</span>
                          {!notif.isRead && (
                            <span className="text-[#1B4332] dark:text-[#52B788]">
                              · Baru
                            </span>
                          )}
                          <span className="font-mono font-normal text-[#52665A] dark:text-[#9EB3A6]">
                            · {new Date(notif.createdAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>

                        <h4 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                          {notif.title}
                        </h4>
                        <p className="text-sm leading-relaxed text-[#52665A] dark:text-[#9EB3A6]">
                          {notif.message}
                        </p>

                        {notif.actionUrl && (
                          <div className="pt-1">
                            <Link
                              to={notif.actionUrl}
                              onClick={() => {
                                if (!notif.isRead) {
                                  markReadMutation.mutate(notif.id);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] hover:underline dark:text-[#52B788]"
                            >
                              <span>Buka Modul Terkait</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!notif.isRead && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => markReadMutation.mutate(notif.id)}
                            aria-label="Tandai terbaca"
                          >
                            <Check className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteMutation.mutate(notif.id)}
                          aria-label="Hapus notifikasi"
                        >
                          <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Preferences Column */}
        <div className="lg:col-span-4">
          <Card className="p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Preferensi Pengingat
              </h3>
              <p className="mt-1 text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Atur kategori pengingat otomatis dan jam tenang aplikasi.
              </p>
            </div>

            {prefs && (
              <div className="space-y-3 border-t border-[#DDE5DC] pt-4 dark:border-[#243B2F]">
                <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
                  <span className="text-sm text-[#14241B] dark:text-[#F2F5F0]">
                    Pengingat Rawatan Harian
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs.enableCareReminders}
                    onChange={(e) =>
                      updatePrefsMutation.mutate({
                        enableCareReminders: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#1B4332]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
                  <span className="text-sm text-[#14241B] dark:text-[#F2F5F0]">
                    Pengingat Lomba (H-3 s.d. Hari-H)
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs.enableCompetitionReminders}
                    onChange={(e) =>
                      updatePrefsMutation.mutate({
                        enableCompetitionReminders: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#1B4332]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
                  <span className="text-sm text-[#14241B] dark:text-[#F2F5F0]">
                    Peringatan Kesehatan &amp; Mabung
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs.enableHealthAlerts}
                    onChange={(e) =>
                      updatePrefsMutation.mutate({
                        enableHealthAlerts: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#1B4332]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
                  <span className="text-sm text-[#14241B] dark:text-[#F2F5F0]">
                    Peringatan Cuaca &amp; Jemur
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs.enableWeatherAlerts}
                    onChange={(e) =>
                      updatePrefsMutation.mutate({
                        enableWeatherAlerts: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#1B4332]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
                  <div>
                    <span className="block text-sm text-[#14241B] dark:text-[#F2F5F0]">
                      Notifikasi Browser
                    </span>
                    <span className="block text-[11px] text-[#52665A] dark:text-[#9EB3A6]">
                      Opsional saat aplikasi aktif di browser
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.browserPushEnabled}
                    onChange={(e) => handleToggleBrowserPush(e.target.checked)}
                    className="h-4 w-4 accent-[#1B4332]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3 border-t border-[#DDE5DC] pt-3 dark:border-[#243B2F]">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                      Mulai Jam Tenang
                    </label>
                    <Input
                      type="time"
                      value={prefs.quietHoursStart}
                      onChange={(e) =>
                        updatePrefsMutation.mutate({
                          quietHoursStart: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#52665A] dark:text-[#9EB3A6]">
                      Selesai Jam Tenang
                    </label>
                    <Input
                      type="time"
                      value={prefs.quietHoursEnd}
                      onChange={(e) =>
                        updatePrefsMutation.mutate({
                          quietHoursEnd: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
