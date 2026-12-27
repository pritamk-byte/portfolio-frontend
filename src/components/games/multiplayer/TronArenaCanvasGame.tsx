'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Zap, ArrowUp, ArrowDown, ArrowLeft as LeftIcon, ArrowRight as RightIcon } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordTronWin, recordGamePlayed } from '@/lib/gameStats';

const ARENA_W = 800;
const ARENA_H = 520;

interface Cycle {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  x: number;
  y: number;
  dir: 'U' | 'D' | 'L' | 'R';
  trail: [number, number][];
  boostEnergy: number;
  boosting: boolean;
  alive: boolean;
}

const OPPOSITE: Record<Cycle['dir'], Cycle['dir']> = { U: 'D', D: 'U', L: 'R', R: 'L' };
const DIR_VEC: Record<Cycle['dir'], [number, number]> = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };

function spawnCycles(players: { id: string; name: string; color: string; isBot: boolean }[]): Cycle[] {
  const presets: { x: number; y: number; dir: Cycle['dir'] }[] = [
    { x: 110, y: 260, dir: 'R' },
    { x: 690, y: 260, dir: 'L' },
    { x: 400, y: 95, dir: 'D' },
    { x: 400, y: 425, dir: 'U' },
    { x: 150, y: 120, dir: 'R' },
    { x: 650, y: 400, dir: 'L' },
  ];
  return players.map((p, idx) => {
    const start = presets[idx % presets.length];
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      isBot: p.isBot,
      x: start.x,
      y: start.y,
      dir: start.dir,
      trail: [[start.x, start.y]],
      boostEnergy: 100,
      boosting: false,
      alive: true,
    };
  });
}

function pointNearSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number, thresh = 5) {
  const minX = Math.min(x1, x2) - thresh;
  const maxX = Math.max(x1, x2) + thresh;
  const minY = Math.min(y1, y2) - thresh;
  const maxY = Math.max(y1, y2) + thresh;
  return px >= minX && px <= maxX && py >= minY && py <= maxY;
}

