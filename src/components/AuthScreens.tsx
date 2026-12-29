import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import type { Gender, PrivateUserProfile } from '../shared/types';
import {
  MAX_BIO_LENGTH,
  MAX_BIO_WORDS,
  calculateAgeAndCheckAdult,
  countWords,
  validateEmailFormat,
  validateUsernameFormat,
} from '../shared/rules';
import { api } from '../client/api';
import { ProfileAvatar, getAvatarOptions } from '../client/avatars';
import { HobbyPicker } from './HobbyPicker';
import { IosDatePicker } from './IosDatePicker';

type AuthScreenMode = 'login' | 'register' | 'forgot';

interface AuthScreensProps {
  initialMode: AuthScreenMode;
  referralCode?: string | null;
  onBackToIntro: () => void;
  onSwitchMode: (mode: AuthScreenMode) => void;
  onAuthenticated: (token: string, user: PrivateUserProfile, referralRewarded?: boolean) => void;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="animate-error-in flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-300 pt-0.5"
    >
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function inputClasses(hasError: boolean): string {
  return `w-full h-11 px-3.5 rounded-xl bg-[#F4EEE2] dark:bg-[#080B1C] border text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors ${
    hasError
      ? 'border-rose-400 ring-2 ring-rose-500/15 focus:border-rose-500'
      : 'border-[#DFD5C3] dark:border-cyan-400/20 focus:border-blue-500 dark:focus:border-cyan-400'
  }`;
}

export function AuthScreens({
  initialMode,
  referralCode,
  onBackToIntro,
  onSwitchMode,
  onAuthenticated,
}: AuthScreensProps) {
  const mode = initialMode;

  // Step 1 of Registration: Individual tick-box agreement signing
  const [registerStep, setRegisterStep] = useState<'agreement' | 'form' | 'verify'>('agreement');
  const [tickAge, setTickAge] = useState(false);
  const [tickNoHarass, setTickNoHarass] = useState(false);
  const [tickLegal, setTickLegal] = useState(false);
  const allAgreed = tickAge && tickNoHarass && tickLegal;

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [birthDate, setBirthDate] = useState('');
  const [avatarId, setAvatarId] = useState('male-1');
  const [bio, setBio] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [registrationOtpCode, setRegistrationOtpCode] = useState('');
  const [registrationPreviewOtp, setRegistrationPreviewOtp] = useState<string | null>(null);


  // Forgot password OTP fields
  const [resetEmail, setResetEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const avatarOptions = getAvatarOptions(gender);
  const agePreview = birthDate ? calculateAgeAndCheckAdult(birthDate) : null;
  const bioWordCount = countWords(bio);
  const bioTooLong = bioWordCount > MAX_BIO_WORDS;

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function focusFirstInvalid(orderedIds: Array<[string, string | undefined]>) {
    const first = orderedIds.find(([, msg]) => Boolean(msg));
    if (first) {
      document.getElementById(first[0])?.focus();
    }
  }

  function handleGenderSwitch(next: Gender) {
    setGender(next);
    setAvatarId(next === 'male' ? 'male-1' : 'female-1');
  }

  function resetMessages() {
    setError(null);
    setNotice(null);
    setFieldErrors({});
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const nextErrors: Record<string, string> = {};
    if (!identifier.trim()) {
      nextErrors.identifier = 'Please enter your username or email address.';
    }
    if (!loginPassword) {
      nextErrors.loginPassword = 'Please enter your password.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalid([
        ['login-id', nextErrors.identifier],
        ['login-pw', nextErrors.loginPassword],
      ]);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await api.login({
        identifier,
        password: loginPassword,
        acceptedGuidelines: true,
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!allAgreed) {
      setRegisterStep('agreement');
      setError('Please tick every box to sign the agreement first.');
      return;
    }

    const nextErrors: Record<string, string> = {};
    if (!displayName.trim()) {
      nextErrors.displayName = 'Please enter your name.';
    }
    if (!username.trim()) {
      nextErrors.username = 'Please choose a username.';
    } else if (!validateUsernameFormat(username)) {
      nextErrors.username = 'Use 3–24 letters, numbers, dots, underscores, or dashes.';
    }
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!validateEmailFormat(email)) {
      nextErrors.email = 'Please enter a valid email address (e.g. name@example.com).';
    }
    if (!regPassword) {
      nextErrors.regPassword = 'Please create a password.';
    } else if (regPassword.length < 6) {
      nextErrors.regPassword = 'Password must be at least 6 characters long.';
    }

    const ageCheck = calculateAgeAndCheckAdult(birthDate);
    if (!birthDate) {
      nextErrors.birthDate = 'Please select your birth date.';
    } else if (!ageCheck.valid || !ageCheck.isAdult) {
      nextErrors.birthDate =
        ageCheck.error || 'You must be at least 18 years old to create an account.';
    }

    if (bioWordCount > MAX_BIO_WORDS) {
      nextErrors.bio = `Keep your bio within ${MAX_BIO_WORDS} words (currently ${bioWordCount}).`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalid([
        ['reg-name', nextErrors.displayName],
        ['reg-user', nextErrors.username],
        ['reg-email', nextErrors.email],
        ['reg-pw', nextErrors.regPassword],
        ['reg-dob', nextErrors.birthDate],
        ['reg-bio', nextErrors.bio],
      ]);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await api.requestRegistrationOtp(email.trim(), username.trim());
      setRegistrationOtpCode('');
      setRegistrationPreviewOtp(res.previewOtp || null);
      setRegisterStep('verify');
      setResendCooldown(30);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyRegistrationOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const cleanOtp = registrationOtpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setFieldErrors({ registrationOtpCode: 'Enter the full 6-digit verification code.' });
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      await api.verifyRegistrationOtp(email.trim(), cleanOtp);
      const res = await api.register({
        displayName: displayName.trim(),
        username: username.trim(),
        email: email.trim(),
        password: regPassword,
        gender,
        birthDate,
        avatarId,
        bio: bio.trim(),
        interests,
        acceptedGuidelines: true,
        ...(referralCode ? { referralCode } : {}),
      });
      onAuthenticated(res.token, res.user, res.referralRewarded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify email or create account.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResendRegistrationOtp() {
    setError(null);
    setNotice(null);
    setRegistrationPreviewOtp(null);
    setLoading(true);
    try {
      const res = await api.requestRegistrationOtp(email.trim(), username.trim());
      setRegistrationPreviewOtp(res.previewOtp || null);
      setResendCooldown(30);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function dispatchOtp(targetEmail: string) {
    setError(null);
    setNotice(null);
    setPreviewOtp(null);

    if (!targetEmail.trim()) {
      setFieldErrors({ resetEmail: 'Please enter your account email address.' });
      document.getElementById('reset-email')?.focus();
      return;
    }
    if (!validateEmailFormat(targetEmail)) {
      setFieldErrors({ resetEmail: 'Please enter a valid email address.' });
      document.getElementById('reset-email')?.focus();
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await api.requestOtp(targetEmail.trim());
      setOtpSent(true);
      setOtpVerified(false);
      setResendCooldown(30);
      setNotice(res.message);
      if (res.previewOtp) setPreviewOtp(res.previewOtp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    await dispatchOtp(resetEmail);
  }

  async function handleVerifyOtpOnly() {
    setError(null);
    setNotice(null);
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setFieldErrors({ otpCode: 'Enter the full 6-digit OTP code.' });
      document.getElementById('otp-input')?.focus();
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      const res = await api.verifyOtp(resetEmail.trim(), cleanOtp);
      setOtpVerified(true);
      setNotice(res.message);
    } catch (err) {
      setOtpVerified(false);
      setError(err instanceof Error ? err.message : 'Could not verify OTP.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const nextErrors: Record<string, string> = {};
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      nextErrors.otpCode = 'Enter the 6-digit OTP code.';
    }
    if (newPassword.length < 6) {
      nextErrors.newPassword = 'New password must be at least 6 characters long.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      focusFirstInvalid([
        ['otp-input', nextErrors.otpCode],
        ['new-pw', nextErrors.newPassword],
      ]);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await api.resetPassword({
        email: resetEmail.trim(),
        otp: cleanOtp,
        newPassword,
      });
      setOtpSent(false);
      setOtpVerified(false);
      setResendCooldown(0);
      setPreviewOtp(null);
      setOtpCode('');
      setNewPassword('');
      setIdentifier(resetEmail.trim());
      setNotice(res.message);
      onSwitchMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#F3ECE0] dark:bg-[#060814] text-slate-900 dark:text-slate-100 flex flex-col transition-colors relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-28 -left-24 w-96 h-96 rounded-full bg-blue-300/20 dark:bg-cyan-500/15 blur-3xl" />
        <div className="absolute -bottom-24 -right-20 w-96 h-96 rounded-full bg-rose-300/20 dark:bg-fuchsia-500/15 blur-3xl" />
      </div>
      <header className="w-full border-b border-[#E2D8C7]/90 dark:border-cyan-400/15 bg-[#F6F0E4]/85 dark:bg-[#060814]/85 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToIntro}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>
              <strong className="text-blue-600 dark:text-cyan-400">Blind</strong>{' '}
              <strong className="text-rose-500 dark:text-pink-400">Confession</strong>
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
        <div className="w-full max-w-xl rounded-[2rem] bg-[#FBF7EF]/92 dark:bg-[#0E132B]/90 backdrop-blur-xl border border-[#E2D8C7] dark:border-cyan-400/25 depth-card-strong p-6 sm:p-9">
          {referralCode && mode === 'register' && (
            <div className="mb-5 flex items-center gap-2.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/35 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200">
              <Gift className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                You joined through an invite link ({referralCode}). Creating your account rewards your friend with +10 bonus minutes today!
              </span>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="animate-error-in mb-5 flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="mb-5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
              {notice}
            </div>
          )}

          {/* SEPARATE SCREEN: LOGIN */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} noValidate className="space-y-5">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                  Sign in to your account
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                  Use your username or email address and password.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-id"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Username or Email
                </label>
                <input
                  id="login-id"
                  name="username"
                  type="text"
                  value={identifier}
                  aria-invalid={Boolean(fieldErrors.identifier)}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    clearFieldError('identifier');
                  }}
                  placeholder="name@example.com or username"
                  autoComplete="username"
                  className={`${inputClasses(Boolean(fieldErrors.identifier))} h-12 px-4`}
                />
                <FieldError message={fieldErrors.identifier} />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-pw"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      onSwitchMode('forgot');
                    }}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-pw"
                  name="password"
                  type="password"
                  value={loginPassword}
                  aria-invalid={Boolean(fieldErrors.loginPassword)}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    clearFieldError('loginPassword');
                  }}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className={`${inputClasses(Boolean(fieldErrors.loginPassword))} h-12 px-4`}
                />
                <FieldError message={fieldErrors.loginPassword} />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 text-white font-semibold text-sm shadow-md shadow-slate-900/15 transition-colors cursor-pointer"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <p className="text-center text-sm text-slate-600 dark:text-slate-400 pt-2">
                New here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setRegisterStep('agreement');
                    onSwitchMode('register');
                  }}
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </p>
            </form>
          )}

          {/* SEPARATE SCREEN: CREATE ACCOUNT — STEP 1 (18+ DISCLAIMER & CHECKBOX AGREEMENT) */}
          {mode === 'register' && registerStep === 'agreement' && (
            <div className="space-y-6">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Before you create your account
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Tick each statement below to sign the community agreement and continue.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <label className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1020] border border-slate-200 dark:border-white/10 cursor-pointer hover:border-blue-400 transition-colors">
                  <input
                    type="checkbox"
                    checked={tickAge}
                    onChange={(e) => setTickAge(e.target.checked)}
                    className="mt-0.5 h-5 w-5 accent-blue-600 shrink-0 cursor-pointer"
                  />
                  <span className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    I confirm that I am <strong>18 years old or above</strong>. My birth date will be locked once saved and can only be changed by deleting my account.
                  </span>
                </label>

                <label className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1020] border border-slate-200 dark:border-white/10 cursor-pointer hover:border-blue-400 transition-colors">
                  <input
                    type="checkbox"
                    checked={tickNoHarass}
                    onChange={(e) => setTickNoHarass(e.target.checked)}
                    className="mt-0.5 h-5 w-5 accent-blue-600 shrink-0 cursor-pointer"
                  />
                  <span className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    I will not harass, threaten, bully, or use abusive language toward anyone during voice conversations or games.
                  </span>
                </label>

                <label className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1020] border border-slate-200 dark:border-white/10 cursor-pointer hover:border-blue-400 transition-colors">
                  <input
                    type="checkbox"
                    checked={tickLegal}
                    onChange={(e) => setTickLegal(e.target.checked)}
                    className="mt-0.5 h-5 w-5 accent-blue-600 shrink-0 cursor-pointer"
                  />
                  <span className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    I understand that signing this agreement means any harassment or harmful violation may be reported and <strong>legal action can be taken against me</strong> (এটি একটি দণ্ডনীয় অপরাধ হিসেবে গণ্য হবে).
                  </span>
                </label>
              </div>

              <button
                type="button"
                disabled={!allAgreed}
                onClick={() => {
                  resetMessages();
                  setRegisterStep('form');
                }}
                className="w-full h-12 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                Sign Agreement &amp; Continue
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center text-sm text-slate-600 dark:text-slate-400">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    onSwitchMode('login');
                  }}
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </p>
            </div>
          )}

          {/* SEPARATE SCREEN: CREATE ACCOUNT — STEP 2 (EMAIL VERIFICATION) */}
          {mode === 'register' && registerStep === 'verify' && (
            <form onSubmit={handleVerifyRegistrationOtp} noValidate className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Verify your email
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                  Enter the 6-digit code sent to <strong>{email}</strong>. Your account will only be created after verification.
                </p>
              </div>

              {registrationPreviewOtp && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/40 px-4 py-3 text-xs text-amber-800 dark:text-amber-100">
                  Development preview code:{' '}
                  <span className="font-mono font-bold text-sm tracking-widest ml-1">
                    {registrationPreviewOtp}
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="registration-otp" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  6-Digit Verification Code
                </label>
                <input
                  id="registration-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={registrationOtpCode}
                  aria-invalid={Boolean(fieldErrors.registrationOtpCode)}
                  onChange={(e) => {
                    setRegistrationOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    clearFieldError('registrationOtpCode');
                  }}
                  placeholder="000000"
                  className={`${inputClasses(Boolean(fieldErrors.registrationOtpCode))} h-12 px-4 text-center text-xl tracking-[0.4em] font-mono`}
                />
                <FieldError message={fieldErrors.registrationOtpCode} />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
              >
                {loading ? 'Verifying and creating account...' : 'Verify Email & Create Account'}
              </button>

              <div className="flex items-center justify-between gap-3 text-sm">
                <button type="button" onClick={() => setRegisterStep('form')} className="font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                  Back to profile
                </button>
                <button
                  type="button"
                  disabled={loading || resendCooldown > 0}
                  onClick={handleResendRegistrationOtp}
                  className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          {/* SEPARATE SCREEN: CREATE ACCOUNT — STEP 2 (DETAILS) */}
          {mode === 'register' && registerStep === 'form' && (
            <form onSubmit={handleRegister} noValidate className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Create your profile
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Agreement signed · Complete your profile below
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRegisterStep('agreement')}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  View agreement
                </button>
              </div>

              {/* Gender Choice */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleGenderSwitch('male')}
                  className={`h-11 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                    gender === 'male'
                      ? 'bg-blue-50 dark:bg-blue-600/25 border-blue-500 text-blue-700 dark:text-blue-200 shadow-sm'
                      : 'bg-slate-50 dark:bg-[#0B1020] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Male (Blue)
                </button>
                <button
                  type="button"
                  onClick={() => handleGenderSwitch('female')}
                  className={`h-11 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                    gender === 'female'
                      ? 'bg-rose-50 dark:bg-rose-600/25 border-rose-500 text-rose-700 dark:text-rose-200 shadow-sm'
                      : 'bg-slate-50 dark:bg-[#0B1020] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Female (Rose)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="reg-name"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Name
                  </label>
                  <input
                    id="reg-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    maxLength={40}
                    value={displayName}
                    aria-invalid={Boolean(fieldErrors.displayName)}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      clearFieldError('displayName');
                    }}
                    placeholder="Your display name"
                    className={inputClasses(Boolean(fieldErrors.displayName))}
                  />
                  <FieldError message={fieldErrors.displayName} />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="reg-user"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Username
                  </label>
                  <input
                    id="reg-user"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    aria-invalid={Boolean(fieldErrors.username)}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      clearFieldError('username');
                    }}
                    placeholder="unique_username"
                    className={inputClasses(Boolean(fieldErrors.username))}
                  />
                  <FieldError message={fieldErrors.username} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Email
                  </label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    aria-invalid={Boolean(fieldErrors.email)}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    placeholder="you@example.com"
                    className={inputClasses(Boolean(fieldErrors.email))}
                  />
                  <FieldError message={fieldErrors.email} />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="reg-pw"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Password
                  </label>
                  <input
                    id="reg-pw"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    value={regPassword}
                    aria-invalid={Boolean(fieldErrors.regPassword)}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      clearFieldError('regPassword');
                    }}
                    placeholder="Min. 6 characters"
                    className={inputClasses(Boolean(fieldErrors.regPassword))}
                  />
                  <FieldError message={fieldErrors.regPassword} />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-dob"
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                  Birth Date (set once, locked after saving)
                </label>
                <IosDatePicker
                  id="reg-dob"
                  value={birthDate}
                  hasError={Boolean(fieldErrors.birthDate)}
                  isMale={gender === 'male'}
                  onChange={(nextIso) => {
                    setBirthDate(nextIso);
                    clearFieldError('birthDate');
                  }}
                />
                {fieldErrors.birthDate ? (
                  <FieldError message={fieldErrors.birthDate} />
                ) : (
                  agePreview && (
                    <p
                      className={`text-xs font-medium ${
                        agePreview.isAdult
                          ? 'text-emerald-600 dark:text-emerald-300'
                          : 'text-rose-600 dark:text-rose-300'
                      }`}
                    >
                      {agePreview.isAdult
                        ? `Age ${agePreview.ageYears} confirmed.`
                        : agePreview.error}
                    </p>
                  )
                )}
              </div>

              {/* 5 Expressive HD Cartoon Portraits */}
              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Choose a cartoon avatar
                </span>
                <div className="grid grid-cols-5 gap-2.5 sm:gap-3">
                  {avatarOptions.map((opt) => {
                    const selected = opt.id === avatarId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAvatarId(opt.id)}
                        aria-label={`Select ${opt.label}`}
                        title={opt.label}
                        className={`relative aspect-square rounded-full p-0.5 transition-all cursor-pointer ${
                          selected
                            ? gender === 'male'
                              ? 'ring-3 ring-blue-500 scale-105 shadow-md shadow-blue-500/25'
                              : 'ring-3 ring-rose-500 scale-105 shadow-md shadow-rose-500/25'
                            : 'opacity-85 hover:opacity-100 hover:scale-105'
                        }`}
                      >
                        <ProfileAvatar
                          avatarId={opt.id}
                          gender={gender}
                          alt={opt.label}
                          className="w-full h-full"
                        />
                        {selected && (
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-sm ${
                              gender === 'male' ? 'bg-blue-600' : 'bg-rose-600'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bio (20-word maximum) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="reg-bio"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Bio
                  </label>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      bioTooLong
                        ? 'text-rose-600 dark:text-rose-300'
                        : bioWordCount >= 17
                          ? 'text-amber-600 dark:text-amber-300'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {bioWordCount}/{MAX_BIO_WORDS} words
                  </span>
                </div>
                <textarea
                  id="reg-bio"
                  rows={2}
                  maxLength={MAX_BIO_LENGTH}
                  value={bio}
                  aria-invalid={bioTooLong || Boolean(fieldErrors.bio)}
                  onChange={(e) => {
                    setBio(e.target.value);
                    clearFieldError('bio');
                  }}
                  placeholder="Write a short bio (up to 20 words)..."
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1020] border text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors resize-none ${
                    bioTooLong || fieldErrors.bio
                      ? 'border-rose-400 ring-2 ring-rose-500/15 focus:border-rose-500'
                      : 'border-slate-200 dark:border-white/10 focus:border-blue-500'
                  }`}
                />
                <FieldError
                  message={
                    fieldErrors.bio ||
                    (bioTooLong
                      ? `Please trim your bio to ${MAX_BIO_WORDS} words or fewer.`
                      : undefined)
                  }
                />
              </div>

              {/* Floating Hobby Chips + Browse Hobbies Popup */}
              <HobbyPicker
                inputId="reg-tag"
                gender={gender}
                value={interests}
                onChange={setInterests}
              />

              <button
                type="submit"
                disabled={loading}
                className={`w-full h-12 rounded-xl text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-md disabled:opacity-60 cursor-pointer ${
                  gender === 'male'
                    ? 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/20'
                    : 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                {loading ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}

          {/* SEPARATE SCREEN: FORGOT PASSWORD OTP */}
          {mode === 'forgot' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Reset your password
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Enter your account email and we will send a 6-digit OTP to reset your password.
                </p>
              </div>

              {!otpSent ? (
                <form onSubmit={handleRequestOtp} noValidate className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reset-email"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                    >
                      Email Address
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      value={resetEmail}
                      aria-invalid={Boolean(fieldErrors.resetEmail)}
                      onChange={(e) => {
                        setResetEmail(e.target.value);
                        clearFieldError('resetEmail');
                      }}
                      placeholder="you@example.com"
                      className={`${inputClasses(Boolean(fieldErrors.resetEmail))} h-12 px-4`}
                    />
                    <FieldError message={fieldErrors.resetEmail} />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Mail className="w-4 h-4" />
                    {loading ? 'Sending OTP...' : 'Send OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} noValidate className="space-y-4">
                  {previewOtp && (
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/40 px-4 py-3 text-xs text-amber-800 dark:text-amber-100">
                      Preview OTP (configure SMTP in `.env` for email delivery):{' '}
                      <span className="font-mono font-bold text-sm tracking-widest ml-1">
                        {previewOtp}
                      </span>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="otp-input"
                        className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                      >
                        6-Digit OTP
                      </label>
                      <button
                        type="button"
                        disabled={loading || resendCooldown > 0}
                        onClick={() => dispatchOtp(resetEmail)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        {resendCooldown > 0 ? `Resend OTP (${resendCooldown}s)` : 'Resend OTP'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="otp-input"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        aria-invalid={Boolean(fieldErrors.otpCode)}
                        onChange={(e) => {
                          setOtpCode(e.target.value.replace(/\D/g, ''));
                          setOtpVerified(false);
                          clearFieldError('otpCode');
                        }}
                        placeholder="000000"
                        className={`${inputClasses(Boolean(fieldErrors.otpCode))} h-12 font-mono text-center tracking-[0.45em] text-lg flex-1`}
                      />
                      <button
                        type="button"
                        disabled={loading || otpCode.replace(/\D/g, '').length !== 6}
                        onClick={handleVerifyOtpOnly}
                        className={`h-12 px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                          otpVerified
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#EDE5D6] dark:bg-white/10 hover:bg-[#E2D8C7] dark:hover:bg-white/15 text-slate-900 dark:text-white'
                        }`}
                      >
                        {otpVerified ? 'Verified ✓' : 'Verify'}
                      </button>
                    </div>
                    <FieldError message={fieldErrors.otpCode} />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="new-pw"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                    >
                      New Password
                    </label>
                    <input
                      id="new-pw"
                      type="password"
                      value={newPassword}
                      aria-invalid={Boolean(fieldErrors.newPassword)}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        clearFieldError('newPassword');
                      }}
                      placeholder="Min. 6 characters"
                      className={`${inputClasses(Boolean(fieldErrors.newPassword))} h-12 px-4`}
                    />
                    <FieldError message={fieldErrors.newPassword} />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-xl bg-slate-900 dark:bg-cyan-500 hover:bg-slate-800 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    {loading ? 'Updating...' : 'Verify OTP & Reset Password'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpVerified(false);
                      setPreviewOtp(null);
                      setOtpCode('');
                      resetMessages();
                    }}
                    className="w-full text-center text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Use a different email address
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  onSwitchMode('login');
                }}
                className="w-full text-center text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
