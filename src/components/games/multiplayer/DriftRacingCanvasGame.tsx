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

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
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
  const camAngleRef = useRef(Math.atan2(TRACK_SAMPLES[0].ty, TRACK_SAMPLES[0].tx));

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
    camAngleRef.current = Math.atan2(TRACK_SAMPLES[0].ty, TRACK_SAMPLES[0].tx);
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

      // Smooth player-centered chase camera direction & smoke fade
      const myCar = sim.racers.find((r) => r.id === playerId) || sim.racers[0];
      if (myCar) {
        camRef.current.x = myCar.x;
        camRef.current.y = myCar.y;
        const targetAng = myCar.angle;
        let diff = targetAng - camAngleRef.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        camAngleRef.current += diff * Math.min(1, dt * 8.5);
      }

      // Fade skidmarks in place
      for (let i = sim.skids.length - 1; i >= 0; i--) {
        sim.skids[i].alpha -= dt * 0.14;
        if (sim.skids[i].alpha <= 0.02) sim.skids.splice(i, 1);
      }

      // Render closer third-person pseudo-3D chase view
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx && myCar) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const tw = Math.round(VIEW_W * dpr);
        const th = Math.round(VIEW_H * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        const scale = ZOOM_SCALE[zoomRef.current];
        const zoomFactor = 0.88 + (scale - 0.7) * 0.42;
        const horizonY = 122;
        const groundH = VIEW_H - horizonY;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Sky & dusk gradient above horizon
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        skyGrad.addColorStop(0, '#070b18');
        skyGrad.addColorStop(0.6, '#151c38');
        skyGrad.addColorStop(1, '#2d2450');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, VIEW_W, horizonY);

        // Subtle parallax mountain ridge synced to camera heading
        const ridgeShift = -((camAngleRef.current / (Math.PI * 2)) * 900);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        for (let x = 0; x <= VIEW_W + 60; x += 60) {
          const h = 18 + Math.abs(Math.sin((x - ridgeShift) * 0.012)) * 34 + Math.abs(Math.cos((x - ridgeShift) * 0.025)) * 16;
          ctx.lineTo(x, horizonY - h);
        }
        ctx.lineTo(VIEW_W, horizonY);
        ctx.closePath();
        ctx.fill();

        // Rich turf ground below horizon
        const turfGrad = ctx.createLinearGradient(0, horizonY, 0, VIEW_H);
        turfGrad.addColorStop(0, '#0d291a');
        turfGrad.addColorStop(1, '#153b25');
        ctx.fillStyle = turfGrad;
        ctx.fillRect(0, horizonY, VIEW_W, groundH);

        // Helper: project world coordinate into pseudo-3D chase viewport
        const camX = myCar.x;
        const camY = myCar.y;
        const camA = camAngleRef.current;
        const fwdX = Math.cos(camA);
        const fwdY = Math.sin(camA);
        const rightX = -fwdY;
        const rightY = fwdX;
        const camBack = 112 / zoomFactor;

        const project = (wx: number, wy: number) => {
          const dx = wx - camX;
          const dy = wy - camY;
          const z = dx * fwdX + dy * fwdY;
          const rx = dx * rightX + dy * rightY;
          const depth = z + camBack;
          if (depth < 14) return null;
          const pW = (camBack / depth) * zoomFactor * 2.05;
          const sx = VIEW_W / 2 + rx * pW;
          const sy = horizonY + groundH * (88 / depth);
          return { sx, sy, depth, pW, rx, z };
        };

        // Gather visible road segments in front of chase camera & sort back-to-front
        interface SegDraw {
          idx: number;
          avgDepth: number;
          p0L: { sx: number; sy: number };
          p0R: { sx: number; sy: number };
          p1L: { sx: number; sy: number };
          p1R: { sx: number; sy: number };
          k0L: { sx: number; sy: number };
          k0R: { sx: number; sy: number };
          k1L: { sx: number; sy: number };
          k1R: { sx: number; sy: number };
          c0L: { sx: number; sy: number };
          c0R: { sx: number; sy: number };
          c1L: { sx: number; sy: number };
          c1R: { sx: number; sy: number };
        }
        const segs: SegDraw[] = [];
        const total = TRACK_SAMPLES.length;
        for (let i = 0; i < total; i++) {
          const s0 = TRACK_SAMPLES[i];
          const s1 = TRACK_SAMPLES[(i + 1) % total];
          const n0x = -s0.ty;
          const n0y = s0.tx;
          const n1x = -s1.ty;
          const n1y = s1.tx;

          const p0C = project(s0.x, s0.y);
          const p1C = project(s1.x, s1.y);
          if (!p0C || !p1C) continue;
          if (p0C.depth > 820 && p1C.depth > 820) continue;

          const p0L = project(s0.x - n0x * ROAD_HALF_W, s0.y - n0y * ROAD_HALF_W);
          const p0R = project(s0.x + n0x * ROAD_HALF_W, s0.y + n0y * ROAD_HALF_W);
          const p1L = project(s1.x - n1x * ROAD_HALF_W, s1.y - n1y * ROAD_HALF_W);
          const p1R = project(s1.x + n1x * ROAD_HALF_W, s1.y + n1y * ROAD_HALF_W);

          const kw = ROAD_HALF_W + 9;
          const k0L = project(s0.x - n0x * kw, s0.y - n0y * kw);
          const k0R = project(s0.x + n0x * kw, s0.y + n0y * kw);
          const k1L = project(s1.x - n1x * kw, s1.y - n1y * kw);
          const k1R = project(s1.x + n1x * kw, s1.y + n1y * kw);

          const c0L = project(s0.x - n0x * 3, s0.y - n0y * 3);
          const c0R = project(s0.x + n0x * 3, s0.y + n0y * 3);
          const c1L = project(s1.x - n1x * 3, s1.y - n1y * 3);
          const c1R = project(s1.x + n1x * 3, s1.y + n1y * 3);

          if (!p0L || !p0R || !p1L || !p1R || !k0L || !k0R || !k1L || !k1R || !c0L || !c0R || !c1L || !c1R) continue;
          segs.push({
            idx: i,
            avgDepth: (p0C.depth + p1C.depth) * 0.5,
            p0L,
            p0R,
            p1L,
            p1R,
            k0L,
            k0R,
            k1L,
            k1R,
            c0L,
            c0R,
            c1L,
            c1R,
          });
        }

        segs.sort((a, b) => b.avgDepth - a.avgDepth);

        for (const sg of segs) {
          // Kerbs (red/white alternating)
          ctx.fillStyle = sg.idx % 2 === 0 ? '#dc2626' : '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(sg.k0L.sx, sg.k0L.sy);
          ctx.lineTo(sg.k0R.sx, sg.k0R.sy);
          ctx.lineTo(sg.k1R.sx, sg.k1R.sy);
          ctx.lineTo(sg.k1L.sx, sg.k1L.sy);
          ctx.closePath();
          ctx.fill();

          // Tarmac quad
          ctx.fillStyle = sg.idx % 2 === 0 ? '#272c38' : '#232833';
          ctx.beginPath();
          ctx.moveTo(sg.p0L.sx, sg.p0L.sy);
          ctx.lineTo(sg.p0R.sx, sg.p0R.sy);
          ctx.lineTo(sg.p1R.sx, sg.p1R.sy);
          ctx.lineTo(sg.p1L.sx, sg.p1L.sy);
          ctx.closePath();
          ctx.fill();

          // Start / finish stripe at segment 0
          if (sg.idx === 0) {
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.moveTo(sg.p0L.sx, sg.p0L.sy);
            ctx.lineTo(sg.p0R.sx, sg.p0R.sy);
            ctx.lineTo(sg.p1R.sx, sg.p1R.sy);
            ctx.lineTo(sg.p1L.sx, sg.p1L.sy);
            ctx.closePath();
            ctx.fill();
          } else if (BOOST_INDICES.includes(sg.idx)) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
            ctx.beginPath();
            ctx.moveTo(sg.p0L.sx * 0.35 + sg.p0R.sx * 0.65, sg.p0L.sy);
            ctx.lineTo(sg.p0R.sx * 0.35 + sg.p0L.sx * 0.65, sg.p0R.sy);
            ctx.lineTo(sg.p1R.sx * 0.35 + sg.p1L.sx * 0.65, sg.p1R.sy);
            ctx.lineTo(sg.p1L.sx * 0.35 + sg.p1R.sx * 0.65, sg.p1L.sy);
            ctx.closePath();
            ctx.fill();
          } else if (sg.idx % 2 === 0) {
            // Center lane dash
            ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
            ctx.beginPath();
            ctx.moveTo(sg.c0L.sx, sg.c0L.sy);
            ctx.lineTo(sg.c0R.sx, sg.c0R.sy);
            ctx.lineTo(sg.c1R.sx, sg.c1R.sy);
            ctx.lineTo(sg.c1L.sx, sg.c1L.sy);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Projected tire skid marks on road
        ctx.lineWidth = 2.5;
        for (const s of sim.skids) {
          const p1 = project(s.x1, s.y1);
          const p2 = project(s.x2, s.y2);
          if (!p1 || !p2 || p1.depth > 550) continue;
          ctx.strokeStyle = `rgba(10, 12, 16, ${s.alpha})`;
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.stroke();
        }

        // Opponent cars projected back-to-front in chase perspective
        const opponents = sim.racers
          .filter((r) => r.id !== myCar.id)
          .map((r) => {
            let rx = r.x;
            let ry = r.y;
            if (!isHost) {
              const prev = remoteInterpRef.current[r.id] || { x: r.x, y: r.y, angle: r.angle };
              rx = prev.x + (r.x - prev.x) * 0.35;
              ry = prev.y + (r.y - prev.y) * 0.35;
              remoteInterpRef.current[r.id] = { x: rx, y: ry, angle: r.angle };
            }
            return { racer: r, proj: project(rx, ry) };
          })
          .filter((item): item is { racer: Racer; proj: NonNullable<ReturnType<typeof project>> } => Boolean(item.proj && item.proj.depth > 35 && item.proj.depth < 720))
          .sort((a, b) => b.proj.depth - a.proj.depth);

        for (const { racer: r, proj } of opponents) {
          const s = clamp(proj.pW * 0.72, 0.25, 1.45);
          const cw = 36 * s;
          const ch = 22 * s;
          ctx.save();
          ctx.translate(proj.sx, proj.sy);
          ctx.fillStyle = 'rgba(0,0,0,0.38)';
          ctx.beginPath();
          ctx.ellipse(0, ch * 0.42, cw * 0.56, ch * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = r.color;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = Math.max(1, 1.6 * s);
          ctx.beginPath();
          ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 5 * s);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.fillRect(-cw * 0.32, -ch * 0.32, cw * 0.64, ch * 0.35);

          // Tail lights
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-cw * 0.44, ch * 0.14, cw * 0.2, ch * 0.18);
          ctx.fillRect(cw * 0.24, ch * 0.14, cw * 0.2, ch * 0.18);
          ctx.restore();

          if (proj.depth < 460) {
            ctx.fillStyle = '#f8fafc';
            ctx.font = `bold ${Math.max(9, Math.round(11 * s))}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(r.name, proj.sx, proj.sy - ch * 0.72);
          }
        }

        // Local Player Hero Car (large third-person chase view at lower-center)
        const carProj = project(myCar.x, myCar.y);
        const carY = carProj ? clamp(carProj.sy, VIEW_H - 125, VIEW_H - 68) : VIEW_H - 88;
        const steerInput = (steerR ? 1 : 0) - (steerL ? 1 : 0);
        const carSpeed = Math.hypot(myCar.vx, myCar.vy);
        const isBoosting = now < myCar.boostUntil;
        const tilt = steerInput * 0.08 + (drift ? steerInput * 0.07 : 0);

        ctx.save();
        ctx.translate(VIEW_W / 2, carY);
        ctx.rotate(tilt);

        // Drift smoke puffs behind rear tires
        if ((drift || Math.abs(steerInput) > 0) && carSpeed > 95) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
          const jitter = Math.sin(now * 0.04) * 4;
          ctx.beginPath();
          ctx.arc(-28 + jitter, 20, 9, 0, Math.PI * 2);
          ctx.arc(28 - jitter, 20, 9, 0, Math.PI * 2);
          ctx.fill();
        }

        // Undercarriage shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 18, 48, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        // Rear tires
        ctx.fillStyle = '#090d16';
        ctx.fillRect(-38, -2, 12, 24);
        ctx.fillRect(26, -2, 12, 24);

        // Main chassis rear profile
        ctx.fillStyle = myCar.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-34, -22, 68, 38, 10);
        ctx.fill();
        ctx.stroke();

        // Cabin & tinted rear windshield
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-24, -34, 48, 18, 6);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.globalAlpha = 0.22;
        ctx.fillRect(-18, -31, 36, 9);
        ctx.globalAlpha = 1;

        // Rear GT Spoiler
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-37, -14, 74, 6);

        // Dual exhaust + Boost flame burst
        ctx.fillStyle = '#475569';
        ctx.fillRect(-20, 13, 8, 5);
        ctx.fillRect(12, 13, 8, 5);
        if (isBoosting || (gas && carSpeed > 150)) {
          const flameLen = isBoosting ? 18 + Math.sin(now * 0.08) * 5 : 9 + Math.sin(now * 0.06) * 3;
          ctx.fillStyle = isBoosting ? '#38bdf8' : '#fb923c';
          ctx.beginPath();
          ctx.moveTo(-20, 17);
          ctx.lineTo(-16, 17 + flameLen);
          ctx.lineTo(-12, 17);
          ctx.moveTo(12, 17);
          ctx.lineTo(16, 17 + flameLen);
          ctx.lineTo(20, 17);
          ctx.fill();
        }

        // Tail / Brake Lights
        ctx.fillStyle = brake || drift ? '#ff2a2a' : '#b91c1c';
        ctx.fillRect(-30, -3, 14, 6);
        ctx.fillRect(16, -3, 14, 6);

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
