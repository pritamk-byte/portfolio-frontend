'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { Trophy, RotateCcw, Play, Pause, Gamepad2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

const GRID_SIZE = 20;
const INITIAL_SNAKE = [{ x: 10, y: 10 }];
const INITIAL_DIRECTION = { x: 0, y: -1 };
const HIGH_SCORE_KEY = 'pritam_os_snake_highscore';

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
  const [snake, setSnake] = useState(INITIAL_SNAKE);
  const [direction, setDirection] = useState(INITIAL_DIRECTION);
  const [food, setFood] = useState({ x: 15, y: 5 });
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(true);

  const directionRef = useRef(INITIAL_DIRECTION);
  const nextDirectionRef = useRef(INITIAL_DIRECTION);

  useEffect(() => {
    const saved = localStorage.getItem(HIGH_SCORE_KEY);
    if (saved) {
      const parsed = parseInt(saved);
      if (!isNaN(parsed)) setHighScore(parsed);
    }
  }, []);

  const resetGame = useCallback(() => {
    setSnake(INITIAL_SNAKE);
    setDirection(INITIAL_DIRECTION);
    directionRef.current = INITIAL_DIRECTION;
    nextDirectionRef.current = INITIAL_DIRECTION;
    setFood(generateSafeFood(INITIAL_SNAKE));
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
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === ' ') {
        if (gameOver) resetGame();
        else setIsPaused((p) => !p);
        return;
      }

      if (isPaused || gameOver) return;

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          queueDirection({ x: 0, y: -1 });
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          queueDirection({ x: 0, y: 1 });
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          queueDirection({ x: -1, y: 0 });
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          queueDirection({ x: 1, y: 0 });
          break;
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [isActiveWindow, isPaused, gameOver, queueDirection, resetGame]);

  useEffect(() => {
    if (isPaused || gameOver) return;

    const moveSnake = setInterval(() => {
      const activeDir = nextDirectionRef.current;
      directionRef.current = activeDir;
      setDirection(activeDir);

      setSnake((prevSnake) => {
        const head = prevSnake[0];
        const newHead = { x: head.x + activeDir.x, y: head.y + activeDir.y };

        if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
          setGameOver(true);
          return prevSnake;
        }

        const ateFood = newHead.x === food.x && newHead.y === food.y;
        const bodyToCheck = ateFood ? prevSnake : prevSnake.slice(0, -1);

        if (bodyToCheck.some((segment) => segment.x === newHead.x && segment.y === newHead.y)) {
          setGameOver(true);
          return prevSnake;
        }

        const newSnake = [newHead, ...prevSnake];

        if (ateFood) {
          setScore((s) => {
            const newScore = s + 10;
            if (newScore > highScore) {
              setHighScore(newScore);
              setIsNewRecord(true);
              localStorage.setItem(HIGH_SCORE_KEY, newScore.toString());
            }
            return newScore;
          });
          setFood(generateSafeFood(newSnake));
        } else {
          newSnake.pop();
        }

        return newSnake;
      });
    }, 115);

    return () => clearInterval(moveSnake);
  }, [food, isPaused, gameOver, highScore]);

  return (
    <div className="w-full h-full bg-[#111] flex flex-col items-center justify-center font-mono text-zinc-100 select-none p-4 overflow-y-auto">
      {/* Game Header */}
      <div className="w-full max-w-[380px] flex justify-between items-center mb-4">
        <div>
          <h2 className="text-emerald-400 font-bold tracking-widest uppercase flex items-center gap-2 text-sm sm:text-base">
            <Gamepad2 size={18} /> Data Worm
          </h2>
          <p className="text-[11px] text-zinc-500 mt-0.5">Intercept the data packets</p>
        </div>
        <div className="flex items-center gap-3">
          {!gameOver && (
            <button
              onClick={() => setIsPaused((p) => !p)}
              className="p-2 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
              title={isPaused ? 'Resume' : 'Pause'}
            >
              {isPaused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          )}
          <div className="text-right">
            <div className="text-2xl font-light text-white leading-none">{score}</div>
            <div className="text-[10px] text-zinc-400 uppercase flex items-center gap-1 justify-end mt-1">
              <Trophy size={10} className="text-amber-400" /> Best: {highScore}
            </div>
          </div>
        </div>
      </div>

      {/* Game Board */}
      <div className="relative bg-black border border-white/10 rounded-xl shadow-2xl p-2">
        <div
          className="grid gap-[1px] bg-zinc-900/50 border border-white/5"
          style={{
            gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
            width: 'min(76vw, 360px)',
            height: 'min(76vw, 360px)',
          }}
        >
          {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, i) => {
            const x = i % GRID_SIZE;
            const y = Math.floor(i / GRID_SIZE);
            const isSnake = snake.some((s) => s.x === x && s.y === y);
            const isHead = snake[0].x === x && snake[0].y === y;
            const isFood = food.x === x && food.y === y;

            return (
              <div
                key={i}
                className={`w-full h-full rounded-[2px] transition-colors duration-75 ${
                  isHead
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                    : isSnake
                      ? 'bg-emerald-500/80'
                      : isFood
                        ? 'bg-orange-500 animate-pulse shadow-[0_0_10px_rgba(249,115,22,0.85)]'
                        : 'bg-transparent'
                }`}
              />
            );
          })}
        </div>

        {/* Overlays */}
        {(isPaused || gameOver) && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center rounded-xl p-4">
            <div className="text-center">
              {gameOver ? (
                <>
                  <div className="text-red-500 font-bold text-xl mb-1 tracking-widest">GAME OVER</div>
                  {isNewRecord && (
                    <div className="inline-block text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full mb-2">
                      NEW HIGH SCORE!
                    </div>
                  )}
                  <div className="text-zinc-300 text-sm mb-5">
                    Score: <span className="font-bold text-white">{score}</span> • Best: <span className="text-amber-400">{highScore}</span>
                  </div>
                  <button
                    onClick={resetGame}
                    className="flex items-center gap-2 mx-auto bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded-lg transition-colors text-xs font-semibold"
                  >
                    <RotateCcw size={14} /> Restart Game
                  </button>
                </>
              ) : (
                <>
                  <div className="text-emerald-400 font-bold text-xl mb-2 tracking-widest">
                    {score > 0 ? 'PAUSED' : 'READY'}
                  </div>
                  <p className="text-[11px] text-zinc-400 mb-5">Use Arrow Keys or WASD</p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      onClick={() => setIsPaused(false)}
                      className="flex items-center gap-2 bg-[#0058d0] hover:bg-[#0069f6] text-white px-5 py-2 rounded-lg transition-colors text-xs font-semibold"
                    >
                      <Play size={14} /> {score > 0 ? 'Resume' : 'Start'}
                    </button>
                    {score > 0 && (
                      <button
                        onClick={resetGame}
                        className="flex items-center gap-1.5 bg-zinc-800 hover:bg-zinc-700 text-white px-3.5 py-2 rounded-lg transition-colors text-xs"
                      >
                        <RotateCcw size={13} /> Reset
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Touch / Click D-Pad Controls */}
      <div className="mt-4 grid grid-cols-3 gap-1.5 w-32 sm:hidden">
        <div />
        <button onClick={() => queueDirection({ x: 0, y: -1 })} className="p-2 bg-zinc-800 rounded flex justify-center active:bg-zinc-700"><ArrowUp size={16} /></button>
        <div />
        <button onClick={() => queueDirection({ x: -1, y: 0 })} className="p-2 bg-zinc-800 rounded flex justify-center active:bg-zinc-700"><ArrowLeft size={16} /></button>
        <button onClick={() => queueDirection({ x: 0, y: 1 })} className="p-2 bg-zinc-800 rounded flex justify-center active:bg-zinc-700"><ArrowDown size={16} /></button>
        <button onClick={() => queueDirection({ x: 1, y: 0 })} className="p-2 bg-zinc-800 rounded flex justify-center active:bg-zinc-700"><ArrowRight size={16} /></button>
      </div>

      <div className="mt-4 text-[11px] text-zinc-500 hidden sm:flex gap-4">
        <span>[ ARROWS / WASD ] Move</span>
        <span>[ SPACE ] Pause / Restart</span>
        <span className="text-zinc-600">Dir: ({direction.x},{direction.y})</span>
      </div>
    </div>
  );
}
