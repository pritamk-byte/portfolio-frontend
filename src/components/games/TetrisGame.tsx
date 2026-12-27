'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Pause, Play, RotateCcw, ArrowDown, ArrowLeft, ArrowRight, RotateCw, Layers } from 'lucide-react';
import HowToPlayModal, { HowToPlayButton } from './HowToPlayModal';
import { playSfx } from '@/lib/soundEffects';
import { recordHighScoreStat } from '@/lib/gameStats';

type PieceKey = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

interface PieceDef {
  shape: number[][];
  color: string;
  glow: string;
}

const PIECES: Record<PieceKey, PieceDef> = {
  I: { shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], color: '#22d3ee', glow: 'rgba(34,211,238,0.45)' },
  O: { shape: [[1,1],[1,1]], color: '#facc15', glow: 'rgba(250,204,21,0.45)' },
  T: { shape: [[0,1,0],[1,1,1],[0,0,0]], color: '#c084fc', glow: 'rgba(192,132,252,0.45)' },
  S: { shape: [[0,1,1],[1,1,0],[0,0,0]], color: '#4ade80', glow: 'rgba(74,222,128,0.45)' },
  Z: { shape: [[1,1,0],[0,1,1],[0,0,0]], color: '#f87171', glow: 'rgba(248,113,113,0.45)' },
  J: { shape: [[1,0,0],[1,1,1],[0,0,0]], color: '#60a5fa', glow: 'rgba(96,165,250,0.45)' },
  L: { shape: [[0,0,1],[1,1,1],[0,0,0]], color: '#fb923c', glow: 'rgba(251,146,60,0.45)' },
};

const PIECE_KEYS: PieceKey[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
const COLS = 10;
const ROWS = 20;
const CELL = 26;
const HIGH_SCORE_KEY = 'pritam_os_tetris_best';

interface ActivePiece {
  key: PieceKey;
  matrix: number[][];
  x: number;
  y: number;
}

function createEmptyBoard(): (PieceKey | null)[][] {
  return Array.from({ length: ROWS }, () => Array<PieceKey | null>(COLS).fill(null));
}

function shuffleBag(): PieceKey[] {
  const bag = [...PIECE_KEYS];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function rotateMatrixCW(matrix: number[][]): number[][] {
  const n = matrix.length;
  const out = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[c][n - 1 - r] = matrix[r][c];
    }
  }
  return out;
}

function collides(board: (PieceKey | null)[][], matrix: number[][], offsetX: number, offsetY: number): boolean {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const nx = offsetX + c;
      const ny = offsetY + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx] !== null) return true;
    }
  }
  return false;
}

function spawnFromKey(key: PieceKey): ActivePiece {
  const matrix = PIECES[key].shape.map((row) => [...row]);
  const x = Math.floor((COLS - matrix[0].length) / 2);
  const y = key === 'I' ? -1 : 0;
  return { key, matrix, x, y };
}

function MiniPiecePreview({ pieceKey, label }: { pieceKey: PieceKey | null; label: string }) {
  const shape = pieceKey ? PIECES[pieceKey].shape : null;
  const color = pieceKey ? PIECES[pieceKey].color : undefined;
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-900/80 px-2.5 py-2 flex flex-col items-center gap-1.5 min-w-[74px]">
      <span className="text-[9px] uppercase tracking-wider font-semibold text-zinc-400">{label}</span>
      <div className="h-10 w-12 flex items-center justify-center">
        {shape ? (
          <div
            className="grid gap-[2px]"
            style={{ gridTemplateColumns: `repeat(${shape[0].length}, 9px)` }}
          >
            {shape.flatMap((row, r) =>
              row.map((cell, c) => (
                <div
                  key={`${r}-${c}`}
                  className="w-[9px] h-[9px] rounded-[2px]"
                  style={{
                    backgroundColor: cell ? color : 'transparent',
                    boxShadow: cell ? `0 0 6px ${PIECES[pieceKey!].glow}` : undefined,
                  }}
                />
              ))
            )}
          </div>
        ) : (
          <span className="text-[10px] text-zinc-600">—</span>
        )}
      </div>
    </div>
  );
}

