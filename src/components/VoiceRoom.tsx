import React, { useEffect, useState } from 'react';
import {
  Flag,
  Gamepad2,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  SkipForward,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type {
  ActiveCallSession,
  GameType,
  PrivateUserProfile,
  RpsChoice,
  VoiceEffect,
} from '../shared/types';
import {
  VOICE_EFFECT_OPTIONS,
  formatCountdown,
  formatShortDuration,
  hobbyChipStyleClass,
  pickTalkAboutPrompt,
} from '../shared/rules';
import { ProfileAvatar } from '../client/avatars';
import type { AudioState } from '../client/useVoiceCall';
import { ActiveGameStage, GamesPickerModal } from './GamesModal';
import { VoiceEffectsModal } from './VoiceEffectsModal';

interface VoiceRoomProps {
  me: PrivateUserProfile;
  session: ActiveCallSession;
  muted: boolean;
  partnerMuted: boolean;
  audioState: AudioState;
  micLevel: number;
  voiceEffect: VoiceEffect;
  partnerVoiceEffect: VoiceEffect;
  monitorVoice: boolean;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
  onToggleMute: () => void;
  onChangeVoiceEffect: (effect: VoiceEffect) => void;
  onToggleMonitorVoice: () => void;
  onSkipCall: () => void;
  onEndCall: () => void;
  onOpenReport: () => void;
  onOpenGame: (game: GameType) => void;
  onCloseGame: () => void;
  onTruthDarePick: (mode: 'truth' | 'dare') => void;
  onTttMove: (index: number) => void;
  onTttReset: () => void;
  onRpsCommit: (choice: RpsChoice) => void;
  onRpsNext: () => void;
}

function getEffectLabel(effect: VoiceEffect): string | null {
  if (effect === 'normal') return null;
  return VOICE_EFFECT_OPTIONS.find((item) => item.id === effect)?.label ?? effect;
}

function VoiceWave({
  active,
  level = 0.45,
  colorClass,
}: {
  active: boolean;
  level?: number;
  colorClass: string;
}) {
  const heights = [0.4, 0.9, 0.6, 1.0, 0.5];
  return (
    <div className="flex items-center gap-1 h-4" aria-hidden="true">
      {heights.map((base, idx) => (
        <span
          key={idx}
          className={`w-1 rounded-full ${colorClass} ${active ? 'animate-eq' : 'opacity-30'}`}
          style={{
            height: `${Math.max(4, Math.round(16 * (active ? Math.max(0.35, Math.min(1, base * (0.6 + level))) : 0.25)))}px`,
            animationDelay: `${idx * 120}ms`,
          }}
        />
      ))}
    </div>
  );
}

export function VoiceRoom({
  me,
  session,
  muted,
  partnerMuted,
  audioState,
  micLevel,
  voiceEffect,
  partnerVoiceEffect,
  monitorVoice,
  remoteAudioRef,
  onToggleMute,
  onChangeVoiceEffect,
  onToggleMonitorVoice,
  onSkipCall,
  onEndCall,
  onOpenReport,
  onOpenGame,
  onCloseGame,
  onTruthDarePick,
  onTttMove,
  onTttReset,
  onRpsCommit,
  onRpsNext,
}: VoiceRoomProps) {
  const [remainingSec, setRemainingSec] = useState(() =>
    Math.max(0, Math.ceil((session.endsAt - Date.now()) / 1000))
  );
  const [gamesMenuOpen, setGamesMenuOpen] = useState(false);
  const [voiceFxOpen, setVoiceFxOpen] = useState(false);
  const [talkPrompt, setTalkPrompt] = useState(() => pickTalkAboutPrompt());

  useEffect(() => {
    setTalkPrompt(pickTalkAboutPrompt());
  }, [session.roomId]);

  useEffect(() => {
    const tick = () => {
      setRemainingSec(Math.max(0, Math.ceil((session.endsAt - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [session.endsAt]);

  const countdownLabel = formatShortDuration(remainingSec);
  const gameCountdownLabel = formatCountdown(remainingSec);
  const progressFraction = Math.min(1, Math.max(0, remainingSec / session.durationSec));
  const progressPct = progressFraction * 100;
  const isUrgent = remainingSec <= 30;

  const partner = session.partner;
  const partnerName = partner.displayName || partner.username;
  const myName = me.displayName || me.username;
  const partnerIsMale = partner.gender === 'male';
  const meIsMale = me.gender === 'male';

  const myEffectLabel = getEffectLabel(voiceEffect);
  const partnerEffectLabel = getEffectLabel(partnerVoiceEffect);

  const audioStatusLabel =
    audioState === 'connected'
      ? 'Voice live'
      : audioState === 'no_mic'
        ? 'Listen-only'
        : audioState === 'requesting_mic'
          ? 'Checking mic...'
          : 'Connecting...';

  // Circular countdown progress ring geometry (SVG viewBox 148x148)
  const ringRadius = 66;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressFraction);
  const partnerRingStroke = isUrgent
    ? '#f59e0b'
    : partnerIsMale
      ? '#22d3ee'
      : '#f472b6';

  return (
    <div className="fixed inset-0 z-30 bg-[#F3ECE0] dark:bg-[#060814] flex flex-col">
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Thin Top Progress Bar */}
      <div className="h-1 w-full bg-[#E3D9C7] dark:bg-white/10 shrink-0">
        <div
          className={`h-full transition-all duration-500 ${
            isUrgent
              ? 'bg-amber-500'
              : 'bg-gradient-to-r from-blue-600 via-violet-500 to-rose-500 dark:from-cyan-400 dark:via-violet-400 dark:to-pink-400'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Minimal Header: Live Pill · Timer · Circular Report Button */}
      <header className="px-4 sm:px-6 h-15 border-b border-[#E2D8C7]/90 dark:border-cyan-400/20 bg-[#FBF7EF]/92 dark:bg-[#060814]/90 backdrop-blur-xl flex items-center justify-between gap-4 shrink-0">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/90 dark:border-emerald-400/35 shrink-0">
          <span
            className={`w-2 h-2 rounded-full ${
              audioState === 'connected'
                ? 'bg-emerald-500 dark:bg-emerald-400 animate-live-pulse'
                : 'bg-amber-500 animate-live-pulse'
            }`}
            aria-hidden="true"
          />
          <span className="text-xs font-bold tracking-wide text-emerald-700 dark:text-emerald-300">
            Live
          </span>
        </div>

        <span
          className={`font-display text-2xl sm:text-[1.7rem] font-bold tabular-nums tracking-tight ${
            isUrgent ? 'text-amber-600 dark:text-amber-300' : 'text-slate-900 dark:text-white'
          }`}
          aria-label={`Time remaining ${countdownLabel}`}
        >
          {countdownLabel}
        </span>

        <button
          type="button"
          onClick={onOpenReport}
          aria-label={`Report ${partnerName}`}
          title={`Report ${partnerName}`}
          className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-200/80 dark:border-rose-400/35 text-rose-600 dark:text-rose-300 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          <Flag className="w-4 h-4" />
        </button>
      </header>

      {/* Warm Cream Blue/Pink Split Screen (Light) · Neon Midnight Cyan/Magenta Split Screen (Dark) */}
      <main className="flex-1 min-h-0 grid grid-rows-[1.25fr_0.75fr] lg:grid-rows-1 lg:grid-cols-2">
        {/* Partner Half */}
        <section
          className={`relative flex flex-col items-center justify-center px-4 py-4 sm:p-8 text-center border-b lg:border-b-0 lg:border-r border-[#E2D8C7]/90 dark:border-cyan-400/20 overflow-y-auto ${
            partnerIsMale
              ? 'bg-gradient-to-b from-[#DCE8F8] via-[#EDF2F9] to-[#F5EFE2] dark:from-[#082047] dark:via-[#0A1330] dark:to-[#060814]'
              : 'bg-gradient-to-b from-[#F8DFE6] via-[#F7ECF0] to-[#F5EFE2] dark:from-[#360E2E] dark:via-[#190D2B] dark:to-[#060814]'
          }`}
        >
          {/* Partner Avatar inside Circular Countdown Ring */}
          <div className="relative flex items-center justify-center w-28 h-28 sm:w-36 sm:h-36 shrink-0">
            <svg
              viewBox="0 0 148 148"
              className="absolute inset-0 w-full h-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="74"
                cy="74"
                r={ringRadius}
                fill="none"
                strokeWidth="5"
                className="stroke-[#D8CFC0]/75 dark:stroke-white/15"
              />
              <circle
                cx="74"
                cy="74"
                r={ringRadius}
                fill="none"
                strokeWidth="5"
                strokeLinecap="round"
                stroke={partnerRingStroke}
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500 ease-linear"
              />
            </svg>
            <ProfileAvatar
              avatarId={partner.avatarId}
              gender={partner.gender}
              alt={`${partnerName} avatar`}
              className="w-22 h-22 sm:w-28 sm:h-28 shadow-lg"
            />
          </div>

          {/* Partner Name & Live Voice Status (NO age!) */}
          <div className="mt-2.5 sm:mt-4 flex items-center justify-center gap-2 flex-wrap">
            <h2 className="font-display text-xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              {partnerName}
            </h2>
            {partnerMuted && (
              <MicOff className="w-4 h-4 text-slate-500 dark:text-slate-300" aria-label="Partner muted" />
            )}
            {partnerEffectLabel && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-100 dark:bg-fuchsia-500/25 border border-violet-300/80 dark:border-fuchsia-400/40 text-[11px] font-bold text-violet-800 dark:text-fuchsia-200">
                <Sparkles className="w-3 h-3" />
                {partnerEffectLabel} FX
              </span>
            )}
          </div>

          <div className="mt-1 flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>@{partner.username}</span>
            <span className="text-slate-400">·</span>
            <Volume2
              className={`w-3.5 h-3.5 ${
                partnerIsMale ? 'text-blue-600 dark:text-cyan-300' : 'text-rose-500 dark:text-pink-300'
              }`}
              aria-hidden="true"
            />
            <span className="font-medium">{audioStatusLabel}</span>
            <VoiceWave
              active={audioState === 'connected' && !partnerMuted}
              colorClass={partnerIsMale ? 'bg-blue-500 dark:bg-cyan-400' : 'bg-rose-500 dark:bg-pink-400'}
            />
          </div>

          {partner.bio && (
            <p className="mt-2 max-w-sm text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-2">
              {partner.bio}
            </p>
          )}

          {partner.interests.length > 0 && (
            <div className="mt-2.5 flex flex-wrap justify-center gap-1.5 max-w-sm">
              {partner.interests.map((tag) => (
                <span
                  key={tag}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${hobbyChipStyleClass(tag)}`}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Sleek TALK ABOUT Conversation Prompt Card */}
          <div className="mt-3.5 sm:mt-5 w-full max-w-sm rounded-2xl bg-[#FBF7EF]/92 dark:bg-[#0E132B]/85 backdrop-blur-md border border-[#E2D8C7] dark:border-cyan-400/25 shadow-md shadow-amber-950/[0.06] dark:shadow-[0_0_28px_-10px_rgba(34,211,238,0.3)] px-4 py-3.5 text-left">
            <div
              className={`text-[10px] font-bold uppercase tracking-[0.14em] ${
                partnerIsMale
                  ? 'text-blue-600 dark:text-cyan-300'
                  : 'text-rose-600 dark:text-pink-300'
              }`}
            >
              Talk about
            </div>
            <p
              key={talkPrompt}
              className="animate-quote-in mt-1 text-sm sm:text-[0.95rem] font-bold text-slate-900 dark:text-white leading-snug"
            >
              {talkPrompt}
            </p>
            <button
              type="button"
              onClick={() => setTalkPrompt((prev) => pickTalkAboutPrompt(prev))}
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Another one
            </button>
          </div>
        </section>

        {/* Your Half */}
        <section
          className={`relative flex flex-col items-center justify-center px-4 py-4 sm:p-8 text-center overflow-y-auto ${
            meIsMale
              ? 'bg-gradient-to-b from-[#F5EFE2] via-[#EEF2F8] to-[#DCE8F8] dark:from-[#060814] dark:via-[#0A1330] dark:to-[#082047]'
              : 'bg-gradient-to-b from-[#F5EFE2] via-[#F7ECEF] to-[#F8DFE6] dark:from-[#060814] dark:via-[#190D2B] dark:to-[#360E2E]'
          }`}
        >
          <div className="relative flex items-center justify-center">
            {!muted && audioState !== 'no_mic' && (
              <span
                className={`absolute inset-0 rounded-full animate-voice-ring pointer-events-none ${
                  meIsMale ? 'bg-blue-400/25 dark:bg-cyan-400/25' : 'bg-rose-400/25 dark:bg-pink-400/25'
                }`}
                aria-hidden="true"
              />
            )}
            <ProfileAvatar
              avatarId={me.avatarId}
              gender={me.gender}
              alt="Your avatar"
              className={`relative z-10 w-18 h-18 sm:w-28 sm:h-28 ring-4 shadow-xl ${
                meIsMale
                  ? 'ring-blue-500/40 dark:ring-cyan-400/50 shadow-blue-900/15 dark:shadow-cyan-500/20'
                  : 'ring-rose-500/40 dark:ring-pink-400/50 shadow-rose-900/15 dark:shadow-pink-500/20'
              }`}
            />
          </div>

          <div className="mt-2.5 sm:mt-4 flex items-center justify-center gap-2 flex-wrap">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
              You · {myName}
            </h2>
            {myEffectLabel && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-100 dark:bg-cyan-500/20 border border-violet-300/80 dark:border-cyan-400/40 text-[11px] font-bold text-violet-800 dark:text-cyan-200">
                <Sparkles className="w-3 h-3" />
                {myEffectLabel} FX
              </span>
            )}
          </div>

          <div className="mt-1 flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>@{me.username}</span>
            <span className="text-slate-400">·</span>
            <span className="font-medium">{muted ? 'Mic muted' : 'Mic live'}</span>
            <VoiceWave
              active={!muted && audioState !== 'no_mic'}
              level={micLevel}
              colorClass={meIsMale ? 'bg-blue-500 dark:bg-cyan-400' : 'bg-rose-500 dark:bg-pink-400'}
            />
          </div>

          {me.bio && (
            <p className="mt-2 max-w-sm text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-2">
              {me.bio}
            </p>
          )}

          {me.interests.length > 0 && (
            <div className="mt-2.5 flex flex-wrap justify-center gap-1.5 max-w-sm">
              {me.interests.map((tag) => (
                <span
                  key={tag}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${hobbyChipStyleClass(tag)}`}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Bottom Call Control Dock: Mute · Voice FX · Games · Skip · End */}
      <footer className="px-3 sm:px-4 py-3.5 border-t border-[#E2D8C7]/90 dark:border-cyan-400/20 bg-[#FBF7EF]/95 dark:bg-[#090D22]/95 backdrop-blur-xl shrink-0">
        <div className="max-w-2xl mx-auto flex items-center justify-center gap-2 sm:gap-3.5">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
            className={`w-11 h-11 sm:w-13 sm:h-13 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-sm shrink-0 ${
              muted
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-[#EFE7D8] dark:bg-white/10 hover:bg-[#E5DAC6] dark:hover:bg-white/18 text-slate-900 dark:text-white border border-[#E0D5C2] dark:border-white/15'
            }`}
          >
            {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setVoiceFxOpen(true)}
            aria-label="Open voice effects"
            className={`h-11 sm:h-13 px-3.5 sm:px-4.5 rounded-full font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
              myEffectLabel
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white border-transparent shadow-lg shadow-fuchsia-500/30 dark:shadow-[0_0_24px_-4px_rgba(232,121,249,0.65)]'
                : 'bg-[#EFE7D8] dark:bg-white/10 hover:bg-[#E5DAC6] dark:hover:bg-white/18 text-slate-900 dark:text-cyan-200 border-[#E0D5C2] dark:border-cyan-400/25'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{myEffectLabel ? myEffectLabel : 'Voice FX'}</span>
          </button>

          <button
            type="button"
            onClick={() => setGamesMenuOpen(true)}
            aria-label="Open live games menu"
            className="h-11 sm:h-13 px-4 sm:px-5.5 rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-rose-500 dark:from-cyan-500 dark:via-violet-500 dark:to-pink-500 hover:scale-[1.03] active:scale-[0.98] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-transform whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-blue-600/20 dark:shadow-[0_0_24px_-4px_rgba(34,211,238,0.5)]"
          >
            <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>Games</span>
          </button>

          <button
            type="button"
            onClick={onSkipCall}
            aria-label="Skip to next person"
            className="h-11 sm:h-13 px-3 sm:px-4.5 rounded-full bg-[#EFE7D8] dark:bg-white/10 hover:bg-[#E5DAC6] dark:hover:bg-white/18 border border-[#E0D5C2] dark:border-white/15 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4 shrink-0" />
            <span className="hidden xs:inline">Skip</span>
          </button>

          <button
            type="button"
            onClick={onEndCall}
            aria-label="End call"
            className="w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-rose-600 hover:bg-rose-500 active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer shadow-md shadow-rose-600/25 shrink-0"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </footer>

      {voiceFxOpen && (
        <VoiceEffectsModal
          activeEffect={voiceEffect}
          monitorEnabled={monitorVoice}
          onSelectEffect={onChangeVoiceEffect}
          onToggleMonitor={onToggleMonitorVoice}
          onClose={() => setVoiceFxOpen(false)}
        />
      )}

      {gamesMenuOpen && (
        <GamesPickerModal
          onSelect={(game) => {
            setGamesMenuOpen(false);
            onOpenGame(game);
          }}
          onClose={() => setGamesMenuOpen(false)}
        />
      )}

      {session.activeGame && (
        <ActiveGameStage
          session={session}
          myUserId={me.id}
          countdownLabel={gameCountdownLabel}
          onExitGame={onCloseGame}
          onSwitchGame={onOpenGame}
          onTruthDarePick={onTruthDarePick}
          onTttMove={onTttMove}
          onTttReset={onTttReset}
          onRpsCommit={onRpsCommit}
          onRpsNext={onRpsNext}
        />
      )}
    </div>
  );
}
