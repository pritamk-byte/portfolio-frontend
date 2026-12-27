'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { Flag, Bomb, RotateCcw, ShieldAlert, Clock, Trophy } from 'lucide-react';
import HowToPlayModal, { HowToPlayButton } from './games/HowToPlayModal';
import { playSfx } from '@/lib/soundEffects';
import { recordMinesweeperWin, recordGamePlayed } from '@/lib/gameStats';

const MINESWEEPER_HOW_TO = [
  {
    heading: 'Goal',
    items: [
      'Reveal every safe square without clicking a hidden mine (or place flags on mines to mark danger).',
      'Your first click is always guaranteed safe and automatically opens a clear starting pocket.',
    ],
  },
  {
    heading: 'What Do the Numbers Mean?',
    items: [
      'Every revealed number (1 to 8) tells you the EXACT count of mines hidden inside the 8 squares touching it (up, down, left, right, and all 4 diagonals).',
      'Example: if a square shows "1" and touches only 1 unrevealed tile, that tile is 100% a mine!',
      'Blank revealed squares have 0 neighboring mines and auto-expand safely.',
    ],
  },
  {
    heading: 'Controls (Desktop & Mobile)',
    items: [
      'Desktop: Left-click a tile to reveal it. Right-click a tile to place or remove a red Flag.',
      'Mobile / Touch: Tap a tile to reveal it. Tap the "Flag Mode" button below to toggle flagging, or press and hold (long-press) any tile to flag it!',
    ],
  },
];

type Difficulty = 'Easy' | 'Medium' | 'Hard';
const DIFFICULTY_CONFIG: Record<Difficulty, { cols: number; rows: number; mines: number }> = {
  Easy: { cols: 9, rows: 9, mines: 10 },
  Medium: { cols: 10, rows: 10, mines: 15 },
  Hard: { cols: 14, rows: 11, mines: 26 },
};

const BEST_TIME_KEY = 'pritam_os_sweeper_best';
const WINS_KEY = 'pritam_os_sweeper_wins';

type Cell = {
  x: number;
  y: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  neighborMines: number;
};

const createEmptyBoard = (cols: number, rows: number): Cell[][] =>
  Array(rows)
    .fill(null)
    .map((_, y) =>
      Array(cols)
        .fill(null)
        .map((__, x) => ({ x, y, isMine: false, isRevealed: false, isFlagged: false, neighborMines: 0 }))
    );

const plantMinesSafe = (board: Cell[][], safeX: number, safeY: number, minesCount: number): Cell[][] => {
  const rows = board.length;
  const cols = board[0].length;
  const next = board.map((row) => row.map((c) => ({ ...c })));
  let planted = 0;

  while (planted < minesCount) {
    const rx = Math.floor(Math.random() * cols);
    const ry = Math.floor(Math.random() * rows);
    const isNearFirstClick = Math.abs(rx - safeX) <= 1 && Math.abs(ry - safeY) <= 1;
    if (!next[ry][rx].isMine && !isNearFirstClick) {
      next[ry][rx].isMine = true;
      planted++;
    }
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!next[y][x].isMine) {
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (y + dy >= 0 && y + dy < rows && x + dx >= 0 && x + dx < cols) {
              if (next[y + dy][x + dx].isMine) count++;
            }
          }
        }
        next[y][x].neighborMines = count;
      }
    }
  }
  return next;
};

