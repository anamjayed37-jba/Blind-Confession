import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_BIO_WORDS,
  calculateAgeAndCheckAdult,
  canPairGenders,
  countWords,
  evaluateTicTacToe,
  formatCountdown,
  resolveRpsRound,
  sanitizeInterests,
  truncateToMaxWords,
  validateEmailFormat,
  validateUsernameFormat,
} from './rules';

test('calculateAgeAndCheckAdult enforces exact 18+ birthday boundary', () => {
  const ref = new Date(Date.UTC(2026, 11, 29)); // 2026-12-29
  const exact18 = calculateAgeAndCheckAdult('2008-12-29', ref);
  assert.equal(exact18.valid, true);
  assert.equal(exact18.isAdult, true);
  assert.equal(exact18.ageYears, 18);

  const oneDayTooYoung = calculateAgeAndCheckAdult('2008-12-30', ref);
  assert.equal(oneDayTooYoung.valid, true);
  assert.equal(oneDayTooYoung.isAdult, false);
  assert.equal(oneDayTooYoung.ageYears, 17);

  const future = calculateAgeAndCheckAdult('2030-01-01', ref);
  assert.equal(future.valid, false);
  assert.equal(future.isAdult, false);
});

test('sanitizeInterests trims, deduplicates, and caps at 5 tags', () => {
  const { tags } = sanitizeInterests([
    '  Music  ',
    'music',
    'Cricket',
    'Coffee',
    'Movies',
    'Photography',
    'Travel',
  ]);
  assert.deepEqual(tags, ['Music', 'Cricket', 'Coffee', 'Movies', 'Photography']);
});

test('canPairGenders enforces strict opposite-gender matching', () => {
  assert.equal(canPairGenders('male', 'female'), true);
  assert.equal(canPairGenders('female', 'male'), true);
  assert.equal(canPairGenders('male', 'male'), false);
  assert.equal(canPairGenders('female', 'female'), false);
});

test('formatCountdown renders zero-padded MM:SS for 5-minute sessions', () => {
  assert.equal(formatCountdown(300), '05:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(-12), '00:00');
});

test('evaluateTicTacToe detects wins and draws accurately', () => {
  const winX = evaluateTicTacToe(['X', 'X', 'X', 'O', 'O', null, null, null, null]);
  assert.equal(winX.winnerSymbol, 'X');
  assert.deepEqual(winX.winningLine, [0, 1, 2]);
  assert.equal(winX.isDraw, false);

  const draw = evaluateTicTacToe(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']);
  assert.equal(draw.winnerSymbol, null);
  assert.equal(draw.isDraw, true);
});

test('resolveRpsRound resolves every matchup accurately', () => {
  assert.equal(resolveRpsRound('rock', 'scissors'), 'a');
  assert.equal(resolveRpsRound('paper', 'rock'), 'a');
  assert.equal(resolveRpsRound('scissors', 'paper'), 'a');
  assert.equal(resolveRpsRound('rock', 'paper'), 'b');
  assert.equal(resolveRpsRound('paper', 'paper'), 'draw');
});

test('email and username validation behave properly', () => {
  assert.equal(validateEmailFormat('user@gmail.com'), true);
  assert.equal(validateEmailFormat('bad-email'), false);
  assert.equal(validateUsernameFormat('rafi_bd99'), true);
  assert.equal(validateUsernameFormat('a'), false);
  assert.equal(validateUsernameFormat('bad name!'), false);
});

test('countWords and truncateToMaxWords enforce the 20-word bio limit', () => {
  assert.equal(MAX_BIO_WORDS, 20);
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   '), 0);
  assert.equal(countWords('Rainy   evening\nmusic lover'), 4);

  const twentyWords = Array.from({ length: 20 }, (_, i) => `word${i + 1}`).join(' ');
  const twentyTwoWords = `${twentyWords} extra1 extra2`;
  assert.equal(countWords(twentyWords), 20);
  assert.equal(countWords(twentyTwoWords), 22);
  assert.equal(countWords(truncateToMaxWords(twentyTwoWords, 20)), 20);
  assert.equal(truncateToMaxWords(twentyWords, 20), twentyWords);
});

import {
  DAILY_BASE_MINUTES,
  REFERRAL_BONUS_SECONDS,
  VOICE_EFFECT_OPTIONS,
  computeDailyQuota,
  getDhakaDayKey,
  normalizeReferralCode,
} from './rules';

test('computeDailyQuota enforces 50-min base, adds +10-min referral bonus, and never goes negative', () => {
  assert.equal(DAILY_BASE_MINUTES, 50);
  const fresh = computeDailyQuota(0, 0);
  assert.equal(fresh.limitMinutes, 50);
  assert.equal(fresh.remainingMinutes, 50);

  const afterCall = computeDailyQuota(300, 0);
  assert.equal(afterCall.remainingMinutes, 45);

  const withReferral = computeDailyQuota(300, REFERRAL_BONUS_SECONDS);
  assert.equal(withReferral.limitMinutes, 60);
  assert.equal(withReferral.remainingMinutes, 55);
  assert.equal(withReferral.referralBonusMinutes, 10);

  const exhausted = computeDailyQuota(9999, 0);
  assert.equal(exhausted.remainingSeconds, 0);
  assert.equal(exhausted.remainingMinutes, 0);
});

test('getDhakaDayKey rolls over at 12:00 AM Asia/Dhaka (18:00 UTC)', () => {
  assert.equal(getDhakaDayKey(new Date('2026-12-29T17:59:59Z')), '2026-12-29');
  assert.equal(getDhakaDayKey(new Date('2026-12-29T18:00:00Z')), '2026-12-30');
});

test('normalizeReferralCode and VOICE_EFFECT_OPTIONS behave as expected', () => {
  assert.equal(normalizeReferralCode('  bc-rafi12 '), 'BC-RAFI12');
  assert.equal(normalizeReferralCode(''), null);
  assert.equal(VOICE_EFFECT_OPTIONS.length, 5);
  const ids = VOICE_EFFECT_OPTIONS.map((v) => v.id);
  assert.deepEqual(ids, ['alien', 'robot', 'elder', 'ghost', 'funny']);
});

