import type { Gender, RpsChoice, TttCell, VoiceEffect } from './types';

export const CALL_DURATION_SECONDS = 300; // 5 minutes
export const DAILY_BASE_MINUTES = 50;
export const DAILY_BASE_SECONDS = DAILY_BASE_MINUTES * 60; // 3000 seconds
export const REFERRAL_BONUS_MINUTES = 10;
export const REFERRAL_BONUS_SECONDS = REFERRAL_BONUS_MINUTES * 60;
export const AD_BONUS_MINUTES = 10;
export const DAILY_TIMEZONE = 'Asia/Dhaka'; // UTC+6 midnight reset

export const MAX_INTEREST_TAGS = 5;
export const MAX_INTEREST_LENGTH = 24;
export const MAX_BIO_LENGTH = 260;
export const MAX_BIO_WORDS = 20;
export const MIN_AGE_YEARS = 18;

export interface VoiceEffectOption {
  id: VoiceEffect;
  label: string;
  bnLabel: string;
  shortDesc: string;
}

export const VOICE_EFFECT_OPTIONS: readonly VoiceEffectOption[] = [
  {
    id: 'alien',
    label: 'Alien',
    bnLabel: 'এলিয়েন',
    shortDesc: 'Space wobble & sci-fi warble',
  },
  {
    id: 'robot',
    label: 'Robot',
    bnLabel: 'রোবোটিক',
    shortDesc: 'Metallic synth vocoder tone',
  },
  {
    id: 'elder',
    label: 'Elder',
    bnLabel: 'বৃদ্ধ',
    shortDesc: 'Deep, heavy older voice',
  },
  {
    id: 'ghost',
    label: 'Ghost',
    bnLabel: 'ঘোস্ট',
    shortDesc: 'Echoing horror whisper',
  },
  {
    id: 'funny',
    label: 'Funny Deep',
    bnLabel: 'ফানি ভয়েস',
    shortDesc: 'Silly lowered bouncy tone',
  },
];

export function getDhakaDayKey(date: Date = new Date()): string {
  // Asia/Dhaka is fixed UTC+06:00 (no DST)
  const shifted = new Date(date.getTime() + 6 * 3600_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextDhakaMidnightIso(now: Date = new Date()): string {
  const shiftedMs = now.getTime() + 6 * 3600_000;
  const shifted = new Date(shiftedMs);
  const nextMidnightShifted = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return new Date(nextMidnightShifted - 6 * 3600_000).toISOString();
}

export function computeDailyQuota(
  usedSecondsToday: number,
  referralBonusSecondsToday: number,
  adBonusSecondsToday: number = 0
): {
  limitSeconds: number;
  remainingSeconds: number;
  limitMinutes: number;
  remainingMinutes: number;
  referralBonusMinutes: number;
} {
  const safeUsed = Math.max(0, Math.floor(usedSecondsToday || 0));
  const safeRef = Math.max(0, Math.floor(referralBonusSecondsToday || 0));
  const safeAd = Math.max(0, Math.floor(adBonusSecondsToday || 0));
  const limitSeconds = DAILY_BASE_SECONDS + safeRef + safeAd;
  const remainingSeconds = Math.max(0, limitSeconds - safeUsed);
  return {
    limitSeconds,
    remainingSeconds,
    limitMinutes: Math.round(limitSeconds / 60),
    remainingMinutes: Math.ceil(remainingSeconds / 60),
    referralBonusMinutes: Math.round(safeRef / 60),
  };
}

export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return clean.length >= 4 && clean.length <= 24 ? clean : null;
}

export const HOBBY_SUGGESTIONS: readonly string[] = [
  'Music',
  'Movies',
  'Cricket',
  'Football',
  'Travel',
  'Coffee',
  'Tea',
  'Books',
  'Poetry',
  'Gaming',
  'Photography',
  'Singing',
  'Drawing',
  'Cooking',
  'Anime',
  'K-Drama',
  'Late-Night Talks',
  'Rain',
  'Fitness',
  'Tech',
  'Memes',
  'Stargazing',
  'Cycling',
  'Podcasts',
];

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function truncateToMaxWords(text: string, maxWords: number = MAX_BIO_WORDS): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const words = trimmed.split(/\s+/);
  if (words.length <= maxWords) return trimmed;
  return words.slice(0, maxWords).join(' ');
}

