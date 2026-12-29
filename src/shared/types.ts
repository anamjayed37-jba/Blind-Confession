export type Gender = 'male' | 'female';

export type GameType = 'truth_dare' | 'tic_tac_toe' | 'rock_paper_scissors';

export type RpsChoice = 'rock' | 'paper' | 'scissors';

export type TttCell = 'X' | 'O' | null;

export type VoiceEffect = 'normal' | 'alien' | 'robot' | 'elder' | 'ghost' | 'funny';

export interface PublicUserProfile {
  id: string;
  displayName: string;
  username: string;
  gender: Gender;
  avatarId: string;
  bio: string;
  interests: string[];
  ageYears: number;
  createdAt: string;
}

export interface PrivateUserProfile extends PublicUserProfile {
  email: string;
  birthDate: string; // Locked once set on account creation
  dobLocked: boolean;
  loginCount: number;
  lastLoginAt: string;
  referralCode: string;
  referralCount: number;
  dailyMinutesLimit: number;
  dailyMinutesRemaining: number;
  dailySecondsRemaining: number;
  referralBonusMinutesToday: number;
  dailyResetDay: string;
  nextResetAt: string;
}

export interface TruthDareState {
  mode: 'truth' | 'dare' | null;
  prompt: string | null;
  turnUserId: string;
  round: number;
}

export interface TicTacToeState {
  board: TttCell[];
  xUserId: string;
  oUserId: string;
  turnUserId: string;
  winnerUserId: string | null;
  winningLine: number[] | null;
  isDraw: boolean;
  scores: Record<string, number>;
}

export interface RpsState {
  round: number;
  committedUserIds: string[];
  revealedChoices: Record<string, RpsChoice> | null;
  lastWinnerUserId: string | null;
  lastIsDraw: boolean;
  scores: Record<string, number>;
}

export interface ActiveCallSession {
  roomId: string;
  partner: PublicUserProfile;
  startedAt: number;
  endsAt: number;
  durationSec: number;
  isInitiator: boolean;
  activeGame: GameType | null;
  truthDare: TruthDareState;
  ticTacToe: TicTacToeState;
  rps: RpsState;
}

export interface ReportRecord {
  id: string;
  roomId: string;
  reporterId: string;
  reporterUsername: string;
  reportedUserId: string;
  reportedUsername: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewing' | 'action_taken' | 'dismissed';
  createdAt: string;
}

export interface LoginEventRecord {
  id: string;
  userId: string;
  username: string;
  email: string;
  gender: Gender;
  userAgent: string;
  deviceSummary: string;
  networkHint: string;
  timestamp: string;
}

export interface AdminAnalyticsSummary {
  totalAccounts: number;
  maleAccounts: number;
  femaleAccounts: number;
  totalLogins: number;
  totalCompletedCalls: number;
  activeOnlineUsers: number;
  activeCalls: number;
  waitingMales: number;
  waitingFemales: number;
  openReports: number;
  recentLogins: LoginEventRecord[];
  accounts: PrivateUserProfile[];
  reports: ReportRecord[];
}
