'use client';
import { useState, useEffect, useCallback } from 'react';
import { RotateCcw, Trophy, Undo2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import HowToPlayModal, { HowToPlayButton } from './HowToPlayModal';
import { playSfx } from '@/lib/soundEffects';
import { recordHighScoreStat } from '@/lib/gameStats';

const GAME2048_HOW_TO = [
  {
    heading: 'Goal',
    items: [
      'Slide numbered tiles across the 4×4 grid. When two matching tiles collide, they merge into their sum (2 + 2 = 4, ..., 1024 + 1024 = 2048).',
      'Reach the 2048 tile to win — or tap "Keep Playing" to push for an even higher personal record!',
    ],
  },
  {
    heading: 'Controls',
    items: [
      'Desktop: Arrow Keys or W A S D to slide all tiles in a direction.',
      'Mobile: Use the directional buttons below the board.',
      'Undo steps back one move whenever you want to recover from a mis-slide.',
    ],
  },
];

const BEST_SCORE_KEY = 'pritam_os_2048_best';

type Grid = number[][];
const emptyGrid = (): Grid => Array(4).fill(null).map(() => Array(4).fill(0));

const addRandomTile = (grid: Grid): Grid => {
  const empties: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return grid;
  const [r, c] = empties[Math.floor(Math.random() * empties.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
};

const initBoard = (): Grid => addRandomTile(addRandomTile(emptyGrid()));

function slideRowLeft(row: number[]): { row: number[]; gained: number; moved: boolean } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  const moved = merged.some((v, idx) => v !== row[idx]);
  return { row: merged, gained, moved };
}

function rotateCW(g: Grid): Grid {
  const next = emptyGrid();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      next[c][3 - r] = g[r][c];
    }
  }
  return next;
}

function canMove(g: Grid): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (g[r][c] === 0) return true;
      if (r < 3 && g[r][c] === g[r + 1][c]) return true;
      if (c < 3 && g[r][c] === g[r][c + 1]) return true;
    }
  }
  return false;
}

const TILE_STYLES: Record<number, string> = {
  0: 'bg-white/5 text-transparent',
  2: 'bg-[#eee4da] text-[#776e65]',
  4: 'bg-[#ede0c8] text-[#776e65]',
  8: 'bg-[#f2b179] text-white',
  16: 'bg-[#f59563] text-white',
  32: 'bg-[#f67c5f] text-white',
  64: 'bg-[#f65e3b] text-white',
  128: 'bg-[#edcf72] text-white shadow-[0_0_15px_rgba(237,207,114,0.4)]',
  256: 'bg-[#edcc61] text-white shadow-[0_0_18px_rgba(237,204,97,0.5)]',
  512: 'bg-[#edc850] text-white shadow-[0_0_20px_rgba(237,200,80,0.6)]',
  1024: 'bg-[#edc53f] text-white shadow-[0_0_22px_rgba(237,197,63,0.7)]',
  2048: 'bg-emerald-500 text-white shadow-[0_0_25px_rgba(16,185,129,0.8)]',
};