export default function TronArenaCanvasGame({
  room,
  playerId,
  isHost,
  pushInput,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const localDirRef = useRef<Cycle['dir']>('R');
  const turnQueueRef = useRef<Cycle['dir'][]>([]);
  const localBoostRef = useRef(false);
  const roomRef = useRef(room);
  roomRef.current = room;

  const simRef = useRef<{
    cycles: Cycle[];
    margin: number;
    winnerName: string | null;
    startedAt: number;
  }>({
    cycles: spawnCycles(room.players),
    margin: 10,
    winnerName: null,
    startedAt: performance.now(),
  });

  const [hud, setHud] = useState({
    aliveCount: room.players.length,
    boostEnergy: 100,
    margin: 10,
    winnerName: null as string | null,
  });

  const resetArena = () => {
    const cycles = spawnCycles(roomRef.current.players);
    const mine = cycles.find((c) => c.id === playerId);
    if (mine) localDirRef.current = mine.dir;
    turnQueueRef.current = [];
    simRef.current = { cycles, margin: 10, winnerName: null, startedAt: performance.now() };
    if (isHost) {
      updateRoom((prev) => ({ ...prev, state: { cycles, margin: 10, winnerName: null } }), true, true);
    }
  };

  const turn = (nextDir: Cycle['dir']) => {
    const queue = turnQueueRef.current;
    const referenceDir = queue.length > 0 ? queue[queue.length - 1] : localDirRef.current;
    if (referenceDir === nextDir || OPPOSITE[referenceDir] === nextDir) return;
    if (queue.length < 2) {
      queue.push(nextDir);
    }
    if (!isHost) pushInput({ dir: nextDir, boost: localBoostRef.current });
  };

  useEffect(() => {
    const mine = simRef.current.cycles.find((c) => c.id === playerId);
    if (mine) localDirRef.current = mine.dir;

    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') { e.preventDefault(); turn('U'); }
      else if (k === 's' || k === 'arrowdown') { e.preventDefault(); turn('D'); }
      else if (k === 'a' || k === 'arrowleft') { e.preventDefault(); turn('L'); }
      else if (k === 'd' || k === 'arrowright') { e.preventDefault(); turn('R'); }
      else if (k === 'shift' || e.code === 'Space') {
        e.preventDefault();
        if (!localBoostRef.current) playSfx('boost');
        localBoostRef.current = true;
        if (!isHost) pushInput({ dir: localDirRef.current, boost: true });
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'shift' || e.code === 'Space') {
        localBoostRef.current = false;
        if (!isHost) pushInput({ dir: localDirRef.current, boost: false });
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, playerId]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastNet = 0;
    let lastHud = 0;

    const hitsHazard = (nx: number, ny: number, cycle: Cycle, all: Cycle[], margin: number): boolean => {
      if (nx <= margin || nx >= ARENA_W - margin || ny <= margin || ny >= ARENA_H - margin) return true;
      for (const other of all) {
        const pts = other.trail;
        // Skip the very last 2 segments of own trail so corners do not self-collide
        const limit = other.id === cycle.id ? Math.max(0, pts.length - 3) : pts.length - 1;
        for (let i = 0; i < limit; i++) {
          if (pointNearSegment(nx, ny, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 5)) {
            return true;
          }
        }
      }
      return false;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;

      if (!isHost) {
        const rs = roomRef.current.state as { cycles?: Cycle[]; margin?: number; winnerName?: string | null } | null;
        if (rs?.cycles) {
          sim.cycles = rs.cycles;
          sim.margin = rs.margin ?? sim.margin;
          sim.winnerName = rs.winnerName ?? null;
        }
      } else {
        const activeIds = new Set(roomRef.current.players.map((p) => p.id));
        if (sim.cycles.length > roomRef.current.players.length) {
          sim.cycles = sim.cycles.filter((c) => activeIds.has(c.id));
        }
        if (!sim.winnerName && sim.cycles.length === 1 && roomRef.current.players.length === 1) {
          sim.winnerName = sim.cycles[0].name;
          if (sim.cycles[0].id === playerId) {
            playSfx('win');
            recordTronWin();
          }
        }
        const canMove = now > sim.startedAt + 1450;
        if (!sim.winnerName && canMove) {
          sim.margin = Math.min(130, sim.margin + dt * 2.2);

          for (const c of sim.cycles) {
            if (!c.alive) continue;
            let nextDir = c.dir;
            let wantsBoost = false;

            if (c.id === playerId) {
              // Drain one queued turn safely per frame validated against actual cycle direction
              if (turnQueueRef.current.length > 0) {
                const candidate = turnQueueRef.current.shift()!;
                if (OPPOSITE[c.dir] !== candidate) {
                  localDirRef.current = candidate;
                }
              }
              nextDir = OPPOSITE[c.dir] !== localDirRef.current ? localDirRef.current : c.dir;
              wantsBoost = localBoostRef.current;
            } else if (c.isBot) {
              const scoreDir = (dir: Cycle['dir']) => {
                const [dx, dy] = DIR_VEC[dir];
                let clear = 0;
                for (const d of [24, 52, 84, 118]) {
                  if (!hitsHazard(c.x + dx * d, c.y + dy * d, c, sim.cycles, sim.margin)) {
                    clear = d;
                  } else {
                    break;
                  }
                }
                return clear;
              };

              const fwdScore = scoreDir(c.dir);
              if (fwdScore < 52) {
                const candidates: Cycle['dir'][] = (['U', 'D', 'L', 'R'] as const).filter(
                  (d) => OPPOSITE[c.dir] !== d && d !== c.dir
                );
                const scored = candidates
                  .map((d) => ({ d, score: scoreDir(d) + Math.random() * 6 }))
                  .sort((a, b) => b.score - a.score);
                if (scored[0] && scored[0].score > fwdScore) {
                  nextDir = scored[0].d;
                }
              } else {
                wantsBoost = fwdScore >= 118 && c.boostEnergy > 65 && Math.random() < 0.08;
              }
            } else {
              const inp = roomRef.current.inputs?.[c.id]?.data as { dir?: Cycle['dir']; boost?: boolean } | undefined;
              if (inp?.dir && OPPOSITE[c.dir] !== inp.dir) nextDir = inp.dir;
              wantsBoost = Boolean(inp?.boost);
            }

            if (nextDir !== c.dir) {
              c.trail.push([c.x, c.y]);
              c.dir = nextDir;
            }

            c.boosting = wantsBoost && c.boostEnergy > 4;
            if (c.boosting) c.boostEnergy = Math.max(0, c.boostEnergy - dt * 42);
            else c.boostEnergy = Math.min(100, c.boostEnergy + dt * 14);

            const spd = c.boosting ? 265 : 165;
            const [vx, vy] = DIR_VEC[c.dir];
            const nx = c.x + vx * spd * dt;
            const ny = c.y + vy * spd * dt;

            if (hitsHazard(nx, ny, c, sim.cycles, sim.margin)) {
              c.alive = false;
              c.trail.push([c.x, c.y]);
            } else {
              c.x = nx;
              c.y = ny;
              const lastPt = c.trail[c.trail.length - 1];
              if (!lastPt || Math.hypot(nx - lastPt[0], ny - lastPt[1]) > 10) {
                c.trail.push([nx, ny]);
              }
            }
          }

          const alive = sim.cycles.filter((c) => c.alive);
          if (alive.length <= 1 && sim.cycles.length > 1) {
            sim.winnerName = alive[0]?.name || 'Draw (Mutual Crash)';
            const won = alive[0]?.id === playerId;
            playSfx(won ? 'win' : 'lose');
            if (won) recordTronWin();
            else recordGamePlayed();
          }

          if (now - lastNet > 95) {
            lastNet = now;
            updateRoom(
              (prev) => ({
                ...prev,
                state: { cycles: sim.cycles, margin: sim.margin, winnerName: sim.winnerName },
              }),
              true
            );
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const tw = Math.round(ARENA_W * dpr);
        const th = Math.round(ARENA_H * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        ctx.fillStyle = '#05070e';
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        // Neon grid
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= ARENA_W; gx += 40) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, ARENA_H);
          ctx.stroke();
        }
        for (let gy = 0; gy <= ARENA_H; gy += 40) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(ARENA_W, gy);
          ctx.stroke();
        }

        // Shrinking neon arena walls
        ctx.save();
        ctx.strokeStyle = '#f43f5e';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3;
        ctx.strokeRect(sim.margin, sim.margin, ARENA_W - sim.margin * 2, ARENA_H - sim.margin * 2);
        ctx.restore();

        // Trails & Heads
        for (const c of sim.cycles) {
          ctx.save();
          ctx.strokeStyle = c.color;
          ctx.shadowColor = c.color;
          ctx.shadowBlur = 14;
          ctx.lineWidth = 5;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          c.trail.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt[0], pt[1]);
            else ctx.lineTo(pt[0], pt[1]);
          });
          ctx.lineTo(c.x, c.y);
          ctx.stroke();
          ctx.restore();

          if (c.alive) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(c.x, c.y, 5.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(c.name, c.x, c.y - 11);
        }

        const startAge = now - sim.startedAt;
        if (startAge < 1650 && !sim.winnerName) {
          const label = startAge < 480 ? '3' : startAge < 960 ? '2' : startAge < 1450 ? '1' : 'GRID!';
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(0, 0, ARENA_W, ARENA_H);
          ctx.font = '900 44px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = label === 'GRID!' ? '#22d3ee' : '#f472b6';
          ctx.fillText(label, ARENA_W / 2, ARENA_H / 2);
          ctx.restore();
        }
      }

      if (now - lastHud > 90) {
        lastHud = now;
        const me = sim.cycles.find((c) => c.id === playerId);
        setHud({
          aliveCount: sim.cycles.filter((c) => c.alive).length,
          boostEnergy: Math.round(me?.boostEnergy ?? 0),
          margin: Math.round(sim.margin),
          winnerName: sim.winnerName,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isHost, playerId, pushInput, updateRoom]);

  return (
    <div className="w-full h-full flex flex-col bg-[#05070e] text-zinc-100 overflow-hidden select-none">
      <div className="px-3 py-2 bg-[#0d1220] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15">
            <ArrowLeft size={14} />
          </button>
          <span className="font-bold text-indigo-400">Neon Light-Cycle</span>
          <span className="text-[11px] text-zinc-400">Alive: {hud.aliveCount}</span>
        </div>

        <div className="flex items-center gap-3 text-[11px]">
          <div className="flex items-center gap-1.5">
            <Zap size={12} className="text-cyan-400" />
            <span>Boost</span>
            <div className="w-16 h-2 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-cyan-400 transition-all" style={{ width: `${hud.boostEnergy}%` }} />
            </div>
          </div>
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      <div className="relative flex-1 w-full flex items-center justify-center p-2 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={ARENA_W}
          height={ARENA_H}
          className="w-auto h-auto max-w-full max-h-full object-contain aspect-[800/520] rounded-xl border border-indigo-500/30 shadow-2xl"
        />

        {/* Mobile D-Pad + Boost */}
        <div className="md:hidden absolute bottom-3 left-3 right-3 flex items-end justify-between pointer-events-none select-none touch-none">
          <div className="pointer-events-auto grid grid-cols-3 gap-1 w-28">
            <div />
            <button type="button" onPointerDown={(e) => { e.preventDefault(); turn('U'); }} className="p-2.5 rounded-lg bg-white/15 active:bg-white/30 flex justify-center touch-none"><ArrowUp size={15} /></button>
            <div />
            <button type="button" onPointerDown={(e) => { e.preventDefault(); turn('L'); }} className="p-2.5 rounded-lg bg-white/15 active:bg-white/30 flex justify-center touch-none"><LeftIcon size={15} /></button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); turn('D'); }} className="p-2.5 rounded-lg bg-white/15 active:bg-white/30 flex justify-center touch-none"><ArrowDown size={15} /></button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); turn('R'); }} className="p-2.5 rounded-lg bg-white/15 active:bg-white/30 flex justify-center touch-none"><RightIcon size={15} /></button>
          </div>
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); localBoostRef.current = true; }}
            onPointerUp={() => { localBoostRef.current = false; }}
            onPointerCancel={() => { localBoostRef.current = false; }}
            onPointerLeave={() => { localBoostRef.current = false; }}
            className="pointer-events-auto px-4 py-3 rounded-xl bg-cyan-500/80 active:bg-cyan-400 text-white text-xs font-bold touch-none select-none"
          >
            BOOST
          </button>
        </div>

        {hud.winnerName && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <div className="text-xs uppercase tracking-widest text-cyan-400 font-bold">Grid Winner</div>
            <div className="text-2xl font-extrabold text-white">{hud.winnerName} Wins!</div>
            {isHost ? (
              <button
                type="button"
                onClick={resetArena}
                className="px-5 py-2 rounded-full bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw size={14} /> Rematch
              </button>
            ) : (
              <span className="text-xs text-zinc-400">Waiting for host to start rematch...</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
