'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { Trophy, RotateCcw, Play, Pause, Gamepad2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Zap } from 'lucide-react';
import HowToPlayModal, { HowToPlayButton } from './games/HowToPlayModal';
import { playSfx } from '@/lib/soundEffects';
import { recordHighScoreStat } from '@/lib/gameStats';

const SNAKE_HOW_TO = [
  {
    heading: 'Goal',
    items: [
      'Eat glowing pink energy nodes to grow longer and add +10 points per node.',
      'Avoid colliding with your own snake tail. In Solid Walls mode, hitting the arena edge also ends the run; in Wrap mode, walls teleport you across!',
    ],
  },
  {
    heading: 'Controls',
    items: [
      'Desktop: Arrow Keys or W A S D to steer. Press Space to Start, Pause, or Resume.',
      'Mobile: Use the directional D-pad buttons at the bottom and tap Start / Pause.',
    ],
  },
];

const GRID_SIZE = 20;
const CANVAS_SIZE = 400;
const CELL = CANVAS_SIZE / GRID_SIZE;
const INITIAL_SNAKE = [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }];
const INITIAL_DIRECTION = { x: 0, y: -1 };
const HIGH_SCORE_KEY = 'pritam_os_snake_highscore';

type SpeedLevel = 'Chill' | 'Normal' | 'Turbo';
const SPEED_MS: Record<SpeedLevel, number> = { Chill: 155, Normal: 115, Turbo: 75 };

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const generateSafeFood = (snakeBody: { x: number; y: number }[]) => {
  while (true) {
    const newFood = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
    if (!snakeBody.some((segment) => segment.x === newFood.x && segment.y === newFood.y)) {
      return newFood;
    }
  }
};