export default function Game2048({ isActiveWindow = true }: { isActiveWindow?: boolean }) {
  const [grid, setGrid] = useState<Grid>(initBoard);
  const [prevGrid, setPrevGrid] = useState<{ grid: Grid; score: number } | null>(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(BEST_SCORE_KEY);
    if (saved && !isNaN(parseInt(saved))) setBestScore(parseInt(saved));
  }, []);

  const move = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (gameOver) return;
      let work = grid.map((r) => [...r]);
      const rotations = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
      for (let i = 0; i < rotations; i++) work = rotateCW(work);

      let totalGained = 0;
      let anyMoved = false;
      const slid = work.map((row) => {
        const res = slideRowLeft(row);
        totalGained += res.gained;
        if (res.moved) anyMoved = true;
        return res.row;
      });

      if (!anyMoved) return;

      let restored = slid;
      for (let i = 0; i < (4 - rotations) % 4; i++) restored = rotateCW(restored);

      setPrevGrid({ grid: grid.map((r) => [...r]), score });
      const withTile = addRandomTile(restored);
      setGrid(withTile);

      const nextScore = score + totalGained;
      setScore(nextScore);
      if (nextScore > bestScore) {
        setBestScore(nextScore);
        localStorage.setItem(BEST_SCORE_KEY, String(nextScore));
      }

      if (withTile.some((row) => row.some((v) => v >= 2048))) {
        setWon(true);
        playSfx('win');
        recordHighScoreStat('2048', nextScore);
      } else if (!canMove(withTile)) {
        setGameOver(true);
        playSfx('lose');
        recordHighScoreStat('2048', nextScore);
      } else {
        playSfx(totalGained > 0 ? 'move' : 'tick');
      }
    },
    [grid, score, bestScore, gameOver]
  );

  useEffect(() => {
    if (!isActiveWindow) return;
    const onKey = (e: KeyboardEvent) => {
      if (helpOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const kl = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || kl === 'a') { e.preventDefault(); move('left'); }
      else if (e.key === 'ArrowRight' || kl === 'd') { e.preventDefault(); move('right'); }
      else if (e.key === 'ArrowUp' || kl === 'w') { e.preventDefault(); move('up'); }
      else if (e.key === 'ArrowDown' || kl === 's') { e.preventDefault(); move('down'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isActiveWindow, helpOpen, move]);

  const reset = () => {
    setGrid(initBoard());
    setPrevGrid(null);
    setScore(0);
    setGameOver(false);
    setWon(false);
  };

  const undo = () => {
    if (!prevGrid) return;
    setGrid(prevGrid.grid);
    setScore(prevGrid.score);
    setPrevGrid(null);
    setGameOver(false);
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#181615] text-zinc-100 p-4 select-none">
      <div className="w-full max-w-[360px] flex items-center justify-between mb-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-amber-400">2048</h2>
          <p className="text-[11px] text-zinc-400">Merge tiles to reach 2048</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-zinc-800/90 border border-white/10 rounded-lg px-3 py-1.5 text-center">
            <div className="text-[9px] uppercase text-zinc-400">Score</div>
            <div className="text-sm font-bold">{score}</div>
          </div>
          <div className="bg-zinc-800/90 border border-amber-500/20 rounded-lg px-3 py-1.5 text-center">
            <div className="text-[9px] uppercase text-amber-400 flex items-center gap-1"><Trophy size={10} /> Best</div>
            <div className="text-sm font-bold text-amber-300">{bestScore}</div>
          </div>
          <HowToPlayButton compact onClick={() => setHelpOpen(true)} />
        </div>
      </div>

      <div className="relative bg-[#2a2521] p-3 rounded-2xl border border-white/10 shadow-2xl w-full max-w-[360px] aspect-square grid grid-cols-4 gap-2.5">
        {grid.flat().map((val, idx) => (
          <div
            key={idx}
            className={`rounded-xl flex items-center justify-center font-extrabold transition-all duration-100 ${
              val >= 1024 ? 'text-xl' : val >= 128 ? 'text-2xl' : 'text-3xl'
            } ${TILE_STYLES[val] || 'bg-emerald-600 text-white'}`}
          >
            {val > 0 ? val : ''}
          </div>
        ))}

        {(gameOver || won) && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center gap-3 z-10 p-4 text-center">
            <div className="text-2xl font-bold text-amber-400">{won ? 'You reached 2048!' : 'Game Over'}</div>
            <div className="text-xs text-zinc-300">Final Score: {score}</div>
            <div className="flex gap-2">
              {won && !gameOver && (
                <button onClick={() => setWon(false)} className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold">
                  Keep Playing
                </button>
              )}
              <button onClick={reset} className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold">
                New Game
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="w-full max-w-[360px] flex items-center justify-between mt-4">
        <div className="flex gap-1.5">
          <button onClick={undo} disabled={!prevGrid} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-30 text-xs font-medium flex items-center gap-1">
            <Undo2 size={13} /> Undo
          </button>
          <button onClick={reset} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1">
            <RotateCcw size={13} /> Reset
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button onClick={() => move('left')} className="p-2 rounded-lg bg-white/10 hover:bg-white/20"><ArrowLeft size={14} /></button>
          <button onClick={() => move('up')} className="p-2 rounded-lg bg-white/10 hover:bg-white/20"><ArrowUp size={14} /></button>
          <button onClick={() => move('down')} className="p-2 rounded-lg bg-white/10 hover:bg-white/20"><ArrowDown size={14} /></button>
          <button onClick={() => move('right')} className="p-2 rounded-lg bg-white/10 hover:bg-white/20"><ArrowRight size={14} /></button>
        </div>
      </div>

      <HowToPlayModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="How to Play 2048"
        subtitle="Sliding number merge puzzle"
        sections={GAME2048_HOW_TO}
        tip="Keep your largest tile anchored in one corner (such as bottom-right) and avoid pressing the opposite direction unless forced."
      />
    </div>
  );
}
