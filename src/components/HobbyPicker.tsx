import React, { useState } from 'react';
import { ChevronDown, Sparkles, X } from 'lucide-react';
import type { Gender } from '../shared/types';
import {
  HOBBY_SUGGESTIONS,
  MAX_INTEREST_LENGTH,
  MAX_INTEREST_TAGS,
} from '../shared/rules';

interface HobbyPickerProps {
  inputId: string;
  gender: Gender;
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
}

const CHIP_PALETTES = [
  {
    idle: 'from-blue-50 via-sky-50 to-indigo-50 border-blue-200/90 text-blue-700 hover:border-blue-400 dark:from-blue-500/15 dark:via-sky-500/10 dark:to-indigo-500/15 dark:border-blue-400/30 dark:text-blue-200',
    active: 'from-blue-600 via-indigo-500 to-sky-500 border-blue-500 text-white shadow-blue-500/30',
  },
  {
    idle: 'from-rose-50 via-pink-50 to-fuchsia-50 border-rose-200/90 text-rose-700 hover:border-rose-400 dark:from-rose-500/15 dark:via-pink-500/10 dark:to-fuchsia-500/15 dark:border-rose-400/30 dark:text-rose-200',
    active: 'from-rose-500 via-pink-500 to-fuchsia-500 border-rose-500 text-white shadow-rose-500/30',
  },
  {
    idle: 'from-violet-50 via-purple-50 to-indigo-50 border-violet-200/90 text-violet-700 hover:border-violet-400 dark:from-violet-500/15 dark:via-purple-500/10 dark:to-indigo-500/15 dark:border-violet-400/30 dark:text-violet-200',
    active: 'from-violet-600 via-purple-500 to-pink-500 border-violet-500 text-white shadow-violet-500/30',
  },
  {
    idle: 'from-emerald-50 via-teal-50 to-cyan-50 border-emerald-200/90 text-emerald-700 hover:border-emerald-400 dark:from-emerald-500/15 dark:via-teal-500/10 dark:to-cyan-500/15 dark:border-emerald-400/30 dark:text-emerald-200',
    active: 'from-emerald-500 via-teal-500 to-cyan-500 border-emerald-500 text-white shadow-emerald-500/30',
  },
  {
    idle: 'from-amber-50 via-orange-50 to-rose-50 border-amber-200/90 text-amber-800 hover:border-amber-400 dark:from-amber-500/15 dark:via-orange-500/10 dark:to-rose-500/15 dark:border-amber-400/30 dark:text-amber-200',
    active: 'from-amber-500 via-orange-500 to-rose-500 border-amber-500 text-white shadow-amber-500/30',
  },
];

function getPalette(label: string) {
  let hash = 0;
  for (let i = 0; i < label.length; i++) {
    hash = (hash * 31 + label.charCodeAt(i)) % CHIP_PALETTES.length;
  }
  return CHIP_PALETTES[Math.abs(hash) % CHIP_PALETTES.length];
}

