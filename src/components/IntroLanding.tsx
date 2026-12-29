import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Flame,
  Gamepad2,
  Heart,
  LogIn,
  MessageCircle,
  Mic,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  BOY_GIRL_TALK_URL,
  LIGHT_HERO_IMAGE_URL,
  ProfileAvatar,
} from '../client/avatars';
import { AnimatedGamesStage } from './AnimatedGamesStage';

interface IntroLandingProps {
  onJoin: () => void;
  onLogin: () => void;
}

const ROTATING_QUOTES = [
  {
    en: 'Never seen, yet truly heard.',
    bn: 'না দেখেই, মনের সব কথা।',
  },
  {
    en: 'Five minutes can turn a stranger into a favorite story.',
    bn: 'মাত্র পাঁচ মিনিটেই অচেনা মানুষ হয়ে উঠুক পরিচিত গল্প।',
  },
  {
    en: 'Talk, laugh, and let the voice say what words hide.',
    bn: 'কথা হোক, হাসি হোক, কণ্ঠেই শুরু হোক নতুন আড্ডা।',
  },
  {
    en: 'No pressure, no profiles to chase — just real conversation.',
    bn: 'কোনো ভনিতা নেই, শুধুই প্রাণখোলা কথোপকথন।',
  },
];

const EQ_BARS = [
  { height: 'h-3', delay: '0ms' },
  { height: 'h-6', delay: '140ms' },
  { height: 'h-4', delay: '280ms' },
  { height: 'h-7', delay: '90ms' },
  { height: 'h-5', delay: '210ms' },
  { height: 'h-3', delay: '340ms' },
];

const NAV_ITEMS = [
  {
    href: '#stories',
    label: 'How It Feels',
    icon: Sparkles,
    activeClass: 'hover:text-blue-700 hover:bg-blue-50/90',
    iconClass: 'text-blue-500',
  },
  {
    href: '#games',
    label: 'Play Together',
    icon: Gamepad2,
    activeClass: 'hover:text-rose-600 hover:bg-rose-50/90',
    iconClass: 'text-rose-500',
  },
  {
    href: '#guidelines-preview',
    label: 'Guidelines',
    icon: ShieldCheck,
    activeClass: 'hover:text-emerald-700 hover:bg-emerald-50/90',
    iconClass: 'text-emerald-500',
  },
];

