import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Gift,
  LogOut,
  Mic,
  Settings,
  ShieldAlert,
  Tv,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  ActiveCallSession,
  GameType,
  PrivateUserProfile,
  RpsChoice,
  VoiceEffect,
} from './shared/types';
import {
  AD_BONUS_MINUTES,
  REFERRAL_BONUS_MINUTES,
  hobbyChipStyleClass,
  normalizeReferralCode,
} from './shared/rules';
import { api } from './client/api';
import { ProfileAvatar } from './client/avatars';
import { useVoiceCall } from './client/useVoiceCall';
import { IntroLanding } from './components/IntroLanding';
import { AuthScreens } from './components/AuthScreens';
import { VoiceRoom } from './components/VoiceRoom';
import { CallEndedCard, type EndedCallSummary } from './components/CallEndedCard';
import { ProfilePanel } from './components/ProfilePanel';
import { ReportModal } from './components/ReportModal';
import { ReferralModal, WatchAdModal } from './components/BonusModals';

type UnauthView = 'intro' | 'register';
type AppTab = 'lounge' | 'settings' | 'guidelines';
type QueueState = 'idle' | 'waiting' | 'matched';

const DEVICE_KEY_STORAGE = 'bc_device_key_v1';
const PROFILE_CACHE_STORAGE = 'bc_device_profile_v1';

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PrivateUserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [unauthView, setUnauthView] = useState<UnauthView>('intro');
  const [activeTab, setActiveTab] = useState<AppTab>('lounge');

  // Light theme is default; Dark mode is controlled strictly from Settings after login
  const [isDark, setIsDark] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (token && user && isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [token, user, isDark]);

  useEffect(() => {
    let active = true;

    const restoreBrowserProfile = async () => {
      try {
        const deviceKey = window.localStorage.getItem(DEVICE_KEY_STORAGE);
        const cachedJson = window.localStorage.getItem(PROFILE_CACHE_STORAGE);
        if (!deviceKey || !cachedJson) return;

        const cached = JSON.parse(cachedJson) as Partial<PrivateUserProfile>;
        if (
          typeof cached.username !== 'string' ||
          (cached.gender !== 'male' && cached.gender !== 'female') ||
          typeof cached.birthDate !== 'string'
        ) {
          window.localStorage.removeItem(DEVICE_KEY_STORAGE);
          window.localStorage.removeItem(PROFILE_CACHE_STORAGE);
          return;
        }

        const restored = await api.deviceAuth(deviceKey, {
          displayName: cached.displayName || cached.username,
          username: cached.username,
          gender: cached.gender,
          birthDate: cached.birthDate,
          avatarId: cached.avatarId || (cached.gender === 'male' ? 'male-1' : 'female-1'),
          bio: cached.bio || '',
          interests: Array.isArray(cached.interests) ? cached.interests : [],
          acceptedGuidelines: true,
        });

        if (!active) return;
        setToken(restored.token);
        setUser(restored.user);
        setActiveTab('lounge');
        window.localStorage.setItem(PROFILE_CACHE_STORAGE, JSON.stringify(restored.user));
        const savedTheme = window.localStorage.getItem('bc_theme');
        setIsDark(savedTheme === 'dark');
      } catch (restoreError) {
        // Keep the browser copy so a temporary network/server wake-up failure does not erase it.
        console.warn('[auth] Could not restore the saved browser profile:', restoreError);
      } finally {
        if (active) setAuthReady(true);
      }
    };

    void restoreBrowserProfile();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    try {
      if (window.localStorage.getItem(DEVICE_KEY_STORAGE)) {
        window.localStorage.setItem(PROFILE_CACHE_STORAGE, JSON.stringify(user));
      }
    } catch {
      // Browser storage may be disabled or full; the session can still continue.
    }
  }, [user]);

  const [queueState, setQueueState] = useState<QueueState>('idle');
  const [session, setSession] = useState<ActiveCallSession | null>(null);
  const [partnerMuted, setPartnerMuted] = useState(false);
  const [partnerVoiceEffect, setPartnerVoiceEffect] = useState<VoiceEffect>('normal');
  const [endedSummary, setEndedSummary] = useState<EndedCallSummary | null>(null);
  const [referralModalOpen, setReferralModalOpen] = useState(false);
  const [watchAdModalOpen, setWatchAdModalOpen] = useState(false);
  const [capturedRefCode, setCapturedRefCode] = useState<string | null>(() => {
    try {
      const urlRef = new URLSearchParams(window.location.search).get('ref');
      const normalized = normalizeReferralCode(urlRef || '');
      if (normalized) {
        window.localStorage.setItem('bc_ref_code', normalized);
        return normalized;
      }
      return normalizeReferralCode(window.localStorage.getItem('bc_ref_code') || '') || null;
    } catch {
      return null;
    }
  });
  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [reportTarget, setReportTarget] = useState<{
    roomId: string;
    userId: string;
    username: string;
  } | null>(null);
  const [noticeToast, setNoticeToast] = useState<string | null>(null);

  const [presence, setPresence] = useState({
    onlineUsers: 0,
    waitingMales: 0,
    waitingFemales: 0,
    activeCalls: 0,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const sessionRef = useRef<ActiveCallSession | null>(null);
  sessionRef.current = session;

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const sendRtcSignal = useCallback(
    (type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice', payload: unknown) => {
      sendWs({ type, payload });
    },
    [sendWs]
  );

  const {
    muted,
    audioState,
    micLevel,
    voiceEffect,
    monitorVoice,
    remoteAudioRef,
    toggleMute,
    setVoiceEffect,
    setMonitorVoice,
    handleRemoteSignal,
  } = useVoiceCall({
    roomId: session?.roomId ?? null,
    isInitiator: session?.isInitiator ?? false,
    sendSignal: sendRtcSignal,
  });

  const handleToggleMute = useCallback(() => {
    toggleMute();
    sendWs({ type: 'call:mute-state', muted: !muted });
  }, [muted, sendWs, toggleMute]);

  const handleChangeVoiceEffect = useCallback(
    (effect: VoiceEffect) => {
      setVoiceEffect(effect);
      sendWs({ type: 'call:voice-fx', effect });
    },
    [sendWs, setVoiceEffect]
  );

  const handleToggleMonitorVoice = useCallback(() => {
    setMonitorVoice(!monitorVoice);
  }, [monitorVoice, setMonitorVoice]);

  // Authenticated WebSocket lifecycle with instant offline/online & unload handling
  useEffect(() => {
    if (!token || !user) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setPresence({ onlineUsers: 0, waitingMales: 0, waitingFemales: 0, activeCalls: 0 });
      return;
    }

    let closedByEffect = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const clearTimers = () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const disconnectSocket = () => {
      clearTimers();
      if (wsRef.current) {
        try {
          wsRef.current.close(1000, 'offline_or_unload');
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };

    const connect = () => {
      if (closedByEffect || !navigator.onLine) return;
      clearTimers();
      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token }));
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN && navigator.onLine) {
            ws.send(JSON.stringify({ type: 'presence:ping' }));
          }
        }, 12_000);
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = msg.type;
        if (type === 'presence:stats') {
          setPresence({
            onlineUsers: Number(msg.onlineUsers || 0),
            waitingMales: Number(msg.waitingMales || 0),
            waitingFemales: Number(msg.waitingFemales || 0),
            activeCalls: Number(msg.activeCalls || 0),
          });
        } else if (type === 'auth:ok') {
          setPresence((prev) => ({
            onlineUsers: msg.onlineUsers !== undefined ? Number(msg.onlineUsers || 0) : prev.onlineUsers,
            waitingMales: msg.waitingMales !== undefined ? Number(msg.waitingMales || 0) : prev.waitingMales,
            waitingFemales: msg.waitingFemales !== undefined ? Number(msg.waitingFemales || 0) : prev.waitingFemales,
            activeCalls: msg.activeCalls !== undefined ? Number(msg.activeCalls || 0) : prev.activeCalls,
          }));
          if (msg.activeSession) {
            setSession(msg.activeSession as ActiveCallSession);
            setQueueState('matched');
          }
          if (msg.user) {
            setUser(msg.user as PrivateUserProfile);
          }
        } else if (type === 'profile:sync') {
          if (msg.user) {
            setUser(msg.user as PrivateUserProfile);
          }
          if (typeof msg.notice === 'string' && msg.notice) {
            setNoticeToast(msg.notice);
          }
        } else if (type === 'queue:waiting') {
          setQueueState('waiting');
          setEndedSummary(null);
        } else if (type === 'queue:idle') {
          setQueueState('idle');
        } else if (type === 'queue:error') {
          setQueueState('idle');
          if (typeof msg.message === 'string' && msg.message) {
            setNoticeToast(msg.message);
          }
        } else if (type === 'call:matched') {
          const next = msg.session as ActiveCallSession;
          setSession(next);
          setPartnerMuted(false);
          setPartnerVoiceEffect('normal');
          setEndedSummary(null);
          setQueueState('matched');
        } else if (type === 'game:sync') {
          setSession(msg.session as ActiveCallSession);
        } else if (type === 'call:partner-mute') {
          setPartnerMuted(Boolean(msg.muted));
        } else if (type === 'call:partner-voice-fx') {
          setPartnerVoiceEffect((msg.effect as VoiceEffect) || 'normal');
        } else if (type === 'call:ended') {
          const prevSession = sessionRef.current;
          const reason = msg.reason as EndedCallSummary['reason'];
          if (msg.user) {
            setUser(msg.user as PrivateUserProfile);
          }
          setSession(null);
          setPartnerMuted(false);
          setPartnerVoiceEffect('normal');
          setQueueState('idle');
          if (prevSession) {
            const elapsedSec = Math.max(
              0,
              Math.min(
                prevSession.durationSec,
                Math.round((Date.now() - prevSession.startedAt) / 1000)
              )
            );
            setEndedSummary({
              roomId: prevSession.roomId,
              partnerId: prevSession.partner.id,
              partnerName: prevSession.partner.displayName || prevSession.partner.username,
              partnerUsername: prevSession.partner.username,
              partnerAvatarId: prevSession.partner.avatarId,
              partnerGender: prevSession.partner.gender,
              durationSec: reason === 'timeout' ? prevSession.durationSec : elapsedSec,
              reason,
            });
          }
        } else if (
          type === 'rtc:offer' ||
          type === 'rtc:answer' ||
          type === 'rtc:ice'
        ) {
          handleRemoteSignal(type, msg.payload);
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!closedByEffect && navigator.onLine) {
          reconnectTimer = setTimeout(connect, 2200);
        }
      };
    };

    const handleOffline = () => {
      setIsNetworkOnline(false);
      disconnectSocket();
      setPresence({ onlineUsers: 0, waitingMales: 0, waitingFemales: 0, activeCalls: 0 });
      setQueueState((prev) => (prev === 'waiting' ? 'idle' : prev));
    };

    const handleOnline = () => {
      setIsNetworkOnline(true);
      connect();
    };

    const handleUnload = () => {
      disconnectSocket();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'presence:ping' }));
        } else {
          connect();
        }
      }
    };

    setIsNetworkOnline(navigator.onLine);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    connect();

    return () => {
      closedByEffect = true;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      disconnectSocket();
    };
  }, [token, user?.id, handleRemoteSignal]);

  useEffect(() => {
    if (!noticeToast) return;
    const t = setTimeout(() => setNoticeToast(null), 4500);
    return () => clearTimeout(t);
  }, [noticeToast]);

  const handleAuthenticated = (
    nextToken: string,
    nextUser: PrivateUserProfile,
    referralRewarded?: boolean,
    deviceKey?: string
  ) => {
    setToken(nextToken);
    setUser(nextUser);
    if (deviceKey) {
      try {
        window.localStorage.setItem(DEVICE_KEY_STORAGE, deviceKey);
        window.localStorage.setItem(PROFILE_CACHE_STORAGE, JSON.stringify(nextUser));
      } catch {
        setNoticeToast('Browser storage is unavailable. Your profile may not be restored after refresh.');
      }
    }
    setAuthReady(true);
    setActiveTab('lounge');
    setEndedSummary(null);
    setQueueState('idle');
    if (referralRewarded) {
      setNoticeToast(`Welcome! Your friend just earned +${REFERRAL_BONUS_MINUTES} bonus minutes.`);
    }
    try {
      window.localStorage.removeItem('bc_ref_code');
      setCapturedRefCode(null);
      if (window.location.search.includes('ref=')) {
        const cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, '', cleanUrl);
      }
      const saved = window.localStorage.getItem('bc_theme');
      if (saved === 'dark') setIsDark(true);
      else setIsDark(false);
    } catch {
      setIsDark(false);
    }
  };

  const handleThemeChange = (nextDark: boolean) => {
    setIsDark(nextDark);
    try {
      window.localStorage.setItem('bc_theme', nextDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  };

  const handleLogout = async () => {
    if (token) {
      await api.deleteAccount(token).catch(() => api.logout(token).catch(() => {}));
    }
    try {
      window.localStorage.removeItem(DEVICE_KEY_STORAGE);
      window.localStorage.removeItem(PROFILE_CACHE_STORAGE);
    } catch {
      // Ignore browser storage errors.
    }
    setToken(null);
    setUser(null);
    setSession(null);
    setQueueState('idle');
    setEndedSummary(null);
    setUnauthView('intro');
    setActiveTab('lounge');
  };

  if (!authReady) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#F3ECE0] dark:bg-[#060814] text-slate-600 dark:text-slate-300">
        Restoring your saved browser profile...
      </div>
    );
  }

  // Profiles are automatically restored on the browser where they were created.
  if (!token || !user) {
    if (unauthView === 'intro') {
      return <IntroLanding onJoin={() => setUnauthView('register')} />;
    }
    return (
      <AuthScreens
        referralCode={capturedRefCode}
        onBackToIntro={() => setUnauthView('intro')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const isMale = user.gender === 'male';
  const myName = user.displayName || user.username;
  const outOfDailyMinutes = user.dailySecondsRemaining <= 0;

  return (
    <div className="min-h-dvh bg-[#F3ECE0] dark:bg-[#060814] text-slate-900 dark:text-slate-100 flex flex-col transition-colors relative overflow-x-hidden">
      {/* Ambient Background Orbs — Warm Soft Cream (Light) · Vibrant Neon Glows (Dark) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden -z-10"
      >
        <div
          className={`absolute -top-28 -left-24 w-96 h-96 rounded-full blur-3xl opacity-45 dark:opacity-35 ${
            isMale ? 'bg-[#B9D4F5] dark:bg-cyan-500/70' : 'bg-[#F3C5D5] dark:bg-fuchsia-500/70'
          }`}
        />
        <div
          className={`absolute -bottom-24 -right-20 w-96 h-96 rounded-full blur-3xl opacity-40 dark:opacity-30 ${
            isMale ? 'bg-[#E5D3B3] dark:bg-violet-600/70' : 'bg-[#F0D7B4] dark:bg-pink-500/65'
          }`}
        />
        <div className="hidden dark:block absolute top-1/3 left-1/2 -translate-x-1/2 w-[30rem] h-[30rem] rounded-full blur-3xl opacity-15 bg-emerald-400" />
      </div>

      {/* Live 5-Minute Voice Call Screen */}
      {session && (
        <VoiceRoom
          me={user}
          session={session}
          muted={muted}
          partnerMuted={partnerMuted}
          audioState={audioState}
          micLevel={micLevel}
          voiceEffect={voiceEffect}
          partnerVoiceEffect={partnerVoiceEffect}
          monitorVoice={monitorVoice}
          remoteAudioRef={remoteAudioRef}
          onToggleMute={handleToggleMute}
          onChangeVoiceEffect={handleChangeVoiceEffect}
          onToggleMonitorVoice={handleToggleMonitorVoice}
          onSkipCall={() => sendWs({ type: 'call:skip', requeue: true })}
          onEndCall={() => sendWs({ type: 'call:end' })}
          onOpenReport={() =>
            setReportTarget({
              roomId: session.roomId,
              userId: session.partner.id,
              username: session.partner.username,
            })
          }
          onOpenGame={(game: GameType) => sendWs({ type: 'game:open', game })}
          onCloseGame={() => sendWs({ type: 'game:close' })}
          onTruthDarePick={(mode) => sendWs({ type: 'game:td:pick', mode })}
          onTttMove={(index) => sendWs({ type: 'game:ttt:move', index })}
          onTttReset={() => sendWs({ type: 'game:ttt:reset' })}
          onRpsCommit={(choice: RpsChoice) =>
            sendWs({ type: 'game:rps:commit', choice })
          }
          onRpsNext={() => sendWs({ type: 'game:rps:next' })}
        />
      )}

      {/* Clean Authenticated Header — NO Analytics link */}
      <header className="w-full border-b border-[#E2D8C7]/90 dark:border-cyan-400/20 bg-[#FBF7EF]/85 dark:bg-[#060814]/85 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('lounge')}
            className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="text-blue-600 dark:text-cyan-400">Blind</span>{' '}
            <span className="text-rose-500 dark:text-pink-400">Confession</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm">
            {(
              [
                { id: 'lounge', label: 'Start Talking' },
                { id: 'settings', label: 'Profile & Settings' },
                { id: 'guidelines', label: 'Community Guidelines' },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === nav.id
                    ? 'text-slate-900 dark:text-cyan-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EFE7D8] dark:bg-white/10 hover:bg-[#E5DAC6] dark:hover:bg-white/15 border border-[#E0D5C2] dark:border-cyan-400/20 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Reset Browser
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-24 md:pb-12 flex flex-col">
        {noticeToast && (
          <div
            role="status"
            className="mb-5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/35 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200 text-center"
          >
            {noticeToast}
          </div>
        )}

        {/* LIVE STATS STRIP + DAILY LIMIT + BONUS ACTIONS */}
        {activeTab === 'lounge' && (
          <div className="flex flex-col items-center gap-4 sm:gap-5 my-auto w-full">
            <div
              className="w-full max-w-md flex items-center justify-center gap-x-5 gap-y-2 flex-wrap px-5 py-3 rounded-2xl bg-[#FBF7EF]/92 dark:bg-[#0E132B]/90 backdrop-blur-xl border border-[#E2D8C7] dark:border-cyan-400/25 shadow-sm"
              aria-live="polite"
            >
              {isNetworkOnline ? (
                <>
                  <div className="inline-flex items-center gap-2 text-sm">
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-live-pulse shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums text-base">
                      {presence.onlineUsers}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300 font-medium">
                      active right now
                    </span>
                  </div>
                  <span className="text-[#D4C9B6] dark:text-slate-600 hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <div className="inline-flex items-center gap-1.5 text-sm">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums text-base">
                      {presence.activeCalls}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300 font-medium">
                      conversations live
                    </span>
                  </div>
                </>
              ) : (
                <div className="inline-flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-300">
                  <WifiOff className="w-4 h-4" />
                  <span>You are offline — reconnecting when internet returns</span>
                </div>
              )}
            </div>

            {/* Daily Limit Bar + Refer (+10 min) & Watch Ad (+10 min) Buttons */}
            <div className="w-full max-w-md flex flex-col items-center gap-2.5">
              <div className="w-full px-4 py-2 rounded-2xl bg-[#FBF7EF]/85 dark:bg-[#0E132B]/80 backdrop-blur-md border border-[#E2D8C7] dark:border-cyan-400/20 flex items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-white tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className={outOfDailyMinutes ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-400'}>
                    {user.dailyMinutesRemaining} / {user.dailyMinutesLimit} min left today
                  </span>
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Resets 12:00 AM
                </span>
              </div>

              <div className="w-full grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setReferralModalOpen(true)}
                  className="h-11 px-3 rounded-2xl bg-gradient-to-r from-[#F9ECE0] to-[#FBE5E5] dark:from-fuchsia-500/20 dark:to-orange-500/20 hover:brightness-97 dark:hover:brightness-115 border border-[#E9C8B2] dark:border-fuchsia-400/35 text-xs font-bold text-[#9A3C1E] dark:text-pink-200 inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
                >
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Refer (+{REFERRAL_BONUS_MINUTES} min)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWatchAdModalOpen(true)}
                  className="h-11 px-3 rounded-2xl bg-gradient-to-r from-[#F7F1DE] to-[#EFE8FA] dark:from-cyan-500/20 dark:to-violet-500/20 hover:brightness-97 dark:hover:brightness-115 border border-[#E3D4B8] dark:border-cyan-400/35 text-xs font-bold text-[#6A4C1E] dark:text-cyan-200 inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
                >
                  <Tv className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Watch Ad (+{AD_BONUS_MINUTES} min)</span>
                </button>
              </div>
            </div>

            {/* Call Ended Card OR Clean Single Profile Card + Bouncy Start Button */}
            {endedSummary && queueState === 'idle' && !session ? (
              <CallEndedCard
                me={user}
                summary={endedSummary}
                onTalkAgain={() => {
                  setEndedSummary(null);
                  sendWs({ type: 'queue:join' });
                }}
                onHome={() => setEndedSummary(null)}
                onReport={() =>
                  setReportTarget({
                    roomId: endedSummary.roomId,
                    userId: endedSummary.partnerId,
                    username: endedSummary.partnerUsername,
                  })
                }
              />
            ) : (
              <div className="w-full max-w-md flex flex-col items-center gap-5">
                {/* Single Clean Focused Profile Card (NO age, NO hero illustration, NO duplicate Edit button) */}
                <section
                  aria-label="Your profile"
                  className={`relative w-full overflow-hidden rounded-[2rem] border p-7 sm:p-8 flex flex-col items-center text-center depth-card-strong backdrop-blur-md transition-colors ${
                    isMale
                      ? 'bg-gradient-to-b from-[#E7EFFA] via-[#FBF7EF] to-[#FBF7EF] dark:from-[#0C214A]/90 dark:via-[#0E132B]/95 dark:to-[#0E132B] border-[#D3DBEA] dark:border-cyan-400/30'
                      : 'bg-gradient-to-b from-[#F9E6EC] via-[#FBF7EF] to-[#FBF7EF] dark:from-[#361032]/90 dark:via-[#0E132B]/95 dark:to-[#0E132B] border-[#E7D0D5] dark:border-fuchsia-400/30'
                  }`}
                >
                  {/* Waiting Ring Overlay */}
                  <div className="relative flex items-center justify-center">
                    {queueState === 'waiting' && (
                      <>
                        <span
                          aria-hidden="true"
                          className={`absolute inset-0 rounded-full animate-voice-ring pointer-events-none ${
                            isMale ? 'bg-blue-500/25 dark:bg-cyan-400/30' : 'bg-rose-500/25 dark:bg-pink-400/30'
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className={`absolute -inset-2 rounded-full animate-voice-ring pointer-events-none ${
                            isMale ? 'bg-indigo-400/20 dark:bg-violet-400/25' : 'bg-pink-400/20 dark:bg-fuchsia-400/25'
                          }`}
                          style={{ animationDelay: '900ms' }}
                        />
                      </>
                    )}
                    <div
                      className={`relative z-10 rounded-full p-1.5 bg-[#FBF7EF] dark:bg-[#060814] shadow-xl ${
                        isMale
                          ? 'ring-4 ring-blue-500/35 dark:ring-cyan-400/50 shadow-blue-900/15 dark:shadow-cyan-500/25'
                          : 'ring-4 ring-rose-500/35 dark:ring-pink-400/50 shadow-rose-900/15 dark:shadow-pink-500/25'
                      }`}
                    >
                      <ProfileAvatar
                        avatarId={user.avatarId}
                        gender={user.gender}
                        alt={`${myName} avatar`}
                        className="w-28 h-28 sm:w-32 sm:h-32"
                      />
                    </div>
                  </div>

                  <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-5 tracking-tight">
                    {myName}
                  </h1>
                  <p
                    className={`text-sm font-medium mt-1 ${
                      isMale
                        ? 'text-blue-600 dark:text-cyan-300'
                        : 'text-rose-600 dark:text-pink-300'
                    }`}
                  >
                    @{user.username}
                  </p>

                  {user.bio ? (
                    <p className="mt-4 text-sm sm:text-[0.95rem] text-slate-700 dark:text-slate-200 max-w-xs leading-relaxed">
                      {user.bio}
                    </p>
                  ) : (
                    <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                      Add a short bio in Settings so people know your vibe.
                    </p>
                  )}

                  {user.interests.length > 0 && (
                    <div className="mt-5 pt-5 border-t border-[#E2D8C7]/90 dark:border-white/10 w-full flex flex-wrap justify-center gap-2">
                      {user.interests.map((tag) => (
                        <span
                          key={tag}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border ${hobbyChipStyleClass(tag)}`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                {/* Bouncy Start Conversation CTA OR Waiting State */}
                {queueState === 'waiting' ? (
                  <div className="w-full flex flex-col items-center gap-3 text-center">
                    <div className="inline-flex items-center gap-2.5 text-base font-display font-bold text-slate-900 dark:text-white">
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-live-pulse"
                        aria-hidden="true"
                      />
                      Finding a voice for you...
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      Stay right here — একটু অপেক্ষা করো, কথা শুরু হচ্ছে।
                    </p>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'queue:leave' })}
                      className="mt-1 h-12 px-7 rounded-2xl bg-[#FBF7EF] dark:bg-white/10 hover:bg-[#EFE7D8] dark:hover:bg-white/15 border border-[#E2D8C7] dark:border-white/15 text-slate-900 dark:text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors shadow-sm cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="w-full flex flex-col items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!isNetworkOnline || outOfDailyMinutes}
                      onClick={() => sendWs({ type: 'queue:join' })}
                      className="animate-cta-bounce btn-sheen w-full h-15 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-500 to-rose-500 dark:from-cyan-500 dark:via-violet-500 dark:to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-display font-bold text-lg inline-flex items-center justify-center gap-2.5 shadow-xl shadow-blue-600/25 dark:shadow-[0_0_32px_-6px_rgba(34,211,238,0.55)] transition-transform duration-200 cursor-pointer"
                    >
                      <Mic className="w-5 h-5" />
                      {outOfDailyMinutes ? 'Daily limit reached' : 'Start Conversation'}
                    </button>
                    <p className="text-xs text-slate-600 dark:text-slate-300 text-center">
                      {outOfDailyMinutes
                        ? 'Invite a friend (+10 min) or wait until 12:00 AM reset.'
                        : '5-minute live voice call · নতুন একটা গল্প শুরু হোক'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* PROFILE & SETTINGS (includes Light/Dark Mode toggle!) */}
        {activeTab === 'settings' && (
          <ProfilePanel
            token={token}
            user={user}
            isDark={isDark}
            onToggleTheme={handleThemeChange}
            onUpdated={(updated) => setUser(updated)}
            onDeleted={() => {
              try {
                window.localStorage.removeItem(DEVICE_KEY_STORAGE);
                window.localStorage.removeItem(PROFILE_CACHE_STORAGE);
              } catch {
                // Ignore browser storage errors.
              }
              setToken(null);
              setUser(null);
              setSession(null);
              setQueueState('idle');
              setUnauthView('intro');
              setActiveTab('lounge');
            }}
          />
        )}

        {/* COMMUNITY GUIDELINES (18+ rule lives here!) */}
        {activeTab === 'guidelines' && (
          <section className="max-w-3xl mx-auto w-full rounded-3xl bg-[#FBF7EF]/92 dark:bg-[#0E132B]/90 backdrop-blur-md border border-[#E2D8C7] dark:border-cyan-400/25 depth-card p-6 sm:p-9 space-y-5">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Community Guidelines
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Please respect these rules during every conversation.
                </p>
              </div>
            </div>

            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-200 leading-relaxed pt-3 border-t border-[#E2D8C7] dark:border-white/10">
              <p>
                <strong className="text-slate-900 dark:text-white">01. Age Requirement (18+).</strong> Every account requires verifying a valid birth date showing you are 18 years or older. Birth dates lock permanently once saved; changing it requires deleting the account.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">02. Zero Harassment Through Voice.</strong> Threats, verbal abuse, bullying, hate speech, or unwanted offensive comments are strictly prohibited during calls and games.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">03. Reporting &amp; Legal Responsibility.</strong> Any member can report harmful behavior directly from the call screen. Violating the signed agreement may result in legal action (এটি একটি দণ্ডনীয় অপরাধ হিসেবে গণ্য হবে).
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">04. Protect Your Privacy.</strong> Keep personal passwords, home addresses, and financial information private during five-minute calls.
              </p>
            </div>
          </section>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-20 h-16 bg-[#FBF7EF]/95 dark:bg-[#060814]/95 backdrop-blur-xl border-t border-[#E2D8C7] dark:border-cyan-400/20 grid grid-cols-3 items-center"
        aria-label="Primary navigation"
      >
        <button
          type="button"
          onClick={() => setActiveTab('lounge')}
          className={`flex flex-col items-center justify-center gap-1 h-full text-[11px] font-medium cursor-pointer ${
            activeTab === 'lounge'
              ? 'text-blue-600 dark:text-cyan-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Mic className="w-5 h-5" />
          <span>Talk</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex flex-col items-center justify-center gap-1 h-full text-[11px] font-medium cursor-pointer ${
            activeTab === 'settings'
              ? 'text-blue-600 dark:text-cyan-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span>Settings</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('guidelines')}
          className={`flex flex-col items-center justify-center gap-1 h-full text-[11px] font-medium cursor-pointer ${
            activeTab === 'guidelines'
              ? 'text-blue-600 dark:text-cyan-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <ShieldAlert className="w-5 h-5" />
          <span>Rules</span>
        </button>
      </nav>

      {referralModalOpen && (
        <ReferralModal
          user={user}
          onClose={() => setReferralModalOpen(false)}
        />
      )}

      {watchAdModalOpen && (
        <WatchAdModal
          onClose={() => setWatchAdModalOpen(false)}
          onOpenReferral={() => setReferralModalOpen(true)}
        />
      )}

      {reportTarget && (
        <ReportModal
          token={token}
          roomId={reportTarget.roomId}
          reportedUserId={reportTarget.userId}
          reportedUsername={reportTarget.username}
          onClose={() => setReportTarget(null)}
          onSubmitted={() => {
            setReportTarget(null);
            setNoticeToast('Report submitted. Thank you for keeping Blind Confession respectful.');
          }}
        />
      )}
    </div>
  );
}