export const TRUTH_PROMPTS: readonly string[] = [
  'What is a tiny green flag that immediately makes you smile about someone?',
  'Have you ever had a crush on someone purely because of their voice?',
  'What is the most spontaneous thing you have ever done late at night?',
  'If you could confess one harmless secret right now, what would it be?',
  'What song instantly puts you in a hopeless romantic mood?',
  'What is the best compliment a stranger has ever given you?',
  'Do you fall faster for humor, deep late-night talks, or kindness?',
  'What is a movie scene you secretly wish would happen to you?',
  'Who was your very first celebrity crush and why?',
  'What is the one thing about yourself that takes people a while to notice?',
  'If this 5-minute call went amazingly, what would our first hangout be?',
  'What is your biggest guilty pleasure snack at midnight?',
  'Have you ever texted someone and immediately regretted it two seconds later?',
  'What makes someone unforgettable to you after just one conversation?',
];

export const DARE_PROMPTS: readonly string[] = [
  'Give your best dramatic movie-trailer intro for your life in 15 seconds.',
  'Describe your ideal rainy evening in three words — without pausing.',
  'Share the most honest, sweet compliment you can think of right now.',
  'Hum the chorus of your favorite song and let the other person guess it.',
  'Confess your most unpopular food opinion like you are on trial.',
  'Speak in your calmest radio-host voice for the next 30 seconds.',
  'Tell a two-sentence story about your funniest recent moment.',
  'Say the first word that comes to mind for: Coffee, Rain, Midnight, Crush, Music.',
  'Rate your current mood on a scale of 1 to 10 and invent a quirky reason why.',
  'Share one bold bucket-list dream you have not told many people.',
  'Try not to laugh while delivering the cheesiest pickup line you know.',
  'Describe the color of your current mood as a weather forecast.',
];

export const TALK_ABOUT_PROMPTS: readonly string[] = [
  'Which season do you like most, and why?',
  'Cha or coffee on a rainy afternoon?',
  'What song always fixes a bad mood?',
  'If you had a free weekend anywhere in Bangladesh, where would you go?',
  'Are you a late-night thinker or an early morning person?',
  'What is a movie or series you can happily rewatch anytime?',
  'Street food you could eat every single week without getting bored?',
  'What small habit instantly makes you feel calm?',
  'Do you prefer quiet mountains, loud cities, or endless sea waves?',
  'What is one thing that made you smile today?',
  'Books, podcasts, or just random late-night talks?',
  'What is your favorite childhood memory from a rainy day?',
  'If you could learn one skill overnight, what would it be?',
  'What kind of humor makes you laugh the hardest?',
];

export function pickTalkAboutPrompt(previousPrompt: string | null = null): string {
  const filtered = previousPrompt
    ? TALK_ABOUT_PROMPTS.filter((p) => p !== previousPrompt)
    : TALK_ABOUT_PROMPTS;
  const pool = filtered.length > 0 ? filtered : TALK_ABOUT_PROMPTS;
  return pool[Math.floor(Math.random() * pool.length)];
}

const HOBBY_BADGE_STYLES: readonly string[] = [
  'bg-blue-100/90 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-400/30',
  'bg-rose-100/90 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-400/30',
  'bg-violet-100/90 text-violet-700 border-violet-200 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-400/30',
  'bg-emerald-100/90 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/30',
  'bg-amber-100/90 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/30',
  'bg-cyan-100/90 text-cyan-800 border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-400/30',
];

export function hobbyChipStyleClass(label: string): string {
  let hash = 0;
  for (let i = 0; i < label.length; i++) {
    hash = (hash * 31 + label.charCodeAt(i)) % HOBBY_BADGE_STYLES.length;
  }
  return HOBBY_BADGE_STYLES[Math.abs(hash) % HOBBY_BADGE_STYLES.length];
}

export interface AgeCheckResult {
  valid: boolean;
  isAdult: boolean;
  ageYears: number;
  error?: string;
}