export function HobbyPicker({
  inputId,
  gender,
  value,
  onChange,
  error,
}: HobbyPickerProps) {
  const [draft, setDraft] = useState('');
  const [browserOpen, setBrowserOpen] = useState(false);
  const isMale = gender === 'male';
  const atLimit = value.length >= MAX_INTEREST_TAGS;

  function addTag(raw: string) {
    const clean = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_INTEREST_LENGTH);
    if (!clean || atLimit) return;
    if (value.some((t) => t.toLowerCase() === clean.toLowerCase())) return;
    onChange([...value, clean]);
    setDraft('');
  }

  function toggleTag(tag: string) {
    const exists = value.some((t) => t.toLowerCase() === tag.toLowerCase());
    if (exists) {
      onChange(value.filter((t) => t.toLowerCase() !== tag.toLowerCase()));
    } else if (!atLimit) {
      onChange([...value, tag]);
    }
  }

  const quickChips = HOBBY_SUGGESTIONS.filter(
    (s) => !value.some((t) => t.toLowerCase() === s.toLowerCase())
  ).slice(0, 6);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Hobbies &amp; interests (max {MAX_INTEREST_TAGS})
        </label>
        <span
          className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-full ${
            atLimit
              ? isMale
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-200'
                : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200'
              : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
          }`}
        >
          {value.length}/{MAX_INTEREST_TAGS}
        </span>
      </div>

      {/* Selected Vibrant Moving Gradient Chips */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((tag) => {
            const palette = getPalette(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                aria-label={`Remove ${tag}`}
                className={`animate-pop-in animate-gradient-pan inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold border bg-gradient-to-r shadow-md transition-all hover:-translate-y-0.5 hover:scale-[1.03] cursor-pointer ${palette.active}`}
              >
                <span>{tag}</span>
                <X className="w-3.5 h-3.5 opacity-90" />
              </button>
            );
          })}
        </div>
      )}

      {/* Custom Input + Clean Add + Colorful Browse Hobbies Trigger */}
      <div className="flex flex-wrap sm:flex-nowrap gap-2">
        <input
          id={inputId}
          type="text"
          value={draft}
          maxLength={MAX_INTEREST_LENGTH}
          disabled={atLimit}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag(draft);
            }
          }}
          placeholder={atLimit ? 'Max 5 hobbies selected' : 'Type a custom hobby...'}
          className="flex-1 min-w-[140px] h-11 px-4 rounded-xl bg-slate-50 dark:bg-[#0B1020] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 disabled:opacity-50 focus:outline-none focus:border-blue-500"
        />
        <button
          type="button"
          disabled={atLimit || !draft.trim()}
          onClick={() => addTag(draft)}
          className="px-4 h-11 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:opacity-95 disabled:opacity-35 text-sm font-semibold text-white shadow-sm shadow-blue-500/20 whitespace-nowrap shrink-0 transition-all cursor-pointer"
        >
          Add
        </button>
        <button
          type="button"
          aria-expanded={browserOpen}
          onClick={() => setBrowserOpen((prev) => !prev)}
          className={`px-3.5 h-11 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all shadow-sm cursor-pointer animate-gradient-pan ${
            browserOpen
              ? 'bg-gradient-to-r from-blue-600 via-violet-500 to-rose-500 border-transparent text-white shadow-violet-500/25'
              : 'bg-gradient-to-r from-blue-50 via-violet-50 to-rose-50 dark:from-blue-500/15 dark:via-violet-500/15 dark:to-rose-500/15 border-violet-200/90 dark:border-white/15 text-slate-800 dark:text-slate-100 hover:border-violet-400'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Browse Hobbies
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${browserOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* Colorful Moving Ambient Rounded Hobby Chips (no '+' prefix) */}
      {!browserOpen && quickChips.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {quickChips.map((s) => {
            const palette = getPalette(s);
            return (
              <button
                key={s}
                type="button"
                disabled={atLimit}
                onClick={() => toggleTag(s)}
                className={`animate-gradient-pan px-4 py-1.5 rounded-full border bg-gradient-to-r text-xs font-semibold shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all disabled:opacity-40 disabled:hover:translate-y-0 cursor-pointer ${palette.idle}`}
              >
                {s}
              </button>
            );
          })}
        </div>
      )}

      {/* Dynamic Ambient Colorful Pop-up Grid of All Hobbies */}
      {browserOpen && (
        <div
          role="region"
          aria-label="Browse all hobbies"
          className="animate-pop-in relative overflow-hidden rounded-2xl p-[1.5px] bg-gradient-to-r from-blue-400/70 via-violet-400/70 to-rose-400/70 animate-gradient-pan depth-card-strong"
        >
          <div className="relative rounded-[15px] bg-white/95 dark:bg-[#0F162A]/95 backdrop-blur-xl p-4 space-y-3 overflow-hidden">
            {/* Soft drifting ambient color glow behind hobby pills */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -left-10 w-36 h-36 rounded-full bg-blue-300/25 blur-2xl animate-orb-drift"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 -right-10 w-36 h-36 rounded-full bg-rose-300/25 blur-2xl animate-orb-drift-alt"
            />

            <div className="relative flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Tap up to {MAX_INTEREST_TAGS} hobbies you enjoy
              </span>
              <button
                type="button"
                onClick={() => setBrowserOpen(false)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-300 hover:underline cursor-pointer"
              >
                Done
              </button>
            </div>

            <div className="relative flex flex-wrap gap-2 max-h-52 overflow-y-auto pr-1 py-0.5">
              {HOBBY_SUGGESTIONS.map((hobby) => {
                const selected = value.some(
                  (t) => t.toLowerCase() === hobby.toLowerCase()
                );
                const palette = getPalette(hobby);
                return (
                  <button
                    key={hobby}
                    type="button"
                    disabled={!selected && atLimit}
                    onClick={() => toggleTag(hobby)}
                    className={`animate-gradient-pan px-4 py-1.5 rounded-full border bg-gradient-to-r text-xs font-semibold shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer disabled:opacity-35 disabled:hover:translate-y-0 ${
                      selected ? `${palette.active} scale-[1.03]` : palette.idle
                    }`}
                  >
                    {hobby}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {error && (
        <p className="animate-error-in text-xs font-medium text-rose-600 dark:text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
