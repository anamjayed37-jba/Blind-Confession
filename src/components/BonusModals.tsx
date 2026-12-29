import React, { useState } from 'react';
import { Check, Copy, Gift, Tv, Users, X } from 'lucide-react';
import type { PrivateUserProfile } from '../shared/types';
import { AD_BONUS_MINUTES, REFERRAL_BONUS_MINUTES } from '../shared/rules';

interface ReferralModalProps {
  user: PrivateUserProfile;
  onClose: () => void;
}

export function ReferralModal({ user, onClose }: ReferralModalProps) {
  const [copied, setCopied] = useState(false);

  const referralUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${encodeURIComponent(user.referralCode)}`
      : `/?ref=${encodeURIComponent(user.referralCode)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.getElementById('referral-link-input') as HTMLInputElement | null;
      if (input) {
        input.select();
        document.execCommand?.('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#E6DDCB]/55 dark:bg-[#040614]/75 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="referral-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-[2rem] sm:rounded-[2rem] bg-[#FBF6EC] dark:bg-[#0E132B]/95 border border-[#E2D8C7] dark:border-cyan-400/30 shadow-2xl dark:shadow-[0_0_55px_-12px_rgba(236,72,153,0.38)] p-6 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#D7CCB8] dark:bg-white/20 mx-auto mb-4" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-400 to-rose-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="referral-modal-title"
                className="font-display text-xl font-bold text-slate-900 dark:text-white"
              >
                Invite Friends &amp; Earn
              </h2>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                +{REFERRAL_BONUS_MINUTES} bonus min for every new signup
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close referral dialog"
            className="w-9 h-9 rounded-full bg-[#EFE7D8] dark:bg-white/10 hover:bg-[#E5DAC6] dark:hover:bg-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          Share your link below. Whenever a friend opens it and creates an account, you immediately get{' '}
          <strong className="text-emerald-700 dark:text-emerald-300">
            +{REFERRAL_BONUS_MINUTES} extra minutes
          </strong>{' '}
          for today. Daily minutes reset every night at 12:00 AM.
        </p>

        {/* Stats Row */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#F2EBDC] dark:bg-white/5 border border-[#E2D8C7] dark:border-white/10 p-3.5 text-center">
            <div className="text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums">
              {user.referralCount}
            </div>
            <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 mt-0.5">
              <Users className="w-3 h-3" />
              Friends joined
            </div>
          </div>
          <div className="rounded-2xl bg-[#F2EBDC] dark:bg-white/5 border border-[#E2D8C7] dark:border-white/10 p-3.5 text-center">
            <div className="text-2xl font-display font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              +{user.referralBonusMinutesToday} min
            </div>
            <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">
              Bonus earned today
            </div>
          </div>
        </div>

        {/* Copyable Link */}
        <div className="mt-4 space-y-2">
          <label
            htmlFor="referral-link-input"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Your personal invite link
          </label>
          <div className="flex items-center gap-2">
            <input
              id="referral-link-input"
              type="text"
              readOnly
              value={referralUrl}
              className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-white dark:bg-[#070A1B] border border-[#DFD5C3] dark:border-cyan-400/25 text-xs font-mono text-slate-800 dark:text-cyan-200 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className={`h-11 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gradient-to-r from-orange-500 to-rose-500 hover:brightness-105 text-white shadow-md'
              }`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center pt-1">
            বন্ধুদের লিংক পাঠাও — অ্যাকাউন্ট খুললেই +১০ মিনিট বোনাস!
          </p>
        </div>
      </div>
    </div>
  );
}

interface WatchAdModalProps {
  onOpenReferral: () => void;
  onClose: () => void;
}

export function WatchAdModal({ onOpenReferral, onClose }: WatchAdModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#E6DDCB]/55 dark:bg-[#040614]/75 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="watch-ad-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm rounded-t-[2rem] sm:rounded-[2rem] bg-[#FBF6EC] dark:bg-[#0E132B]/95 border border-[#E2D8C7] dark:border-fuchsia-400/30 shadow-2xl dark:shadow-[0_0_55px_-12px_rgba(236,72,153,0.38)] p-6 text-center animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#D7CCB8] dark:bg-white/20 mx-auto mb-5" aria-hidden="true" />

        <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-400/30 flex items-center justify-center mx-auto mb-4">
          <Tv className="w-8 h-8" />
        </div>

        <h2
          id="watch-ad-modal-title"
          className="font-display text-2xl font-bold text-slate-900 dark:text-white"
        >
          No ads available right now
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Ad rewards are coming soon! Once enabled, watching a short ad will add{' '}
          <strong className="text-emerald-700 dark:text-emerald-300">
            +{AD_BONUS_MINUTES} bonus minutes
          </strong>{' '}
          to your daily limit.
        </p>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          শীঘ্রই এখানে অ্যাড চালু হবে — অ্যাড দেখে +{AD_BONUS_MINUTES} মিনিট বোনাস পাবেন।
        </p>

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReferral();
            }}
            className="w-full h-12 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 hover:brightness-105 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            Invite a friend instead (+{REFERRAL_BONUS_MINUTES} min)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-2xl bg-[#EFE7D8] dark:bg-white/10 hover:bg-[#E5DAC6] dark:hover:bg-white/15 text-slate-800 dark:text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
