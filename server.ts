import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';
import type {
  ActiveCallSession,
  AdminAnalyticsSummary,
  GameType,
  Gender,
  PublicUserProfile,
  ReportRecord,
  RpsChoice,
  RpsState,
  TicTacToeState,
  TruthDareState,
  TttCell,
} from './src/shared/types';
import {
  CALL_DURATION_SECONDS,
  MAX_BIO_LENGTH,
  MAX_BIO_WORDS,
  REFERRAL_BONUS_MINUTES,
  REFERRAL_BONUS_SECONDS,
  calculateAgeAndCheckAdult,
  getDhakaDayKey,
  canPairGenders,
  computeDailyQuota,
  countWords,
  evaluateTicTacToe,
  normalizeReferralCode,
  pickRandomPrompt,
  resolveRpsRound,
  sanitizeInterests,
  summarizeUserAgent,
  validateEmailFormat,
  validateUsernameFormat,
} from './src/shared/rules';
import {
  createOpaqueToken,
  generateOtpCode,
  hashOtp,
  hashPassword,
  hashToken,
  timingSafeEqualString,
  verifyPassword,
} from './server/auth';
import { isEmailConfigured, isSmtpConfigured, sendPasswordResetOtpEmail, sendRegistrationOtpEmail } from './server/mailer';
import {
  generateUniqueReferralCode,
  store,
  type StoredSession,
  type StoredUser,
} from './server/store';

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_MAX_ATTEMPTS = 5;

const VALID_MALE_AVATARS = new Set([
  'male-1',
  'male-2',
  'male-3',
  'male-4',
  'male-5',
  'male-6',
]);
const VALID_FEMALE_AVATARS = new Set([
  'female-1',
  'female-2',
  'female-3',
  'female-4',
  'female-5',
  'female-6',
]);

function normalizeAvatar(gender: Gender, rawAvatarId: unknown): string {
  const id = typeof rawAvatarId === 'string' ? rawAvatarId : '';
  if (gender === 'male') {
    return VALID_MALE_AVATARS.has(id) ? id : 'male-1';
  }
  return VALID_FEMALE_AVATARS.has(id) ? id : 'female-1';
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 16 ? token : null;
}

function getSessionFromToken(rawToken: string | null): StoredSession | null {
  if (!rawToken) return null;
  store.pruneExpiredSessions();
  const tokenHash = hashToken(rawToken);
  return store.state.sessions.find((s) => s.tokenHash === tokenHash) || null;
}

interface AuthedRequest extends Request {
  authSession?: StoredSession;
  authUser?: StoredUser;
}

function requireUser(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = getSessionFromToken(getBearerToken(req));
  if (!session || session.isAdmin || !session.userId) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const user = store.findUserById(session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account no longer exists.' });
    return;
  }
  req.authSession = session;
  req.authUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = getSessionFromToken(getBearerToken(req));
  if (!session || !session.isAdmin) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  req.authSession = session;
  next();
}

function extractNetworkHint(req: Request): string {
  const country = req.headers['cf-ipcountry'] || req.headers['x-appengine-country'];
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket.remoteAddress || '';
  const maskedIp = maskIp(rawIp);
  if (typeof country === 'string' && country.trim()) {
    return `${country.trim().toUpperCase()} · ${maskedIp}`;
  }
  return maskedIp;
}

