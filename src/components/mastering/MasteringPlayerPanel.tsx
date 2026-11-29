import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HardDriveDownload,
  Pause,
  Play,
  Repeat,
  Save,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  BirdMasteringResponse,
  MasteringLoopMode,
  MasteringPlaylist,
  MasteringTrack,
  UserBird,
} from '../../types/birdcare';
import {
  createMasteringSession,
  fetchMasteringAudioBlobUrl,
  getLocalYmd,
} from '../../services/api';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Select, Textarea } from '../ui/fields';
import {
  BIRD_MASTERING_RESPONSES,
  MASTERING_LOOP_MODES,
  TIMER_PRESETS,
  formatAudioSeconds,
} from './masteringConstants';

export interface ActivePlaybackQueue {
  playlistId: number | null;
  name: string;
  birdId: number | null;
  tracks: Array<{
    track: MasteringTrack;
    repeatCount: number;
  }>;
  volumePercent: number;
  timerMinutes: number;
  gapSeconds: number;
  loopMode: MasteringLoopMode;
}

interface MasteringPlayerPanelProps {
  queue: ActivePlaybackQueue | null;
  birds: UserBird[];
  isAuthenticated: boolean;
  defaultBirdId?: number | null;
  onSessionSaved?: () => void;
}

export const MasteringPlayerPanel: React.FC<MasteringPlayerPanelProps> = ({
  queue,
  birds,
  isAuthenticated,
  defaultBirdId,
  onSessionSaved,
}) => {
  const queryClient = useQueryClient();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);

  // Expanded playback sequence accounting for repeatCount
  const expandedTracks = useMemo(() => {
    if (!queue) return [];
    const list: MasteringTrack[] = [];
    for (const item of queue.tracks) {
      const count = Math.max(1, item.repeatCount || 1);
      for (let i = 0; i < count; i++) {
        list.push(item.track);
      }
    }
    return list;
  }, [queue]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isFromOfflineCache, setIsFromOfflineCache] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [volumePercent, setVolumePercent] = useState(45);
  const [isMuted, setIsMuted] = useState(false);
  const [gapSeconds, setGapSeconds] = useState(5);
  const [gapCountdown, setGapCountdown] = useState<number | null>(null);
  const [loopMode, setLoopMode] = useState<MasteringLoopMode>('repeat_all');

  const [plannedMinutes, setPlannedMinutes] = useState(30);
  const [remainingSeconds, setRemainingSeconds] = useState(30 * 60);
  const [elapsedSessionSeconds, setElapsedSessionSeconds] = useState(0);
  const [timerActive, setTimerActive] = useState(false);

  const [showLogPanel, setShowLogPanel] = useState(false);
  const [sessionBirdId, setSessionBirdId] = useState<string>(
    defaultBirdId ? String(defaultBirdId) : ''
  );
  const [birdResponse, setBirdResponse] =
    useState<BirdMasteringResponse>('Tenang Menyimak');
  const [sessionNotes, setSessionNotes] = useState('');

  const currentTrack = expandedTracks[currentIndex] ?? null;

  // Sync queue changes
  useEffect(() => {
    if (!queue) return;
    setCurrentIndex(0);
    setVolumePercent(queue.volumePercent);
    setGapSeconds(queue.gapSeconds);
    setLoopMode(queue.loopMode);
    setPlannedMinutes(queue.timerMinutes);
    setRemainingSeconds(queue.timerMinutes * 60);
    setElapsedSessionSeconds(0);
    setGapCountdown(null);
    setSessionBirdId(
      queue.birdId
        ? String(queue.birdId)
        : defaultBirdId
          ? String(defaultBirdId)
          : ''
    );
    setIsPlaying(true);
    setTimerActive(true);
  }, [queue, defaultBirdId]);

  // Apply volume to HTMLAudioElement
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : Math.min(1, Math.max(0, volumePercent / 100));
    }
  }, [volumePercent, isMuted]);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
        currentObjectUrlRef.current = null;
      }
    };
  }, []);

  // Load audio source when currentTrack changes
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || !currentTrack) {
      setDuration(0);
      setCurrentTime(0);
      return;
    }

    let cancelled = false;
    setIsLoadingAudio(true);
    setCurrentTime(0);
    setDuration(currentTrack.durationSeconds || 0);

    fetchMasteringAudioBlobUrl(currentTrack)
      .then(({ objectUrl, fromOfflineCache }) => {
        if (cancelled) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
        }
        currentObjectUrlRef.current = objectUrl;
        setIsFromOfflineCache(fromOfflineCache);
        audioEl.src = objectUrl;
        audioEl.volume = isMuted ? 0 : Math.min(1, Math.max(0, volumePercent / 100));
        if (isPlaying && gapCountdown === null) {
          audioEl.play().catch(() => {
            setIsPlaying(false);
          });
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          toast.error(err.message || 'Gagal memuat audio pemasteran.');
          setIsPlaying(false);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAudio(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id, currentIndex]);

  // Handle play/pause state synchronization
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || !currentTrack) return;
    if (isPlaying && gapCountdown === null && audioEl.src) {
      audioEl.play().catch(() => {
        // Ignore autoplay promise cancellation when switching rapidly
      });
    } else if (!isPlaying || gapCountdown !== null) {
      audioEl.pause();
    }
  }, [isPlaying, gapCountdown, currentTrack]);

  const handleSessionCompleted = useCallback(() => {
    setIsPlaying(false);
    setTimerActive(false);
    setGapCountdown(null);
    if (audioRef.current) {
      audioRef.current.pause();
    }
    toast.success('Timer sesi pemasteran selesai. Catat respons burung Anda.');
    if (isAuthenticated) {
      setShowLogPanel(true);
    }
  }, [isAuthenticated]);

  // Session countdown timer tick
  useEffect(() => {
    if (!timerActive || !isPlaying) return;
    const interval = window.setInterval(() => {
      setElapsedSessionSeconds((prev) => prev + 1);
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          handleSessionCompleted();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerActive, isPlaying, handleSessionCompleted]);

  // Natural gap pause countdown between tracks
  const advanceAfterTrack = useCallback(() => {
    if (expandedTracks.length === 0) return;

    if (loopMode === 'repeat_one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => setIsPlaying(false));
      }
      return;
    }

    const nextIdx = currentIndex + 1;
    if (nextIdx >= expandedTracks.length) {
      if (loopMode === 'repeat_all') {
        setCurrentIndex(0);
      } else {
        setIsPlaying(false);
        setTimerActive(false);
        if (isAuthenticated && elapsedSessionSeconds >= 5) {
          setShowLogPanel(true);
        }
      }
      return;
    }

    setCurrentIndex(nextIdx);
  }, [
    expandedTracks.length,
    loopMode,
    currentIndex,
    isAuthenticated,
    elapsedSessionSeconds,
  ]);

  useEffect(() => {
    if (gapCountdown === null || !isPlaying) return;
    if (gapCountdown <= 0) {
      setGapCountdown(null);
      advanceAfterTrack();
      return;
    }
    const timer = window.setTimeout(() => {
      setGapCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [gapCountdown, isPlaying, advanceAfterTrack]);

  const handleTrackEnded = () => {
    if (gapSeconds > 0 && (loopMode !== 'once' || currentIndex + 1 < expandedTracks.length)) {
      setGapCountdown(gapSeconds);
    } else {
      advanceAfterTrack();
    }
  };

  const handleTogglePlay = () => {
    if (!currentTrack) return;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (remainingSeconds <= 0) {
        setRemainingSeconds(plannedMinutes * 60);
      }
      setTimerActive(true);
      setIsPlaying(true);
    }
  };

  const handleStopAndLog = () => {
    setIsPlaying(false);
    setTimerActive(false);
    setGapCountdown(null);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (isAuthenticated && elapsedSessionSeconds > 0) {
      setShowLogPanel(true);
    }
  };

  const handlePrevTrack = () => {
    if (expandedTracks.length === 0) return;
    setGapCountdown(null);
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : expandedTracks.length - 1));
  };

  const handleNextTrack = () => {
    if (expandedTracks.length === 0) return;
    setGapCountdown(null);
    setCurrentIndex((prev) => (prev + 1 < expandedTracks.length ? prev + 1 : 0));
  };

  const handleTimerPresetChange = (minutes: number) => {
    setPlannedMinutes(minutes);
    setRemainingSeconds(minutes * 60);
    setElapsedSessionSeconds(0);
  };

  const saveSessionMutation = useMutation({
    mutationFn: () => {
      const uniqueTrackTitles = Array.from(
        new Set(expandedTracks.map((t) => t.title))
      );
      return createMasteringSession({
        birdId: sessionBirdId ? Number(sessionBirdId) : null,
        playlistId: queue?.playlistId ?? null,
        playlistName: queue?.name || currentTrack?.title || 'Sesi Pemasteran Bebas',
        trackTitles: uniqueTrackTitles,
        sessionDate: getLocalYmd(),
        plannedMinutes,
        actualDurationSeconds: Math.max(1, elapsedSessionSeconds),
        volumePercent,
        birdResponse,
        notes: sessionNotes.trim() || null,
      });
    },
    onSuccess: () => {
      toast.success('Riwayat sesi pemasteran berhasil dicatat.');
      setShowLogPanel(false);
      setSessionNotes('');
      setElapsedSessionSeconds(0);
      setRemainingSeconds(plannedMinutes * 60);
      queryClient.invalidateQueries({ queryKey: ['mastering-sessions'] });
      onSessionSaved?.();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Gagal mencatat sesi pemasteran.');
    },
  });

  return (
    <Card className="p-5 sm:p-6">
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={handleTrackEnded}
        preload="auto"
      />

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        {/* Track Info & Queue Header */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52665A] dark:text-[#9EB3A6]">
            <span className="font-semibold uppercase tracking-wide text-[#B58328] dark:text-[#D4A64A]">
              Studio Pemasteran
            </span>
            {queue && (
              <>
                <span>·</span>
                <span className="truncate font-medium text-[#14241B] dark:text-[#F2F5F0]">
                  {queue.name}
                </span>
              </>
            )}
            {currentTrack && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-medium">
                  {isFromOfflineCache ? (
                    <>
                      <HardDriveDownload className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#52B788]" />
                      <span className="text-[#1B4332] dark:text-[#52B788]">Cache Offline</span>
                    </>
                  ) : (
                    <>
                      <Wifi className="h-3.5 w-3.5" />
                      <span>Streaming</span>
                    </>
                  )}
                </span>
              </>
            )}
          </div>

          <h2 className="mt-1.5 truncate font-display text-xl font-bold text-[#14241B] sm:text-2xl dark:text-[#F2F5F0]">
            {currentTrack ? currentTrack.title : 'Pilih Audio atau Playlist untuk Memulai'}
          </h2>
          <p className="mt-0.5 text-sm text-[#52665A] dark:text-[#9EB3A6]">
            {currentTrack
              ? `${currentTrack.sourceBirdName} · ${currentTrack.category} · Fase ${currentTrack.recommendedPhase} (${currentIndex + 1}/${expandedTracks.length})`
              : 'Gunakan pustaka audio di bawah atau jalankan playlist khusus burung Anda.'}
          </p>
        </div>

        {/* Countdown Timer Badge */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-[#DDE5DC] bg-[#FAF9F5] px-4 py-2.5 dark:border-[#243B2F] dark:bg-[#0C1611]">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#52665A] dark:text-[#9EB3A6]">
              <Clock className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#52B788]" />
              <span>Timer Sesi</span>
            </div>
            <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[#14241B] dark:text-[#F2F5F0]">
              {formatAudioSeconds(remainingSeconds)}
            </p>
          </div>
          {isAuthenticated && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowLogPanel((v) => !v)}
              disabled={!currentTrack}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Catat Sesi</span>
            </Button>
          )}
        </div>
      </div>

      {/* Gap Countdown Banner */}
      {gapCountdown !== null && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDE5DC] bg-[#F1F5F0] px-4 py-2.5 text-xs dark:border-[#243B2F] dark:bg-[#1A2D23]">
          <span className="text-[#14241B] dark:text-[#F2F5F0]">
            Jeda alami sebelum materi berikutnya:{' '}
            <strong className="font-mono tabular-nums">{gapCountdown} detik</strong>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setGapCountdown(null);
              advanceAfterTrack();
            }}
          >
            Lewati Jeda
          </Button>
        </div>
      )}

      {/* Seek Bar */}
      <div className="mt-5 space-y-1.5">
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.floor(duration || 1))}
          value={Math.min(Math.floor(currentTime), Math.floor(duration || 1))}
          disabled={!currentTrack || isLoadingAudio}
          aria-label="Posisi putar audio"
          onChange={(e) => {
            const nextSec = Number(e.target.value);
            setCurrentTime(nextSec);
            if (audioRef.current) {
              audioRef.current.currentTime = nextSec;
            }
          }}
          className="h-2 w-full cursor-pointer accent-[#1B4332] dark:accent-[#52B788]"
        />
        <div className="flex items-center justify-between font-mono text-xs tabular-nums text-[#52665A] dark:text-[#9EB3A6]">
          <span>{formatAudioSeconds(currentTime)}</span>
          <span>
            {isLoadingAudio ? 'Memuat audio...' : formatAudioSeconds(duration)}
          </span>
        </div>
      </div>

      {/* Transport & Audio Controls */}
      <div className="mt-5 grid grid-cols-1 gap-5 border-t border-[#DDE5DC] pt-5 lg:grid-cols-12 dark:border-[#243B2F]">
        {/* Play / Pause / Skip */}
        <div className="flex items-center justify-center gap-2 sm:justify-start lg:col-span-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handlePrevTrack}
            disabled={expandedTracks.length === 0}
            aria-label="Trek sebelumnya"
          >
            <SkipBack className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            onClick={handleTogglePlay}
            disabled={!currentTrack || isLoadingAudio}
            className="min-w-[128px]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>Putar</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleNextTrack}
            disabled={expandedTracks.length === 0}
            aria-label="Trek berikutnya"
          >
            <SkipForward className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleStopAndLog}
            disabled={!currentTrack}
            aria-label="Hentikan pemutaran"
            title="Hentikan & catat sesi"
          >
            <Square className="h-4 w-4" />
          </Button>
        </div>

        {/* Volume Slider */}
        <div className="lg:col-span-4">
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              className="inline-flex items-center gap-1.5 font-medium text-[#14241B] dark:text-[#F2F5F0]"
            >
              {isMuted || volumePercent === 0 ? (
                <VolumeX className="h-4 w-4 text-[#B91C1C]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#1B4332] dark:text-[#52B788]" />
              )}
              <span>Volume Pemasteran</span>
            </button>
            <span
              className={`font-mono font-semibold tabular-nums ${
                volumePercent > 70
                  ? 'text-[#B58328] dark:text-[#D4A64A]'
                  : 'text-[#14241B] dark:text-[#F2F5F0]'
              }`}
            >
              {isMuted ? 0 : volumePercent}%
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            value={volumePercent}
            aria-label="Volume pemasteran"
            onChange={(e) => {
              setIsMuted(false);
              setVolumePercent(Number(e.target.value));
            }}
            className="mt-2 h-2 w-full cursor-pointer accent-[#1B4332] dark:accent-[#52B788]"
          />
          {volumePercent > 70 && (
            <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-[#B58328] dark:text-[#D4A64A]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>Volume di atas 70% berisiko memicu stres atau macet bunyi.</span>
            </p>
          )}
        </div>

        {/* Timer Presets, Gap & Loop */}
        <div className="grid grid-cols-3 gap-2 lg:col-span-4">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Durasi Timer
            </label>
            <Select
              value={String(plannedMinutes)}
              onChange={(e) => handleTimerPresetChange(Number(e.target.value))}
              aria-label="Durasi timer pemasteran"
            >
              {TIMER_PRESETS.map((m) => (
                <option key={m} value={m}>
                  {m} mnt
                </option>
              ))}
              {!TIMER_PRESETS.includes(plannedMinutes as (typeof TIMER_PRESETS)[number]) && (
                <option value={plannedMinutes}>{plannedMinutes} mnt</option>
              )}
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#52665A] dark:text-[#9EB3A6]">
              Jeda Antar Trek
            </label>
            <Select
              value={String(gapSeconds)}
              onChange={(e) => setGapSeconds(Number(e.target.value))}
              aria-label="Jeda antar trek"
            >
              <option value={0}>0 dtk</option>
              <option value={3}>3 dtk</option>
              <option value={5}>5 dtk</option>
              <option value={10}>10 dtk</option>
              <option value={15}>15 dtk</option>
              <option value={30}>30 dtk</option>
            </Select>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#52665A] dark:text-[#9EB3A6]">
              <Repeat className="h-3 w-3" />
              <span>Loop</span>
            </label>
            <Select
              value={loopMode}
              onChange={(e) => setLoopMode(e.target.value as MasteringLoopMode)}
              aria-label="Mode pengulangan"
            >
              {MASTERING_LOOP_MODES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* Inline Session Completion Logger */}
      {showLogPanel && isAuthenticated && (
        <div className="mt-5 rounded-xl border border-[#DDE5DC] bg-[#FAF9F5] p-4 dark:border-[#243B2F] dark:bg-[#0C1611]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Simpan Log Sesi Pemasteran
              </h3>
              <p className="text-xs text-[#52665A] dark:text-[#9EB3A6]">
                Durasi terekam:{' '}
                <span className="font-mono tabular-nums font-semibold">
                  {formatAudioSeconds(Math.max(1, elapsedSessionSeconds))}
                </span>{' '}
                · Volume{' '}
                <span className="font-mono tabular-nums font-semibold">
                  {volumePercent}%
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowLogPanel(false)}
              className="text-xs font-medium text-[#52665A] hover:text-[#14241B] dark:text-[#9EB3A6]"
            >
              Tutup
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Burung Target (Opsional)
              </label>
              <Select
                value={sessionBirdId}
                onChange={(e) => setSessionBirdId(e.target.value)}
              >
                <option value="">Umum / Seluruh Ruangan</option>
                {birds.map((bird) => (
                  <option key={bird.id} value={bird.id}>
                    {bird.name} ({bird.species.commonName})
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Respons Burung Saat Dimaster
              </label>
              <Select
                value={birdResponse}
                onChange={(e) =>
                  setBirdResponse(e.target.value as BirdMasteringResponse)
                }
              >
                {BIRD_MASTERING_RESPONSES.map((resp) => (
                  <option key={resp} value={resp}>
                    {resp}
                  </option>
                ))}
              </Select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#14241B] dark:text-[#F2F5F0]">
                Catatan Sesi
              </label>
              <Textarea
                rows={2}
                placeholder="Contoh: Burung anteng menyimak di dalam kerodong tipis sore hari."
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                className="min-h-[68px]"
              />
            </div>
          </div>

          <div className="mt-3 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowLogPanel(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saveSessionMutation.isPending}
              onClick={() => saveSessionMutation.mutate()}
            >
              <Save className="h-4 w-4" />
              <span>
                {saveSessionMutation.isPending ? 'Menyimpan...' : 'Simpan Sesi'}
              </span>
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
};

export function playlistToPlaybackQueue(playlist: MasteringPlaylist): ActivePlaybackQueue {
  return {
    playlistId: playlist.id,
    name: playlist.name,
    birdId: playlist.birdId,
    tracks: playlist.items.map((item) => ({
      track: item.track,
      repeatCount: item.repeatCount,
    })),
    volumePercent: playlist.defaultVolumePercent,
    timerMinutes: playlist.defaultTimerMinutes,
    gapSeconds: playlist.gapSeconds,
    loopMode: (playlist.loopMode as MasteringLoopMode) || 'repeat_all',
  };
}
