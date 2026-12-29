import React from 'react';
import {
  Grid3x3,
  Hand,
  HelpCircle,
  RotateCcw,
  Scissors,
  Square,
  X,
} from 'lucide-react';
import type { ActiveCallSession, GameType, RpsChoice } from '../shared/types';
import { GAMES_LIGHT_URL } from '../client/avatars';

interface GamesPickerModalProps {
  onSelect: (game: GameType) => void;
  onClose: () => void;
}

export function GamesPickerModal({ onSelect, onClose }: GamesPickerModalProps) {
  const games: Array<{
    id: GameType;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      id: 'truth_dare',
      title: 'Truth or Dare',
      subtitle: 'Pick a prompt and answer live on voice together.',
      icon: <HelpCircle className="w-6 h-6" />,
      accent: 'text-amber-600 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30',
    },
    {
      id: 'tic_tac_toe',
      title: 'Tic Tac Toe',
      subtitle: 'Live 3×3 board synced move-by-move with scorekeeping.',
      icon: <Grid3x3 className="w-6 h-6" />,
      accent: 'text-blue-600 dark:text-blue-300 bg-blue-100/80 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/30',
    },
    {
      id: 'rock_paper_scissors',
      title: 'Rock Paper Scissors',
      subtitle: 'Secret simultaneous picks revealed at the exact same moment.',
      icon: <Scissors className="w-6 h-6" />,
      accent: 'text-rose-600 dark:text-rose-300 bg-rose-100/80 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#E6DDCB]/55 dark:bg-[#040614]/75 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="games-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-[2rem] sm:rounded-[2rem] bg-[#FBF6EC] dark:bg-[#0E132B]/95 border border-[#E2D8C7] dark:border-cyan-400/30 overflow-hidden shadow-2xl dark:shadow-[0_0_55px_-12px_rgba(34,211,238,0.35)] animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#D7CCB8] dark:bg-white/20 mx-auto mt-3 mb-1 sm:hidden" aria-hidden="true" />
        <div className="relative h-32 w-full overflow-hidden bg-[#F2EBDC] dark:bg-[#070A1B]">
          <img
            src={GAMES_LIGHT_URL}
            alt="Illustrated blue and pink games icons"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#FBF6EC] via-[#FBF6EC]/55 to-transparent dark:from-[#0E132B] dark:via-[#0E132B]/60 dark:to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close games menu"
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-[#EFE7D8]/90 dark:bg-black/55 hover:bg-[#E5DAC6] dark:hover:bg-white/15 text-slate-900 dark:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-3 left-6">
            <h2 id="games-picker-title" className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Play Live Together
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">Voice chat stays active while you play.</p>
          </div>
        </div>

        <div className="p-5 space-y-3">
          {games.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelect(g.id)}
              className="w-full flex items-center gap-4 p-4 rounded-2xl bg-[#F3ECE0] dark:bg-[#070A1B]/80 hover:bg-[#EAE0CE] dark:hover:bg-cyan-500/10 border border-[#E2D8C7] dark:border-cyan-400/20 text-left transition-colors min-h-[68px] cursor-pointer"
            >
              <div
                className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${g.accent}`}
              >
                {g.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display font-semibold text-slate-900 dark:text-white text-base">
                  {g.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {g.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface ActiveGameStageProps {
  session: ActiveCallSession;
  myUserId: string;
  countdownLabel: string;
  onExitGame: () => void;
  onSwitchGame: (game: GameType) => void;
  onTruthDarePick: (mode: 'truth' | 'dare') => void;
  onTttMove: (index: number) => void;
  onTttReset: () => void;
  onRpsCommit: (choice: RpsChoice) => void;
  onRpsNext: () => void;
}

const RPS_OPTIONS: Array<{ id: RpsChoice; label: string; icon: React.ReactNode }> = [
  { id: 'rock', label: 'Rock', icon: <Square className="w-6 h-6" /> },
  { id: 'paper', label: 'Paper', icon: <Hand className="w-6 h-6" /> },
  { id: 'scissors', label: 'Scissors', icon: <Scissors className="w-6 h-6" /> },
];

export function ActiveGameStage({
  session,
  myUserId,
  countdownLabel,
  onExitGame,
  onSwitchGame,
  onTruthDarePick,
  onTttMove,
  onTttReset,
  onRpsCommit,
  onRpsNext,
}: ActiveGameStageProps) {
  const { activeGame, partner, truthDare, ticTacToe, rps } = session;
  if (!activeGame) return null;

  const partnerName = partner.displayName || partner.username;
  const gameTitle =
    activeGame === 'truth_dare'
      ? 'Truth or Dare'
      : activeGame === 'tic_tac_toe'
        ? 'Tic Tac Toe'
        : 'Rock Paper Scissors';

  const mySymbol: 'X' | 'O' = ticTacToe.xUserId === myUserId ? 'X' : 'O';
  const isMyTttTurn = ticTacToe.turnUserId === myUserId && !ticTacToe.winnerUserId && !ticTacToe.isDraw;
  const myTttScore = ticTacToe.scores[myUserId] || 0;
  const partnerTttScore = ticTacToe.scores[partner.id] || 0;

  const iCommittedRps = rps.committedUserIds.includes(myUserId);
  const partnerCommittedRps = rps.committedUserIds.includes(partner.id);
  const myRpsScore = rps.scores[myUserId] || 0;
  const partnerRpsScore = rps.scores[partner.id] || 0;

  return (
    <div
      className="fixed inset-0 z-40 bg-[#E6DDCB]/60 dark:bg-[#040614]/85 backdrop-blur-xl flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Live game: ${gameTitle}`}
    >
      <div className="w-full max-w-lg rounded-[2rem] bg-[#FBF6EC] dark:bg-[#0E132B]/95 border border-[#E2D8C7] dark:border-cyan-400/30 overflow-hidden shadow-2xl dark:shadow-[0_0_55px_-12px_rgba(34,211,238,0.35)] animate-sheet-up flex flex-col max-h-[90dvh]">
        <div className="px-5 py-3.5 border-b border-[#E2D8C7] dark:border-white/10 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {gameTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live with {partnerName} · Voice stays connected
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-sm font-semibold text-blue-600 dark:text-amber-300 tabular-nums">
              {countdownLabel}
            </span>
            <button
              type="button"
              onClick={onExitGame}
              className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap cursor-pointer min-h-[38px]"
            >
              Back to Talk
            </button>
          </div>
        </div>

        <div className="px-5 pt-3 flex items-center gap-2 overflow-x-auto">
          {(
            [
              { id: 'truth_dare', label: 'Truth or Dare' },
              { id: 'tic_tac_toe', label: 'Tic Tac Toe' },
              { id: 'rock_paper_scissors', label: 'Rock Paper Scissors' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSwitchGame(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeGame === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#F1E9DB] dark:bg-[#070A1B] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto flex-1 flex flex-col justify-center">
          {activeGame === 'truth_dare' && (
            <div className="space-y-6 text-center">
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Round {truthDare.round || 1} ·{' '}
                {truthDare.turnUserId === myUserId
                  ? 'Your turn to choose'
                  : `${partnerName}'s turn (or draw next)`}
              </div>

              <div className="rounded-2xl bg-[#F3ECE0] dark:bg-[#070A1B]/85 border border-slate-200 dark:border-white/10 min-h-[150px] p-6 flex flex-col items-center justify-center gap-3">
                {truthDare.prompt ? (
                  <>
                    <span className="text-xs font-semibold uppercase tracking-wider text-rose-500 dark:text-amber-300">
                      {truthDare.mode === 'dare' ? 'Dare' : 'Truth'}
                    </span>
                    <p className="font-display text-xl text-slate-900 dark:text-white leading-snug text-balance">
                      {truthDare.prompt}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Choose Truth or Dare below to reveal a live prompt on both screens.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onTruthDarePick('truth')}
                  className="h-12 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm cursor-pointer"
                >
                  Draw Truth
                </button>
                <button
                  type="button"
                  onClick={() => onTruthDarePick('dare')}
                  className="h-12 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-semibold text-sm cursor-pointer"
                >
                  Draw Dare
                </button>
              </div>
            </div>
          )}

          {activeGame === 'tic_tac_toe' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  You ({mySymbol}): <strong className="text-slate-900 dark:text-white">{myTttScore}</strong>
                </span>
                <span className="text-xs font-semibold text-blue-600 dark:text-amber-300">
                  {ticTacToe.winnerUserId
                    ? ticTacToe.winnerUserId === myUserId
                      ? 'You won this round'
                      : `${partnerName} won`
                    : ticTacToe.isDraw
                      ? 'Draw round'
                      : isMyTttTurn
                        ? 'Your turn'
                        : `${partnerName}'s turn`}
                </span>
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  {partnerName}: <strong className="text-slate-900 dark:text-white">{partnerTttScore}</strong>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 max-w-[300px] mx-auto aspect-square">
                {ticTacToe.board.map((cell, idx) => {
                  const isWinCell = ticTacToe.winningLine?.includes(idx) ?? false;
                  const disabled =
                    !isMyTttTurn || cell !== null || Boolean(ticTacToe.winnerUserId) || ticTacToe.isDraw;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={disabled}
                      onClick={() => onTttMove(idx)}
                      aria-label={`Cell ${idx + 1}${cell ? ` marked ${cell}` : ' empty'}`}
                      className={`rounded-xl border text-3xl font-display font-bold flex items-center justify-center transition-colors aspect-square ${
                        isWinCell
                          ? 'bg-emerald-100 dark:bg-emerald-500/25 border-emerald-400 text-emerald-700 dark:text-emerald-200'
                          : cell === 'X'
                            ? 'bg-blue-50 dark:bg-blue-600/20 border-blue-300 dark:border-blue-500/40 text-blue-600 dark:text-blue-300'
                            : cell === 'O'
                              ? 'bg-rose-50 dark:bg-rose-600/20 border-rose-300 dark:border-rose-500/40 text-rose-500 dark:text-rose-300'
                              : 'bg-[#F3ECE0] dark:bg-[#070A1B]/85 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-[#19233D] disabled:cursor-default cursor-pointer'
                      }`}
                    >
                      {cell}
                    </button>
                  );
                })}
              </div>

              {(ticTacToe.winnerUserId || ticTacToe.isDraw) && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={onTttReset}
                    className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Play Next Round
                  </button>
                </div>
              )}
            </div>
          )}

          {activeGame === 'rock_paper_scissors' && (
            <div className="space-y-6 text-center">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  You: <strong className="text-slate-900 dark:text-white">{myRpsScore}</strong>
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Round {rps.round}
                </span>
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  {partnerName}: <strong className="text-slate-900 dark:text-white">{partnerRpsScore}</strong>
                </span>
              </div>

              {rps.revealedChoices ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl bg-[#F3ECE0] dark:bg-[#070A1B]/85 border border-slate-200 dark:border-white/10 p-5">
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">You chose</div>
                      <div className="font-display text-xl font-bold capitalize text-slate-900 dark:text-white">
                        {rps.revealedChoices[myUserId]}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F3ECE0] dark:bg-[#070A1B]/85 border border-slate-200 dark:border-white/10 p-5">
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">{partnerName}</div>
                      <div className="font-display text-xl font-bold capitalize text-slate-900 dark:text-white">
                        {rps.revealedChoices[partner.id]}
                      </div>
                    </div>
                  </div>
                  <p className="font-display text-lg font-semibold text-blue-600 dark:text-amber-300">
                    {rps.lastIsDraw
                      ? 'It is a tie.'
                      : rps.lastWinnerUserId === myUserId
                        ? 'You win this round.'
                        : `${partnerName} wins this round.`}
                  </p>
                  <button
                    type="button"
                    onClick={onRpsNext}
                    className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Next Round
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {iCommittedRps
                      ? partnerCommittedRps
                        ? 'Revealing picks...'
                        : `Locked in. Waiting for ${partnerName}...`
                      : partnerCommittedRps
                        ? `${partnerName} is ready. Pick your move to reveal.`
                        : 'Choose secretly. Both choices reveal at the same time.'}
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {RPS_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={iCommittedRps}
                        onClick={() => onRpsCommit(opt.id)}
                        className="h-24 rounded-xl bg-[#F3ECE0] dark:bg-[#070A1B]/85 hover:bg-slate-100 dark:hover:bg-[#19233D] border border-slate-200 dark:border-white/10 disabled:opacity-45 flex flex-col items-center justify-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm transition-colors cursor-pointer"
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
