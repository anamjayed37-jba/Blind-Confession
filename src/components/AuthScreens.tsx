import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Gift } from 'lucide-react';
import type { Gender, PrivateUserProfile } from '../shared/types';
import {
  MAX_BIO_LENGTH,
  MAX_BIO_WORDS,
  calculateAgeAndCheckAdult,
  countWords,
  validateUsernameFormat,
} from '../shared/rules';
import { api } from '../client/api';
import { ProfileAvatar, getAvatarOptions } from '../client/avatars';
import { HobbyPicker } from './HobbyPicker';

interface AuthScreensProps {
  referralCode?: string | null;
  onBackToIntro: () => void;
  onAuthenticated: (
    token: string,
    user: PrivateUserProfile,
    referralRewarded?: boolean,
    deviceKey?: string
  ) => void;
}

const DEVICE_KEY_STORAGE = 'bc_device_key_v1';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-300 pt-0.5">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function inputClasses(hasError = false): string {
  return `w-full h-11 px-3.5 rounded-xl bg-[#F4EEE2] dark:bg-[#080B1C] border text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors ${
    hasError
      ? 'border-rose-400 ring-2 ring-rose-500/15'
      : 'border-[#DFD5C3] dark:border-cyan-400/20 focus:border-blue-500 dark:focus:border-cyan-400'
  }`;
}

function createDeviceKey(): string {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
}

