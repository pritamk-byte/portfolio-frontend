'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, RotateCcw, Gauge, Flag, Trophy,
  ArrowLeft as SteerL, ArrowRight as SteerR, Pause, Play
} from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordDriftRacingStat } from '@/lib/gameStats';

const WORLD_W = 920;
const WORLD_H = 2160;
const VIEW_W = 860;
const VIEW_H = 540;
const ROAD_HALF_W = 74;
const TOTAL_LAPS = 3;
const ZOOM_KEY = 'pritam_os_racing_zoom';
const ZOOM_SCALE: Record<1 | 2 | 3, number> = { 1: 0.72, 2: 0.98, 3: 1.35 };

// Smooth vertical winding closed circuit (Start climbs North up left-center S-curves, returns South down right sweep)
const CONTROL_PTS: [number, number][] = [
  [250, 1840], // 0: Start/Finish straight heading North
  [250, 1520],
  [185, 1220], // Gentle chicane left
  [310, 920],  // Chicane right
  [215, 600],  // Curve left
  [255, 300],
  [460, 165],  // Top North hairpin
  [675, 290],
  [715, 640],  // Fast right sweeper
  [605, 1020], // Mid kink
  [720, 1400],
  [675, 1780],
  [465, 1985], // South sweeping hairpin back to start
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

interface TrackSample {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

const TRACK_SAMPLES: TrackSample[] = (() => {
  const n = CONTROL_PTS.length;
  const raw: { x: number; y: number }[] = [];
  const subs = 14;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_PTS[(i - 1 + n) % n];
    const p1 = CONTROL_PTS[i];
    const p2 = CONTROL_PTS[(i + 1) % n];
    const p3 = CONTROL_PTS[(i + 2) % n];
    for (let s = 0; s < subs; s++) {
      const t = s / subs;
      raw.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }
  return raw.map((pt, idx) => {
    const next = raw[(idx + 1) % raw.length];
    const prev = raw[(idx - 1 + raw.length) % raw.length];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: pt.x, y: pt.y, tx: dx / len, ty: dy / len };
  });
})();

const BOOST_INDICES = [18, 54, 96, 138];
const BOOST_PADS = BOOST_INDICES.map((idx) => TRACK_SAMPLES[idx % TRACK_SAMPLES.length]);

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
  lastSampleIdx: number;
  furthestGate: number;
  progressScore: number;
  finishedRank: number | null;
  boostUntil: number;
}

interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

function findNearestSample(x: number, y: number): { idx: number; dist: number } {
  let bestIdx = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < TRACK_SAMPLES.length; i++) {
    const s = TRACK_SAMPLES[i];
    const dx = x - s.x;
    const dy = y - s.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }
  return { idx: bestIdx, dist: Math.sqrt(bestDistSq) };
}

