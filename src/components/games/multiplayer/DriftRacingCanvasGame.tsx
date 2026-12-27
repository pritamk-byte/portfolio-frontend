'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Gauge, Flag, Trophy, ArrowLeft as SteerL, ArrowRight as SteerR } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordDriftRacingStat } from '@/lib/gameStats';

const W = 880;
const H = 560;
const TOTAL_LAPS = 3;

const WAYPOINTS: [number, number][] = [
  [440, 108],
  [735, 118],
  [768, 280],
  [725, 448],
  [440, 456],
  [145, 442],
  [112, 280],
  [152, 116],
];

const BOOST_PADS = [
  { x: 430, y: 102, w: 66, h: 30, angle: 0 },
  { x: 415, y: 446, w: 66, h: 30, angle: Math.PI },
  { x: 748, y: 265, w: 28, h: 64, angle: Math.PI / 2 },
];

interface Racer {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  lap: number;
  nextWp: number;
  progressScore: number;
  boostUntil: number;
  finishedRank: number | null;
}

interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

function isOnTrack(x: number, y: number): boolean {
  // Oval stadium distance check around track spine
  const outer = x >= 68 && x <= W - 68 && y >= 58 && y <= H - 58;
  const innerHole = x >= 225 && x <= W - 225 && y >= 188 && y <= H - 188;
  return outer && !innerHole;
}

function createInitialRacers(players: { id: string; name: string; color: string; isBot: boolean }[]): Racer[] {
  return players.map((p, idx) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    isBot: p.isBot,
    x: 345 - Math.floor(idx / 2) * 34,
    y: idx % 2 === 0 ? 92 : 126,
    vx: 0,
    vy: 0,
    angle: 0,
    lap: 1,
    nextWp: 1,
    progressScore: 0,
    boostUntil: 0,
    finishedRank: null,
  }));
}

