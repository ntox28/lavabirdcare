import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AudioLines,
  Bell,
  Bird,
  BookOpen,
  Bot,
  CalendarCheck2,
  CloudSun,
  Feather,
  HeartPulse,
  Home,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { fetchNotifications } from '../services/api';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';
import { Button } from './ui/button';
import { cn } from '../lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Beranda', mobileLabel: 'Beranda', icon: Home, showOnMobileBottom: true },
  { to: '/burung-saya', label: 'Burung Saya', mobileLabel: 'Burung', icon: Bird, showOnMobileBottom: true },
  { to: '/perawatan', label: 'Rawatan Harian', mobileLabel: 'Rawatan', icon: CalendarCheck2, showOnMobileBottom: true },
  { to: '/lomba', label: 'Lomba & Gantangan', mobileLabel: 'Lomba', icon: Trophy, showOnMobileBottom: true },
  { to: '/mastering', label: 'Mastering Studio', mobileLabel: 'Master', icon: AudioLines, showOnMobileBottom: true },
  { to: '/asisten-ai', label: 'Asisten AI', mobileLabel: 'AI', icon: Bot, showOnMobileBottom: true },
  { to: '/kesehatan', label: 'Kesehatan', mobileLabel: 'Sehat', icon: HeartPulse, showOnMobileBottom: false },
  { to: '/cuaca', label: 'Cuaca', mobileLabel: 'Cuaca', icon: CloudSun, showOnMobileBottom: false },
  { to: '/notifikasi', label: 'Notifikasi', mobileLabel: 'Info', icon: Bell, showOnMobileBottom: false },
  { to: '/spesies', label: 'Spesies Burung', mobileLabel: 'Spesies', icon: BookOpen, showOnMobileBottom: false },
  { to: '/pengaturan', label: 'Pengaturan', mobileLabel: 'Akun', icon: Settings, showOnMobileBottom: false },
];