export default function Game({ isActiveWindow = true }: { isActiveWindow?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snakeRef = useRef(INITIAL_SNAKE);
  const foodRef = useRef({ x: 15, y: 5 });
  const directionRef = useRef(INITIAL_DIRECTION);
  const nextDirectionRef = useRef(INITIAL_DIRECTION);
  const particlesRef = useRef<Particle[]>([]);

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const scoreRef = useRef(0);
  const highScoreRef = useRef(0);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(true);
  const [speed, setSpeed] = useState<SpeedLevel>('Normal');
  const [wrapWalls, setWrapWalls] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(HIGH_SCORE_KEY);
    if (saved) {
      const parsed = parseInt(saved);
      if (!isNaN(parsed)) {
        highScoreRef.current = parsed;
        setHighScore(parsed);
      }
    }
  }, []);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetPx = Math.round(CANVAS_SIZE * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#090b0f';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(CANVAS_SIZE, i * CELL);
      ctx.stroke();
    }

    const f = foodRef.current;
    const fx = f.x * CELL + CELL / 2;
    const fy = f.y * CELL + CELL / 2;
    const pulse = 0.85 + Math.sin(Date.now() / 180) * 0.15;
    ctx.save();
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(fx, fy, (CELL * 0.36) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const snake = snakeRef.current;
    snake.forEach((seg, idx) => {
      const isHead = idx === 0;
      const ratio = 1 - idx / Math.max(snake.length, 1);
      ctx.save();
      if (isHead) {
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#34d399';
      } else {
        ctx.fillStyle = `rgba(16, 185, 129, ${0.35 + ratio * 0.55})`;
      }
      const pad = isHead ? 1.5 : 2.5;
      const x = seg.x * CELL + pad;
      const y = seg.y * CELL + pad;
      const size = CELL - pad * 2;
      ctx.beginPath();
      ctx.roundRect(x, y, size, size, isHead ? 6 : 4);
      ctx.fill();
      ctx.restore();
    });

    particlesRef.current = particlesRef.current
      .map((p) => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, life: p.life - 0.05 }))
      .filter((p) => p.life > 0);

    particlesRef.current.forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }, []);

  useEffect(() => {
    drawCanvas();
    if (isPaused || gameOver) return;
    let rafId: number;
    const render = () => {
      drawCanvas();
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [drawCanvas, isPaused, gameOver]);

  const resetGame = useCallback(() => {
    snakeRef.current = [...INITIAL_SNAKE];
    directionRef.current = INITIAL_DIRECTION;
    nextDirectionRef.current = INITIAL_DIRECTION;
    foodRef.current = generateSafeFood(INITIAL_SNAKE);
    particlesRef.current = [];
    scoreRef.current = 0;
    setScore(0);
    setIsNewRecord(false);
    setGameOver(false);
    setIsPaused(false);
  }, []);

  const queueDirection = useCallback((next: { x: number; y: number }) => {
    const curr = directionRef.current;
    if (curr.x + next.x === 0 && curr.y + next.y === 0) return;
    nextDirectionRef.current = next;
  }, []);

  useEffect(() => {
    if (!isActiveWindow) return;
    const handleKeyPress = (e: KeyboardEvent) => {
      if (helpOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === ' ') {
        if (gameOver) resetGame();
        else setIsPaused((p) => !p);
        return;
      }
      if (isPaused || gameOver) return;
      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W': queueDirection({ x: 0, y: -1 }); break;
        case 'ArrowDown': case 's': case 'S': queueDirection({ x: 0, y: 1 }); break;
        case 'ArrowLeft': case 'a': case 'A': queueDirection({ x: -1, y: 0 }); break;
        case 'ArrowRight': case 'd': case 'D': queueDirection({ x: 1, y: 0 }); break;
      }
    };
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [isActiveWindow, isPaused, gameOver, helpOpen, queueDirection, resetGame]);

  useEffect(() => {
    if (isPaused || gameOver) return;
    const tick = setInterval(() => {
      const dir = nextDirectionRef.current;
      directionRef.current = dir;
      const prevSnake = snakeRef.current;
      let nx = prevSnake[0].x + dir.x;
      let ny = prevSnake[0].y + dir.y;

      if (wrapWalls) {
        nx = (nx + GRID_SIZE) % GRID_SIZE;
        ny = (ny + GRID_SIZE) % GRID_SIZE;
      } else if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) {
        playSfx('lose');
        recordHighScoreStat('snake', scoreRef.current);
        setGameOver(true);
        return;
      }

      if (prevSnake.some((seg) => seg.x === nx && seg.y === ny)) {
        playSfx('lose');
        recordHighScoreStat('snake', scoreRef.current);
        setGameOver(true);
        return;
      }

      const nextSnake = [{ x: nx, y: ny }, ...prevSnake];
      const food = foodRef.current;
      if (nx === food.x && ny === food.y) {
        playSfx('move');
        const cx = food.x * CELL + CELL / 2;
        const cy = food.y * CELL + CELL / 2;
        for (let i = 0; i < 12; i++) {
          const angle = (Math.PI * 2 * i) / 12;
          const spd = 1.2 + Math.random() * 2;
          particlesRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            life: 1,
            color: i % 2 === 0 ? '#34d399' : '#fb7185',
          });
        }
        foodRef.current = generateSafeFood(nextSnake);
        const ns = scoreRef.current + 10;
        scoreRef.current = ns;
        setScore(ns);
        if (ns > highScoreRef.current) {
          highScoreRef.current = ns;
          setHighScore(ns);
          setIsNewRecord(true);
          localStorage.setItem(HIGH_SCORE_KEY, String(ns));
        }
      } else {
        nextSnake.pop();
      }
      snakeRef.current = nextSnake;
    }, SPEED_MS[speed]);

    return () => clearInterval(tick);
  }, [isPaused, gameOver, speed, wrapWalls]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#0d1016] text-zinc-100 p-4 select-none overflow-hidden">
      <div className="w-full max-w-[400px] flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Gamepad2 size={18} className="text-emerald-400" />
          <span className="text-sm font-bold tracking-tight">Canvas Snake</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs font-mono bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg">
            Score: <span className="text-emerald-400 font-bold">{score}</span>
          </div>
          <div className="text-xs font-mono bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg flex items-center gap-1 text-amber-300">
            <Trophy size={12} /> {highScore}
          </div>
          <HowToPlayButton compact onClick={() => setHelpOpen(true)} />
        </div>
      </div>

      <div className="w-full max-w-[400px] flex items-center justify-between gap-2 mb-3 text-[11px]">
        <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg border border-white/10">
          <Zap size={11} className="text-emerald-400 ml-1" />
          {(['Chill', 'Normal', 'Turbo'] as SpeedLevel[]).map((lvl) => (
            <button
              key={lvl}
              onClick={() => setSpeed(lvl)}
              className={`px-2 py-0.5 rounded transition-colors ${speed === lvl ? 'bg-emerald-600 text-white font-semibold' : 'text-zinc-400 hover:text-white'}`}
            >
              {lvl}
            </button>
          ))}
        </div>
        <button
          onClick={() => setWrapWalls((w) => !w)}
          className={`px-2.5 py-1 rounded-lg border transition-colors ${wrapWalls ? 'bg-blue-600/20 border-blue-500/40 text-blue-300' : 'bg-white/5 border-white/10 text-zinc-400'}`}
        >
          Walls: {wrapWalls ? 'Wrap' : 'Solid'}
        </button>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-white/15 shadow-2xl">
        <canvas ref={canvasRef} width={CANVAS_SIZE} height={CANVAS_SIZE} className="block max-w-full h-auto" />

        {(isPaused || gameOver) && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center">
            {gameOver ? (
              <>
                <div className="text-2xl font-extrabold text-rose-400 mb-1">Game Over</div>
                {isNewRecord && <div className="text-xs font-semibold text-amber-400 mb-2">New High Score!</div>}
                <div className="text-xs text-zinc-300 mb-4">Final Score: {score}</div>
                <button onClick={resetGame} className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg">
                  <RotateCcw size={14} /> Play Again
                </button>
              </>
            ) : (
              <>
                <div className="text-lg font-bold text-white mb-1">Ready to Play</div>
                <p className="text-[11px] text-zinc-400 mb-4">Use Arrow Keys or WASD • Space to Pause</p>
                <button onClick={() => setIsPaused(false)} className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg">
                  <Play size={14} /> Start Game
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="w-full max-w-[400px] flex items-center justify-between mt-3">
        <div className="flex gap-2">
          <button onClick={() => (gameOver ? resetGame() : setIsPaused((p) => !p))} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5">
            {isPaused ? <Play size={13} /> : <Pause size={13} />}
            {isPaused ? 'Resume' : 'Pause'}
          </button>
          <button onClick={resetGame} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5">
            <RotateCcw size={13} /> Reset
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => queueDirection({ x: -1, y: 0 })} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"><ArrowLeft size={14} /></button>
          <button onClick={() => queueDirection({ x: 0, y: -1 })} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"><ArrowUp size={14} /></button>
          <button onClick={() => queueDirection({ x: 0, y: 1 })} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"><ArrowDown size={14} /></button>
          <button onClick={() => queueDirection({ x: 1, y: 0 })} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"><ArrowRight size={14} /></button>
        </div>
      </div>

      <HowToPlayModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="How to Play Canvas Snake"
        subtitle="60 FPS arcade snake"
        sections={SNAKE_HOW_TO}
        tip="Switch speed between Chill, Normal, and Turbo anytime — your highest score saves automatically."
      />
    </div>
  );
}