function RevealOnScroll({
  children,
  className = '',
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -36px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`reveal-section ${visible ? 'reveal-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function IntroLanding({ onJoin, onLogin }: IntroLandingProps) {
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % ROTATING_QUOTES.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const currentQuote = ROTATING_QUOTES[quoteIdx];

  return (
    <div className="min-h-dvh bg-[#F3ECE0] text-slate-900 flex flex-col overflow-x-hidden relative">
      {/* Subtle Drifting Colorful Ambient Orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-orb-drift absolute -top-24 -left-24 w-[440px] h-[440px] rounded-full bg-blue-300/20 blur-3xl" />
        <div className="animate-orb-drift-alt absolute top-16 -right-24 w-[420px] h-[420px] rounded-full bg-rose-300/20 blur-3xl" />
        <div className="animate-orb-drift absolute bottom-10 left-1/3 w-[380px] h-[380px] rounded-full bg-amber-200/35 blur-3xl" />
      </div>

      {/* Stylish Dynamic Glass Header (no dark mode toggle before login, no analytics, no 18+ tag) */}
      <header
        className={`sticky top-0 z-30 w-full transition-all duration-300 ${
          scrolled
            ? 'px-3 sm:px-6 pt-2.5'
            : 'px-0 pt-0'
        }`}
      >
        <div
          className={`max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 transition-all duration-300 ${
            scrolled
              ? 'rounded-2xl bg-[#FBF7EF]/90 backdrop-blur-xl border border-[#E2D8C7] shadow-lg shadow-amber-950/[0.08]'
              : 'bg-[#FBF7EF]/80 backdrop-blur-md border-b border-[#E2D8C7]/80'
          }`}
        >
          {/* Brand Wordmark with lively voice badge */}
          <a
            href="#"
            className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-violet-500 to-rose-500 animate-gradient-pan text-white flex items-center justify-center shadow-md shadow-blue-600/25 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
              <Mic className="w-4 h-4" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              <span className="text-blue-600">Blind</span>{' '}
              <span className="text-rose-500">Confession</span>
            </span>
          </a>

          {/* Dynamic Pill Navigation Track */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1 p-1.5 rounded-2xl bg-[#EFE7D8]/90 border border-[#E2D8C7] shadow-inner shadow-amber-950/[0.03]"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`group inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm whitespace-nowrap shrink-0 ${item.activeClass}`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 ${item.iconClass}`}
                  />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          {/* Upgraded Sign In & Join Buttons */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onLogin}
              className="group hidden sm:inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#FBF7EF] hover:bg-[#EFE7D8] border border-[#E0D5C2] hover:border-blue-300 text-sm font-semibold text-slate-700 hover:text-blue-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={onJoin}
              className="btn-sheen group inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-500 to-rose-500 animate-gradient-pan text-white text-sm font-bold shadow-md shadow-blue-600/25 hover:shadow-lg hover:shadow-rose-500/25 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Join</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full">
        {/* HERO — Immediately visible above the fold */}
        <section className="max-w-7xl mx-auto px-5 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-5 space-y-6">
              <p className="inline-flex items-center gap-2 text-sm font-medium text-slate-600">
                <span className="text-blue-600 font-semibold">Voice Conversations</span>
                <span className="text-slate-300">·</span>
                <span className="text-rose-600 font-medium">অচেনা কণ্ঠে, আপন গল্প</span>
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-slate-900 leading-[1.06] text-balance">
                Two unfamiliar voices.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-violet-500 to-rose-500 animate-gradient-pan">
                  Five honest minutes.
                </span>
              </h1>

              {/* Elevated Floating Rotating Quote Box */}
              <div className="animate-float rounded-2xl p-[1.5px] bg-gradient-to-r from-blue-400/75 via-violet-300/70 to-rose-400/75 animate-gradient-pan depth-card-strong">
                <div className="rounded-[15px] bg-[#FBF7EF]/95 backdrop-blur-sm px-5 py-4 min-h-[88px] flex flex-col justify-center">
                  <div key={quoteIdx} className="animate-quote-in">
                    <p className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                      “{currentQuote.en}”
                    </p>
                    <p className="text-xs sm:text-sm font-medium text-rose-600 mt-1.5">
                      {currentQuote.bn}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Step into a friendly conversation space where two people meet through voice for five minutes, share laughter, play quick games, and get to know each other naturally.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={onJoin}
                  className="btn-sheen group h-13 px-8 rounded-2xl bg-gradient-to-r from-blue-600 via-violet-500 to-rose-500 animate-gradient-pan text-white font-bold text-base inline-flex items-center gap-2 transition-all hover:-translate-y-0.5 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-blue-600/25 hover:shadow-xl hover:shadow-rose-500/25"
                >
                  Join
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>
                <button
                  type="button"
                  onClick={onLogin}
                  className="h-13 px-7 rounded-2xl bg-[#FBF7EF] hover:bg-[#EFE7D8] border border-[#E0D5C2] hover:border-blue-300 text-slate-800 hover:text-blue-700 font-semibold text-base transition-all hover:-translate-y-0.5 depth-card whitespace-nowrap shrink-0 cursor-pointer"
                >
                  I already have an account
                </button>
              </div>
            </div>

            {/* Right Dynamic Depth Illustration Stage */}
            <div className="lg:col-span-7 relative flex items-center justify-center pt-4 pb-2 sm:py-8">
              <div className="relative w-full">
                {/* Soft tilted colorful depth backplate */}
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute inset-2 -rotate-1 rounded-[28px] bg-gradient-to-br from-blue-300/45 via-violet-200/35 to-rose-300/45 border border-white/80"
                />

                {/* Main Boy & Girl Talking Illustration Frame */}
                <div className="relative rounded-3xl overflow-hidden bg-[#FBF7EF] border border-[#E2D8C7] depth-card-strong p-2 sm:p-3.5 transition-transform duration-500 hover:scale-[1.01]">
                  <div className="relative rounded-2xl overflow-hidden">
                    <img
                      src={BOY_GIRL_TALK_URL}
                      alt="Illustrated young man in blue and young woman in pink laughing and talking through headphones over sound waves"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[16/9] object-cover"
                    />
                    <div className="hidden sm:flex absolute top-3.5 right-3.5 items-center gap-2 px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md border border-slate-200/70 shadow-md">
                      <span className="flex items-center gap-0.5 h-4" aria-hidden="true">
                        {EQ_BARS.slice(0, 4).map((bar, idx) => (
                          <span
                            key={idx}
                            style={{ animationDelay: bar.delay }}
                            className="w-1 h-3.5 rounded-full bg-gradient-to-t from-blue-600 via-violet-500 to-rose-500 animate-eq"
                          />
                        ))}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-800">
                        Live Voice
                      </span>
                    </div>
                  </div>
                </div>

                {/* Desktop Floating Card 1: Timer */}
                <div className="hidden sm:flex animate-float absolute -top-5 left-6 items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#FBF7EF]/95 backdrop-blur-sm border border-blue-200/80 depth-float-pill hover:scale-105 transition-transform">
                  <Timer className="w-4 h-4 text-blue-600" />
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    05:00
                  </span>
                  <span className="text-xs text-slate-500">পাঁচ মিনিটের গল্প</span>
                </div>

                {/* Desktop Floating Card 2: Blue Boy Mini Card */}
                <div className="hidden sm:flex animate-float-alt absolute -bottom-6 left-4 items-center gap-3 p-2.5 pr-4 rounded-2xl bg-[#FBF7EF]/95 backdrop-blur-sm border border-blue-200/90 depth-float-pill hover:scale-105 transition-transform">
                  <ProfileAvatar
                    avatarId="male-1"
                    gender="male"
                    alt="Boy cartoon portrait"
                    className="w-11 h-11 ring-2 ring-blue-500/35"
                  />
                  <div>
                    <div className="text-xs font-semibold text-blue-950">“Rain &amp; late songs”</div>
                    <div className="text-[11px] text-blue-600 font-medium">বৃষ্টি আর প্রিয় গান</div>
                  </div>
                </div>

                {/* Desktop Floating Card 3: Pink Girl Mini Card */}
                <div className="hidden sm:flex animate-float absolute -bottom-6 right-5 items-center gap-3 p-2.5 pr-4 rounded-2xl bg-[#FBF7EF]/95 backdrop-blur-sm border border-rose-200/90 depth-float-pill hover:scale-105 transition-transform">
                  <ProfileAvatar
                    avatarId="female-1"
                    gender="female"
                    alt="Girl cartoon portrait"
                    className="w-11 h-11 ring-2 ring-rose-500/35"
                  />
                  <div>
                    <div className="text-xs font-semibold text-rose-950">“Truth or Dare?”</div>
                    <div className="text-[11px] text-rose-600 font-medium">একটা প্রশ্ন করি?</div>
                  </div>
                </div>

                {/* MOBILE Floating Mini Popups (visible right underneath the illustration) */}
                <div className="sm:hidden mt-4 space-y-2.5">
                  <div className="flex items-center justify-center gap-2.5 px-4 py-2 rounded-2xl bg-[#FBF7EF] border border-blue-200/80 depth-float-pill w-fit mx-auto animate-float">
                    <Timer className="w-4 h-4 text-blue-600" />
                    <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                      05:00
                    </span>
                    <span className="text-[11px] text-slate-500">পাঁচ মিনিটের গল্প</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="animate-float-alt flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#FBF7EF] border border-blue-200/90 depth-float-pill min-w-0">
                      <ProfileAvatar
                        avatarId="male-1"
                        gender="male"
                        alt="Boy cartoon portrait"
                        className="w-9 h-9 ring-2 ring-blue-500/30"
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-blue-950 truncate">
                          “Rain &amp; songs”
                        </div>
                        <div className="text-[10px] text-blue-600 truncate">
                          বৃষ্টি আর প্রিয় গান
                        </div>
                      </div>
                    </div>

                    <div className="animate-float flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#FBF7EF] border border-rose-200/90 depth-float-pill min-w-0">
                      <ProfileAvatar
                        avatarId="female-1"
                        gender="female"
                        alt="Girl cartoon portrait"
                        className="w-9 h-9 ring-2 ring-rose-500/30"
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-rose-950 truncate">
                          “Truth or Dare?”
                        </div>
                        <div className="text-[10px] text-rose-600 truncate">
                          একটা প্রশ্ন করি?
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Poetic Voice Section with Colorful Depth Cards & Live Equalizer */}
        <section id="stories" className="max-w-7xl mx-auto px-5 sm:px-6 py-14 border-t border-[#E2D8C7]/80">
          <RevealOnScroll>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-5 relative">
                <div className="relative rounded-3xl overflow-hidden border border-[#E2D8C7] bg-[#FBF7EF] p-2.5 depth-card-strong transition-transform duration-500 hover:scale-[1.015]">
                  <div className="relative rounded-2xl overflow-hidden">
                    <img
                      src={LIGHT_HERO_IMAGE_URL}
                      alt="Soft blue and pink clay speech bubbles floating above calm waves"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover"
                    />
                    <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-[#FBF7EF]/92 backdrop-blur-md border border-[#E2D8C7] px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 via-violet-500 to-rose-500 text-white flex items-center justify-center shrink-0">
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full border-2 border-blue-400 animate-voice-ring"
                          />
                          <Mic className="w-4 h-4 relative z-10" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            Voice first, always
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            কণ্ঠই পরিচয়, মনই ঠিকানা
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 h-7 shrink-0" aria-hidden="true">
                        {EQ_BARS.map((bar, idx) => (
                          <span
                            key={idx}
                            style={{ animationDelay: bar.delay }}
                            className={`w-1 ${bar.height} rounded-full bg-gradient-to-t from-blue-600 via-violet-500 to-rose-500 animate-eq`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-6">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-balance">
                    Just your voice, a stranger, and five minutes of magic.
                  </h2>
                  <p className="text-sm sm:text-base font-medium text-rose-600 mt-2">
                    চেহারা নয়, কথায় আর কণ্ঠেই শুরু হোক সুন্দর একটা পরিচয়।
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <RevealOnScroll delayMs={60}>
                    <div className="group h-full rounded-2xl bg-gradient-to-br from-blue-50 via-[#FBF7EF] to-sky-50/70 border border-blue-200/80 p-5 space-y-2.5 depth-card transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-blue-500/15">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-sky-400 text-white flex items-center justify-center shadow-md shadow-blue-500/25 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                        <MessageCircle className="w-5 h-5" />
                      </div>
                      <div className="font-display font-bold text-slate-900 text-base">
                        Honest talks
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Share thoughts, jokes, or late-night confessions freely. মন খুলে কথা বলো।
                      </p>
                    </div>
                  </RevealOnScroll>

                  <RevealOnScroll delayMs={140}>
                    <div className="group h-full rounded-2xl bg-gradient-to-br from-rose-50 via-[#FBF7EF] to-pink-50/70 border border-rose-200/80 p-5 space-y-2.5 depth-card transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-rose-500/15">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-400 text-white flex items-center justify-center shadow-md shadow-rose-500/25 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                        <Heart className="w-5 h-5" />
                      </div>
                      <div className="font-display font-bold text-slate-900 text-base">
                        Blue &amp; Pink vibes
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Customize cartoon icons, bio, and up to five favorite hobbies.
                      </p>
                    </div>
                  </RevealOnScroll>

                  <RevealOnScroll delayMs={220}>
                    <div className="group h-full rounded-2xl bg-gradient-to-br from-violet-50 via-[#FBF7EF] to-indigo-50/70 border border-violet-200/80 p-5 space-y-2.5 depth-card transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-violet-500/15">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 text-white flex items-center justify-center shadow-md shadow-violet-500/25 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                        <Timer className="w-5 h-5" />
                      </div>
                      <div className="font-display font-bold text-slate-900 text-base">
                        Five-minute spark
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Every session gently wraps up at 00:00 — ready for your next hello.
                      </p>
                    </div>
                  </RevealOnScroll>
                </div>
              </div>
            </div>
          </RevealOnScroll>
        </section>

        {/* Vibrant Dynamic Moving Games Showcase */}
        <section id="games" className="max-w-7xl mx-auto px-5 sm:px-6 py-12">
          <RevealOnScroll>
            <div className="rounded-[28px] p-[1.5px] bg-gradient-to-r from-blue-300 via-violet-300 to-rose-300 animate-gradient-pan depth-card-strong">
              <div className="rounded-[26.5px] bg-gradient-to-br from-[#EDF3FC] via-[#FBF7EF] to-[#FAEEF1] overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-5 p-7 sm:p-11 space-y-5">
                  <div className="inline-flex items-center gap-2 text-sm font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-rose-500">
                    <Gamepad2 className="w-5 h-5 text-blue-600 shrink-0" />
                    Live games during every call
                  </div>
                  <h2 className="font-display text-3xl sm:text-[34px] font-bold text-slate-900 leading-tight text-balance">
                    Never run out of things to talk about.
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Tap the game button mid-call to play live while talking. কথায় কথায় জমে যাক খেলার আড্ডা।
                  </p>

                  {/* Interactive colorful game tags */}
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200/90 text-xs font-semibold text-rose-700 shadow-sm">
                      <Flame className="w-3.5 h-3.5" />
                      Truth or Dare
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200/90 text-xs font-semibold text-blue-700 shadow-sm">
                      <Gamepad2 className="w-3.5 h-3.5" />
                      Tic Tac Toe
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-200/90 text-xs font-semibold text-violet-700 shadow-sm">
                      <Sparkles className="w-3.5 h-3.5" />
                      Rock Paper Scissors
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">
                    Tap any game card to preview it live.
                  </p>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={onJoin}
                      className="btn-sheen group h-12 px-7 rounded-xl bg-gradient-to-r from-blue-600 via-violet-600 to-rose-500 animate-gradient-pan text-white font-bold text-sm inline-flex items-center gap-2 shadow-md shadow-violet-500/25 transition-all hover:-translate-y-0.5 cursor-pointer"
                    >
                      Start Your Story
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 px-4 pb-6 lg:p-8">
                  <AnimatedGamesStage />
                </div>
              </div>
            </div>
          </RevealOnScroll>
        </section>

        {/* Quiet Community Guidelines Preview (no 18+ badge in hero) */}
        <section id="guidelines-preview" className="max-w-7xl mx-auto px-5 sm:px-6 pb-20 pt-4">
          <RevealOnScroll>
            <div className="rounded-3xl bg-gradient-to-r from-[#EEF5F0] via-[#FBF7EF] to-[#EDF3FA] border border-[#D4DFD5] depth-card p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4 max-w-2xl">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/25">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    A respectful space for everyone
                  </h2>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Blind Confession keeps conversations kind and safe through clear community guidelines, instant reporting during any call, and account agreements signed before joining. ভদ্রতা আর সম্মানেই সুন্দর হোক প্রতিটি কথোপকথন।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onJoin}
                className="btn-sheen h-12 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm shadow-md shadow-blue-600/25 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Read Guidelines &amp; Join
              </button>
            </div>
          </RevealOnScroll>
        </section>
      </main>

      <footer className="border-t border-[#E2D8C7]/80 bg-[#FBF7EF]/90 backdrop-blur-sm py-6 px-5 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            <strong className="text-blue-600">Blind</strong>{' '}
            <strong className="text-rose-500">Confession</strong> — অচেনা কণ্ঠে, পরিচিত গল্প।
          </span>
          <span>5-minute live voice conversations</span>
        </div>
      </footer>
    </div>
  );
}