export default function CyberSweeper() {
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const cfg = DIFFICULTY_CONFIG[difficulty];

  const [board, setBoard] = useState<Cell[][]>([]);
  const [minesReady, setMinesReady] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [win, setWin] = useState(false);
  const [flagsLeft, setFlagsLeft] = useState(cfg.mines);
  const [flagMode, setFlagMode] = useState(false);

  const [elapsed, setElapsed] = useState(0);
  const [bestTime, setBestTime] = useState<number | null>(null);
  const [wins, setWins] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);

  const initBoard = useCallback((diff: Difficulty = difficulty) => {
    const c = DIFFICULTY_CONFIG[diff];
    setBoard(createEmptyBoard(c.cols, c.rows));
    setMinesReady(false);
    setGameOver(false);
    setWin(false);
    setFlagsLeft(c.mines);
    setElapsed(0);
  }, [difficulty]);

  useEffect(() => {
    initBoard(difficulty);
    const savedBest = localStorage.getItem(`${BEST_TIME_KEY}_${difficulty}`) || localStorage.getItem(BEST_TIME_KEY);
    if (savedBest && !isNaN(parseInt(savedBest))) setBestTime(parseInt(savedBest));
    else setBestTime(null);
    const savedWins = localStorage.getItem(WINS_KEY);
    if (savedWins && !isNaN(parseInt(savedWins))) setWins(parseInt(savedWins));
  }, [difficulty, initBoard]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!minesReady || gameOver || win) return;
    const timer = setInterval(() => setElapsed((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [minesReady, gameOver, win]);

  const toggleFlagAt = (x: number, y: number) => {
    if (gameOver || win || !board[y]?.[x] || board[y][x].isRevealed) return;
    const newBoard = board.map((row) => row.map((c) => ({ ...c })));
    if (!newBoard[y][x].isFlagged && flagsLeft > 0) {
      newBoard[y][x].isFlagged = true;
      setFlagsLeft((f) => f - 1);
      playSfx('tick');
    } else if (newBoard[y][x].isFlagged) {
      newBoard[y][x].isFlagged = false;
      setFlagsLeft((f) => f + 1);
      playSfx('tick');
    }
    setBoard(newBoard);
  };

  const revealCell = (x: number, y: number) => {
    if (gameOver || win || !board[y]?.[x]) return;
    if (flagMode) {
      toggleFlagAt(x, y);
      return;
    }
    if (board[y][x].isRevealed || board[y][x].isFlagged) return;

    const rows = board.length;
    const cols = board[0].length;
    let workingBoard = board.map((row) => row.map((c) => ({ ...c })));
    if (!minesReady) {
      workingBoard = plantMinesSafe(workingBoard, x, y, cfg.mines);
      setMinesReady(true);
    }

    if (workingBoard[y][x].isMine) {
      workingBoard.forEach((row) =>
        row.forEach((c) => {
          if (c.isMine) c.isRevealed = true;
        })
      );
      setBoard(workingBoard);
      setGameOver(true);
      playSfx('error');
      recordGamePlayed();
      return;
    }

    const floodFill = (cx: number, cy: number) => {
      if (cx < 0 || cx >= cols || cy < 0 || cy >= rows) return;
      if (workingBoard[cy][cx].isRevealed || workingBoard[cy][cx].isFlagged) return;
      workingBoard[cy][cx].isRevealed = true;
      if (workingBoard[cy][cx].neighborMines === 0) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) floodFill(cx + dx, cy + dy);
        }
      }
    };

    floodFill(x, y);
    setBoard(workingBoard);

    let unrevealedSafe = 0;
    workingBoard.forEach((row) =>
      row.forEach((c) => {
        if (!c.isMine && !c.isRevealed) unrevealedSafe++;
      })
    );

    if (unrevealedSafe === 0) {
      setWin(true);
      playSfx('win');
      recordMinesweeperWin(difficulty, elapsed);
      const nextWins = wins + 1;
      setWins(nextWins);
      localStorage.setItem(WINS_KEY, nextWins.toString());
      if (bestTime === null || elapsed < bestTime) {
        setBestTime(elapsed);
        localStorage.setItem(`${BEST_TIME_KEY}_${difficulty}`, elapsed.toString());
        localStorage.setItem(BEST_TIME_KEY, elapsed.toString());
      }
    } else {
      playSfx('click');
    }
  };

  const getNumberColor = (num: number) => {
    const colors = [
      'text-transparent', 'text-blue-400', 'text-emerald-400', 'text-red-400',
      'text-purple-400', 'text-yellow-400', 'text-cyan-400', 'text-white', 'text-zinc-400'
    ];
    return colors[num];
  };

  return (
    <div className="w-full h-full bg-[#111] flex flex-col items-center justify-center font-mono text-zinc-100 select-none p-4 overflow-y-auto">
      <div className="w-full max-w-[440px] flex justify-between items-center mb-3">
        <div>
          <h2 className="text-red-500 font-bold tracking-widest uppercase flex items-center gap-2 text-sm sm:text-base">
            <ShieldAlert size={18} /> Minesweeper
          </h2>
          <p className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-2">
            <span className="flex items-center gap-1"><Trophy size={10} className="text-amber-400" /> Wins: {wins}</span>
            {bestTime !== null && <span>• Best ({difficulty}): {bestTime}s</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-xs bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 rounded flex items-center gap-1.5">
            <Clock size={12} className="text-sky-400" /> {elapsed}s
          </div>
          <div className="text-xs bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 rounded flex items-center gap-1.5">
            <Flag size={12} className="text-red-500" /> {flagsLeft}
          </div>
          <button onClick={() => initBoard(difficulty)} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-md transition-colors" title="Restart Game">
            <RotateCcw size={15} />
          </button>
          <HowToPlayButton compact onClick={() => setHelpOpen(true)} />
        </div>
      </div>

      <div className="flex gap-1.5 mb-3 bg-zinc-900 p-1 rounded-lg border border-zinc-800 text-[11px]">
        {(['Easy', 'Medium', 'Hard'] as Difficulty[]).map((d) => (
          <button
            key={d}
            onClick={() => setDifficulty(d)}
            className={`px-3 py-1 rounded transition-colors ${difficulty === d ? 'bg-red-600 text-white font-semibold' : 'text-zinc-400 hover:text-white'}`}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="relative bg-black border border-white/10 rounded-xl p-2 shadow-2xl max-w-full overflow-x-auto touch-manipulation">
        <div className="grid gap-[1px] bg-zinc-800 border border-zinc-700 w-max mx-auto" style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}>
          {board.map((row, y) =>
            row.map((cell, x) => (
              <div
                key={`${x}-${y}`}
                onClick={() => {
                  if (longPressFiredRef.current) {
                    longPressFiredRef.current = false;
                    return;
                  }
                  revealCell(x, y);
                }}
                onContextMenu={(e) => { e.preventDefault(); toggleFlagAt(x, y); }}
                onTouchStart={() => {
                  longPressFiredRef.current = false;
                  if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                  longPressTimerRef.current = setTimeout(() => {
                    longPressFiredRef.current = true;
                    toggleFlagAt(x, y);
                  }, 420);
                }}
                onTouchEnd={() => {
                  if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                }}
                onTouchMove={() => {
                  if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                }}
                className={`w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center text-xs font-bold cursor-pointer transition-colors duration-100 ${
                  cell.isRevealed
                    ? cell.isMine
                      ? 'bg-red-900/60'
                      : 'bg-zinc-900'
                    : 'bg-zinc-700 hover:bg-zinc-600 border-t border-l border-zinc-600'
                }`}
              >
                {cell.isRevealed && cell.isMine && <Bomb size={14} className="text-red-400" />}
                {cell.isRevealed && !cell.isMine && cell.neighborMines > 0 && (
                  <span className={getNumberColor(cell.neighborMines)}>{cell.neighborMines}</span>
                )}
                {!cell.isRevealed && cell.isFlagged && <Flag size={12} className="text-red-400" />}
              </div>
            ))
          )}
        </div>

        {(gameOver || win) && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center rounded-xl p-4">
            <div className="text-center">
              <div className={`font-bold text-xl mb-1 tracking-widest ${win ? 'text-emerald-400' : 'text-red-500'}`}>
                {win ? 'SECTOR CLEARED' : 'GAME OVER'}
              </div>
              <div className="text-xs text-zinc-400 mb-4">
                {win ? `Cleared ${difficulty} in ${elapsed}s` : 'Mine detonated'}
              </div>
              <button onClick={() => initBoard(difficulty)} className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded-lg transition-colors flex items-center gap-2 mx-auto text-xs font-semibold">
                <RotateCcw size={14} /> Play Again
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center gap-4 text-[11px] text-zinc-500">
        <button
          onClick={() => setFlagMode((f) => !f)}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full border transition-colors ${
            flagMode ? 'bg-red-500/20 border-red-500/50 text-red-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
          }`}
        >
          <Flag size={11} /> Flag Mode: {flagMode ? 'ON' : 'OFF'}
        </button>
        <span className="hidden sm:inline">[ LEFT-CLICK ] Reveal • [ RIGHT-CLICK ] Flag</span>
      </div>

      <HowToPlayModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="How to Play Minesweeper"
        subtitle="Beginner's guide to clearing the minefield"
        sections={MINESWEEPER_HOW_TO}
        tip="Look for corner '1's touching only one unopened square — flag it immediately, then all adjacent safe squares touching that same '1' can be revealed!"
      />
    </div>
  );
}
