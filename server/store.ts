import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  Gender,
  LoginEventRecord,
  PrivateUserProfile,
  PublicUserProfile,
  ReportRecord,
} from '../src/shared/types';
import {
  calculateAgeAndCheckAdult,
  computeDailyQuota,
  getDhakaDayKey,
  getNextDhakaMidnightIso,
} from '../src/shared/rules';
import { hashPassword } from './auth';

export interface StoredUser {
  id: string;
  displayName?: string;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  passwordHash: string;
  gender: Gender;
  birthDate: string;
  dobLocked: boolean;
  avatarId: string;
  bio: string;
  interests: string[];
  guidelinesAcceptedAt: string;
  createdAt: string;
  loginCount: number;
  lastLoginAt: string;
  referralCode?: string;
  referredByUserId?: string | null;
  referralCount?: number;
  quotaDayKey?: string;
  usedSecondsToday?: number;
  referralBonusSecondsToday?: number;
  adBonusSecondsToday?: number;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  isAdmin: boolean;
  createdAt: number;
  expiresAt: number;
}

export interface StoredOtp {
  userId: string;
  emailLower: string;
  salt: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
  purpose?: 'registration' | 'password_reset';
}

export interface DatabaseState {
  users: StoredUser[];
  loginEvents: LoginEventRecord[];
  reports: ReportRecord[];
  adminPasswordHash: string | null;
  totalCompletedCalls: number;
  sessions: StoredSession[];
  otps: Record<string, StoredOtp>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'blind-confession.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function generateUniqueReferralCode(username: string, existingCodes: Set<string>): string {
  const prefix = username
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5) || 'USER';
  for (let i = 0; i < 20; i++) {
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = `BC-${prefix}${suffix}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  return `BC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function createInitialState(): DatabaseState {
  const now = Date.now();
  const todayKey = getDhakaDayKey(new Date(now));
  const seedUsers: StoredUser[] = [];
  const seedLogins: LoginEventRecord[] = [];
  const seedReports: ReportRecord[] = [];
  const usedCodes = new Set<string>();

  const sampleUsers: Array<{
    username: string;
    email: string;
    gender: Gender;
    birthDate: string;
    avatarId: string;
    bio: string;
    interests: string[];
    device: string;
    region: string;
    hoursAgo: number;
    logins: number;
  }> = [
    {
      username: 'rafi_dhaka',
      email: 'rafi.demo@example.com',
      gender: 'male',
      birthDate: '2000-04-14',
      avatarId: 'male-1',
      bio: 'Late-night rain, indie playlists, and honest 5-minute conversations.',
      interests: ['Music', 'Cricket', 'Coffee', 'Movies'],
      device: 'Mobile · Chrome on Android',
      region: 'BD · Dhaka',
      hoursAgo: 5,
      logins: 4,
    },
    {
      username: 'nabila_k',
      email: 'nabila.demo@example.com',
      gender: 'female',
      birthDate: '2002-09-22',
      avatarId: 'female-1',
      bio: 'Here for good vibes, Truth or Dare, and chaotic laughs.',
      interests: ['Books', 'Travel', 'Tea', 'Photography'],
      device: 'Mobile · Safari on iOS',
      region: 'BD · Chattogram',
      hoursAgo: 3,
      logins: 6,
    },
    {
      username: 'tanvir_s',
      email: 'tanvir.demo@example.com',
      gender: 'male',
      birthDate: '1999-11-08',
      avatarId: 'male-2',
      bio: 'Night owl developer who plays a mean game of Tic Tac Toe.',
      interests: ['Tech', 'Gaming', 'Lo-fi', 'Football'],
      device: 'Desktop · Chrome on Windows',
      region: 'BD · Sylhet',
      hoursAgo: 12,
      logins: 2,
    },
    {
      username: 'farhana_m',
      email: 'farhana.demo@example.com',
      gender: 'female',
      birthDate: '2001-01-30',
      avatarId: 'female-2',
      bio: 'Poetry fan, midnight snack defender, undefeated at Rock Paper Scissors.',
      interests: ['Poetry', 'Art', 'Cats', 'K-Drama'],
      device: 'Desktop · Firefox on macOS',
      region: 'Global · London',
      hoursAgo: 1,
      logins: 5,
    },
  ];

  for (const s of sampleUsers) {
    const id = crypto.randomUUID();
    const ts = new Date(now - s.hoursAgo * 3600_000).toISOString();
    const refCode = generateUniqueReferralCode(s.username, usedCodes);
    usedCodes.add(refCode);
    seedUsers.push({
      id,
      username: s.username,
      usernameLower: s.username.toLowerCase(),
      email: s.email,
      emailLower: s.email.toLowerCase(),
      passwordHash: hashPassword(crypto.randomBytes(32).toString('hex')),
      gender: s.gender,
      birthDate: s.birthDate,
      dobLocked: true,
      avatarId: s.avatarId,
      bio: s.bio,
      interests: s.interests,
      guidelinesAcceptedAt: ts,
      createdAt: new Date(now - (s.hoursAgo + 48) * 3600_000).toISOString(),
      loginCount: s.logins,
      lastLoginAt: ts,
      referralCode: refCode,
      referredByUserId: null,
      referralCount: 0,
      quotaDayKey: todayKey,
      usedSecondsToday: 0,
      referralBonusSecondsToday: 0,
      adBonusSecondsToday: 0,
    });
    seedLogins.push({
      id: crypto.randomUUID(),
      userId: id,
      username: s.username,
      email: s.email,
      gender: s.gender,
      userAgent: s.device,
      deviceSummary: s.device,
      networkHint: s.region,
      timestamp: ts,
    });
  }

  return {
    users: seedUsers,
    loginEvents: seedLogins.sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    reports: seedReports,
    adminPasswordHash: null,
    totalCompletedCalls: 18,
    sessions: [],
    otps: {},
  };
}

class AppStore {
  public state: DatabaseState;

  constructor() {
    this.state = this.load();
    this.ensureAllUserDefaults();
    this.pruneExpiredSessions();
    this.pruneExpiredOtps();
  }

  private load(): DatabaseState {
    ensureDataDir();
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        if (Array.isArray(parsed.users)) {
          return {
            users: parsed.users,
            loginEvents: Array.isArray(parsed.loginEvents) ? parsed.loginEvents : [],
            reports: Array.isArray(parsed.reports) ? parsed.reports : [],
            adminPasswordHash:
              typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
            totalCompletedCalls:
              typeof parsed.totalCompletedCalls === 'number' ? parsed.totalCompletedCalls : 0,
            sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
            otps:
              parsed.otps && typeof parsed.otps === 'object' && !Array.isArray(parsed.otps)
                ? parsed.otps
                : {},
          };
        }
      }
    } catch (err) {
      console.error('[store] Failed to read store, initializing fresh:', err);
    }
    const fresh = createInitialState();
    this.persist(fresh);
    return fresh;
  }

  private ensureAllUserDefaults(): void {
    const existingCodes = new Set<string>();
    for (const u of this.state.users) {
      if (u.referralCode) existingCodes.add(u.referralCode.toUpperCase());
    }
    let changed = false;
    const todayKey = getDhakaDayKey();
    for (const u of this.state.users) {
      if (!u.referralCode) {
        u.referralCode = generateUniqueReferralCode(u.username, existingCodes);
        existingCodes.add(u.referralCode);
        changed = true;
      }
      if (typeof u.referralCount !== 'number') {
        u.referralCount = 0;
        changed = true;
      }
      if (!u.quotaDayKey) {
        u.quotaDayKey = todayKey;
        u.usedSecondsToday = 0;
        u.referralBonusSecondsToday = 0;
        u.adBonusSecondsToday = 0;
        changed = true;
      }
    }
    if (changed) this.save();
  }

  public save(): void {
    this.persist(this.state);
  }

  private persist(data: DatabaseState): void {
    ensureDataDir();
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmp, DATA_FILE);
  }

  public pruneExpiredSessions(): void {
    const now = Date.now();
    this.state.sessions = this.state.sessions.filter((s) => s.expiresAt > now);
  }

  public pruneExpiredOtps(): void {
    const now = Date.now();
    let changed = false;
    for (const [key, rec] of Object.entries(this.state.otps)) {
      if (!rec || rec.expiresAt < now) {
        delete this.state.otps[key];
        changed = true;
      }
    }
    if (changed) this.save();
  }

  public setOtp(emailLower: string, record: StoredOtp): void {
    this.pruneExpiredOtps();
    this.state.otps[emailLower] = record;
    this.save();
  }

  public getOtp(emailLower: string): StoredOtp | undefined {
    this.pruneExpiredOtps();
    return this.state.otps[emailLower];
  }

  public deleteOtp(emailLower: string): void {
    if (emailLower in this.state.otps) {
      delete this.state.otps[emailLower];
      this.save();
    }
  }

  public syncDailyQuota(user: StoredUser, now: Date = new Date()): boolean {
    const todayKey = getDhakaDayKey(now);
    let changed = false;
    if (!user.referralCode) {
      const codes = new Set(this.state.users.map((u) => (u.referralCode || '').toUpperCase()));
      user.referralCode = generateUniqueReferralCode(user.username, codes);
      changed = true;
    }
    if (user.quotaDayKey !== todayKey) {
      user.quotaDayKey = todayKey;
      user.usedSecondsToday = 0;
      user.referralBonusSecondsToday = 0;
      user.adBonusSecondsToday = 0;
      changed = true;
    }
    if (typeof user.referralCount !== 'number') {
      user.referralCount = 0;
      changed = true;
    }
    return changed;
  }

  public consumeCallSeconds(user: StoredUser, elapsedSec: number): void {
    this.syncDailyQuota(user);
    const delta = Math.max(0, Math.floor(elapsedSec));
    user.usedSecondsToday = (user.usedSecondsToday || 0) + delta;
  }

  public grantReferralBonus(referrer: StoredUser, bonusSeconds: number): void {
    this.syncDailyQuota(referrer);
    referrer.referralCount = (referrer.referralCount || 0) + 1;
    referrer.referralBonusSecondsToday = (referrer.referralBonusSecondsToday || 0) + bonusSeconds;
  }

  public getExistingReferralCodes(): Set<string> {
    const set = new Set<string>();
    for (const u of this.state.users) {
      if (u.referralCode) set.add(u.referralCode.toUpperCase());
    }
    return set;
  }

  public findUserByReferralCode(code: string): StoredUser | undefined {
    const key = code.trim().toUpperCase();
    return this.state.users.find((u) => (u.referralCode || '').toUpperCase() === key);
  }

  public toPublicProfile(user: StoredUser): PublicUserProfile {
    const age = calculateAgeAndCheckAdult(user.birthDate);
    return {
      id: user.id,
      displayName: (user.displayName && user.displayName.trim()) || user.username,
      username: user.username,
      gender: user.gender,
      avatarId: user.avatarId,
      bio: user.bio,
      interests: [...user.interests],
      ageYears: age.ageYears,
      createdAt: user.createdAt,
    };
  }

  public toPrivateProfile(user: StoredUser): PrivateUserProfile {
    const changed = this.syncDailyQuota(user);
    if (changed) this.save();
    const quota = computeDailyQuota(
      user.usedSecondsToday || 0,
      user.referralBonusSecondsToday || 0,
      user.adBonusSecondsToday || 0
    );
    return {
      ...this.toPublicProfile(user),
      email: user.email,
      birthDate: user.birthDate,
      dobLocked: user.dobLocked,
      loginCount: user.loginCount,
      lastLoginAt: user.lastLoginAt,
      referralCode: user.referralCode || '',
      referralCount: user.referralCount || 0,
      dailyMinutesLimit: quota.limitMinutes,
      dailyMinutesRemaining: quota.remainingMinutes,
      dailySecondsRemaining: quota.remainingSeconds,
      referralBonusMinutesToday: quota.referralBonusMinutes,
      dailyResetDay: user.quotaDayKey || getDhakaDayKey(),
      nextResetAt: getNextDhakaMidnightIso(),
    };
  }

  public findUserById(userId: string): StoredUser | undefined {
    return this.state.users.find((u) => u.id === userId);
  }

  public findUserByEmailOrUsername(identifier: string): StoredUser | undefined {
    const key = identifier.trim().toLowerCase();
    return this.state.users.find((u) => u.emailLower === key || u.usernameLower === key);
  }

  public recordLoginEvent(event: LoginEventRecord): void {
    this.state.loginEvents.unshift(event);
    if (this.state.loginEvents.length > 250) {
      this.state.loginEvents = this.state.loginEvents.slice(0, 250);
    }
  }
}

export const store = new AppStore();
