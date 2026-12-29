import React, { useRef } from 'react';
import {
  Bot,
  Ghost,
  Headphones,
  Laugh,
  Mic,
  Orbit,
  UserRound,
  X,
} from 'lucide-react';
import type { VoiceEffect } from '../shared/types';
import { VOICE_EFFECT_OPTIONS } from '../shared/rules';

interface VoiceEffectsModalProps {
  activeEffect: VoiceEffect;
  monitorEnabled: boolean;
  onSelectEffect: (effect: VoiceEffect) => void;
  onToggleMonitor: () => void;
  onClose: () => void;
}

const EFFECT_VISUALS: Record<
  Exclude<VoiceEffect, 'normal'>,
  {
    icon: React.ComponentType<{ className?: string }>;
    idleClass: string;
    activeClass: string;
    iconBg: string;
  }
> = {
  alien: {
    icon: Orbit,
    idleClass: 'border-[#E2D8C7] bg-[#F5EFE2]/80 hover:border-emerald-400 dark:border-cyan-400/20 dark:bg-white/5 dark:hover:border-emerald-400/60',
    activeClass: 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/35 dark:border-emerald-400 dark:bg-emerald-500/20 dark:ring-emerald-400/40 dark:shadow-[0_0_24px_-4px_rgba(52,211,153,0.5)]',
    iconBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300',
  },
  robot: {
    icon: Bot,
    idleClass: 'border-[#E2D8C7] bg-[#F5EFE2]/80 hover:border-sky-400 dark:border-cyan-400/20 dark:bg-white/5 dark:hover:border-cyan-400/60',
    activeClass: 'border-sky-500 bg-sky-50 ring-2 ring-sky-500/35 dark:border-cyan-400 dark:bg-cyan-500/20 dark:ring-cyan-400/40 dark:shadow-[0_0_24px_-4px_rgba(34,211,238,0.5)]',
    iconBg: 'bg-sky-100 text-sky-700 dark:bg-cyan-500/25 dark:text-cyan-300',
  },
  elder: {
    icon: UserRound,
    idleClass: 'border-[#E2D8C7] bg-[#F5EFE2]/80 hover:border-amber-400 dark:border-cyan-400/20 dark:bg-white/5 dark:hover:border-amber-400/60',
    activeClass: 'border-amber-500 bg-amber-50 ring-2 ring-amber-500/35 dark:border-amber-400 dark:bg-amber-500/20 dark:ring-amber-400/40 dark:shadow-[0_0_24px_-4px_rgba(251,191,36,0.45)]',
    iconBg: 'bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300',
  },
  ghost: {
    icon: Ghost,
    idleClass: 'border-[#E2D8C7] bg-[#F5EFE2]/80 hover:border-violet-400 dark:border-cyan-400/20 dark:bg-white/5 dark:hover:border-violet-400/60',
    activeClass: 'border-violet-500 bg-violet-50 ring-2 ring-violet-500/35 dark:border-violet-400 dark:bg-violet-500/20 dark:ring-violet-400/40 dark:shadow-[0_0_24px_-4px_rgba(167,139,250,0.5)]',
    iconBg: 'bg-violet-100 text-violet-700 dark:bg-violet-500/25 dark:text-violet-300',
  },
  funny: {
    icon: Laugh,
    idleClass: 'border-[#E2D8C7] bg-[#F5EFE2]/80 hover:border-rose-400 dark:border-cyan-400/20 dark:bg-white/5 dark:hover:border-pink-400/60',
    activeClass: 'border-rose-500 bg-rose-50 ring-2 ring-rose-500/35 dark:border-pink-400 dark:bg-pink-500/20 dark:ring-pink-400/40 dark:shadow-[0_0_24px_-4px_rgba(244,114,182,0.5)]',
    iconBg: 'bg-rose-100 text-rose-700 dark:bg-pink-500/25 dark:text-pink-300',
  },
};

