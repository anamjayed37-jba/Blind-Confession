import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, X } from 'lucide-react';
import { calculateAgeAndCheckAdult } from '../shared/rules';

interface IosDatePickerProps {
  id: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (next: string) => void;
  hasError?: boolean;
  isMale?: boolean;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const ITEM_HEIGHT = 44;

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function formatReadableDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const monthName = MONTHS[m - 1];
  if (!monthName) return iso;
  return `${d} ${monthName} ${y}`;
}

function parseIsoParts(iso: string): { year: number; month: number; day: number } {
  const currentYear = new Date().getFullYear();
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    return { year: y, month: m - 1, day: d };
  }
  return { year: currentYear - 22, month: 4, day: 15 };
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function WheelColumn({
  label,
  items,
  selectedIndex,
  onSelect,
}: {
  label: string;
  items: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const isUserScrolling = useRef(false);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || isUserScrolling.current) return;
    el.scrollTo({ top: selectedIndex * ITEM_HEIGHT, behavior: 'auto' });
  }, [selectedIndex, items.length]);

  useEffect(() => {
    return () => {
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
    };
  }, []);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    isUserScrolling.current = true;
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      const idx = Math.max(
        0,
        Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT))
      );
      isUserScrolling.current = false;
      if (idx !== selectedIndex) {
        onSelect(idx);
      }
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
    }, 90);
  }

  function handleItemClick(idx: number) {
    const el = scrollRef.current;
    onSelect(idx);
    if (el) {
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
    }
  }

  return (
    <div className="flex flex-col items-center flex-1 min-w-0">
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
        {label}
      </span>
      <div
        className="relative w-full h-[220px] overflow-hidden select-none"
        style={{
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 22%, black 40%, black 60%, rgba(0,0,0,0.45) 78%, transparent 100%)',
          maskImage:
            'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 22%, black 40%, black 60%, rgba(0,0,0,0.45) 78%, transparent 100%)',
        }}
      >
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          role="listbox"
          aria-label={label}
          className="h-full overflow-y-auto snap-y snap-mandatory no-scrollbar px-1"
          style={{ scrollbarWidth: 'none' }}
        >
          {/* Top spacer (2 items) */}
          <div style={{ height: ITEM_HEIGHT * 2 }} aria-hidden="true" />
          {items.map((item, idx) => {
            const dist = Math.abs(idx - selectedIndex);
            const active = dist === 0;
            return (
              <button
                key={`${label}-${item}`}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleItemClick(idx)}
                style={{ height: ITEM_HEIGHT }}
                className={`w-full snap-center flex items-center justify-center rounded-xl transition-all duration-150 cursor-pointer tabular-nums truncate px-1 ${
                  active
                    ? 'text-[16px] font-bold text-slate-900 dark:text-white scale-105'
                    : dist === 1
                      ? 'text-[14px] font-medium text-slate-500 dark:text-slate-400'
                      : 'text-[13px] text-slate-400/75 dark:text-slate-500/75'
                }`}
              >
                {item}
              </button>
            );
          })}
          {/* Bottom spacer (2 items) */}
          <div style={{ height: ITEM_HEIGHT * 2 }} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