export default function DriftRacingCanvasGame({
  room,
  playerId,
  isHost,
  pushInput,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const touchRef = useRef({ gas: false, brake: false, left: false, right: false, drift: false });
  const roomRef = useRef(room);
  roomRef.current = room;

  const simRef = useRef<{
    racers: Racer[];
    skids: SkidMark[];
    winnerName: string | null;
    finishCounter: number;
    startedAt: number;
    lapStartAt: Record<string, number>;
    bestLapMs: number | null;
    botStuck: Record<string, number>;
  }>({
    racers: createInitialRacers(room.players),
    skids: [],
    winnerName: null,
    finishCounter: 0,
    startedAt: performance.now(),
    lapStartAt: {},
    bestLapMs: null,
    botStuck: {},
  });

  const remoteInterpRef = useRef<Record<string, { x: number; y: number; angle: number }>>({});

  const [hud, setHud] = useState({
    speedKmh: 0,
    lap: 1,
    position: 1,
    totalRacers: room.players.length,
    winnerName: null as string | null,
    boosting: false,
  });

  const resetRace = () => {
    const fresh = {
      racers: createInitialRacers(roomRef.current.players),
      skids: [],
      winnerName: null,
      finishCounter: 0,
      startedAt: performance.now(),
      lapStartAt: {},
      bestLapMs: null,
      botStuck: {},
    };
    simRef.current = fresh;
    if (isHost) {
      updateRoom(
        (prev) => ({
          ...prev,
          state: { racers: fresh.racers, winnerName: null },
        }),
        true,
        true
      );
    }
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const kl = e.key.toLowerCase();
      keysRef.current[kl] = true;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(kl)) {
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastNetPush = 0;
    let lastHud = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;

      const k = keysRef.current;
      const t = touchRef.current;
      const gas = Boolean(k['w'] || k['arrowup'] || t.gas);
      const brake = Boolean(k['s'] || k['arrowdown'] || t.brake);
      const steerL = Boolean(k['a'] || k['arrowleft'] || t.left);
      const steerR = Boolean(k['d'] || k['arrowright'] || t.right);
      const drift = Boolean(k[' '] || t.drift);

      if (!isHost) {
        if (now - lastNetPush > 45) {
          lastNetPush = now;
          pushInput({ gas, brake, steerL, steerR, drift });
        }
        const rs = roomRef.current.state as { racers?: Racer[]; winnerName?: string | null } | null;
        if (rs?.racers) {
          sim.racers = rs.racers;
          sim.winnerName = rs.winnerName ?? null;
        }
      } else {
        const canMove = now > sim.startedAt + 1650;
        for (let rIdx = 0; rIdx < sim.racers.length; rIdx++) {
          const r = sim.racers[rIdx];
          if (r.finishedRank !== null || !canMove) continue;
          if (!sim.lapStartAt[r.id]) sim.lapStartAt[r.id] = now;

          let rGas = false;
          let rBrake = false;
          let rLeft = false;
          let rRight = false;
          let rDrift = false;
          let paceScale = 1;

          if (r.id === playerId) {
            rGas = gas;
            rBrake = brake;
            rLeft = steerL;
            rRight = steerR;
            rDrift = drift;
          } else if (r.isBot) {
            paceScale = 0.91 + (rIdx % 3) * 0.032;
            const laneOffset = ((rIdx % 3) - 1) * 16;
            const target = WAYPOINTS[r.nextWp];
            const tx = target[0] + laneOffset;
            const ty = target[1] + laneOffset;
            const desiredAngle = Math.atan2(ty - r.y, tx - r.x);
            let diff = desiredAngle - r.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;

            const curSpeed = Math.hypot(r.vx, r.vy);
            if (curSpeed < 34) {
              sim.botStuck[r.id] = (sim.botStuck[r.id] || 0) + dt;
            } else {
              sim.botStuck[r.id] = 0;
            }
            if ((sim.botStuck[r.id] || 0) > 0.45) {
              rBrake = true;
              if (diff >= 0) rLeft = true;
              else rRight = true;
            } else {
              rGas = true;
              if (diff > 0.08) rRight = true;
              else if (diff < -0.08) rLeft = true;
              rDrift = Math.abs(diff) > 0.8;
            }
          } else {
            const inp = roomRef.current.inputs?.[r.id]?.data as
              | { gas?: boolean; brake?: boolean; steerL?: boolean; steerR?: boolean; drift?: boolean }
              | undefined;
            if (inp) {
              rGas = Boolean(inp.gas);
              rBrake = Boolean(inp.brake);
              rLeft = Boolean(inp.steerL);
              rRight = Boolean(inp.steerR);
              rDrift = Boolean(inp.drift);
            }
          }

          const speed = Math.hypot(r.vx, r.vy);
          const steerRate = rDrift ? 3.65 : 2.9;
          const steerFactor = Math.min(1, Math.max(0.28, speed / 55));
          if (rLeft) r.angle -= steerRate * steerFactor * dt;
          if (rRight) r.angle += steerRate * steerFactor * dt;

          const forwardX = Math.cos(r.angle);
          const forwardY = Math.sin(r.angle);
          const rightX = -forwardY;
          const rightY = forwardX;

          const boostActive = now < r.boostUntil;
          const accel = (boostActive ? 670 : 470) * paceScale;
          if (rGas) {
            r.vx += forwardX * accel * dt;
            r.vy += forwardY * accel * dt;
          }
          if (rBrake) {
            r.vx -= forwardX * 300 * dt;
            r.vy -= forwardY * 300 * dt;
          }

          const forwardSpeed = r.vx * forwardX + r.vy * forwardY;
          const lateralSpeed = r.vx * rightX + r.vy * rightY;
          const lateralGrip = rDrift ? 0.91 : 0.78;
          const newLat = lateralSpeed * Math.pow(lateralGrip, dt * 60);

          const onRoad = isOnTrack(r.x, r.y);
          const roadFriction = onRoad ? 0.986 : 0.925;
          const topSpeed = (boostActive ? 445 : 310) * paceScale;
          const clampedForward = Math.max(-150, Math.min(topSpeed, forwardSpeed * Math.pow(roadFriction, dt * 60)));

          r.vx = forwardX * clampedForward + rightX * newLat;
          r.vy = forwardY * clampedForward + rightY * newLat;

          const prevX = r.x;
          const prevY = r.y;
          r.x += r.vx * dt;
          r.y += r.vy * dt;

          // Tire skidmarks while drifting or cornering hard
          if ((rDrift || Math.abs(lateralSpeed) > 48) && speed > 90 && onRoad) {
            sim.skids.push({ x1: prevX, y1: prevY, x2: r.x, y2: r.y, alpha: 0.45 });
            if (sim.skids.length > 260) sim.skids.shift();
          }

          // Outer & Inner wall bounce
          if (r.x < 24 || r.x > W - 24) {
            r.x = Math.max(24, Math.min(W - 24, r.x));
            r.vx *= -0.45;
          }
          if (r.y < 24 || r.y > H - 24) {
            r.y = Math.max(24, Math.min(H - 24, r.y));
            r.vy *= -0.45;
          }
          if (r.x > 228 && r.x < W - 228 && r.y > 192 && r.y < H - 192) {
            const dxLeft = Math.abs(r.x - 228);
            const dxRight = Math.abs(W - 228 - r.x);
            const dyTop = Math.abs(r.y - 192);
            const dyBot = Math.abs(H - 192 - r.y);
            const m = Math.min(dxLeft, dxRight, dyTop, dyBot);
            if (m === dxLeft) { r.x = 226; r.vx = -Math.abs(r.vx) * 0.45; }
            else if (m === dxRight) { r.x = W - 226; r.vx = Math.abs(r.vx) * 0.45; }
            else if (m === dyTop) { r.y = 190; r.vy = -Math.abs(r.vy) * 0.45; }
            else { r.y = H - 190; r.vy = Math.abs(r.vy) * 0.45; }
          }

          // Boost pads
          for (const pad of BOOST_PADS) {
            if (r.x >= pad.x && r.x <= pad.x + pad.w && r.y >= pad.y && r.y <= pad.y + pad.h) {
              if (r.id === playerId && now >= r.boostUntil) playSfx('boost');
              r.boostUntil = now + 950;
            }
          }

          // Waypoint & Lap Tracking (finish line is at WAYPOINTS[0])
          const wp = WAYPOINTS[r.nextWp];
          if (Math.hypot(r.x - wp[0], r.y - wp[1]) < 95) {
            const passedFinish = r.nextWp === 0;
            r.nextWp = (r.nextWp + 1) % WAYPOINTS.length;
            if (passedFinish) {
              const lapElapsed = Math.round(now - (sim.lapStartAt[r.id] || sim.startedAt + 1650));
              sim.lapStartAt[r.id] = now;
              if (r.id === playerId && lapElapsed > 1200) {
                sim.bestLapMs = sim.bestLapMs === null ? lapElapsed : Math.min(sim.bestLapMs, lapElapsed);
              }
              if (r.lap >= TOTAL_LAPS) {
                sim.finishCounter += 1;
                r.finishedRank = sim.finishCounter;
                if (!sim.winnerName) {
                  sim.winnerName = r.name;
                  const iWon = r.id === playerId;
                  playSfx(iWon ? 'win' : 'lose');
                  recordDriftRacingStat(iWon, sim.bestLapMs);
                }
              } else {
                r.lap += 1;
                if (r.id === playerId) playSfx('lineClear');
              }
            }
          }
          const wpRemaining = r.nextWp === 0 ? 1 : WAYPOINTS.length - r.nextWp + 1;
          const distNext = Math.hypot(r.x - WAYPOINTS[r.nextWp][0], r.y - WAYPOINTS[r.nextWp][1]);
          r.progressScore = r.lap * 10000 + (WAYPOINTS.length - wpRemaining) * 1000 - distNext;
        }

        if (now - lastNetPush > 95) {
          lastNetPush = now;
          updateRoom(
            (prev) => ({
              ...prev,
              state: { racers: sim.racers, winnerName: sim.winnerName },
            }),
            true
          );
        }
      }

      // Fade skidmarks gradually
      sim.skids = sim.skids
        .map((s) => ({ ...s, alpha: s.alpha - dt * 0.08 }))
        .filter((s) => s.alpha > 0.02);

      // Draw Track & Cars (HiDPI)
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const tw = Math.round(W * dpr);
        const th = Math.round(H * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Grass outer background
        ctx.fillStyle = '#0d261a';
        ctx.fillRect(0, 0, W, H);

        // Asphalt Outer Stadium
        ctx.fillStyle = '#242730';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(62, 52, W - 124, H - 104, 70);
        ctx.fill();
        ctx.stroke();

        // Inner Island
        ctx.fillStyle = '#113322';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(225, 188, W - 450, H - 376, 40);
        ctx.fill();
        ctx.stroke();

        // Start / Finish Checkered Line
        for (let r = 0; r < 14; r++) {
          for (let c = 0; c < 2; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111111';
            ctx.fillRect(365 + c * 9, 54 + r * 9.5, 9, 9.5);
          }
        }

        // Boost Pads
        for (const pad of BOOST_PADS) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(pad.x, pad.y, pad.w, pad.h, 6);
          ctx.fill();
          ctx.stroke();
        }

        // Skid marks
        for (const s of sim.skids) {
          ctx.strokeStyle = `rgba(10, 10, 12, ${s.alpha})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
        }

        // Cars
        for (const r of sim.racers) {
          let rx = r.x;
          let ry = r.y;
          let rAng = r.angle;
          if (!isHost && r.id !== playerId) {
            const prev = remoteInterpRef.current[r.id] || { x: r.x, y: r.y, angle: r.angle };
            rx = prev.x + (r.x - prev.x) * 0.35;
            ry = prev.y + (r.y - prev.y) * 0.35;
            remoteInterpRef.current[r.id] = { x: rx, y: ry, angle: rAng };
          }

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(rAng);
          ctx.fillStyle = r.color;
          ctx.shadowColor = now < r.boostUntil ? '#38bdf8' : 'rgba(0,0,0,0.6)';
          ctx.shadowBlur = now < r.boostUntil ? 16 : 8;
          ctx.beginPath();
          ctx.roundRect(-15, -9, 30, 18, 5);
          ctx.fill();
          // Windshield
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(2, -6, 7, 12);
          // Headlights
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(13, -7, 3, 4);
          ctx.fillRect(13, 3, 3, 4);
          ctx.restore();

          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(r.name, rx, ry - 16);
        }

        const raceStartElapsed = now - sim.startedAt;
        if (raceStartElapsed < 1900 && !sim.winnerName) {
          const label = raceStartElapsed < 550 ? '3' : raceStartElapsed < 1100 ? '2' : raceStartElapsed < 1650 ? '1' : 'GO!';
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(0, 0, W, H);
          ctx.font = '900 48px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = label === 'GO!' ? '#34d399' : '#fbbf24';
          ctx.fillText(label, W / 2, H / 2);
          ctx.restore();
        }
      }

      if (now - lastHud > 90) {
        lastHud = now;
        const sorted = [...sim.racers].sort((a, b) => b.progressScore - a.progressScore);
        const me = sim.racers.find((r) => r.id === playerId);
        const pos = Math.max(1, sorted.findIndex((r) => r.id === playerId) + 1);
        if (me) {
          setHud({
            speedKmh: Math.round(Math.hypot(me.vx, me.vy) * 0.65),
            lap: me.lap,
            position: pos,
            totalRacers: sim.racers.length,
            winnerName: sim.winnerName,
            boosting: now < me.boostUntil,
          });
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [isHost, playerId, pushInput, updateRoom]);

  return (
    <div className="w-full h-full flex flex-col bg-[#080d0b] text-zinc-100 overflow-hidden select-none">
      <div className="px-3 py-2 bg-[#121a16] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15">
            <ArrowLeft size={14} />
          </button>
          <span className="font-bold text-cyan-400">Drift Racing</span>
        </div>

        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10">
            <Flag size={11} className="text-amber-400" /> Lap {hud.lap}/{TOTAL_LAPS}
          </span>
          <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10">
            <Trophy size={11} className="text-emerald-400" /> #{hud.position}/{hud.totalRacers}
          </span>
          <span className={`flex items-center gap-1 px-2 py-0.5 rounded font-mono ${hud.boosting ? 'bg-sky-500 text-white font-bold' : 'bg-white/10'}`}>
            <Gauge size={11} /> {hud.speedKmh} km/h
          </span>
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      <div className="relative flex-1 w-full flex items-center justify-center p-2 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-auto h-auto max-w-full max-h-full object-contain aspect-[880/560] rounded-xl border border-white/15 shadow-2xl"
        />

        {/* Mobile Touch Controls */}
        <div className="md:hidden absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none select-none touch-none">
          <div className="pointer-events-auto flex gap-2">
            <button
              type="button"
              onPointerDown={(e) => { e.preventDefault(); touchRef.current.left = true; }}
              onPointerUp={() => { touchRef.current.left = false; }}
              onPointerCancel={() => { touchRef.current.left = false; }}
              onPointerLeave={() => { touchRef.current.left = false; }}
              className="w-12 h-12 rounded-xl bg-white/15 active:bg-white/30 border border-white/25 flex items-center justify-center touch-none select-none"
            >
              <SteerL size={18} />
            </button>
            <button
              type="button"
              onPointerDown={(e) => { e.preventDefault(); touchRef.current.right = true; }}
              onPointerUp={() => { touchRef.current.right = false; }}
              onPointerCancel={() => { touchRef.current.right = false; }}
              onPointerLeave={() => { touchRef.current.right = false; }}
              className="w-12 h-12 rounded-xl bg-white/15 active:bg-white/30 border border-white/25 flex items-center justify-center touch-none select-none"
            >
              <SteerR size={18} />
            </button>
          </div>
          <div className="pointer-events-auto flex gap-2">
            <button
              type="button"
              onPointerDown={(e) => { e.preventDefault(); touchRef.current.drift = true; }}
              onPointerUp={() => { touchRef.current.drift = false; }}
              onPointerCancel={() => { touchRef.current.drift = false; }}
              onPointerLeave={() => { touchRef.current.drift = false; }}
              className="px-3.5 h-12 rounded-xl bg-amber-500/80 active:bg-amber-400 text-white text-xs font-bold touch-none select-none"
            >
              DRIFT
            </button>
            <button
              type="button"
              onPointerDown={(e) => { e.preventDefault(); touchRef.current.gas = true; }}
              onPointerUp={() => { touchRef.current.gas = false; }}
              onPointerCancel={() => { touchRef.current.gas = false; }}
              onPointerLeave={() => { touchRef.current.gas = false; }}
              className="px-4 h-12 rounded-xl bg-emerald-600/85 active:bg-emerald-500 text-white text-xs font-bold touch-none select-none"
            >
              GAS
            </button>
          </div>
        </div>

        {hud.winnerName && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <div className="text-xs uppercase tracking-widest text-amber-400 font-bold">Checkered Flag</div>
            <div className="text-2xl font-extrabold text-white">{hud.winnerName} Wins the Race!</div>
            {isHost ? (
              <button
                type="button"
                onClick={resetRace}
                className="px-5 py-2 rounded-full bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw size={14} /> Race Again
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