export function VoiceEffectsModal({
  activeEffect,
  monitorEnabled,
  onSelectEffect,
  onToggleMonitor,
  onClose,
}: VoiceEffectsModalProps) {
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didHoldRef = useRef(false);
  const prevEffectRef = useRef<VoiceEffect>('normal');

  const clearHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const handlePointerDown = (effect: Exclude<VoiceEffect, 'normal'>) => {
    clearHold();
    didHoldRef.current = false;
    prevEffectRef.current = activeEffect;
    holdTimerRef.current = setTimeout(() => {
      didHoldRef.current = true;
      onSelectEffect(effect);
    }, 180);
  };

  const handlePointerUp = (effect: Exclude<VoiceEffect, 'normal'>) => {
    clearHold();
    if (didHoldRef.current) {
      // Released after hold -> restore previous effect so press-and-hold works smoothly
      onSelectEffect(prevEffectRef.current);
      didHoldRef.current = false;
      return;
    }
    // Quick tap -> toggle ON/OFF
    onSelectEffect(activeEffect === effect ? 'normal' : effect);
  };

  const handlePointerCancel = () => {
    clearHold();
    if (didHoldRef.current) {
      onSelectEffect(prevEffectRef.current);
      didHoldRef.current = false;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#E6DDCB]/50 dark:bg-[#040614]/70 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-fx-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-[2rem] sm:rounded-[2rem] bg-[#FBF6EC] dark:bg-[#0E132B]/95 border border-[#E2D8C7] dark:border-cyan-400/30 shadow-2xl dark:shadow-[0_0_55px_-12px_rgba(34,211,238,0.35)] p-5 sm:p-6 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Handle Pill (inspired by reference frosted sheet) */}
        <div className="w-10 h-1 rounded-full bg-[#D7CCB8] dark:bg-white/20 mx-auto mb-4" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2
              id="voice-fx-title"
              className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight"
            >
              Voice Effects
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Tap to toggle ON/OFF, or hold to preview live.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice effects"
            className="w-9 h-9 rounded-full bg-[#EFE7D8] dark:bg-white/10 hover:bg-[#E5DAC6] dark:hover:bg-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 5 Live Effects + Normal Voice Card (2×3 tactile rounded grid) */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {VOICE_EFFECT_OPTIONS.map((fx) => {
            const visual = EFFECT_VISUALS[fx.id as Exclude<VoiceEffect, 'normal'>];
            const Icon = visual.icon;
            const isActive = activeEffect === fx.id;

            return (
              <button
                key={fx.id}
                type="button"
                aria-pressed={isActive}
                onPointerDown={() => handlePointerDown(fx.id as Exclude<VoiceEffect, 'normal'>)}
                onPointerUp={() => handlePointerUp(fx.id as Exclude<VoiceEffect, 'normal'>)}
                onPointerLeave={handlePointerCancel}
                onPointerCancel={handlePointerCancel}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectEffect(isActive ? 'normal' : fx.id);
                  }
                }}
                className={`relative select-none touch-none rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex flex-col gap-2 active:scale-[0.97] ${
                  isActive ? visual.activeClass : visual.idleClass
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${visual.iconBg}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  {isActive && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                      ON
                    </span>
                  )}
                </div>
                <div>
                  <div className="font-display font-bold text-sm text-slate-900 dark:text-white leading-tight">
                    {fx.label}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-300 mt-0.5">
                    {fx.bnLabel}
                  </div>
                </div>
              </button>
            );
          })}

          {/* Normal / Off Card */}
          <button
            type="button"
            aria-pressed={activeEffect === 'normal'}
            onClick={() => onSelectEffect('normal')}
            className={`relative rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex flex-col gap-2 active:scale-[0.97] ${
              activeEffect === 'normal'
                ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-500/30 dark:border-cyan-400 dark:bg-cyan-500/15 dark:ring-cyan-400/35'
                : 'border-[#E2D8C7] bg-[#F5EFE2]/80 hover:border-slate-400 dark:border-white/12 dark:bg-white/5'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-blue-100 text-blue-700 dark:bg-cyan-500/20 dark:text-cyan-300">
                <Mic className="w-5 h-5" />
              </span>
              {activeEffect === 'normal' && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-600 text-white dark:bg-cyan-400 dark:text-slate-950">
                  ON
                </span>
              )}
            </div>
            <div>
              <div className="font-display font-bold text-sm text-slate-900 dark:text-white leading-tight">
                Normal
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-300 mt-0.5">
                স্বাভাবিক কণ্ঠ
              </div>
            </div>
          </button>
        </div>

        {/* Hear Myself Live Monitor Toggle */}
        <button
          type="button"
          onClick={onToggleMonitor}
          aria-pressed={monitorEnabled}
          className={`mt-4 w-full h-11 rounded-xl border px-4 flex items-center justify-between text-xs font-semibold transition-colors cursor-pointer ${
            monitorEnabled
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-400/40 dark:text-emerald-300'
              : 'bg-[#F3ECE0] border-[#E2D8C7] text-slate-700 hover:bg-[#ECE2D1] dark:bg-white/5 dark:border-white/12 dark:text-slate-200 dark:hover:bg-white/10'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Headphones className="w-4 h-4" />
            Hear myself (test effect)
          </span>
          <span className="uppercase tracking-wider text-[10px] font-bold">
            {monitorEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
    </div>
  );
}