function buildTrackCache(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = WORLD_W;
  off.height = WORLD_H;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  // Clean sage/forest turf
  ctx.fillStyle = '#143322';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle turf stripes
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for (let y = 0; y < WORLD_H; y += 90) {
    ctx.fillRect(0, y, WORLD_W, 45);
  }

  const traceCenterline = () => {
    ctx.beginPath();
    TRACK_SAMPLES.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Outer barrier curb
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = ROAD_HALF_W * 2 + 18;
  traceCenterline();
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.setLineDash([26, 26]);
  ctx.lineWidth = ROAD_HALF_W * 2 + 14;
  traceCenterline();
  ctx.stroke();
  ctx.setLineDash([]);

  // Tarmac surface
  ctx.strokeStyle = '#262b36';
  ctx.lineWidth = ROAD_HALF_W * 2;
  traceCenterline();
  ctx.stroke();

  // Center lane dashes
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.setLineDash([22, 26]);
  ctx.lineWidth = 3;
  traceCenterline();
  ctx.stroke();
  ctx.setLineDash([]);

  // Start / Finish checkered bar at sample 0
  const start = TRACK_SAMPLES[0];
  const nx = -start.ty;
  const ny = start.tx;
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(Math.atan2(ny, nx));
  for (let row = 0; row < 2; row++) {
    for (let col = -8; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(col * 9, row * 9 - 9, 9, 9);
    }
  }
  ctx.restore();

  // Boost strips
  for (const bp of BOOST_PADS) {
    ctx.save();
    ctx.translate(bp.x, bp.y);
    ctx.rotate(Math.atan2(bp.ty, bp.tx));
    ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-24, -22, 48, 44, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('>>', 0, 0);
    ctx.restore();
  }

  return off;
}

function createInitialRacers(players: { id: string; name: string; color: string; isBot: boolean }[]): Racer[] {
  const start = TRACK_SAMPLES[0];
  const nx = -start.ty;
  const ny = start.tx;
  return players.map((p, idx) => {
    const row = Math.floor(idx / 2);
    const colOffset = idx % 2 === 0 ? -24 : 24;
    const backDist = 36 + row * 40;
    const sx = start.x - start.tx * backDist + nx * colOffset;
    const sy = start.y - start.ty * backDist + ny * colOffset;
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      isBot: p.isBot,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      angle: Math.atan2(start.ty, start.tx),
      lap: 1,
      lastSampleIdx: TRACK_SAMPLES.length - 3,
      furthestGate: 0,
      progressScore: 0,
      finishedRank: null,
      boostUntil: 0,
    };
  });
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
  const trackCacheRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const touchRef = useRef({ gas: false, brake: false, left: false, right: false, drift: false });
  const roomRef = useRef(room);
  roomRef.current = room;

  const [zoom, setZoom] = useState<1 | 2 | 3>(() => {
    if (typeof window === 'undefined') return 2;
    const saved = Number(localStorage.getItem(ZOOM_KEY) || '2');
    return saved === 1 || saved === 3 ? saved : 2;
  });
  const zoomRef = useRef<1 | 2 | 3>(zoom);
  zoomRef.current = zoom;

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const camRef = useRef({ x: 250, y: 1840 });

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

  const changeZoom = (next: 1 | 2 | 3) => {
    playSfx('click');
    setZoom(next);
    try {
      localStorage.setItem(ZOOM_KEY, String(next));
    } catch {
      /* ignore */
    }
  };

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
    trackCacheRef.current = buildTrackCache();
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const kl = e.key.toLowerCase();
      if (kl === 'p') {
        setPaused((p) => !p);
        return;
      }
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
    const totalSamples = TRACK_SAMPLES.length;

    const frame = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;

      // Sync room departures immediately so disconnected cars vanish from standings & minimap
      const activeIds = new Set(roomRef.current.players.map((p) => p.id));
      if (sim.racers.length > roomRef.current.players.length) {
        sim.racers = sim.racers.filter((r) => activeIds.has(r.id));
      }

      const k = keysRef.current;
      const t = touchRef.current;
      const gas = Boolean(k['w'] || k['arrowup'] || t.gas);
      const brake = Boolean(k['s'] || k['arrowdown'] || t.brake);
      const steerL = Boolean(k['a'] || k['arrowleft'] || t.left);
      const steerR = Boolean(k['d'] || k['arrowright'] || t.right);
      const drift = Boolean(k[' '] || t.drift);

      if (!isHost) {
        if (now - lastNetPush > 45 && !pausedRef.current) {
          lastNetPush = now;
          pushInput({ gas, brake, steerL, steerR, drift });
        }
        const rs = roomRef.current.state as { racers?: Racer[]; winnerName?: string | null } | null;
        if (rs?.racers) {
          sim.racers = rs.racers;
          sim.winnerName = rs.winnerName ?? null;
        }
      } else if (!pausedRef.current) {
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
            paceScale = 0.89 + (rIdx % 3) * 0.032;
            const lookSample = TRACK_SAMPLES[(r.lastSampleIdx + 6) % totalSamples];
            const laneShift = ((rIdx % 3) - 1) * 18;
            const tx = lookSample.x + -lookSample.ty * laneShift;
            const ty = lookSample.y + lookSample.tx * laneShift;
            const desiredAngle = Math.atan2(ty - r.y, tx - r.x);
            let diff = desiredAngle - r.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;

            const curSpd = Math.hypot(r.vx, r.vy);
            if (curSpd < 28) sim.botStuck[r.id] = (sim.botStuck[r.id] || 0) + dt;
            else sim.botStuck[r.id] = 0;

            if ((sim.botStuck[r.id] || 0) > 0.45) {
              rBrake = true;
              if (diff >= 0) rLeft = true;
              else rRight = true;
            } else {
              rGas = true;
              if (diff > 0.07) rRight = true;
              else if (diff < -0.07) rLeft = true;
              rDrift = Math.abs(diff) > 0.72;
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

          // Speed-sensitive controllable steering & drift damping (prevents over-rotation)
          const speed = Math.hypot(r.vx, r.vy);
          const steerRate = rDrift ? 3.05 : 2.45;
          const steerFactor = Math.min(1, Math.max(0.24, speed / 55));
          if (rLeft) r.angle -= steerRate * steerFactor * dt;
          if (rRight) r.angle += steerRate * steerFactor * dt;

          const forwardX = Math.cos(r.angle);
          const forwardY = Math.sin(r.angle);
          const rightX = -forwardY;
          const rightY = forwardX;

          const boostActive = now < r.boostUntil;
          const accel = (boostActive ? 470 : 340) * paceScale;
          if (rGas) {
            r.vx += forwardX * accel * dt;
            r.vy += forwardY * accel * dt;
          }
          if (rBrake) {
            r.vx -= forwardX * 230 * dt;
            r.vy -= forwardY * 230 * dt;
          }

          const nearest = findNearestSample(r.x, r.y);
          const onRoad = nearest.dist <= ROAD_HALF_W;
          const onShoulder = nearest.dist <= ROAD_HALF_W + 18;

          const forwardSpeed = r.vx * forwardX + r.vy * forwardY;
          const lateralSpeed = r.vx * rightX + r.vy * rightY;
          const lateralGrip = rDrift ? 0.88 : 0.74;
          const newLat = lateralSpeed * Math.pow(lateralGrip, dt * 60);

          const roadFriction = onRoad ? 0.988 : onShoulder ? 0.955 : 0.92;
          const topSpeed = (boostActive ? 325 : 242) * paceScale;
          const clampedForward = Math.max(-110, Math.min(topSpeed, forwardSpeed * Math.pow(roadFriction, dt * 60)));

          r.vx = forwardX * clampedForward + rightX * newLat;
          r.vy = forwardY * clampedForward + rightY * newLat;

          const prevX = r.x;
          const prevY = r.y;
          r.x += r.vx * dt;
          r.y += r.vy * dt;

          // Tire skidmarks while drifting cleanly on road
          if ((rDrift || Math.abs(lateralSpeed) > 42) && speed > 75 && onShoulder) {
            sim.skids.push({ x1: prevX, y1: prevY, x2: r.x, y2: r.y, alpha: 0.45 });
            if (sim.skids.length > 220) sim.skids.shift();
          }

          // Smooth barrier pushback along track normal so cars slide instead of snagging
          const afterNearest = findNearestSample(r.x, r.y);
          const centerSample = TRACK_SAMPLES[afterNearest.idx];
          if (afterNearest.dist > ROAD_HALF_W + 8) {
            const dx = r.x - centerSample.x;
            const dy = r.y - centerSample.y;
            const maxR = ROAD_HALF_W + 8;
            r.x = centerSample.x + (dx / afterNearest.dist) * maxR;
            r.y = centerSample.y + (dy / afterNearest.dist) * maxR;
            r.vx *= 0.82;
            r.vy *= 0.82;
          }

          // Boost strips
          for (const bp of BOOST_PADS) {
            if (Math.hypot(r.x - bp.x, r.y - bp.y) < 34) {
              if (r.id === playerId && now >= r.boostUntil) playSfx('boost');
              r.boostUntil = now + 900;
            }
          }

          // Checkpoint gate progress & Lap completion across Sample 0
          const curIdx = afterNearest.idx;
          const gate = Math.floor((curIdx / totalSamples) * 4);
          if (gate === r.furthestGate + 1) {
            r.furthestGate = gate;
          }

          const wrappedFinish = r.lastSampleIdx > totalSamples * 0.78 && curIdx < totalSamples * 0.22;
          if (wrappedFinish && r.furthestGate >= 2) {
            r.furthestGate = 0;
            const lapElapsed = Math.round(now - (sim.lapStartAt[r.id] || sim.startedAt + 1650));
            sim.lapStartAt[r.id] = now;
            if (r.id === playerId && lapElapsed > 1500) {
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
          r.lastSampleIdx = curIdx;
          r.progressScore = r.lap * 10000 + curIdx;
        }

        // Single connected racer left -> award finish cleanly
        if (!sim.winnerName && sim.racers.length === 1 && roomRef.current.players.length === 1) {
          sim.winnerName = sim.racers[0].name;
          if (sim.racers[0].id === playerId) {
            playSfx('win');
            recordDriftRacingStat(true, sim.bestLapMs);
          }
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

      // Smooth player-centered camera follow
      const myCar = sim.racers.find((r) => r.id === playerId) || sim.racers[0];
      if (myCar) {
        const targetCamX = myCar.x + Math.cos(myCar.angle) * 32;
        const targetCamY = myCar.y + Math.sin(myCar.angle) * 32;
        camRef.current.x += (targetCamX - camRef.current.x) * Math.min(1, dt * 10);
        camRef.current.y += (targetCamY - camRef.current.y) * Math.min(1, dt * 10);
      }

      // Fade skidmarks in place
      for (let i = sim.skids.length - 1; i >= 0; i--) {
        sim.skids[i].alpha -= dt * 0.09;
        if (sim.skids[i].alpha <= 0.02) sim.skids.splice(i, 1);
      }

      // Draw vertical winding course through player-centered camera
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const tw = Math.round(VIEW_W * dpr);
        const th = Math.round(VIEW_H * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        const scale = ZOOM_SCALE[zoomRef.current];

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#0f281a';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);

        ctx.save();
        ctx.translate(VIEW_W / 2, VIEW_H / 2);
        ctx.scale(scale, scale);
        ctx.translate(-camRef.current.x, -camRef.current.y);

        if (trackCacheRef.current) {
          ctx.drawImage(trackCacheRef.current, 0, 0);
        }

        // Skid marks
        ctx.lineWidth = 4;
        for (const s of sim.skids) {
          ctx.strokeStyle = `rgba(12, 12, 15, ${s.alpha})`;
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
        }

        // Cars
        for (const r of sim.racers) {
          let rx = r.x;
          let ry = r.y;
          if (!isHost && r.id !== playerId) {
            const prev = remoteInterpRef.current[r.id] || { x: r.x, y: r.y, angle: r.angle };
            rx = prev.x + (r.x - prev.x) * 0.35;
            ry = prev.y + (r.y - prev.y) * 0.35;
            remoteInterpRef.current[r.id] = { x: rx, y: ry, angle: r.angle };
          }

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(r.angle);
          ctx.fillStyle = r.color;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-16, -9, 32, 18, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(2, -6, 7, 12);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(13, -7, 3, 4);
          ctx.fillRect(13, 3, 3, 4);
          ctx.restore();

          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(r.name, rx, ry - 18);
        }

        ctx.restore();

        // Compact Corner Minimap (Vertical track + checkpoints + live dots)
        const mmW = 68;
        const mmH = 148;
        const mmX = VIEW_W - mmW - 10;
        const mmY = 10;
        ctx.fillStyle = 'rgba(8, 13, 18, 0.72)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(mmX, mmY, mmW, mmH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        TRACK_SAMPLES.forEach((pt, idx) => {
          const mx = mmX + (pt.x / WORLD_W) * mmW;
          const my = mmY + (pt.y / WORLD_H) * mmH;
          if (idx === 0) ctx.moveTo(mx, my);
          else ctx.lineTo(mx, my);
        });
        ctx.closePath();
        ctx.stroke();

        // Start marker on minimap
        const stPt = TRACK_SAMPLES[0];
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mmX + (stPt.x / WORLD_W) * mmW - 3, mmY + (stPt.y / WORLD_H) * mmH - 1.5, 6, 3);

        // Racer dots on minimap
        for (const r of sim.racers) {
          ctx.fillStyle = r.id === playerId ? '#ffffff' : r.color;
          ctx.beginPath();
          ctx.arc(mmX + (r.x / WORLD_W) * mmW, mmY + (r.y / WORLD_H) * mmH, r.id === playerId ? 3.2 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        }

        const raceStartElapsed = now - sim.startedAt;
        if (raceStartElapsed < 1900 && !sim.winnerName) {
          const label = raceStartElapsed < 550 ? '3' : raceStartElapsed < 1100 ? '2' : raceStartElapsed < 1650 ? '1' : 'GO!';
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);
          ctx.font = '900 46px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = label === 'GO!' ? '#34d399' : '#fbbf24';
          ctx.fillText(label, VIEW_W / 2, VIEW_H / 2);
        }
      }

      if (now - lastHud > 100) {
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
      {/* Uncluttered Top Bar */}
      <div className="px-3 py-2 bg-[#101714] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
            <ArrowLeft size={14} />
          </button>
          <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-[11px]">
            <Trophy size={11} className="text-emerald-400" /> #{hud.position}/{hud.totalRacers}
          </span>
          <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-[11px]">
            <Flag size={11} className="text-amber-400" /> {hud.lap}/{TOTAL_LAPS}
          </span>
          <span className={`flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[11px] ${hud.boosting ? 'bg-sky-500 text-white font-bold' : 'bg-white/10'}`}>
            <Gauge size={11} /> {hud.speedKmh} km/h
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <div className="flex items-center bg-white/5 border border-white/10 rounded-lg p-0.5">
            {([1, 2, 3] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => changeZoom(z)}
                className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                  zoom === z ? 'bg-sky-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {z}x
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            title="Pause (P)"
          >
            {paused ? <Play size={13} /> : <Pause size={13} />}
          </button>
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      {/* Viewport */}
      <div className="relative flex-1 w-full flex items-center justify-center p-1.5 sm:p-2 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-auto h-auto max-w-full max-h-full object-contain aspect-[860/540] rounded-xl border border-white/15 shadow-2xl"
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

        {/* Pause / Winner Overlay */}
        {(paused || hud.winnerName) && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <div className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              {hud.winnerName ? 'Checkered Flag' : 'Paused'}
            </div>
            <div className="text-2xl font-extrabold text-white">
              {hud.winnerName ? `${hud.winnerName} Wins the Race!` : 'Race Paused'}
            </div>
            <div className="flex items-center gap-2">
              {!hud.winnerName ? (
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  Resume
                </button>
              ) : isHost ? (
                <button
                  type="button"
                  onClick={resetRace}
                  className="px-5 py-2 rounded-full bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <RotateCcw size={14} /> Race Again
                </button>
              ) : (
                <span className="text-xs text-zinc-400">Waiting for host rematch...</span>
              )}
              <button
                type="button"
                onClick={onBackToLobby}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
              >
                Lobby
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
