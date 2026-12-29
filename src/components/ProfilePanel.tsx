import React, { useState } from 'react';
import { AlertCircle, Check, Lock, Moon, Sun, Trash2 } from 'lucide-react';
import type { PrivateUserProfile } from '../shared/types';
import {
  MAX_BIO_LENGTH,
  MAX_BIO_WORDS,
  countWords,
  validateUsernameFormat,
} from '../shared/rules';
import { api } from '../client/api';
import { ProfileAvatar, getAvatarOptions } from '../client/avatars';
import { HobbyPicker } from './HobbyPicker';

interface ProfilePanelProps {
  token: string;
  user: PrivateUserProfile;
  isDark: boolean;
  onToggleTheme: (nextDark: boolean) => void;
  onUpdated: (user: PrivateUserProfile) => void;
  onDeleted: () => void;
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

export function ProfilePanel({
  token,
  user,
  isDark,
  onToggleTheme,
  onUpdated,
  onDeleted,
}: ProfilePanelProps) {
  const [displayName, setDisplayName] = useState(user.displayName || user.username);
  const [username, setUsername] = useState(user.username);
  const [avatarId, setAvatarId] = useState(user.avatarId);
  const [bio, setBio] = useState(user.bio);
  const [interests, setInterests] = useState<string[]>(user.interests);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isMale = user.gender === 'male';
  const avatarOptions = getAvatarOptions(user.gender);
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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    const nextErrors: Record<string, string> = {};
    if (!displayName.trim()) {
      nextErrors.displayName = 'Name cannot be empty.';
    }
    if (!username.trim()) {
      nextErrors.username = 'Username cannot be empty.';
    } else if (!validateUsernameFormat(username)) {
      nextErrors.username = 'Use 3–24 letters, numbers, dots, underscores, or dashes.';
    }
    if (bioWordCount > MAX_BIO_WORDS) {
      nextErrors.bio = `Keep your bio within ${MAX_BIO_WORDS} words (currently ${bioWordCount}).`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const firstId = nextErrors.displayName
        ? 'profile-name'
        : nextErrors.username
          ? 'profile-username'
          : 'profile-bio';
      document.getElementById(firstId)?.focus();
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const res = await api.updateProfile(token, {
        displayName: displayName.trim(),
        username: username.trim(),
        avatarId,
        bio: bio.trim(),
        interests,
      });
      onUpdated(res.user);
      setSavedNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDeleteError(null);

    if (!deletePassword) {
      setDeleteError('Please enter your password to confirm deletion.');
      document.getElementById('delete-pw')?.focus();
      return;
    }

    setDeleting(true);
    try {
      await api.deleteAccount(token, deletePassword);
      onDeleted();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Appearance Settings (Light / Dark Mode strictly after login) */}
      <section className="rounded-3xl bg-[#FBF7EF]/92 dark:bg-[#0E132B]/90 backdrop-blur-md border border-[#E2D8C7] dark:border-cyan-400/25 depth-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Appearance
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Switch between warm Light mode and neon midnight Dark mode anytime.
          </p>
        </div>
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F1E9DB] dark:bg-[#060814] border border-[#E0D6C5] dark:border-cyan-400/20 w-fit"
          role="group"
          aria-label="Theme mode"
        >
          <button
            type="button"
            onClick={() => onToggleTheme(false)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              !isDark
                ? 'bg-[#FBF7EF] text-slate-900 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5 text-amber-500" />
            Light
          </button>
          <button
            type="button"
            onClick={() => onToggleTheme(true)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              isDark
                ? 'bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white shadow-[0_0_18px_-4px_rgba(34,211,238,0.6)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark
          </button>
        </div>
      </section>

      {/* Edit Profile Card */}
      <div
        className={`rounded-3xl border depth-card p-6 sm:p-8 backdrop-blur-md ${
          isMale
            ? 'bg-gradient-to-br from-[#FBF7EF] via-[#FBF7EF] to-[#EDF3FC] dark:from-[#0E132B] dark:via-[#0E132B] dark:to-[#0A1D3D] border-[#DCD4C6] dark:border-cyan-400/30'
            : 'bg-gradient-to-br from-[#FBF7EF] via-[#FBF7EF] to-[#FCF0F3] dark:from-[#0E132B] dark:via-[#0E132B] dark:to-[#2B0F2E] border-[#E4D3CE] dark:border-fuchsia-400/30'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#E2D8C7]/90 dark:border-white/10">
          <ProfileAvatar
            avatarId={avatarId}
            gender={user.gender}
            alt={displayName || user.username}
            className={`w-20 h-20 ring-4 ${
              isMale ? 'ring-blue-500/25' : 'ring-rose-500/25'
            }`}
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {displayName || user.username}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 break-all sm:break-normal">
              @{user.username}
              <span className="mx-2 text-slate-400">·</span>
              <span>{user.email}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} noValidate className="space-y-6 pt-6">
          {error && (
            <div
              role="alert"
              className="animate-error-in flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {savedNotice && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
              {savedNotice}
            </div>
          )}

          {/* Editable Name & Username */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={40}
                value={displayName}
                aria-invalid={Boolean(fieldErrors.displayName)}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  clearFieldError('displayName');
                }}
                className={`w-full h-11 px-3.5 rounded-xl bg-[#F4EEE2] dark:bg-[#060814] border text-slate-900 dark:text-white focus:outline-none transition-colors ${
                  fieldErrors.displayName
                    ? 'border-rose-400 ring-2 ring-rose-500/15'
                    : 'border-slate-200 dark:border-white/10 focus:border-blue-500'
                }`}
              />
              <FieldError message={fieldErrors.displayName} />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-username"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Username
              </label>
              <input
                id="profile-username"
                type="text"
                value={username}
                aria-invalid={Boolean(fieldErrors.username)}
                onChange={(e) => {
                  setUsername(e.target.value);
                  clearFieldError('username');
                }}
                className={`w-full h-11 px-3.5 rounded-xl bg-[#F4EEE2] dark:bg-[#060814] border text-slate-900 dark:text-white focus:outline-none transition-colors ${
                  fieldErrors.username
                    ? 'border-rose-400 ring-2 ring-rose-500/15'
                    : 'border-slate-200 dark:border-white/10 focus:border-blue-500'
                }`}
              />
              <FieldError message={fieldErrors.username} />
            </div>
          </div>

          {/* 5 Expressive HD Cartoon Avatars */}
          <div className="space-y-2.5">
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Cartoon Avatar
            </span>
            <div className="grid grid-cols-5 gap-2.5 sm:gap-3">
              {avatarOptions.map((opt) => {
                const selected = opt.id === avatarId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvatarId(opt.id)}
                    aria-label={`Choose avatar ${opt.label}`}
                    title={opt.label}
                    className={`relative aspect-square rounded-2xl p-1 bg-[#FBF7EF] dark:bg-[#060814]/80 transition-all cursor-pointer ${
                      selected
                        ? isMale
                          ? 'ring-2 ring-blue-500 scale-[1.04] shadow-md shadow-blue-500/20'
                          : 'ring-2 ring-rose-500 scale-[1.04] shadow-md shadow-rose-500/20'
                        : 'opacity-85 hover:opacity-100 hover:scale-[1.02]'
                    }`}
                  >
                    <ProfileAvatar
                      avatarId={opt.id}
                      gender={user.gender}
                      alt={opt.label}
                      className="w-full h-full rounded-xl"
                    />
                    {selected && (
                      <span
                        className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-sm ${
                          isMale ? 'bg-blue-600' : 'bg-rose-600'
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
                htmlFor="profile-bio"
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
              id="profile-bio"
              rows={3}
              maxLength={MAX_BIO_LENGTH}
              value={bio}
              aria-invalid={bioTooLong || Boolean(fieldErrors.bio)}
              onChange={(e) => {
                setBio(e.target.value);
                clearFieldError('bio');
              }}
              placeholder="Write a short bio shown when you connect (up to 20 words)..."
              className={`w-full p-3.5 rounded-xl bg-[#F4EEE2] dark:bg-[#060814] border text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors resize-none ${
                bioTooLong || fieldErrors.bio
                  ? 'border-rose-400 ring-2 ring-rose-500/15'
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

          {/* Floating Rounded Hobby Chips + Browse Hobbies Popup */}
          <HobbyPicker
            inputId="profile-tag"
            gender={user.gender}
            value={interests}
            onChange={setInterests}
          />

          {/* Locked Birth Date */}
          <div className="rounded-xl bg-[#F4EEE2] dark:bg-[#060814] border border-slate-200 dark:border-white/10 p-4 flex items-start gap-3">
            <Lock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-900 dark:text-white">
                  Birth Date (Locked)
                </span>
                <span className="font-mono text-sm text-slate-700 dark:text-slate-200 tabular-nums">
                  {user.birthDate}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Your birth date can only be set once. To change it, delete your account below and register again.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className={`px-6 h-11 rounded-xl text-sm font-semibold text-white transition-colors shadow-md disabled:opacity-60 cursor-pointer ${
              isMale
                ? 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/20'
                : 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
            }`}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      {/* Delete Account Section */}
      <div className="rounded-3xl bg-[#FBF7EF]/92 dark:bg-[#0E132B]/90 backdrop-blur-md border border-[#E2D8C7] dark:border-cyan-400/20 depth-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Delete Account
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Permanently removes your account so you can re-register with a new birth date if needed.
            </p>
          </div>
          {!showDeleteConfirm && (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-600/15 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-600/25 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Delete Account
            </button>
          )}
        </div>

        {showDeleteConfirm && (
          <form
            onSubmit={handleDelete}
            noValidate
            className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3"
          >
            <label
              htmlFor="delete-pw"
              className="block text-sm text-slate-700 dark:text-slate-200"
            >
              Confirm your password to permanently delete @{user.username}
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="delete-pw"
                type="password"
                value={deletePassword}
                aria-invalid={Boolean(deleteError)}
                onChange={(e) => {
                  setDeletePassword(e.target.value);
                  setDeleteError(null);
                }}
                placeholder="Enter your password"
                className={`flex-1 h-11 px-3.5 rounded-xl bg-[#F4EEE2] dark:bg-[#060814] border text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none ${
                  deleteError
                    ? 'border-rose-400 ring-2 ring-rose-500/15'
                    : 'border-slate-200 dark:border-white/10 focus:border-rose-500'
                }`}
              />
              <button
                type="submit"
                disabled={deleting}
                className="px-5 h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeletePassword('');
                  setDeleteError(null);
                }}
                className="px-4 h-11 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <FieldError message={deleteError ?? undefined} />
          </form>
        )}
      </div>
    </div>
  );
}
