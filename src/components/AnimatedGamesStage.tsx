import React, { useEffect, useState } from 'react';
import {
  Circle,
  Flame,
  Hand,
  HelpCircle,
  Scissors,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';

const TTT_SEQUENCE: Array<{ idx: number; mark: 'X' | 'O' }> = [
  { idx: 4, mark: 'X' },
  { idx: 0, mark: 'O' },
  { idx: 2, mark: 'X' },
  { idx: 8, mark: 'O' },
  { idx: 6, mark: 'X' },
];
const TTT_WIN_LINE = new Set([2, 4, 6]);

const TD_CARDS = [
  {
    type: 'Truth',
    text: 'First thing you notice in a voice?',
    bn: 'কোন কথায় মন গলে?',
    gradient: 'from-blue-600 via-indigo-600 to-sky-500',
    badgeClass: 'bg-white/20 text-white',
    icon: HelpCircle,
  },
  {
    type: 'Dare',
    text: 'Hum your favorite song chorus!',
    bn: 'প্রিয় গানের দুই লাইন!',
    gradient: 'from-rose-500 via-pink-500 to-orange-400',
    badgeClass: 'bg-white/20 text-white',
    icon: Flame,
  },
  {
    type: 'Truth',
    text: 'Rainy evening coffee or midnight tea?',
    bn: 'বৃষ্টিতে চা নাকি কফি?',
    gradient: 'from-violet-600 via-purple-600 to-rose-500',
    badgeClass: 'bg-white/20 text-white',
    icon: Sparkles,
  },
];

const RPS_ROUNDS = [
  { label: 'Rock vs Scissors', winner: 'Blue wins', left: 'rock', right: 'scissors' },
  { label: 'Paper vs Rock', winner: 'Pink wins', left: 'paper', right: 'rock' },
  { label: 'Scissors vs Paper', winner: 'Blue wins', left: 'scissors', right: 'paper' },
] as const;

function RpsIcon({
  move,
  className = 'w-5 h-5',
}: {
  move: 'rock' | 'paper' | 'scissors';
  className?: string;
}) {
  if (move === 'rock') return <Swords className={className} />;
  if (move === 'paper') return <Hand className={className} />;
  return <Scissors className={className} />;
}

export function AnimatedGamesStage() {
  const [tttStep, setTttStep] = useState(3);
  const [tdIndex, setTdIndex] = useState(0);
  const [rpsIndex, setRpsIndex] = useState(0);

  useEffect(() => {
    const tttId = setInterval(() => {
      setTttStep((prev) => (prev >= TTT_SEQUENCE.length + 1 ? 1 : prev + 1));
    }, 1050);

    const tdId = setInterval(() => {
      setTdIndex((prev) => (prev + 1) % TD_CARDS.length);
    }, 3400);

    const rpsId = setInterval(() => {
      setRpsIndex((prev) => (prev + 1) % RPS_ROUNDS.length);
    }, 2600);

    return () => {
      clearInterval(tttId);
      clearInterval(tdId);
      clearInterval(rpsId);
    };
  }, []);

  const board: Array<'X' | 'O' | null> = Array(9).fill(null);
  const activeMoves = Math.min(tttStep, TTT_SEQUENCE.length);
  for (let i = 0; i < activeMoves; i++) {
    const move = TTT_SEQUENCE[i];
    board[move.idx] = move.mark;
  }
  const hasWinner = activeMoves === TTT_SEQUENCE.length;

  const activeCard = TD_CARDS[tdIndex];
  const CardIcon = activeCard.icon;
  const activeRps = RPS_ROUNDS[rpsIndex];

  return (
    <div className="relative w-full py-4 sm:py-6 px-1 sm:px-3">
      {/* Ambient soft colorful glow behind the stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-[32px] bg-gradient-to-tr from-blue-400/20 via-violet-300/20 to-rose-400/25 blur-2xl"
      />

      <div className="relative grid grid-cols-12 gap-4 items-center">
        {/* Animated Tic Tac Toe Mini Board (left) */}
        <button
          type="button"
          onClick={() =>
            setTttStep((prev) => (prev >= TTT_SEQUENCE.length ? 1 : prev + 1))
          }
          title="Tap to step Tic Tac Toe"
          className="col-span-12 sm:col-span-6 animate-float-tilt-l text-left rounded-3xl bg-white/95 backdrop-blur-sm border border-blue-200/90 p-4 depth-card-strong transition-transform duration-300 hover:scale-[1.04] hover:rotate-0 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-bold tracking-wide text-blue-700">
              Tic Tac Toe
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">
              {hasWinner ? 'X wins!' : 'Live'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 max-w-[220px] mx-auto sm:max-w-none">
            {board.map((cell, idx) => {
              const winning = hasWinner && TTT_WIN_LINE.has(idx);
              return (
                <div
                  key={idx}
                  className={`aspect-square rounded-xl flex items-center justify-center border transition-all ${
                    winning
                      ? 'bg-gradient-to-br from-blue-500 to-indigo-500 border-blue-400 text-white shadow-md shadow-blue-500/30'
                      : cell === 'X'
                        ? 'bg-blue-50 border-blue-200 text-blue-600'
                        : cell === 'O'
                          ? 'bg-rose-50 border-rose-200 text-rose-500'
                          : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  {cell === 'X' && (
                    <X
                      key={`x-${idx}-${activeMoves}`}
                      className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.8] animate-cell-pop"
                    />
                  )}
                  {cell === 'O' && (
                    <Circle
                      key={`o-${idx}-${activeMoves}`}
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3] animate-cell-pop"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </button>

        {/* Animated Truth or Dare Deck (right) */}
        <button
          type="button"
          onClick={() => setTdIndex((prev) => (prev + 1) % TD_CARDS.length)}
          title="Tap to draw next card"
          className="col-span-12 sm:col-span-6 animate-float-tilt-r text-left relative rounded-3xl transition-transform duration-300 hover:scale-[1.04] hover:rotate-0 cursor-pointer"
        >
          {/* Backing stacked card */}
          <div
            aria-hidden="true"
            className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-3xl bg-white/80 border border-rose-200/80 shadow-md"
          />
          <div
            key={tdIndex}
            className={`animate-pop-in relative rounded-3xl bg-gradient-to-br ${activeCard.gradient} text-white p-4 sm:p-5 min-h-[168px] sm:min-h-[186px] flex flex-col justify-between depth-card-strong`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${activeCard.badgeClass}`}
              >
                <CardIcon className="w-3.5 h-3.5" />
                {activeCard.type}
              </span>
              <span className="text-[10px] font-semibold text-white/85">
                Tap card
              </span>
            </div>
            <div className="space-y-1 pt-3">
              <p className="font-display font-bold text-sm sm:text-base leading-snug">
                “{activeCard.text}”
              </p>
              <p className="text-[11px] text-white/90 font-medium">
                {activeCard.bn}
              </p>
            </div>
          </div>
        </button>

        {/* Animated Rock Paper Scissors Strip (bottom spanning) */}
        <button
          type="button"
          onClick={() => setRpsIndex((prev) => (prev + 1) % RPS_ROUNDS.length)}
          title="Tap for next round"
          className="col-span-12 animate-float mt-1 rounded-2xl bg-white/95 backdrop-blur-sm border border-violet-200/80 p-3.5 sm:px-5 sm:py-3.5 depth-card flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 transition-transform duration-300 hover:-translate-y-1 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                key={`l-${rpsIndex}`}
                className="animate-cell-pop w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-blue-500 to-sky-400 text-white flex items-center justify-center shadow-sm shadow-blue-500/25"
              >
                <RpsIcon move={activeRps.left} className="w-4 h-4" />
              </span>
              <span className="text-[10px] font-black text-slate-400">VS</span>
              <span
                key={`r-${rpsIndex}`}
                className="animate-cell-pop w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-rose-500 to-pink-400 text-white flex items-center justify-center shadow-sm shadow-rose-500/25"
              >
                <RpsIcon move={activeRps.right} className="w-4 h-4" />
              </span>
            </div>
            <div className="min-w-0 text-left">
              <div className="text-xs font-bold text-slate-900">
                Rock · Paper · Scissors
              </div>
              <div className="text-[11px] text-slate-500">
                {activeRps.label}
              </div>
            </div>
          </div>

          <span
            key={`w-${rpsIndex}`}
            className="animate-pop-in shrink-0 text-[11px] font-bold px-3 py-1 rounded-full bg-gradient-to-r from-blue-50 to-rose-50 border border-slate-200/80 text-slate-800 ml-auto sm:ml-0"
          >
            {activeRps.winner}
          </span>
        </button>
      </div>
    </div>
  );
}