export function IosDatePicker({
  id,
  value,
  onChange,
  hasError = false,
  isMale = true,
}: IosDatePickerProps) {
  const [open, setOpen] = useState(false);

  const currentYear = new Date().getFullYear();
  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear; y >= 1940; y--) {
      list.push(y);
    }
    return list;
  }, [currentYear]);

  const [draftYear, setDraftYear] = useState(() => parseIsoParts(value).year);
  const [draftMonth, setDraftMonth] = useState(() => parseIsoParts(value).month);
  const [draftDay, setDraftDay] = useState(() => parseIsoParts(value).day);

  function openPicker() {
    const parts = parseIsoParts(value);
    setDraftYear(parts.year);
    setDraftMonth(parts.month);
    setDraftDay(parts.day);
    setOpen(true);
  }

  const maxDay = getDaysInMonth(draftYear, draftMonth);
  const clampedDay = Math.min(draftDay, maxDay);

  const days = useMemo(
    () => Array.from({ length: maxDay }, (_, i) => String(i + 1).padStart(2, '0')),
    [maxDay]
  );

  const yearLabels = useMemo(() => years.map((y) => String(y)), [years]);
  const selectedYearIdx = Math.max(0, years.indexOf(draftYear));

  const previewIso = toIsoDate(draftYear, draftMonth, clampedDay);
  const agePreview = calculateAgeAndCheckAdult(previewIso);

  function handleSave() {
    onChange(previewIso);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={openPicker}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={hasError}
        className={`w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1020] border text-left flex items-center justify-between gap-3 transition-all cursor-pointer focus:outline-none ${
          hasError
            ? 'border-rose-400 ring-2 ring-rose-500/15'
            : 'border-slate-200 dark:border-white/10 hover:border-blue-400 focus:border-blue-500'
        }`}
      >
        <span
          className={`text-sm tabular-nums truncate ${
            value
              ? 'font-medium text-slate-900 dark:text-white'
              : 'text-slate-400'
          }`}
        >
          {value ? formatReadableDate(value) : 'Tap to choose Month · Day · Year'}
        </span>
        <span
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
            isMale
              ? 'bg-blue-100/80 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300'
              : 'bg-rose-100/80 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300'
          }`}
        >
          <Calendar className="w-4 h-4" />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select birth date"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/30 dark:bg-black/60 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white/82 dark:bg-[#151D33]/88 backdrop-blur-2xl border border-white/80 dark:border-white/15 shadow-2xl shadow-blue-950/20 overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>

              <div className="text-center">
                <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Birth Date
                </div>
                <div
                  className={`text-[11px] font-semibold tabular-nums ${
                    agePreview.isAdult
                      ? 'text-emerald-600 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {agePreview.valid
                    ? agePreview.isAdult
                      ? `${agePreview.ageYears} years old`
                      : `Age ${agePreview.ageYears} · Must be 18+`
                    : 'Choose date'}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSave}
                className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shadow-md transition-transform active:scale-95 cursor-pointer ${
                  isMale
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-500 shadow-blue-500/25'
                    : 'bg-gradient-to-r from-rose-500 to-pink-500 shadow-rose-500/25'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                Save
              </button>
            </div>

            {/* iPhone Frosted Wheel Picker Stage */}
            <div className="relative px-4 py-5 bg-gradient-to-b from-blue-50/40 via-white/30 to-rose-50/40 dark:from-blue-950/20 dark:via-transparent dark:to-rose-950/20">
              {/* Centered frosted highlight lens band */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-4 top-1/2 -translate-y-1/2 mt-2.5 h-[44px] rounded-2xl border backdrop-blur-md shadow-inner ${
                  isMale
                    ? 'bg-blue-500/[0.08] border-blue-400/35'
                    : 'bg-rose-500/[0.08] border-rose-400/35'
                }`}
              />

              <div className="relative z-10 flex items-center gap-1.5">
                <WheelColumn
                  label="Month"
                  items={MONTHS}
                  selectedIndex={draftMonth}
                  onSelect={setDraftMonth}
                />
                <WheelColumn
                  label="Day"
                  items={days}
                  selectedIndex={clampedDay - 1}
                  onSelect={(idx) => setDraftDay(idx + 1)}
                />
                <WheelColumn
                  label="Year"
                  items={yearLabels}
                  selectedIndex={selectedYearIdx}
                  onSelect={(idx) => setDraftYear(years[idx])}
                />
              </div>
            </div>

            <div className="px-5 pb-5 pt-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
              Scroll or tap Month, Day, and Year · Locked after account creation
            </div>
          </div>
        </div>
      )}
    </>
  );
}