function maskIp(ip: string): string {
  if (!ip) return 'Unknown network';
  if (ip === '::1' || ip === '127.0.0.1' || ip.endsWith('127.0.0.1')) {
    return 'Local network';
  }
  if (ip.includes('.')) {
    const parts = ip.replace(/^::ffff:/, '').split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.x`;
    }
  }
  return ip.slice(0, 14);
}

// ============================================================================
// REAL-TIME VOICE MATCHMAKING & LIVE GAMES ENGINE (WebSocket)
// ============================================================================

interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  gender: Gender;
  roomId: string | null;
}

interface RoomState {
  id: string;
  userA: string;
  userB: string;
  initiatorId: string;
  startedAt: number;
  endsAt: number;
  durationSec: number;
  timer: ReturnType<typeof setTimeout>;
  activeGame: GameType | null;
  truthDare: TruthDareState;
  ticTacToe: TicTacToeState;
  rps: RpsState;
  rpsCommits: Record<string, RpsChoice>;
}

const clientsByUser = new Map<string, ConnectedClient>();
const waitingMales: string[] = [];
const waitingFemales: string[] = [];
const activeRooms = new Map<string, RoomState>();

function sendJson(ws: WebSocket | undefined, payload: Record<string, unknown>): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function broadcastQueueStats(): void {
  const payload = {
    type: 'presence:stats',
    onlineUsers: clientsByUser.size,
    waitingMales: waitingMales.length,
    waitingFemales: waitingFemales.length,
    activeCalls: activeRooms.size,
  };
  for (const client of clientsByUser.values()) {
    sendJson(client.ws, payload);
  }
}

function removeFromQueues(userId: string): void {
  const mIdx = waitingMales.indexOf(userId);
  if (mIdx !== -1) waitingMales.splice(mIdx, 1);
  const fIdx = waitingFemales.indexOf(userId);
  if (fIdx !== -1) waitingFemales.splice(fIdx, 1);
}

function buildCallSessionForUser(room: RoomState, userId: string): ActiveCallSession | null {
  const partnerId = room.userA === userId ? room.userB : room.userA;
  const partnerStored = store.findUserById(partnerId);
  if (!partnerStored) return null;
  return {
    roomId: room.id,
    partner: store.toPublicProfile(partnerStored),
    startedAt: room.startedAt,
    endsAt: room.endsAt,
    durationSec: room.durationSec,
    isInitiator: room.initiatorId === userId,
    activeGame: room.activeGame,
    truthDare: { ...room.truthDare },
    ticTacToe: {
      ...room.ticTacToe,
      board: [...room.ticTacToe.board],
      winningLine: room.ticTacToe.winningLine ? [...room.ticTacToe.winningLine] : null,
      scores: { ...room.ticTacToe.scores },
    },
    rps: {
      round: room.rps.round,
      committedUserIds: [...room.rps.committedUserIds],
      revealedChoices: room.rps.revealedChoices ? { ...room.rps.revealedChoices } : null,
      lastWinnerUserId: room.rps.lastWinnerUserId,
      lastIsDraw: room.rps.lastIsDraw,
      scores: { ...room.rps.scores },
    },
  };
}

function broadcastRoomState(room: RoomState): void {
  const clientA = clientsByUser.get(room.userA);
  const clientB = clientsByUser.get(room.userB);
  const sessionA = buildCallSessionForUser(room, room.userA);
  const sessionB = buildCallSessionForUser(room, room.userB);
  if (clientA && sessionA) {
    sendJson(clientA.ws, { type: 'game:sync', session: sessionA });
  }
  if (clientB && sessionB) {
    sendJson(clientB.ws, { type: 'game:sync', session: sessionB });
  }
}

function endRoom(
  roomId: string,
  reason: 'timeout' | 'skipped' | 'partner_left' | 'account_deleted',
  endedByUserId?: string
): void {
  const room = activeRooms.get(roomId);
  if (!room) return;
  clearTimeout(room.timer);
  activeRooms.delete(roomId);

  const elapsedSec = Math.max(0, Math.min(room.durationSec, Math.ceil((Date.now() - room.startedAt) / 1000)));
  const userAStored = store.findUserById(room.userA);
  const userBStored = store.findUserById(room.userB);
  if (userAStored) store.consumeCallSeconds(userAStored, elapsedSec);
  if (userBStored) store.consumeCallSeconds(userBStored, elapsedSec);
  if (reason === 'timeout' || elapsedSec >= 15) {
    store.state.totalCompletedCalls += 1;
  }
  store.save();

  const clientA = clientsByUser.get(room.userA);
  const clientB = clientsByUser.get(room.userB);

  if (clientA && clientA.roomId === roomId) {
    clientA.roomId = null;
    const msgReason =
      reason === 'skipped' && endedByUserId === room.userA
        ? 'ended_by_you'
        : reason === 'skipped'
          ? 'partner_left'
          : reason;
    sendJson(clientA.ws, {
      type: 'call:ended',
      roomId,
      reason: msgReason,
      ...(userAStored ? { user: store.toPrivateProfile(userAStored) } : {}),
    });
  }
  if (clientB && clientB.roomId === roomId) {
    clientB.roomId = null;
    const msgReason =
      reason === 'skipped' && endedByUserId === room.userB
        ? 'ended_by_you'
        : reason === 'skipped'
          ? 'partner_left'
          : reason;
    sendJson(clientB.ws, {
      type: 'call:ended',
      roomId,
      reason: msgReason,
      ...(userBStored ? { user: store.toPrivateProfile(userBStored) } : {}),
    });
  }

  broadcastQueueStats();
}

function getUserRemainingSeconds(userId: string): number {
  const u = store.findUserById(userId);
  if (!u) return 0;
  const changed = store.syncDailyQuota(u);
  if (changed) store.save();
  return computeDailyQuota(
    u.usedSecondsToday || 0,
    u.referralBonusSecondsToday || 0,
    u.adBonusSecondsToday || 0
  ).remainingSeconds;
}

function tryMatchmaking(): void {
  while (waitingMales.length > 0 && waitingFemales.length > 0) {
    const maleId = waitingMales.shift()!;
    const femaleId = waitingFemales.shift()!;
    const maleClient = clientsByUser.get(maleId);
    const femaleClient = clientsByUser.get(femaleId);

    if (!maleClient || maleClient.roomId || maleClient.gender !== 'male') {
      if (femaleClient && !femaleClient.roomId && femaleClient.gender === 'female') {
        waitingFemales.unshift(femaleId);
      }
      continue;
    }
    if (!femaleClient || femaleClient.roomId || femaleClient.gender !== 'female') {
      waitingMales.unshift(maleId);
      continue;
    }
    if (!canPairGenders(maleClient.gender, femaleClient.gender)) {
      continue;
    }

    const maleRem = getUserRemainingSeconds(maleId);
    const femaleRem = getUserRemainingSeconds(femaleId);
    if (maleRem <= 0) {
      sendJson(maleClient.ws, {
        type: 'queue:error',
        error: 'You reached your daily limit. Invite a friend for +10 bonus minutes or wait until 12:00 AM reset.',
      });
      if (femaleRem > 0) waitingFemales.unshift(femaleId);
      continue;
    }
    if (femaleRem <= 0) {
      sendJson(femaleClient.ws, {
        type: 'queue:error',
        error: 'You reached your daily limit. Invite a friend for +10 bonus minutes or wait until 12:00 AM reset.',
      });
      if (maleRem > 0) waitingMales.unshift(maleId);
      continue;
    }

    const durationSec = Math.max(10, Math.min(CALL_DURATION_SECONDS, maleRem, femaleRem));
    const roomId = crypto.randomUUID();
    const startedAt = Date.now();
    const endsAt = startedAt + durationSec * 1000;
    const initiatorId = femaleId; // Deterministic initiator for clean WebRTC offer/answer

    const timer = setTimeout(() => {
      endRoom(roomId, 'timeout');
    }, durationSec * 1000);

    const room: RoomState = {
      id: roomId,
      userA: maleId,
      userB: femaleId,
      initiatorId,
      startedAt,
      endsAt,
      durationSec,
      timer,
      activeGame: null,
      truthDare: {
        mode: null,
        prompt: null,
        turnUserId: femaleId,
        round: 0,
      },
      ticTacToe: {
        board: Array<TttCell>(9).fill(null),
        xUserId: maleId,
        oUserId: femaleId,
        turnUserId: maleId,
        winnerUserId: null,
        winningLine: null,
        isDraw: false,
        scores: { [maleId]: 0, [femaleId]: 0 },
      },
      rps: {
        round: 1,
        committedUserIds: [],
        revealedChoices: null,
        lastWinnerUserId: null,
        lastIsDraw: false,
        scores: { [maleId]: 0, [femaleId]: 0 },
      },
      rpsCommits: {},
    };

    activeRooms.set(roomId, room);
    maleClient.roomId = roomId;
    femaleClient.roomId = roomId;

    const maleSession = buildCallSessionForUser(room, maleId);
    const femaleSession = buildCallSessionForUser(room, femaleId);

    if (maleSession) {
      sendJson(maleClient.ws, { type: 'call:matched', session: maleSession });
    }
    if (femaleSession) {
      sendJson(femaleClient.ws, { type: 'call:matched', session: femaleSession });
    }
  }
  broadcastQueueStats();
}

function disconnectUserRealtime(userId: string, reason: 'account_deleted' | 'partner_left'): void {
  removeFromQueues(userId);
  const existing = clientsByUser.get(userId);
  if (existing) {
    if (existing.roomId) {
      endRoom(existing.roomId, reason, userId);
    }
    clientsByUser.delete(userId);
    if (existing.ws.readyState === WebSocket.OPEN) {
      existing.ws.close(1000, reason);
    }
  }
  broadcastQueueStats();
}

// ============================================================================
// EXPRESS APP & REST API ROUTES
// ============================================================================

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      emailConfigured: isEmailConfigured(),
      smtpConfigured: isSmtpConfigured(),
      onlineUsers: clientsByUser.size,
      activeCalls: activeRooms.size,
    });
  });

  // Browser-local accounts: the device key is stored only in the visitor's browser.
  // It lets the same browser restore its profile after this temporary server store resets.
  app.post('/api/auth/device', (req, res) => {
    const {
      deviceKey,
      displayName,
      username,
      gender,
      birthDate,
      avatarId,
      bio,
      interests,
      acceptedGuidelines,
      referralCode: rawReferralCode,
    } = req.body ?? {};

    if (typeof deviceKey !== 'string' || !/^[a-f0-9]{64}$/i.test(deviceKey)) {
      res.status(400).json({ error: 'This browser profile key is invalid. Please create a new profile on this device.' });
      return;
    }
    if (acceptedGuidelines !== true) {
      res.status(400).json({ error: 'Please accept the 18+ disclaimer and community guidelines to continue.' });
      return;
    }
    if (typeof username !== 'string' || !validateUsernameFormat(username)) {
      res.status(400).json({ error: 'Username must be 3–24 characters using letters, numbers, dots, underscores, or dashes.' });
      return;
    }
    if (gender !== 'male' && gender !== 'female') {
      res.status(400).json({ error: 'Please select male or female to create your profile.' });
      return;
    }

    const ageCheck = calculateAgeAndCheckAdult(typeof birthDate === 'string' ? birthDate : '');
    if (!ageCheck.valid || !ageCheck.isAdult) {
      res.status(400).json({ error: ageCheck.error || 'You must be at least 18 years old.' });
      return;
    }

    const safeBio = typeof bio === 'string' ? bio.trim().slice(0, MAX_BIO_LENGTH) : '';
    if (countWords(safeBio) > MAX_BIO_WORDS) {
      res.status(400).json({ error: `Bio must be ${MAX_BIO_WORDS} words or fewer.` });
      return;
    }

    const usernameTrimmed = username.trim();
    const usernameLower = usernameTrimmed.toLowerCase();
    const deviceKeyHash = hashToken(deviceKey);
    const safeDisplayName =
      typeof displayName === 'string' && displayName.trim()
        ? displayName.trim().slice(0, 40)
        : usernameTrimmed;
    const normalizedAvatar = normalizeAvatar(gender, avatarId);
    const { tags } = sanitizeInterests(interests);
    const nowIso = new Date().toISOString();

    let user = store.state.users.find((candidate) => candidate.deviceKeyHash === deviceKeyHash);
    const isNewUser = !user;

    const usernameTaken = store.state.users.some(
      (candidate) => candidate.id !== user?.id && candidate.usernameLower === usernameLower
    );
    if (usernameTaken) {
      res.status(409).json({ error: 'That username is already in use. Choose another one.' });
      return;
    }

    let referralRewarded = false;
    if (user) {
      // Keep the account's age and gender fixed once created on this browser.
      user.displayName = safeDisplayName;
      user.username = usernameTrimmed;
      user.usernameLower = usernameLower;
      user.avatarId = normalizedAvatar;
      user.bio = safeBio;
      user.interests = tags;
      user.loginCount += 1;
      user.lastLoginAt = nowIso;
    } else {
      const safeRefCode = normalizeReferralCode(rawReferralCode);
      const referrer = safeRefCode ? store.findUserByReferralCode(safeRefCode) : undefined;
      const newUser: StoredUser = {
        id: crypto.randomUUID(),
        displayName: safeDisplayName,
        username: usernameTrimmed,
        usernameLower,
        email: '',
        emailLower: '',
        passwordHash: '',
        deviceKeyHash,
        gender,
        birthDate,
        dobLocked: true,
        avatarId: normalizedAvatar,
        bio: safeBio,
        interests: tags,
        guidelinesAcceptedAt: nowIso,
        createdAt: nowIso,
        loginCount: 1,
        lastLoginAt: nowIso,
        referralCode: generateUniqueReferralCode(usernameTrimmed, store.getExistingReferralCodes()),
        referredByUserId: referrer ? referrer.id : null,
        referralCount: 0,
      };
      store.syncDailyQuota(newUser);
      store.state.users.push(newUser);
      user = newUser;

      if (referrer) {
        store.grantReferralBonus(referrer, REFERRAL_BONUS_SECONDS);
        referralRewarded = true;
        const refClient = clientsByUser.get(referrer.id);
        if (refClient) {
          sendJson(refClient.ws, {
            type: 'profile:sync',
            user: store.toPrivateProfile(referrer),
            toast: `Your friend @${newUser.username} joined! +${REFERRAL_BONUS_MINUTES} bonus minutes added for today.`,
          });
        }
      }
    }

    const { rawToken, tokenHash } = createOpaqueToken();
    store.state.sessions.push({
      tokenHash,
      userId: user.id,
      isAdmin: false,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    const ua = String(req.headers['user-agent'] || '');
    store.recordLoginEvent({
      id: crypto.randomUUID(),
      userId: user.id,
      username: user.username,
      email: '',
      gender: user.gender,
      userAgent: ua.slice(0, 180),
      deviceSummary: summarizeUserAgent(ua),
      networkHint: extractNetworkHint(req),
      timestamp: nowIso,
    });
    store.save();

    res.status(isNewUser ? 201 : 200).json({
      token: rawToken,
      user: store.toPrivateProfile(user),
      referralRewarded,
    });
  });

  // Register account (permanent 18+ DOB lock)
  app.post('/api/auth/register', (req, res) => {
    const {
      displayName,
      username,
      email,
      password,
      gender,
      birthDate,
      avatarId,
      bio,
      interests,
      acceptedGuidelines,
      referralCode: rawReferralCode,
    } = req.body ?? {};

    if (acceptedGuidelines !== true) {
      res.status(400).json({
        error: 'You must accept the 18+ disclaimer and community guidelines to continue.',
      });
      return;
    }

    if (typeof username !== 'string' || !validateUsernameFormat(username)) {
      res.status(400).json({
        error: 'Username must be 3–24 characters using letters, numbers, dots, underscores, or dashes.',
      });
      return;
    }

    if (typeof email !== 'string' || !validateEmailFormat(email)) {
      res.status(400).json({ error: 'Please enter a valid email address (e.g. name@gmail.com).' });
      return;
    }

    if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    if (gender !== 'male' && gender !== 'female') {
      res.status(400).json({ error: 'Please select male or female to create your profile.' });
      return;
    }

    const ageCheck = calculateAgeAndCheckAdult(typeof birthDate === 'string' ? birthDate : '');
    if (!ageCheck.valid || !ageCheck.isAdult) {
      res.status(400).json({ error: ageCheck.error || 'You must be at least 18 years old.' });
      return;
    }

    const usernameLower = username.trim().toLowerCase();
    const emailLower = email.trim().toLowerCase();

    if (store.state.users.some((u) => u.usernameLower === usernameLower)) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    if (store.state.users.some((u) => u.emailLower === emailLower)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const registrationOtp = store.getOtp(emailLower);
    if (
      !registrationOtp ||
      registrationOtp.purpose !== 'registration' ||
      registrationOtp.verified !== true ||
      registrationOtp.usernameLower !== usernameLower ||
      registrationOtp.expiresAt < Date.now()
    ) {
      res.status(403).json({
        error: 'Please verify your email with the 6-digit code before creating your account.',
      });
      return;
    }

    const safeBio = typeof bio === 'string' ? bio.trim().slice(0, MAX_BIO_LENGTH) : '';
    if (countWords(safeBio) > MAX_BIO_WORDS) {
      res.status(400).json({ error: `Bio must be ${MAX_BIO_WORDS} words or fewer.` });
      return;
    }
    const { tags } = sanitizeInterests(interests);
    const nowIso = new Date().toISOString();

    const safeDisplayName =
      typeof displayName === 'string' && displayName.trim()
        ? displayName.trim().slice(0, 40)
        : username.trim();

    const safeRefCode = normalizeReferralCode(rawReferralCode);
    const referrer = safeRefCode ? store.findUserByReferralCode(safeRefCode) : undefined;
    const newReferralCode = generateUniqueReferralCode(
      username.trim(),
      store.getExistingReferralCodes()
    );

    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      displayName: safeDisplayName,
      username: username.trim(),
      usernameLower,
      email: email.trim().toLowerCase(),
      emailLower,
      passwordHash: hashPassword(password),
      gender,
      birthDate,
      dobLocked: true,
      avatarId: normalizeAvatar(gender, avatarId),
      bio: safeBio,
      interests: tags,
      guidelinesAcceptedAt: nowIso,
      createdAt: nowIso,
      loginCount: 1,
      lastLoginAt: nowIso,
      referralCode: newReferralCode,
      referredByUserId: referrer ? referrer.id : null,
      referralCount: 0,
      quotaDayKey: store.toPrivateProfile({
        id: '',
        username: username.trim(),
        usernameLower,
        email: email.trim().toLowerCase(),
        emailLower,
        passwordHash: '',
        gender,
        birthDate,
        dobLocked: true,
        avatarId: normalizeAvatar(gender, avatarId),
        bio: safeBio,
        interests: tags,
        guidelinesAcceptedAt: nowIso,
        createdAt: nowIso,
        loginCount: 1,
        lastLoginAt: nowIso,
        referralCode: newReferralCode,
      }).dailyResetDay,
      usedSecondsToday: 0,
      referralBonusSecondsToday: 0,
      adBonusSecondsToday: 0,
    };

    const { rawToken, tokenHash } = createOpaqueToken();
    store.state.users.push(newUser);

    let referralRewarded = false;
    if (referrer) {
      store.grantReferralBonus(referrer, REFERRAL_BONUS_SECONDS);
      referralRewarded = true;
      const refClient = clientsByUser.get(referrer.id);
      if (refClient) {
        sendJson(refClient.ws, {
          type: 'profile:sync',
          user: store.toPrivateProfile(referrer),
          toast: `Your friend @${newUser.username} joined! +${REFERRAL_BONUS_MINUTES} bonus minutes added for today.`,
        });
      }
    }

    store.state.sessions.push({
      tokenHash,
      userId: newUser.id,
      isAdmin: false,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    const ua = String(req.headers['user-agent'] || '');
    store.recordLoginEvent({
      id: crypto.randomUUID(),
      userId: newUser.id,
      username: newUser.username,
      email: newUser.email,
      gender: newUser.gender,
      userAgent: ua.slice(0, 180),
      deviceSummary: summarizeUserAgent(ua),
      networkHint: extractNetworkHint(req),
      timestamp: nowIso,
    });
    store.save();
    store.deleteOtp(emailLower);

    res.status(201).json({
      token: rawToken,
      user: store.toPrivateProfile(newUser),
      referralRewarded,
    });
  });

  // Login using username or email + password
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password, acceptedGuidelines } = req.body ?? {};
    if (acceptedGuidelines !== true) {
      res.status(400).json({
        error: 'Please accept the 18+ disclaimer and community guidelines before signing in.',
      });
      return;
    }
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Please enter both username/email and password.' });
      return;
    }

    const user = store.findUserByEmailOrUsername(identifier);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid username/email or password.' });
      return;
    }

    const nowIso = new Date().toISOString();
    user.loginCount += 1;
    user.lastLoginAt = nowIso;

    const { rawToken, tokenHash } = createOpaqueToken();
    store.state.sessions.push({
      tokenHash,
      userId: user.id,
      isAdmin: false,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    const ua = String(req.headers['user-agent'] || '');
    store.recordLoginEvent({
      id: crypto.randomUUID(),
      userId: user.id,
      username: user.username,
      email: user.email,
      gender: user.gender,
      userAgent: ua.slice(0, 180),
      deviceSummary: summarizeUserAgent(ua),
      networkHint: extractNetworkHint(req),
      timestamp: nowIso,
    });
    store.save();

    res.json({
      token: rawToken,
      user: store.toPrivateProfile(user),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const rawToken = getBearerToken(req);
    if (rawToken) {
      const tokenHash = hashToken(rawToken);
      const session = store.state.sessions.find((s) => s.tokenHash === tokenHash);
      if (session && !session.isAdmin) {
        disconnectUserRealtime(session.userId, 'partner_left');
      }
      store.state.sessions = store.state.sessions.filter((s) => s.tokenHash !== tokenHash);
      store.save();
    }
    res.json({ ok: true });
  });

  // Registration email verification. Accounts are not created until the OTP is verified.
  app.post('/api/auth/register/request-otp', async (req, res) => {
    const { email, username } = req.body ?? {};
    if (typeof email !== 'string' || !validateEmailFormat(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof username !== 'string' || !validateUsernameFormat(username)) {
      res.status(400).json({ error: 'Please enter a valid username.' });
      return;
    }

    const emailLower = email.trim().toLowerCase();
    const usernameLower = username.trim().toLowerCase();
    if (store.state.users.some((u) => u.emailLower === emailLower)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    if (store.state.users.some((u) => u.usernameLower === usernameLower)) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }

    const existingOtp = store.getOtp(emailLower);
    if (
      existingOtp &&
      existingOtp.purpose === 'registration' &&
      existingOtp.expiresAt - Date.now() > OTP_TTL_MS - 30_000
    ) {
      res.status(429).json({ error: 'Please wait 30 seconds before requesting another code.' });
      return;
    }

    const code = generateOtpCode();
    const salt = crypto.randomBytes(16).toString('hex');
    store.setOtp(emailLower, {
      userId: '',
      emailLower,
      salt,
      otpHash: hashOtp(code, salt),
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      purpose: 'registration',
      verified: false,
      usernameLower,
    });

    const result = await sendRegistrationOtpEmail(email.trim(), username.trim(), code);
    if (!result.sent && result.delivery !== 'smtp_unconfigured') {
      store.deleteOtp(emailLower);
      res.status(502).json({ error: result.error || 'Could not send the verification email.' });
      return;
    }
    if (result.delivery === 'smtp_unconfigured' && process.env.NODE_ENV === 'production') {
      store.deleteOtp(emailLower);
      res.status(503).json({ error: 'Email delivery is not configured on the hosting service.' });
      return;
    }

    res.json({
      ok: true,
      delivery: result.delivery,
      message: result.sent
        ? 'A 6-digit verification code has been sent. It expires in 10 minutes.'
        : 'Email delivery is not configured. Use the development preview code.',
      ...(result.delivery === 'smtp_unconfigured' && process.env.NODE_ENV !== 'production'
        ? { previewOtp: code }
        : {}),
    });
  });

  app.post('/api/auth/register/verify-otp', (req, res) => {
    const { email, otp } = req.body ?? {};
    if (typeof email !== 'string' || typeof otp !== 'string') {
      res.status(400).json({ error: 'Email and 6-digit verification code are required.' });
      return;
    }
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      res.status(400).json({ error: 'Please enter the full 6-digit code.' });
      return;
    }

    const emailLower = email.trim().toLowerCase();
    const record = store.getOtp(emailLower);
    if (!record || record.purpose !== 'registration' || record.expiresAt < Date.now()) {
      store.deleteOtp(emailLower);
      res.status(400).json({ error: 'Verification code expired or not requested. Please request a new code.' });
      return;
    }
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      store.deleteOtp(emailLower);
      res.status(429).json({ error: 'Too many incorrect attempts. Please request a new code.' });
      return;
    }

    const computed = hashOtp(cleanOtp, record.salt);
    if (!timingSafeEqualString(computed, record.otpHash)) {
      record.attempts += 1;
      store.save();
      res.status(400).json({ error: 'Incorrect verification code. Please check and try again.' });
      return;
    }

    record.verified = true;
    store.save();
    res.json({ ok: true, message: 'Email verified. Creating your account now.' });
  });

  // Request or resend password reset OTP (persisted to disk so codes survive restarts)
  app.post('/api/auth/request-otp', async (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !validateEmailFormat(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const emailLower = email.trim().toLowerCase();
    const user = store.state.users.find((u) => u.emailLower === emailLower);

    if (!user) {
      res.json({
        ok: true,
        delivery: isSmtpConfigured() ? 'smtp' : 'smtp_unconfigured',
        message: 'If an account matches that email, a 6-digit reset OTP has been generated.',
      });
      return;
    }

    const code = generateOtpCode();
    const salt = crypto.randomBytes(16).toString('hex');
    store.setOtp(emailLower, {
      userId: user.id,
      emailLower,
      salt,
      otpHash: hashOtp(code, salt),
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      purpose: 'password_reset',
      verified: false,
    });

    const result = await sendPasswordResetOtpEmail(user.email, user.username, code);
    if (!result.sent && result.delivery !== 'smtp_unconfigured') {
      store.deleteOtp(emailLower);
      res.status(502).json({ error: result.error || 'Failed to deliver OTP email.' });
      return;
    }
    if (result.delivery === 'smtp_unconfigured' && process.env.NODE_ENV === 'production') {
      store.deleteOtp(emailLower);
      res.status(503).json({ error: 'Email delivery is not configured on the hosting service.' });
      return;
    }

    const isDev = process.env.NODE_ENV !== 'production';
    res.json({
      ok: true,
      delivery: result.delivery,
      message:
        result.delivery === 'smtp'
          ? `A fresh 6-digit OTP has been sent to ${user.email}. Check your inbox and spam folder.`
          : 'Email delivery (SMTP) is not configured in this environment yet. Add SMTP_HOST, SMTP_USER, and SMTP_PASS (Gmail App Password) to send real emails.',
      ...(result.delivery === 'smtp_unconfigured' && isDev ? { previewOtp: code } : {}),
    });
  });

  // Pre-verify OTP code so users get immediate confirmation before setting a new password
  app.post('/api/auth/verify-otp', (req, res) => {
    const { email, otp } = req.body ?? {};
    if (typeof email !== 'string' || typeof otp !== 'string') {
      res.status(400).json({ error: 'Email and 6-digit OTP are required.' });
      return;
    }
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      res.status(400).json({ error: 'Please enter the full 6-digit OTP code.' });
      return;
    }
    const emailLower = email.trim().toLowerCase();
    const record = store.getOtp(emailLower);
    if (!record || record.purpose !== 'password_reset' || record.expiresAt < Date.now()) {
      store.deleteOtp(emailLower);
      res.status(400).json({ error: 'OTP expired or not requested. Tap Resend OTP for a new code.' });
      return;
    }
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      store.deleteOtp(emailLower);
      res.status(429).json({ error: 'Too many invalid attempts. Tap Resend OTP for a new code.' });
      return;
    }
    const computed = hashOtp(cleanOtp, record.salt);
    if (!timingSafeEqualString(computed, record.otpHash)) {
      record.attempts += 1;
      store.save();
      res.status(400).json({ error: 'Incorrect OTP code. Please double-check or tap Resend OTP.' });
      return;
    }
    res.json({ ok: true, message: 'OTP verified! Now enter your new password.' });
  });

  // Verify OTP and reset password
  app.post('/api/auth/reset-password', (req, res) => {
    const { email, otp, newPassword } = req.body ?? {};
    if (typeof email !== 'string' || typeof otp !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Email, 6-digit OTP, and new password are required.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      return;
    }

    const cleanOtp = otp.replace(/\D/g, '');
    const emailLower = email.trim().toLowerCase();
    const record = store.getOtp(emailLower);
    if (!record || record.purpose !== 'password_reset' || record.expiresAt < Date.now()) {
      store.deleteOtp(emailLower);
      res.status(400).json({ error: 'OTP expired or not requested. Please tap Resend OTP.' });
      return;
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      store.deleteOtp(emailLower);
      res.status(429).json({ error: 'Too many invalid attempts. Please tap Resend OTP.' });
      return;
    }

    const computed = hashOtp(cleanOtp, record.salt);
    if (!timingSafeEqualString(computed, record.otpHash)) {
      record.attempts += 1;
      store.save();
      res.status(400).json({ error: 'Invalid OTP code. Please check and try again.' });
      return;
    }

    const user = store.findUserById(record.userId);
    if (!user) {
      store.deleteOtp(emailLower);
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    user.passwordHash = hashPassword(newPassword);
    store.deleteOtp(emailLower);
    // Invalidate existing sessions for security
    store.state.sessions = store.state.sessions.filter((s) => s.userId !== user.id);
    store.save();

    res.json({ ok: true, message: 'Password updated successfully. You can now sign in.' });
  });

  app.get('/api/me', requireUser, (req: AuthedRequest, res) => {
    res.json({ user: store.toPrivateProfile(req.authUser!) });
  });

  // Update profile (name, username, avatar, bio, interests; DOB & gender strictly immutable)
  app.patch('/api/profile', requireUser, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { displayName, username, avatarId, bio, interests, birthDate, gender } = req.body ?? {};

    if (birthDate !== undefined && birthDate !== user.birthDate) {
      res.status(400).json({
        error: 'Birth date is permanently locked once set. Delete your account to register with a new date.',
      });
      return;
    }
    if (gender !== undefined && gender !== user.gender) {
      res.status(400).json({
        error: 'Profile gender cannot be changed after account creation. Delete your account to change it.',
      });
      return;
    }

    if (displayName !== undefined) {
      if (typeof displayName !== 'string' || !displayName.trim()) {
        res.status(400).json({ error: 'Display name cannot be empty.' });
        return;
      }
      user.displayName = displayName.trim().slice(0, 40);
    }

    if (username !== undefined && username !== user.username) {
      if (typeof username !== 'string' || !validateUsernameFormat(username)) {
        res.status(400).json({
          error: 'Username must be 3–24 characters using letters, numbers, dots, underscores, or dashes.',
        });
        return;
      }
      const nextLower = username.trim().toLowerCase();
      const taken = store.state.users.some(
        (u) => u.id !== user.id && u.usernameLower === nextLower
      );
      if (taken) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      user.username = username.trim();
      user.usernameLower = nextLower;
    }

    if (avatarId !== undefined) {
      user.avatarId = normalizeAvatar(user.gender, avatarId);
    }
    if (typeof bio === 'string') {
      const safeBio = bio.trim().slice(0, MAX_BIO_LENGTH);
      if (countWords(safeBio) > MAX_BIO_WORDS) {
        res.status(400).json({ error: `Bio must be ${MAX_BIO_WORDS} words or fewer.` });
        return;
      }
      user.bio = safeBio;
    }
    if (interests !== undefined) {
      const { tags } = sanitizeInterests(interests);
      user.interests = tags;
    }

    store.save();
    res.json({ user: store.toPrivateProfile(user) });
  });

  // Delete the active browser-local profile. The browser also clears its local device key.
  app.delete('/api/account', requireUser, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    disconnectUserRealtime(user.id, 'account_deleted');
    store.state.users = store.state.users.filter((u) => u.id !== user.id);
    store.state.sessions = store.state.sessions.filter((s) => s.userId !== user.id);
    store.save();
    res.json({ ok: true });
  });

  // Report a user for community guideline violation
  app.post('/api/reports', requireUser, (req: AuthedRequest, res) => {
    const reporter = req.authUser!;
    const { roomId, reportedUserId, reason, details } = req.body ?? {};

    if (typeof reportedUserId !== 'string' || typeof reason !== 'string' || !reason.trim()) {
      res.status(400).json({ error: 'Please select a reason for your report.' });
      return;
    }

    const reportedUser = store.findUserById(reportedUserId);
    const report: ReportRecord = {
      id: crypto.randomUUID(),
      roomId: typeof roomId === 'string' ? roomId.slice(0, 64) : '',
      reporterId: reporter.id,
      reporterUsername: reporter.username,
      reportedUserId,
      reportedUsername: reportedUser ? reportedUser.username : 'Unknown user',
      reason: reason.trim().slice(0, 80),
      details: typeof details === 'string' ? details.trim().slice(0, 500) : '',
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    store.state.reports.unshift(report);
    if (store.state.reports.length > 500) {
      store.state.reports = store.state.reports.slice(0, 500);
    }
    store.save();

    res.status(201).json({ ok: true, reportId: report.id });
  });

  // ============================================================================
  // ADMIN ANALYTICS & MODERATION API (Protected by env passcode or one-time claim)
  // ============================================================================

  function hasConfiguredEnvAdmin(): boolean {
    return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  }

  app.get('/api/admin/status', (req, res) => {
    const envConfigured = hasConfiguredEnvAdmin();
    const hasClaimed = Boolean(store.state.adminPasswordHash);
    const session = getSessionFromToken(getBearerToken(req));
    res.json({
      needsSetup: !envConfigured && !hasClaimed,
      envOverride: envConfigured,
      authenticated: Boolean(session && session.isAdmin),
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (hasConfiguredEnvAdmin() || store.state.adminPasswordHash) {
      res.status(403).json({ error: 'Admin password is already configured.' });
      return;
    }
    const { password } = req.body ?? {};
    if (typeof password !== 'string' || password.length < 8 || password.length > 100) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
      return;
    }

    store.state.adminPasswordHash = hashPassword(password);
    const { rawToken, tokenHash } = createOpaqueToken();
    store.state.sessions.push({
      tokenHash,
      userId: 'admin',
      isAdmin: true,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    store.save();

    res.status(201).json({ token: rawToken });
  });

  app.post('/api/admin/login', (req, res) => {
    const { password } = req.body ?? {};
    if (typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Please enter the admin password.' });
      return;
    }

    let ok = false;
    if (hasConfiguredEnvAdmin()) {
      ok = timingSafeEqualString(password, process.env.ADMIN_PASSCODE!.trim());
    } else if (store.state.adminPasswordHash) {
      ok = verifyPassword(password, store.state.adminPasswordHash);
    } else {
      res.status(400).json({ error: 'Please complete first-time admin setup first.' });
      return;
    }

    if (!ok) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    const { rawToken, tokenHash } = createOpaqueToken();
    store.state.sessions.push({
      tokenHash,
      userId: 'admin',
      isAdmin: true,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    store.save();

    res.json({ token: rawToken });
  });

  app.get('/api/admin/analytics', requireAdmin, (_req, res) => {
    const users = store.state.users;
    const maleAccounts = users.filter((u) => u.gender === 'male').length;
    const femaleAccounts = users.filter((u) => u.gender === 'female').length;
    const totalLogins = users.reduce((sum, u) => sum + u.loginCount, 0);
    const openReports = store.state.reports.filter((r) => r.status === 'open').length;

    const summary: AdminAnalyticsSummary = {
      totalAccounts: users.length,
      maleAccounts,
      femaleAccounts,
      totalLogins,
      totalCompletedCalls: store.state.totalCompletedCalls,
      activeOnlineUsers: clientsByUser.size,
      activeCalls: activeRooms.size,
      waitingMales: waitingMales.length,
      waitingFemales: waitingFemales.length,
      openReports,
      recentLogins: store.state.loginEvents.slice(0, 100),
      accounts: users.map((u) => store.toPrivateProfile(u)),
      reports: store.state.reports.slice(0, 100),
    };

    res.json(summary);
  });

  app.patch('/api/admin/reports/:id', requireAdmin, (req, res) => {
    const { status } = req.body ?? {};
    const allowed = new Set(['open', 'reviewing', 'action_taken', 'dismissed']);
    if (typeof status !== 'string' || !allowed.has(status)) {
      res.status(400).json({ error: 'Invalid report status.' });
      return;
    }
    const report = store.state.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    report.status = status as ReportRecord['status'];
    store.save();
    res.json({ ok: true, report });
  });

  // ============================================================================
  // HTTP SERVER + WEBSOCKET UPGRADE
  // ============================================================================

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const isAliveMap = new WeakMap<WebSocket, boolean>();

  const heartbeatInterval = setInterval(() => {
    for (const clientSocket of wss.clients) {
      if (isAliveMap.get(clientSocket) === false) {
        clientSocket.terminate();
        continue;
      }
      isAliveMap.set(clientSocket, false);
      try {
        clientSocket.ping();
      } catch {
        clientSocket.terminate();
      }
    }
  }, 10_000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws: WebSocket) => {
    let authedUserId: string | null = null;
    isAliveMap.set(ws, true);

    ws.on('pong', () => {
      isAliveMap.set(ws, true);
    });

    ws.on('message', (raw: Buffer) => {
      isAliveMap.set(ws, true);
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString('utf-8')) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (typeof type !== 'string') return;

      // Step 1: Authenticate WebSocket connection
      if (type === 'auth') {
        const token = typeof msg.token === 'string' ? msg.token : null;
        const session = getSessionFromToken(token);
        if (!session || session.isAdmin || !session.userId) {
          sendJson(ws, { type: 'auth:error', error: 'Unauthorized WebSocket session.' });
          ws.close(4001, 'unauthorized');
          return;
        }
        const user = store.findUserById(session.userId);
        if (!user) {
          ws.close(4001, 'missing_user');
          return;
        }

        // Replace prior socket if user reconnects on another tab
        const existing = clientsByUser.get(user.id);
        if (existing && existing.ws !== ws) {
          if (existing.roomId) {
            // Preserve active room across quick reconnects
            const oldSocket = existing.ws;
            existing.ws = ws;
            authedUserId = user.id;
            try {
              oldSocket.close(4002, 'replaced');
            } catch {
              // ignore
            }
            sendJson(ws, {
              type: 'auth:ok',
              user: store.toPrivateProfile(user),
              onlineUsers: clientsByUser.size,
              waitingMales: waitingMales.length,
              waitingFemales: waitingFemales.length,
              activeCalls: activeRooms.size,
              activeSession: buildCallSessionForUser(activeRooms.get(existing.roomId)!, user.id),
            });
            broadcastQueueStats();
            return;
          }
          existing.ws.close(4002, 'replaced');
        }

        authedUserId = user.id;
        clientsByUser.set(user.id, {
          ws,
          userId: user.id,
          gender: user.gender,
          roomId: null,
        });
        sendJson(ws, {
          type: 'auth:ok',
          user: store.toPrivateProfile(user),
          onlineUsers: clientsByUser.size,
          waitingMales: waitingMales.length,
          waitingFemales: waitingFemales.length,
          activeCalls: activeRooms.size,
        });
        broadcastQueueStats();
        return;
      }

      if (!authedUserId) {
        sendJson(ws, { type: 'auth:error', error: 'Authenticate first.' });
        return;
      }

      const client = clientsByUser.get(authedUserId);
      if (!client) return;

      if (type === 'presence:ping') {
        sendJson(ws, {
          type: 'presence:stats',
          onlineUsers: clientsByUser.size,
          waitingMales: waitingMales.length,
          waitingFemales: waitingFemales.length,
          activeCalls: activeRooms.size,
        });
        return;
      }

      // Matchmaking queue
      if (type === 'queue:join') {
        if (client.roomId) return;
        const remainingSec = getUserRemainingSeconds(authedUserId);
        if (remainingSec <= 0) {
          sendJson(ws, {
            type: 'queue:error',
            error: 'You reached your daily limit. Invite a friend for +10 bonus minutes or come back after 12:00 AM reset.',
          });
          return;
        }
        removeFromQueues(authedUserId);
        if (client.gender === 'male') {
          waitingMales.push(authedUserId);
        } else {
          waitingFemales.push(authedUserId);
        }
        sendJson(ws, {
          type: 'queue:waiting',
          lookingFor: client.gender === 'male' ? 'female' : 'male',
        });
        tryMatchmaking();
        return;
      }

      if (type === 'queue:leave') {
        removeFromQueues(authedUserId);
        sendJson(ws, { type: 'queue:idle' });
        broadcastQueueStats();
        return;
      }

      // Active room actions
      const room = client.roomId ? activeRooms.get(client.roomId) : undefined;
      if (!room) return;
      const partnerId = room.userA === authedUserId ? room.userB : room.userA;
      const partnerClient = clientsByUser.get(partnerId);

      if (type === 'call:skip' || type === 'call:end') {
        const shouldRequeue = type === 'call:skip' && Boolean(msg.requeue);
        endRoom(room.id, 'skipped', authedUserId);
        if (shouldRequeue) {
          if (getUserRemainingSeconds(authedUserId) <= 0) {
            sendJson(client.ws, {
              type: 'queue:error',
              error: 'You reached your daily limit. Invite a friend for +10 bonus minutes or come back after 12:00 AM reset.',
            });
            return;
          }
          removeFromQueues(authedUserId);
          if (client.gender === 'male') waitingMales.push(authedUserId);
          else waitingFemales.push(authedUserId);
          sendJson(client.ws, {
            type: 'queue:waiting',
            lookingFor: client.gender === 'male' ? 'female' : 'male',
          });
          tryMatchmaking();
        }
        return;
      }

      // WebRTC Signaling Relay (voice-only peer-to-peer)
      if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        sendJson(partnerClient?.ws, {
          type,
          roomId: room.id,
          payload: msg.payload,
        });
        return;
      }

      // Optional live partner mute indicator
      if (type === 'call:mute-state') {
        sendJson(partnerClient?.ws, {
          type: 'call:partner-mute',
          muted: Boolean(msg.muted),
        });
        return;
      }

      // Live voice effect indicator relay
      if (type === 'call:voice-fx') {
        const fx = msg.effect;
        if (
          fx === 'normal' ||
          fx === 'alien' ||
          fx === 'robot' ||
          fx === 'elder' ||
          fx === 'ghost' ||
          fx === 'funny'
        ) {
          sendJson(partnerClient?.ws, {
            type: 'call:partner-voice-fx',
            effect: fx,
          });
        }
        return;
      }

      // Live Games Launcher (open/close overlays without ending 5-minute voice call)
      if (type === 'game:open') {
        const game = msg.game;
        if (
          game !== 'truth_dare' &&
          game !== 'tic_tac_toe' &&
          game !== 'rock_paper_scissors'
        ) {
          return;
        }
        room.activeGame = game;
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:close') {
        room.activeGame = null;
        broadcastRoomState(room);
        return;
      }

      // Game 1: Truth or Dare
      if (type === 'game:td:pick') {
        const mode = msg.mode === 'dare' ? 'dare' : 'truth';
        const prompt = pickRandomPrompt(mode, room.truthDare.prompt);
        room.truthDare = {
          mode,
          prompt,
          turnUserId: room.truthDare.turnUserId === room.userA ? room.userB : room.userA,
          round: room.truthDare.round + 1,
        };
        broadcastRoomState(room);
        return;
      }

      // Game 2: Tic Tac Toe (server-authoritative)
      if (type === 'game:ttt:move') {
        const index = Number(msg.index);
        if (!Number.isInteger(index) || index < 0 || index > 8) return;
        const ttt = room.ticTacToe;
        if (ttt.winnerUserId || ttt.isDraw) return;
        if (ttt.turnUserId !== authedUserId) return;
        if (ttt.board[index] !== null) return;

        const symbol: 'X' | 'O' = ttt.xUserId === authedUserId ? 'X' : 'O';
        ttt.board[index] = symbol;
        const evalRes = evaluateTicTacToe(ttt.board);
        if (evalRes.winnerSymbol) {
          const winnerId = evalRes.winnerSymbol === 'X' ? ttt.xUserId : ttt.oUserId;
          ttt.winnerUserId = winnerId;
          ttt.winningLine = evalRes.winningLine;
          ttt.scores[winnerId] = (ttt.scores[winnerId] || 0) + 1;
        } else if (evalRes.isDraw) {
          ttt.isDraw = true;
        } else {
          ttt.turnUserId = partnerId;
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:ttt:reset') {
        const prevX = room.ticTacToe.xUserId;
        const prevO = room.ticTacToe.oUserId;
        room.ticTacToe = {
          board: Array<TttCell>(9).fill(null),
          xUserId: prevO,
          oUserId: prevX,
          turnUserId: prevO,
          winnerUserId: null,
          winningLine: null,
          isDraw: false,
          scores: { ...room.ticTacToe.scores },
        };
        broadcastRoomState(room);
        return;
      }

      // Game 3: Rock Paper Scissors (secret simultaneous reveal)
      if (type === 'game:rps:commit') {
        const choice = msg.choice;
        if (choice !== 'rock' && choice !== 'paper' && choice !== 'scissors') return;
        if (room.rps.revealedChoices) return; // Wait for next round reset
        room.rpsCommits[authedUserId] = choice;
        room.rps.committedUserIds = Object.keys(room.rpsCommits);

        const choiceA = room.rpsCommits[room.userA];
        const choiceB = room.rpsCommits[room.userB];
        if (choiceA && choiceB) {
          const winner = resolveRpsRound(choiceA, choiceB);
          room.rps.revealedChoices = {
            [room.userA]: choiceA,
            [room.userB]: choiceB,
          };
          if (winner === 'draw') {
            room.rps.lastWinnerUserId = null;
            room.rps.lastIsDraw = true;
          } else {
            const winId = winner === 'a' ? room.userA : room.userB;
            room.rps.lastWinnerUserId = winId;
            room.rps.lastIsDraw = false;
            room.rps.scores[winId] = (room.rps.scores[winId] || 0) + 1;
          }
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:rps:next') {
        room.rpsCommits = {};
        room.rps = {
          round: room.rps.round + 1,
          committedUserIds: [],
          revealedChoices: null,
          lastWinnerUserId: null,
          lastIsDraw: false,
          scores: { ...room.rps.scores },
        };
        broadcastRoomState(room);
        return;
      }
    });

    ws.on('close', () => {
      if (!authedUserId) return;
      const current = clientsByUser.get(authedUserId);
      if (current && current.ws === ws) {
        removeFromQueues(authedUserId);
        if (current.roomId) {
          endRoom(current.roomId, 'partner_left', authedUserId);
        }
        clientsByUser.delete(authedUserId);
        broadcastQueueStats();
      }
    });
  });

  // Mount Vite middleware in dev OR serve built static assets in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(path.join(distDir, 'index.html'))) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Blind Confession server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