function getPageTitle(pathname: string) {
  if (pathname === '/') return 'Beranda';
  if (pathname.startsWith('/burung-saya/')) return 'Profil Burung';
  if (pathname.startsWith('/burung-saya')) return 'Burung Saya';
  if (pathname.startsWith('/perawatan')) return 'Rawatan Harian';
  if (pathname.startsWith('/lomba')) return 'Lomba & Gantangan';
  if (pathname.startsWith('/mastering')) return 'Mastering Studio';
  if (pathname.startsWith('/kesehatan')) return 'Pemantauan Kesehatan';
  if (pathname.startsWith('/cuaca')) return 'Weather Intelligence';
  if (pathname.startsWith('/asisten-ai')) return 'Asisten AI BirdCare';
  if (pathname.startsWith('/notifikasi')) return 'Pusat Notifikasi';
  if (pathname.startsWith('/admin')) return 'Panel Admin Konten';
  if (pathname.startsWith('/spesies/')) return 'Panduan Spesies';
  if (pathname.startsWith('/spesies')) return 'Ensiklopedia Spesies';
  if (pathname.startsWith('/pengaturan')) return 'Pengaturan Akun';
  return 'LaVa BirdCare';
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const { firebaseUser, profile, isSigningIn, signInWithGoogle, signOut } = useAuth();
  const pageTitle = getPageTitle(location.pathname);

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => fetchNotifications(false),
    enabled: Boolean(firebaseUser),
    staleTime: 1000 * 60 * 3,
  });

  const unreadCount = firebaseUser ? (notifData?.unreadCount ?? 0) : 0;

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#14241B] dark:bg-[#0C1611] dark:text-[#F2F5F0]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-[#DDE5DC] md:bg-white dark:md:border-[#243B2F] dark:md:bg-[#13211A]">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-[#DDE5DC] px-6 dark:border-[#243B2F]">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1B4332] text-[#E6B85C]">
            <Feather className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 text-[#14241B] dark:text-[#F2F5F0]">
            LaVa BirdCare
          </span>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[42px] items-center justify-between gap-3 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap',
                    isActive
                      ? 'bg-[#1B4332] text-[#FAF9F5] dark:bg-[#3B825E] dark:text-[#0C1611]'
                      : 'text-[#52665A] hover:bg-[#F1F5F0] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:bg-[#1A2D23] dark:hover:text-[#F2F5F0]'
                  )
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.to === '/notifikasi' && unreadCount > 0 && (
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#B58328] dark:text-[#D4A64A]">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}

          {profile?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                cn(
                  'flex min-h-[42px] items-center gap-3 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-[#1B4332] text-[#FAF9F5] dark:bg-[#3B825E] dark:text-[#0C1611]'
                    : 'text-[#B58328] hover:bg-[#F1F5F0] dark:text-[#D4A64A] dark:hover:bg-[#1A2D23]'
                )
              }
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Panel Admin</span>
            </NavLink>
          )}
        </nav>

        <div className="shrink-0 border-t border-[#DDE5DC] p-4 dark:border-[#243B2F]">
          {firebaseUser ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {profile?.avatarUrl || firebaseUser.photoURL ? (
                  <img
                    src={profile?.avatarUrl || firebaseUser.photoURL || ''}
                    alt={profile?.displayName || 'Profil Pengguna'}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-full object-cover border border-[#DDE5DC] dark:border-[#243B2F]"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F5F0] text-sm font-semibold text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]">
                    {(profile?.displayName || firebaseUser.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                    {profile?.displayName || firebaseUser.displayName || 'Kicau Mania'}
                  </p>
                  <p className="truncate text-xs text-[#52665A] dark:text-[#9EB3A6]">
                    {profile?.city || 'Jakarta'}
                    {profile?.role === 'admin' ? ' · Admin' : ''}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={signOut}
                className="w-full justify-center"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar</span>
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              onClick={() => signInWithGoogle()}
              disabled={isSigningIn}
              className="w-full justify-center"
            >
              <LogIn className="h-4 w-4" />
              <span>{isSigningIn ? 'Memproses...' : 'Masuk dengan Google'}</span>
            </Button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="md:pl-64 flex min-h-screen flex-col">
        {/* Top Bar (Desktop & Mobile) */}
        <header className="sticky top-0 z-20 flex h-14 md:h-16 items-center justify-between gap-3 border-b border-[#DDE5DC] bg-white/90 px-4 md:px-8 backdrop-blur-md dark:border-[#243B2F] dark:bg-[#13211A]/90">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B4332] text-[#E6B85C] md:hidden shrink-0">
              <Feather className="h-4 w-4" />
            </div>
            <h1 className="truncate font-display text-base md:text-lg font-semibold text-[#14241B] dark:text-[#F2F5F0]">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton />
            <NavLink
              to="/notifikasi"
              aria-label="Pusat Notifikasi"
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg transition-colors',
                  isActive
                    ? 'bg-[#F1F5F0] text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]'
                    : 'text-[#52665A] hover:bg-[#F1F5F0] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:bg-[#1A2D23] dark:hover:text-[#F2F5F0]'
                )
              }
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B58328] px-1 font-mono text-[10px] font-bold tabular-nums text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>
            <NavLink
              to="/cuaca"
              aria-label="Weather Intelligence"
              className={({ isActive }) =>
                cn(
                  'flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg transition-colors md:hidden',
                  isActive
                    ? 'bg-[#F1F5F0] text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]'
                    : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
                )
              }
            >
              <CloudSun className="h-5 w-5" />
            </NavLink>
            <NavLink
              to="/pengaturan"
              aria-label="Pengaturan Akun"
              className={({ isActive }) =>
                cn(
                  'flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg transition-colors md:hidden',
                  isActive
                    ? 'bg-[#F1F5F0] text-[#1B4332] dark:bg-[#1A2D23] dark:text-[#52B788]'
                    : 'text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6] dark:hover:text-[#F2F5F0]'
                )
              }
            >
              <Settings className="h-5 w-5" />
            </NavLink>
            {!firebaseUser && (
              <Button
                type="button"
                size="sm"
                onClick={() => signInWithGoogle()}
                disabled={isSigningIn}
                className="md:hidden"
              >
                <LogIn className="h-4 w-4" />
                <span>Masuk</span>
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-12">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi seluler"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-6 items-center border-t border-[#DDE5DC] bg-white/95 backdrop-blur-md md:hidden dark:border-[#243B2F] dark:bg-[#13211A]/95"
      >
        {NAV_ITEMS.filter((item) => item.showOnMobileBottom).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[44px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors',
                  isActive
                    ? 'text-[#1B4332] dark:text-[#52B788]'
                    : 'text-[#52665A] dark:text-[#9EB3A6]'
                )
              }
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full">{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
};