export function calculateAgeAndCheckAdult(
  birthDateStr: string,
  referenceDate: Date = new Date()
): AgeCheckResult {
  if (!birthDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(birthDateStr)) {
    return {
      valid: false,
      isAdult: false,
      ageYears: 0,
      error: 'Please enter a valid birth date (YYYY-MM-DD).',
    };
  }

  const [yStr, mStr, dStr] = birthDateStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);

  const dob = new Date(Date.UTC(year, month - 1, day));
  if (
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return {
      valid: false,
      isAdult: false,
      ageYears: 0,
      error: 'That calendar date does not exist.',
    };
  }

  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth() + 1;
  const refDay = referenceDate.getUTCDate();

  if (dob.getTime() > Date.UTC(refYear, refMonth - 1, refDay)) {
    return {
      valid: false,
      isAdult: false,
      ageYears: 0,
      error: 'Birth date cannot be in the future.',
    };
  }

  if (year < 1900) {
    return {
      valid: false,
      isAdult: false,
      ageYears: 0,
      error: 'Please enter a birth year after 1900.',
    };
  }

  let age = refYear - year;
  if (refMonth < month || (refMonth === month && refDay < day)) {
    age -= 1;
  }

  if (age < MIN_AGE_YEARS) {
    return {
      valid: true,
      isAdult: false,
      ageYears: age,
      error: 'Blind Confession is strictly 18+ only.',
    };
  }

  return {
    valid: true,
    isAdult: true,
    ageYears: age,
  };
}

export function sanitizeInterests(raw: unknown): { tags: string[]; error?: string } {
  if (!Array.isArray(raw)) {
    return { tags: [] };
  }
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().replace(/\s+/g, ' ').slice(0, MAX_INTEREST_LENGTH);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(cleaned);
    if (tags.length >= MAX_INTEREST_TAGS) {
      break;
    }
  }
  return { tags };
}

export function validateEmailFormat(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) && trimmed.length <= 120;
}

export function validateUsernameFormat(username: string): boolean {
  const trimmed = username.trim();
  return /^[a-zA-Z0-9._-]{3,24}$/.test(trimmed);
}

export function canPairGenders(a: Gender, b: Gender): boolean {
  return (a === 'male' && b === 'female') || (a === 'female' && b === 'male');
}

export function formatCountdown(remainingSeconds: number): string {
  const clamped = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatShortDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const TTT_WIN_LINES: readonly number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export interface TttEvalResult {
  winnerSymbol: 'X' | 'O' | null;
  winningLine: number[] | null;
  isDraw: boolean;
}

export function evaluateTicTacToe(board: readonly TttCell[]): TttEvalResult {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    const cell = board[a];
    if (cell && cell === board[b] && cell === board[c]) {
      return {
        winnerSymbol: cell,
        winningLine: [...line],
        isDraw: false,
      };
    }
  }
  const full = board.every((cell) => cell === 'X' || cell === 'O');
  return {
    winnerSymbol: null,
    winningLine: null,
    isDraw: full,
  };
}

export function resolveRpsRound(
  choiceA: RpsChoice,
  choiceB: RpsChoice
): 'a' | 'b' | 'draw' {
  if (choiceA === choiceB) return 'draw';
  if (
    (choiceA === 'rock' && choiceB === 'scissors') ||
    (choiceA === 'paper' && choiceB === 'rock') ||
    (choiceA === 'scissors' && choiceB === 'paper')
  ) {
    return 'a';
  }
  return 'b';
}

export function summarizeUserAgent(ua: string): string {
  const s = ua || '';
  let os = 'Unknown OS';
  if (/Android/i.test(s)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(s)) os = 'iOS';
  else if (/Windows/i.test(s)) os = 'Windows';
  else if (/Mac OS X/i.test(s)) os = 'macOS';
  else if (/Linux/i.test(s)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/Chrome\//i.test(s) && !/Edg\//i.test(s)) browser = 'Chrome';
  else if (/Firefox\//i.test(s)) browser = 'Firefox';
  else if (/Safari\//i.test(s) && !/Chrome\//i.test(s)) browser = 'Safari';

  const form = /Mobile|Android|iPhone/i.test(s) ? 'Mobile' : 'Desktop';
  return `${form} · ${browser} on ${os}`;
}

export function pickRandomPrompt(
  mode: 'truth' | 'dare',
  previousPrompt: string | null = null
): string {
  const deck = mode === 'truth' ? TRUTH_PROMPTS : DARE_PROMPTS;
  const filtered = previousPrompt ? deck.filter((p) => p !== previousPrompt) : deck;
  const pool = filtered.length > 0 ? filtered : deck;
  return pool[Math.floor(Math.random() * pool.length)];
}