export default function TetrisGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardRef = useRef<(PieceKey | null)[][]>(createEmptyBoard());
  const bagRef = useRef<PieceKey[]>(shuffleBag());
  const activeRef = useRef<ActivePiece | null>(null);
  const holdRef = useRef<PieceKey | null>(null);
  const holdUsedRef = useRef(false);
  const lastDropRef = useRef<number>(0);
  const scoreRef = useRef(0);
  const linesRef = useRef(0);
  const levelRef = useRef(1);
  const pausedRef = useRef(false);
  const gameOverRef = useRef(false);
  const clearFlashRef = useRef<number>(0);

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [nextQueue, setNextQueue] = useState<PieceKey[]>([]);
  const [holdKey, setHoldKey] = useState<PieceKey | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const pullNextKey = useCallback((): PieceKey => {
    if (bagRef.current.length < 4) {
      bagRef.current = [...bagRef.current, ...shuffleBag()];
    }
    const next = bagRef.current.shift()!;
    setNextQueue(bagRef.current.slice(0, 3));
    return next;
  }, []);

  const syncScore = useCallback((nextScore: number, nextLines: number) => {
    scoreRef.current = nextScore;
    linesRef.current = nextLines;
    const nextLevel = Math.floor(nextLines / 10) + 1;
    levelRef.current = nextLevel;
    setScore(nextScore);
    setLines(nextLines);
    setLevel(nextLevel);
    setHighScore((prev) => {
      if (nextScore > prev) {
        try { localStorage.setItem(HIGH_SCORE_KEY, String(nextScore)); } catch {}
        return nextScore;
      }
      return prev;
    });
  }, []);

  const spawnNextPiece = useCallback((forcedKey?: PieceKey) => {
    const key = forcedKey ?? pullNextKey();
    const piece = spawnFromKey(key);
    if (collides(boardRef.current, piece.matrix, piece.x, piece.y)) {
      activeRef.current = null;
      gameOverRef.current = true;
      setIsGameOver(true);
      playSfx('lose');
      recordHighScoreStat('tetris', scoreRef.current);
      return;
    }
    activeRef.current = piece;
    holdUsedRef.current = false;
  }, [pullNextKey]);

  const lockActivePiece = useCallback(() => {
    const piece = activeRef.current;
    if (!piece) return;
    const board = boardRef.current;
    for (let r = 0; r < piece.matrix.length; r++) {
      for (let c = 0; c < piece.matrix[r].length; c++) {
        if (!piece.matrix[r][c]) continue;
        const ny = piece.y + r;
        const nx = piece.x + c;
        if (ny < 0) {
          activeRef.current = null;
          gameOverRef.current = true;
          setIsGameOver(true);
          playSfx('lose');
          recordHighScoreStat('tetris', scoreRef.current);
          return;
        }
        board[ny][nx] = piece.key;
      }
    }

    let cleared = 0;
    const remaining: (PieceKey | null)[][] = [];
    for (let r = 0; r < ROWS; r++) {
      if (board[r].every((cell) => cell !== null)) {
        cleared++;
      } else {
        remaining.push(board[r]);
      }
    }
    while (remaining.length < ROWS) {
      remaining.unshift(Array<PieceKey | null>(COLS).fill(null));
    }
    boardRef.current = remaining;

    if (cleared > 0) {
      clearFlashRef.current = performance.now();
      const linePoints = [0, 100, 300, 500, 800][cleared] ?? 800;
      syncScore(scoreRef.current + linePoints * levelRef.current, linesRef.current + cleared);
      playSfx('lineClear');
    } else {
      playSfx('drop');
    }

    spawnNextPiece();
  }, [spawnNextPiece, syncScore]);

  const moveHorizontal = useCallback((dx: number) => {
    if (pausedRef.current || gameOverRef.current || !activeRef.current) return;
    const piece = activeRef.current;
    if (!collides(boardRef.current, piece.matrix, piece.x + dx, piece.y)) {
      piece.x += dx;
      playSfx('tick');
    }
  }, []);

  const stepDown = useCallback((softDropPoints = 0): boolean => {
    if (pausedRef.current || gameOverRef.current || !activeRef.current) return false;
    const piece = activeRef.current;
    if (!collides(boardRef.current, piece.matrix, piece.x, piece.y + 1)) {
      piece.y += 1;
      if (softDropPoints > 0) {
        syncScore(scoreRef.current + softDropPoints, linesRef.current);
      }
      return true;
    }
    lockActivePiece();
    return false;
  }, [lockActivePiece, syncScore]);

  const hardDrop = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || !activeRef.current) return;
    const piece = activeRef.current;
    let dropped = 0;
    while (!collides(boardRef.current, piece.matrix, piece.x, piece.y + 1)) {
      piece.y += 1;
      dropped++;
    }
    if (dropped > 0) {
      syncScore(scoreRef.current + dropped * 2, linesRef.current);
    }
    lockActivePiece();
    lastDropRef.current = performance.now();
  }, [lockActivePiece, syncScore]);

  const rotatePiece = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || !activeRef.current) return;
    const piece = activeRef.current;
    const rotated = rotateMatrixCW(piece.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const dx of kicks) {
      if (!collides(boardRef.current, rotated, piece.x + dx, piece.y)) {
        piece.matrix = rotated;
        piece.x += dx;
        playSfx('move');
        return;
      }
      if (!collides(boardRef.current, rotated, piece.x + dx, piece.y - 1)) {
        piece.matrix = rotated;
        piece.x += dx;
        piece.y -= 1;
        playSfx('move');
        return;
      }
    }
  }, []);

  const triggerHold = useCallback(() => {
    if (pausedRef.current || gameOverRef.current || !activeRef.current || holdUsedRef.current) return;
    const currentKey = activeRef.current.key;
    const prevHold = holdRef.current;
    holdRef.current = currentKey;
    setHoldKey(currentKey);
    holdUsedRef.current = true;
    if (prevHold) {
      const swapped = spawnFromKey(prevHold);
      if (collides(boardRef.current, swapped.matrix, swapped.x, swapped.y)) {
        gameOverRef.current = true;
        setIsGameOver(true);
      } else {
        activeRef.current = swapped;
      }
    } else {
      spawnNextPiece();
      holdUsedRef.current = true;
    }
  }, [spawnNextPiece]);

  const resetGame = useCallback(() => {
    boardRef.current = createEmptyBoard();
    bagRef.current = shuffleBag();
    holdRef.current = null;
    holdUsedRef.current = false;
    pausedRef.current = false;
    gameOverRef.current = false;
    scoreRef.current = 0;
    linesRef.current = 0;
    levelRef.current = 1;
    lastDropRef.current = performance.now();
    setHoldKey(null);
    setIsPaused(false);
    setIsGameOver(false);
    syncScore(0, 0);
    spawnNextPiece();
  }, [spawnNextPiece, syncScore]);

  const togglePause = useCallback(() => {
    if (gameOverRef.current) return;
    pausedRef.current = !pausedRef.current;
    setIsPaused(pausedRef.current);
  }, []);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(HIGH_SCORE_KEY) || '0');
      if (Number.isFinite(saved) && saved > 0) setHighScore(saved);
    } catch {}
    resetGame();
  }, [resetGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showHelp) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveHorizontal(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveHorizontal(1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        stepDown(1);
        lastDropRef.current = performance.now();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyX') rotatePiece();
      else if (e.code === 'Space') hardDrop();
      else if (e.code === 'KeyC' || e.code === 'ShiftLeft') triggerHold();
      else if (e.code === 'KeyP') togglePause();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hardDrop, moveHorizontal, rotatePiece, showHelp, stepDown, togglePause, triggerHold]);

  // 60 FPS requestAnimationFrame loop
  useEffect(() => {
    let rafId = 0;

    const renderFrame = (now: number) => {
      if (!lastDropRef.current) lastDropRef.current = now;
      const dropInterval = Math.max(95, 780 - (levelRef.current - 1) * 65);

      if (!pausedRef.current && !gameOverRef.current && now - lastDropRef.current >= dropInterval) {
        stepDown(0);
        lastDropRef.current = now;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = COLS * CELL;
          const h = ROWS * CELL;
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          // Backdrop
          ctx.fillStyle = '#090d16';
          ctx.fillRect(0, 0, w, h);

          // Flash border on recent line clear
          const flashAge = now - clearFlashRef.current;
          if (flashAge < 220) {
            ctx.fillStyle = `rgba(56, 189, 248, ${(1 - flashAge / 220) * 0.16})`;
            ctx.fillRect(0, 0, w, h);
          }

          // Grid lines
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1;
          for (let c = 1; c < COLS; c++) {
            ctx.beginPath();
            ctx.moveTo(c * CELL + 0.5, 0);
            ctx.lineTo(c * CELL + 0.5, h);
            ctx.stroke();
          }
          for (let r = 1; r < ROWS; r++) {
            ctx.beginPath();
            ctx.moveTo(0, r * CELL + 0.5);
            ctx.lineTo(w, r * CELL + 0.5);
            ctx.stroke();
          }

          const drawCell = (cx: number, cy: number, color: string, alpha = 1) => {
            if (cy < 0) return;
            const px = cx * CELL;
            const py = cy * CELL;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(px + 1.5, py + 1.5, CELL - 3, CELL - 3, 4);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(px + 3, py + 3, CELL - 6, 3);
            ctx.restore();
          };

          // Locked board
          const board = boardRef.current;
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              const cellKey = board[r][c];
              if (cellKey) drawCell(c, r, PIECES[cellKey].color);
            }
          }

          // Ghost + active piece
          const piece = activeRef.current;
          if (piece) {
            let ghostY = piece.y;
            while (!collides(board, piece.matrix, piece.x, ghostY + 1)) {
              ghostY++;
            }
            const color = PIECES[piece.key].color;
            for (let r = 0; r < piece.matrix.length; r++) {
              for (let c = 0; c < piece.matrix[r].length; c++) {
                if (!piece.matrix[r][c]) continue;
                drawCell(piece.x + c, ghostY + r, color, 0.22);
              }
            }
            for (let r = 0; r < piece.matrix.length; r++) {
              for (let c = 0; c < piece.matrix[r].length; c++) {
                if (!piece.matrix[r][c]) continue;
                drawCell(piece.x + c, piece.y + r, color, 1);
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [stepDown]);

  return (
    <div className="h-full w-full min-h-0 flex flex-col bg-[#080c14] text-zinc-100 select-none overflow-hidden">
      {/* Compact Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/10 bg-zinc-950/75">
        <div className="flex items-center gap-3 min-w-0">
          <div className="text-sm font-bold tracking-tight text-white">Neon Tetris</div>
          <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-zinc-400">
            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">Score: <strong className="text-cyan-300">{score}</strong></span>
            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">Best: <strong className="text-amber-300">{highScore}</strong></span>
            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">Lv <strong className="text-emerald-300">{level}</strong></span>
            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">Lines <strong className="text-purple-300">{lines}</strong></span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <HowToPlayButton onClick={() => setShowHelp(true)} compact />
          <button
            type="button"
            onClick={togglePause}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-[11px] font-medium"
          >
            {isPaused ? <Play size={12} /> : <Pause size={12} />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-200 text-[11px] font-medium"
          >
            <RotateCcw size={12} />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* Mobile Score Strip */}
      <div className="sm:hidden shrink-0 grid grid-cols-4 gap-1.5 px-3 py-1.5 bg-zinc-900/60 border-b border-white/10 text-[10px] font-mono text-center">
        <div><span className="text-zinc-500 block">SCORE</span><strong className="text-cyan-300">{score}</strong></div>
        <div><span className="text-zinc-500 block">BEST</span><strong className="text-amber-300">{highScore}</strong></div>
        <div><span className="text-zinc-500 block">LEVEL</span><strong className="text-emerald-300">{level}</strong></div>
        <div><span className="text-zinc-500 block">LINES</span><strong className="text-purple-300">{lines}</strong></div>
      </div>

      {/* Main Playfield + Side Panels */}
      <div className="flex-1 min-h-0 flex flex-col sm:flex-row items-center justify-center gap-3 p-2.5 sm:p-4 overflow-hidden">
        {/* Hold + Desktop Controls */}
        <div className="hidden sm:flex flex-col gap-2.5 self-start">
          <MiniPiecePreview pieceKey={holdKey} label="Hold (C)" />
          <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-2.5 text-[10px] text-zinc-400 space-y-1 max-w-[110px]">
            <p className="font-semibold text-zinc-200">Keys</p>
            <p>← → Move</p>
            <p>↑ / W Rotate</p>
            <p>↓ Soft drop</p>
            <p>Space Hard drop</p>
            <p>C Hold piece</p>
          </div>
        </div>

        {/* Center Canvas */}
        <div className="relative flex-1 min-h-0 h-full max-h-full flex items-center justify-center">
          <div className="relative h-full max-h-[520px] aspect-[10/20] rounded-2xl border border-cyan-400/25 bg-[#090d16] shadow-[0_0_32px_rgba(34,211,238,0.12)] overflow-hidden">
            <canvas
              ref={canvasRef}
              width={COLS * CELL}
              height={ROWS * CELL}
              className="w-full h-full block"
            />
            {(isPaused || isGameOver) && (
              <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center">
                <p className="text-lg font-bold text-white">{isGameOver ? 'Stack Topped Out!' : 'Game Paused'}</p>
                <p className="text-xs text-zinc-300">Score: {score} • Level {level}</p>
                <button
                  type="button"
                  onClick={isGameOver ? resetGame : togglePause}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-semibold text-xs transition-colors"
                >
                  {isGameOver ? 'Play Again' : 'Resume Game'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Next Queue */}
        <div className="hidden sm:flex flex-col gap-2 self-start">
          {nextQueue.slice(0, 3).map((k, idx) => (
            <MiniPiecePreview key={`${k}-${idx}`} pieceKey={k} label={idx === 0 ? 'Next' : `Queue +${idx}`} />
          ))}
        </div>
      </div>

      {/* Responsive Touch Controls Bar */}
      <div className="sm:hidden shrink-0 px-3 pb-3 pt-1 flex items-center justify-between gap-2 bg-zinc-950/90 border-t border-white/10 touch-none select-none">
        <div className="flex items-center gap-1.5">
          <button type="button" onPointerDown={(e) => { e.preventDefault(); moveHorizontal(-1); }} className="w-11 h-10 rounded-xl bg-white/10 active:bg-white/25 border border-white/10 flex items-center justify-center touch-none"><ArrowLeft size={18} /></button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); stepDown(1); }} className="w-11 h-10 rounded-xl bg-white/10 active:bg-white/25 border border-white/10 flex items-center justify-center touch-none"><ArrowDown size={18} /></button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); moveHorizontal(1); }} className="w-11 h-10 rounded-xl bg-white/10 active:bg-white/25 border border-white/10 flex items-center justify-center touch-none"><ArrowRight size={18} /></button>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onPointerDown={(e) => { e.preventDefault(); triggerHold(); }} className="px-2.5 h-10 rounded-xl bg-purple-500/20 active:bg-purple-500/35 border border-purple-400/30 text-purple-200 text-[11px] font-semibold flex items-center gap-1 touch-none"><Layers size={14} />Hold</button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); rotatePiece(); }} className="w-11 h-10 rounded-xl bg-cyan-500/25 active:bg-cyan-500/40 border border-cyan-400/30 text-cyan-200 flex items-center justify-center touch-none"><RotateCw size={18} /></button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); hardDrop(); }} className="px-3 h-10 rounded-xl bg-amber-500/25 active:bg-amber-500/40 border border-amber-400/30 text-amber-200 text-[11px] font-bold touch-none">DROP</button>
        </div>
      </div>

      <HowToPlayModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="How to Play Neon Tetris"
        subtitle="Classic 7-bag block stacker with Hold & Ghost guide"
        sections={[
          {
            heading: 'Goal & Scoring',
            items: [
              'Rotate and position falling tetrominoes to fill complete horizontal rows with no gaps.',
              'Clearing 1–4 rows simultaneously awards 100 to 800 points multiplied by your current level.',
              'Level increases every 10 lines cleared, speeding up gravity.',
            ],
          },
          {
            heading: 'Controls',
            items: [
              'Desktop: Arrow Keys / WASD move & rotate, Space hard drops instantly, C or Shift holds a piece, P pauses.',
              'Mobile: Use the bottom arcade pad for Left, Down, Right, Hold, Rotate, and instant DROP.',
            ],
          },
        ]}
        tip="Save an I-piece in your Hold slot so you are always ready for a 4-line Tetris clear."
      />
    </div>
  );
}
