import React from 'react';
import { Flag, Home, Lock, Mic } from 'lucide-react';
import type { Gender, PrivateUserProfile } from '../shared/types';
import { formatShortDuration } from '../shared/rules';
import { ProfileAvatar } from '../client/avatars';

export interface EndedCallSummary {
  roomId: string;
  partnerId: string;
  partnerName: string;
  partnerUsername: string;
  partnerAvatarId: string;
  partnerGender: Gender;
  durationSec: number;
  reason: 'timeout' | 'ended_by_you' | 'partner_left' | 'account_deleted';
}

interface CallEndedCardProps {
  me: PrivateUserProfile;
  summary: EndedCallSummary;
  onTalkAgain: () => void;
  onHome: () => void;
  onReport: () => void;
}

const CALL_ENDED_QUOTES: readonly { en: string; bn: string }[] = [
  {
    en: '“Say what is kind, and leave a calm echo behind.”',
    bn: 'ভালো কথা সবসময় মনে থেকে যায়।',
  },
  {
    en: '“A brief voice can brighten an entire evening.”',
    bn: 'অল্প সময়ের গল্পও কখনো অনেক আপন হয়ে ওঠে।',
  },
  {
    en: '“Every conversation teaches us to listen a little better.”',
    bn: 'প্রতিটা আলাপই নতুন এক অভিজ্ঞতা।',
  },
];

export function CallEndedCard({
  me,
  summary,
  onTalkAgain,
  onHome,
  onReport,
}: CallEndedCardProps) {
  const meIsMale = me.gender === 'male';
  const partnerIsMale = summary.partnerGender === 'male';

  const subtitle =
    summary.reason === 'timeout'
      ? 'Your five-minute call ended.'
      : summary.reason === 'ended_by_you'
        ? 'You ended the call.'
        : summary.reason === 'account_deleted'
          ? 'The other member left Blind Confession.'
          : 'They left the call.';

  const quoteIdx =
    summary.roomId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
    CALL_ENDED_QUOTES.length;
  const quote = CALL_ENDED_QUOTES[quoteIdx];

  return (
    <section
      aria-label="Call ended summary"
      className="animate-pop-in w-full max-w-md mx-auto rounded-[2rem] bg-[#FBF7EF]/92 dark:bg-[#0E132B]/90 backdrop-blur-xl border border-[#E2D8C7] dark:border-cyan-400/25 depth-card-strong px-6 py-9 sm:px-8 sm:py-10 text-center"
    >
      {/* Overlapping Pair of Avatars */}
      <div className="flex items-center justify-center mb-6">
        <div className="relative flex items-center -space-x-4">
          <div
            className={`relative z-10 rounded-full p-1 bg-[#FBF7EF] dark:bg-[#0E132B] shadow-lg ${
              meIsMale
                ? 'ring-2 ring-blue-500/75 dark:ring-cyan-400/80'
                : 'ring-2 ring-rose-500/75 dark:ring-pink-400/80'
            }`}
          >
            <ProfileAvatar
              avatarId={me.avatarId}
              gender={me.gender}
              alt="Your avatar"
              className="w-20 h-20 sm:w-22 sm:h-22"
            />
          </div>
          <div
            className={`relative z-20 rounded-full p-1 bg-[#FBF7EF] dark:bg-[#0E132B] shadow-lg ${
              partnerIsMale
                ? 'ring-2 ring-blue-500/75 dark:ring-cyan-400/80'
                : 'ring-2 ring-rose-500/75 dark:ring-pink-400/80'
            }`}
          >
            <ProfileAvatar
              avatarId={summary.partnerAvatarId}
              gender={summary.partnerGender}
              alt={`${summary.partnerName} avatar`}
              className="w-20 h-20 sm:w-22 sm:h-22"
            />
          </div>
        </div>
      </div>

      {/* Title & Reason */}
      <h1 className="font-display text-3xl sm:text-[2.1rem] font-bold tracking-tight text-slate-900 dark:text-white">
        Call ended
      </h1>
      <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
        {subtitle}
      </p>

      {/* Duration Pill */}
      <div className="mt-5 inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#F1E9DA] dark:bg-white/10 border border-[#E2D8C7] dark:border-cyan-400/20 text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
        {formatShortDuration(summary.durationSec)}
        <span className="mx-2 text-slate-400">·</span>
        <span className="text-slate-700 dark:text-slate-200">Blind Confession</span>
      </div>

      {/* Daily Minutes Left */}
      <p className="mt-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
        {me.dailyMinutesRemaining} min left today
      </p>

      {/* Privacy Lock Notice */}
      <div className="mt-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-400">
        <Lock className="w-3.5 h-3.5 shrink-0" />
        <span>Nothing from this call was saved</span>
      </div>

      {/* Short Tasteful Quote */}
      <div className="mt-6 pt-5 border-t border-[#E2D8C7] dark:border-white/10 space-y-1">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {quote.en}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {quote.bn}
        </p>
      </div>

      {/* Primary Bouncy Action */}
      <button
        type="button"
        onClick={onTalkAgain}
        className="animate-cta-bounce btn-sheen mt-7 w-full h-14 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-500 to-rose-500 text-white font-display font-bold text-base sm:text-lg inline-flex items-center justify-center gap-2.5 shadow-xl shadow-blue-600/25 dark:shadow-rose-900/35 transition-transform duration-200 cursor-pointer"
      >
        <Mic className="w-5 h-5" />
        Talk to someone new
      </button>

      {/* Secondary Row: Home & Report */}
      <div className="mt-3.5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onHome}
          className="h-12 rounded-2xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200 dark:border-white/12 text-slate-800 dark:text-slate-100 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Home className="w-4 h-4 text-slate-500 dark:text-slate-300" />
          Home
        </button>
        <button
          type="button"
          onClick={onReport}
          className="h-12 rounded-2xl bg-rose-50/70 dark:bg-rose-500/10 hover:bg-rose-100/80 dark:hover:bg-rose-500/20 border border-rose-200/90 dark:border-rose-400/25 text-rose-600 dark:text-rose-300 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Flag className="w-4 h-4" />
          Report
        </button>
      </div>
    </section>
  );
}