export function AuthScreens({ referralCode, onBackToIntro, onAuthenticated }: AuthScreensProps) {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthDate, setBirthDate] = useState('');
  const [avatarId, setAvatarId] = useState('male-1');
  const [bio, setBio] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [tickAge, setTickAge] = useState(false);
  const [tickRespect, setTickRespect] = useState(false);
  const [tickGuidelines, setTickGuidelines] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const allAgreed = tickAge && tickRespect && tickGuidelines;
  const agePreview = birthDate ? calculateAgeAndCheckAdult(birthDate) : null;
  const bioWordCount = countWords(bio);
  const bioTooLong = bioWordCount > MAX_BIO_WORDS;
  const avatarOptions = getAvatarOptions(gender);

  function changeGender(next: Gender) {
    setGender(next);
    setAvatarId(next === 'male' ? 'male-1' : 'female-1');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nextErrors: Record<string, string> = {};
    if (!displayName.trim()) nextErrors.displayName = 'Please enter your display name.';
    if (!username.trim()) {
      nextErrors.username = 'Please choose a username.';
    } else if (!validateUsernameFormat(username.trim())) {
      nextErrors.username = 'Use 3–24 letters, numbers, dots, underscores, or dashes.';
    }
    if (!birthDate) {
      nextErrors.birthDate = 'Please select your birth date.';
    } else if (!agePreview?.valid || !agePreview.isAdult) {
      nextErrors.birthDate = agePreview?.error || 'You must be at least 18 years old.';
    }
    if (bioTooLong) nextErrors.bio = `Keep your bio within ${MAX_BIO_WORDS} words.`;
    if (!allAgreed) nextErrors.agreement = 'Please accept all three statements to continue.';

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const first = Object.keys(nextErrors)[0];
      document.getElementById(`profile-${first}`)?.focus();
      return;
    }

    setFieldErrors({});
    setLoading(true);
    void (async () => {
      try {
        let deviceKey = createDeviceKey();
        try {
          deviceKey = window.localStorage.getItem(DEVICE_KEY_STORAGE) || deviceKey;
        } catch {
          // The session can still be created when browser storage is unavailable.
        }
        const result = await api.deviceAuth(deviceKey, {
          displayName: displayName.trim(),
          username: username.trim(),
          gender,
          birthDate,
          avatarId,
          bio: bio.trim(),
          interests,
          acceptedGuidelines: true,
          ...(referralCode ? { referralCode } : {}),
        });
        onAuthenticated(result.token, result.user, result.referralRewarded, deviceKey);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not create your browser profile.');
      } finally {
        setLoading(false);
      }
    })();
  }

  return (
    <div className="min-h-dvh bg-[#F3ECE0] dark:bg-[#060814] text-slate-900 dark:text-slate-100 flex flex-col relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-28 -left-24 w-96 h-96 rounded-full bg-blue-300/20 dark:bg-cyan-500/15 blur-3xl" />
        <div className="absolute -bottom-24 -right-20 w-96 h-96 rounded-full bg-rose-300/20 dark:bg-fuchsia-500/15 blur-3xl" />
      </div>

      <header className="w-full border-b border-[#E2D8C7]/90 dark:border-cyan-400/15 bg-[#F6F0E4]/85 dark:bg-[#060814]/85 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center">
          <button type="button" onClick={onBackToIntro} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            <span><strong className="text-blue-600 dark:text-cyan-400">Blind</strong> <strong className="text-rose-500 dark:text-pink-400">Confession</strong></span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8">
        <form onSubmit={handleSubmit} noValidate className="w-full max-w-2xl rounded-[2rem] bg-[#FBF7EF]/95 dark:bg-[#0E132B]/95 border border-[#E2D8C7] dark:border-cyan-400/25 shadow-xl p-6 sm:p-9 space-y-6">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] uppercase text-blue-600 dark:text-cyan-400">Browser-only profile</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">Create your profile</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              No email, OTP or password. Your profile stays saved in this browser and opens automatically when you return on this device.
            </p>
          </div>

          {referralCode && (
            <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/35 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200">
              <Gift className="w-4 h-4 shrink-0" />
              <span>You joined through an invite link ({referralCode}). Your friend may receive bonus minutes when you join.</span>
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="profile-displayName" className="block text-sm font-medium text-slate-700 dark:text-slate-200">Display name</label>
              <input id="profile-displayName" value={displayName} maxLength={40} onChange={(e) => setDisplayName(e.target.value)} placeholder="What should people call you?" className={inputClasses(Boolean(fieldErrors.displayName))} />
              <FieldError message={fieldErrors.displayName} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="profile-username" className="block text-sm font-medium text-slate-700 dark:text-slate-200">Username</label>
              <input id="profile-username" value={username} maxLength={24} autoComplete="username" onChange={(e) => setUsername(e.target.value)} placeholder="Choose a unique username" className={inputClasses(Boolean(fieldErrors.username))} />
              <FieldError message={fieldErrors.username} />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">Gender</span>
            <div className="grid grid-cols-2 gap-3">
              {(['male', 'female'] as const).map((value) => (
                <button key={value} type="button" onClick={() => changeGender(value)} className={`h-11 rounded-xl border text-sm font-semibold capitalize transition-colors ${gender === value ? value === 'male' ? 'bg-blue-600 text-white border-blue-600' : 'bg-rose-600 text-white border-rose-600' : 'bg-[#F4EEE2] dark:bg-[#080B1C] border-[#DFD5C3] dark:border-white/10 text-slate-700 dark:text-slate-200'}`}>
                  {value}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-birthDate" className="block text-sm font-medium text-slate-700 dark:text-slate-200">Date of birth (18+ only)</label>
            <input id="profile-birthDate" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputClasses(Boolean(fieldErrors.birthDate))} />
            {agePreview?.valid && agePreview.isAdult && <p className="text-xs text-emerald-600 dark:text-emerald-300">Age requirement met.</p>}
            <FieldError message={fieldErrors.birthDate} />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">Choose an avatar</span>
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5">
              {avatarOptions.map((option) => (
                <button key={option.id} type="button" onClick={() => setAvatarId(option.id)} aria-label={`Choose ${option.label}`} className={`aspect-square rounded-2xl p-1 bg-[#F4EEE2] dark:bg-[#080B1C] ${avatarId === option.id ? 'ring-2 ring-blue-500 scale-[1.03]' : 'opacity-80 hover:opacity-100'}`}>
                  <ProfileAvatar avatarId={option.id} gender={gender} alt={option.label} className="w-full h-full rounded-xl" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="profile-bio" className="text-sm font-medium text-slate-700 dark:text-slate-200">Bio</label>
              <span className={`text-xs ${bioTooLong ? 'text-rose-600' : 'text-slate-500 dark:text-slate-400'}`}>{bioWordCount}/{MAX_BIO_WORDS} words</span>
            </div>
            <textarea id="profile-bio" rows={3} maxLength={MAX_BIO_LENGTH} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A short introduction (optional)" className={`${inputClasses(bioTooLong)} h-auto min-h-24 py-3 resize-y`} />
            <FieldError message={fieldErrors.bio} />
          </div>

          <HobbyPicker inputId="profile-interests" gender={gender} value={interests} onChange={setInterests} />

          <div className="rounded-2xl bg-[#F4EEE2] dark:bg-[#080B1C] border border-[#DFD5C3] dark:border-white/10 p-4 space-y-3">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Before you join</p>
            {[
              { checked: tickAge, set: setTickAge, label: 'I confirm that I am 18 years old or older.' },
              { checked: tickRespect, set: setTickRespect, label: 'I will respect other people and will not harass or threaten them.' },
              { checked: tickGuidelines, set: setTickGuidelines, label: 'I have read and agree to the Community Guidelines.' },
            ].map((item) => (
              <label key={item.label} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                <input type="checkbox" checked={item.checked} onChange={(e) => item.set(e.target.checked)} className="mt-0.5 accent-blue-600" />
                <span>{item.label}</span>
              </label>
            ))}
            <FieldError message={fieldErrors.agreement} />
          </div>

          <div className="rounded-xl border border-amber-300/70 dark:border-amber-400/25 bg-amber-50/80 dark:bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
            Important: your profile is saved only in this browser. It will not transfer to another browser or device. If you clear this browser's site data or lose this device key, the profile cannot be recovered. This is not a secure identity system—someone with access to this browser may use the saved profile.
          </div>

          <button type="submit" disabled={loading} className="w-full h-12 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 text-white font-semibold text-sm shadow-md transition-colors inline-flex items-center justify-center gap-2">
            {loading ? 'Creating your profile...' : 'Save Profile & Join'}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
          <button type="button" onClick={onBackToIntro} className="w-full h-10 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white">
            Back to home
          </button>
          <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">Returning visitors on this browser are signed in automatically.</p>
        </form>
      </main>
    </div>
  );
}
