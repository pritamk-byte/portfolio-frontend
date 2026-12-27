'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Crosshair, Pause, Play, Flame } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordBattlegroundStat } from '@/lib/gameStats';

const WORLD_W = 2200;
const WORLD_H = 1560;
const VIEW_W = 860;
const VIEW_H = 540;
const PLAYER_RADIUS = 16;
const ZOOM_KEY = 'pritam_os_battle_zoom';
const ZOOM_SCALE: Record<1 | 2 | 3, number> = { 1: 0.72, 2: 1.0, 3: 1.38 };

type WeaponKind = 'rifle' | 'scatter';

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'crate' | 'rock' | 'wall';
}

const OBSTACLES: Obstacle[] = [
  // Four corner tactical crate compounds
  { x: 340, y: 270, w: 94, h: 94, kind: 'crate' },
  { x: 465, y: 215, w: 72, h: 72, kind: 'crate' },
  { x: 1766, y: 270, w: 94, h: 94, kind: 'crate' },
  { x: 1663, y: 215, w: 72, h: 72, kind: 'crate' },
  { x: 340, y: 1196, w: 94, h: 94, kind: 'crate' },
  { x: 465, y: 1273, w: 72, h: 72, kind: 'crate' },
  { x: 1766, y: 1196, w: 94, h: 94, kind: 'crate' },
  { x: 1663, y: 1273, w: 72, h: 72, kind: 'crate' },
  // Central stronghold
  { x: 1052, y: 732, w: 96, h: 96, kind: 'rock' },
  { x: 960, y: 550, w: 280, h: 42, kind: 'wall' },
  { x: 960, y: 968, w: 280, h: 42, kind: 'wall' },
  { x: 760, y: 690, w: 54, h: 180, kind: 'wall' },
  { x: 1386, y: 690, w: 54, h: 180, kind: 'wall' },
  // Outer flank rocks & walls
  { x: 240, y: 740, w: 80, h: 80, kind: 'rock' },
  { x: 1880, y: 740, w: 80, h: 80, kind: 'rock' },
  { x: 1060, y: 230, w: 80, h: 80, kind: 'rock' },
  { x: 1060, y: 1250, w: 80, h: 80, kind: 'rock' },
  { x: 640, y: 420, w: 130, h: 36, kind: 'wall' },
  { x: 1430, y: 420, w: 130, h: 36, kind: 'wall' },
  { x: 640, y: 1104, w: 130, h: 36, kind: 'wall' },
  { x: 1430, y: 1104, w: 130, h: 36, kind: 'wall' },
];

const BUSHES: { x: number; y: number; r: number }[] = [
  { x: 590, y: 280, r: 42 },
  { x: 1610, y: 280, r: 42 },
  { x: 590, y: 1280, r: 42 },
  { x: 1610, y: 1280, r: 42 },
  { x: 880, y: 380, r: 36 },
  { x: 1320, y: 380, r: 36 },
  { x: 880, y: 1180, r: 36 },
  { x: 1320, y: 1180, r: 36 },
  { x: 500, y: 780, r: 40 },
  { x: 1700, y: 780, r: 40 },
];

interface Fighter {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  shield: number;
  weapon: WeaponKind;
  ammo: number;
  grenades: number;
  reloadingUntil: number;
  dashCdUntil: number;
  shieldCdUntil: number;
  shieldActiveUntil: number;
  fireCdUntil: number;
  grenadeCdUntil: number;
  alive: boolean;
  kills: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  ownerId: string;
  color: string;
  life: number;
}

interface Grenade {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerId: string;
  detonateAt: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  size: number;
}

interface BattleHud {
  hp: number;
  shield: number;
  ammo: number;
  maxAmmo: number;
  weapon: WeaponKind;
  grenades: number;
  reloading: boolean;
  dashReady: boolean;
  shieldReady: boolean;
  aliveCount: number;
  winnerName: string | null;
  kills: number;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function circleRectResolve(cx: number, cy: number, r: number, rect: Obstacle) {
  const nearX = clamp(cx, rect.x, rect.x + rect.w);
  const nearY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearX;
  const dy = cy - nearY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= r * r) return { x: cx, y: cy, hit: false };
  const dist = Math.sqrt(distSq) || 0.001;
  const push = r - dist;
  return { x: cx + (dx / dist) * push, y: cy + (dy / dist) * push, hit: true };
}

function buildTerrainCache(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = WORLD_W;
  off.height = WORLD_H;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  // Surviv.io-style readable earthy grassland
  ctx.fillStyle = '#335432';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle dirt crossroads & clearing center
  ctx.fillStyle = 'rgba(138, 114, 78, 0.28)';
  ctx.beginPath();
  ctx.arc(WORLD_W / 2, WORLD_H / 2, 320, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(WORLD_W / 2 - 58, 90, 116, WORLD_H - 180);
  ctx.fillRect(110, WORLD_H / 2 - 58, WORLD_W - 220, 116);

  // Subtle tactical grid markers
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= WORLD_W; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, WORLD_H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= WORLD_H; gy += 80) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(WORLD_W, gy);
    ctx.stroke();
  }

  // Soft grass bushes (cover feel)
  for (const b of BUSHES) {
    ctx.fillStyle = 'rgba(26, 62, 28, 0.65)';
    ctx.strokeStyle = 'rgba(20, 46, 22, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Static cover silhouettes (Surviv crates, boulders, walls)
  for (const ob of OBSTACLES) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.roundRect(ob.x + 4, ob.y + 5, ob.w, ob.h, 8);
    ctx.fill();

    if (ob.kind === 'crate') {
      ctx.fillStyle = '#8b5e34';
      ctx.strokeStyle = '#3e2712';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#5c3c1e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ob.x + 8, ob.y + 8);
      ctx.lineTo(ob.x + ob.w - 8, ob.y + ob.h - 8);
      ctx.moveTo(ob.x + ob.w - 8, ob.y + 8);
      ctx.lineTo(ob.x + 8, ob.y + ob.h - 8);
      ctx.stroke();
    } else if (ob.kind === 'rock') {
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 18);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 6);
      ctx.fill();
      ctx.stroke();
    }
  }

  // World border frame
  ctx.strokeStyle = '#142516';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, WORLD_W - 10, WORLD_H - 10);

  return off;
}

function getWeaponMaxAmmo(w: WeaponKind) {
  return w === 'rifle' ? 14 : 6;
}

function spawnFighters(players: { id: string; name: string; color: string; isBot: boolean }[]): Fighter[] {
  const spawns: [number, number][] = [
    [190, 190],
    [2010, 1370],
    [2010, 190],
    [190, 1370],
    [1100, 140],
    [1100, 1420],
    [140, 780],
    [2060, 780],
  ];
  return players.map((p, idx) => {
    const [x, y] = spawns[idx % spawns.length];
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      isBot: p.isBot,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: 0,
      hp: 100,
      shield: 50,
      weapon: 'rifle',
      ammo: 14,
      grenades: 2,
      reloadingUntil: 0,
      dashCdUntil: 0,
      shieldCdUntil: 0,
      shieldActiveUntil: 0,
      fireCdUntil: 0,
      grenadeCdUntil: 0,
      alive: true,
      kills: 0,
    };
  });
}

export default function BattlegroundCanvasGame({
  room,
  playerId,
  isHost,
  pushInput,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const terrainCacheRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const mouseRef = useRef({ screenX: VIEW_W / 2, screenY: VIEW_H / 2, down: false });
  const joyMoveRef = useRef({ dx: 0, dy: 0 });
  const joyAimRef = useRef({ dx: 0, dy: 0, active: false });
  const actionQueueRef = useRef({
    reload: false,
    dash: false,
    shield: false,
    grenade: false,
    swapWeapon: false,
  });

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

  const initialFighters = spawnFighters(room.players);
  const initialMe = initialFighters.find((f) => f.id === playerId) || initialFighters[0];
  const camRef = useRef({ x: initialMe?.x ?? WORLD_W / 2, y: initialMe?.y ?? WORLD_H / 2 });

  const simRef = useRef<{
    fighters: Fighter[];
    bullets: Bullet[];
    grenades: Grenade[];
    particles: Particle[];
    zoneRadius: number;
    winnerName: string | null;
    startedAt: number;
    shake: number;
    dmgFlash: number;
  }>({
    fighters: initialFighters,
    bullets: [],
    grenades: [],
    particles: [],
    zoneRadius: 1180,
    winnerName: null,
    startedAt: performance.now(),
    shake: 0,
    dmgFlash: 0,
  });

  const remoteInterpRef = useRef<Record<string, { x: number; y: number; angle: number }>>({});
  const roomRef = useRef(room);
  roomRef.current = room;

  const [hud, setHud] = useState<BattleHud>({
    hp: 100,
    shield: 50,
    ammo: 14,
    maxAmmo: 14,
    weapon: 'rifle',
    grenades: 2,
    reloading: false,
    dashReady: true,
    shieldReady: true,
    aliveCount: room.players.length,
    winnerName: null,
    kills: 0,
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

  const resetArena = () => {
    const fresh = {
      fighters: spawnFighters(roomRef.current.players),
      bullets: [],
      grenades: [],
      particles: [],
      zoneRadius: 1180,
      winnerName: null,
      startedAt: performance.now(),
      shake: 0,
      dmgFlash: 0,
    };
    simRef.current = fresh;
    if (isHost) {
      updateRoom(
        (prev) => ({
          ...prev,
          state: {
            fighters: fresh.fighters,
            bullets: [],
            grenades: [],
            zoneRadius: fresh.zoneRadius,
            winnerName: null,
          },
        }),
        true,
        true
      );
    }
  };

  useEffect(() => {
    terrainCacheRef.current = buildTerrainCache();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'p') {
        setPaused((p) => !p);
        return;
      }
      keysRef.current[k] = true;
      if (k === 'r') actionQueueRef.current.reload = true;
      if (k === 'shift' || e.code === 'Space') {
        e.preventDefault();
        actionQueueRef.current.dash = true;
      }
      if (k === 'e') actionQueueRef.current.shield = true;
      if (k === 'g') actionQueueRef.current.grenade = true;
      if (k === 'q' || k === '1' || k === '2') actionQueueRef.current.swapWeapon = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastNetPush = 0;
    let lastHudSync = 0;

    const addBurst = (x: number, y: number, color: string, count = 8, speedMax = 140) => {
      const particles = simRef.current.particles;
      for (let i = 0; i < count && particles.length < 180; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * speedMax;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          life: 0.42,
          size: 2 + Math.random() * 2.5,
        });
      }
    };

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;

      // Sync room departures immediately so disconnected players vanish cleanly
      const activeIds = new Set(roomRef.current.players.map((p) => p.id));
      if (sim.fighters.length > roomRef.current.players.length) {
        sim.fighters = sim.fighters.filter((f) => activeIds.has(f.id));
      }

      const k = keysRef.current;
      let moveX = (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0);
      let moveY = (k['s'] || k['arrowdown'] ? 1 : 0) - (k['w'] || k['arrowup'] ? 1 : 0);
      if (Math.abs(joyMoveRef.current.dx) > 0.1 || Math.abs(joyMoveRef.current.dy) > 0.1) {
        moveX = joyMoveRef.current.dx;
        moveY = joyMoveRef.current.dy;
      }
      const len = Math.hypot(moveX, moveY);
      if (len > 1) {
        moveX /= len;
        moveY /= len;
      }

      const scale = ZOOM_SCALE[zoomRef.current];
      const cam = camRef.current;
      const mouseWorldX = cam.x + (mouseRef.current.screenX - VIEW_W / 2) / scale;
      const mouseWorldY = cam.y + (mouseRef.current.screenY - VIEW_H / 2) / scale;

      const myLocal = sim.fighters.find((f) => f.id === playerId);
      let localAngle = myLocal?.angle || 0;
      let firing = mouseRef.current.down;

      if (joyAimRef.current.active) {
        localAngle = Math.atan2(joyAimRef.current.dy, joyAimRef.current.dx);
        firing = true;
      } else if (myLocal) {
        localAngle = Math.atan2(mouseWorldY - myLocal.y, mouseWorldX - myLocal.x);
      }

      const wantedReload = actionQueueRef.current.reload;
      const wantedDash = actionQueueRef.current.dash;
      const wantedShield = actionQueueRef.current.shield;
      const wantedGrenade = actionQueueRef.current.grenade;
      const wantedSwap = actionQueueRef.current.swapWeapon;
      actionQueueRef.current = { reload: false, dash: false, shield: false, grenade: false, swapWeapon: false };

      if (!isHost) {
        if (now - lastNetPush > 45 && !pausedRef.current) {
          lastNetPush = now;
          pushInput({
            mx: moveX,
            my: moveY,
            angle: localAngle,
            fire: firing,
            reload: wantedReload,
            dash: wantedDash,
            shield: wantedShield,
            grenade: wantedGrenade,
            swapWeapon: wantedSwap,
          });
        }
        const remoteState = roomRef.current.state as
          | { fighters?: Fighter[]; bullets?: Bullet[]; grenades?: Grenade[]; zoneRadius?: number; winnerName?: string | null }
          | null;
        if (remoteState?.fighters) {
          sim.fighters = remoteState.fighters;
          sim.bullets = remoteState.bullets || [];
          sim.grenades = remoteState.grenades || [];
          sim.zoneRadius = remoteState.zoneRadius ?? sim.zoneRadius;
          sim.winnerName = remoteState.winnerName ?? null;
        }
      } else if (!pausedRef.current) {
        if (!sim.winnerName) {
          sim.zoneRadius = Math.max(160, sim.zoneRadius - dt * 11.5);
        }

        const cx = WORLD_W / 2;
        const cy = WORLD_H / 2;

        for (const f of sim.fighters) {
          if (!f.alive) continue;

          let mx = 0;
          let my = 0;
          let ang = f.angle;
          let wantsFire = false;
          let reqReload = false;
          let reqDash = false;
          let reqShield = false;
          let reqGrenade = false;
          let reqSwap = false;

          if (f.id === playerId) {
            mx = moveX;
            my = moveY;
            ang = localAngle;
            wantsFire = firing;
            reqReload = wantedReload;
            reqDash = wantedDash;
            reqShield = wantedShield;
            reqGrenade = wantedGrenade;
            reqSwap = wantedSwap;
          } else if (f.isBot) {
            const enemies = sim.fighters.filter((e) => e.id !== f.id && e.alive);
            const target = enemies.sort(
              (a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y)
            )[0];
            if (target) {
              const dist = Math.hypot(target.x - f.x, target.y - f.y);
              const baseAng = Math.atan2(target.y - f.y, target.x - f.x);
              ang = baseAng + Math.sin(now / 280 + f.x * 0.03) * 0.13;
              const distFromCenter = Math.hypot(f.x - cx, f.y - cy);
              if (distFromCenter > sim.zoneRadius - 50) {
                const toCenter = Math.atan2(cy - f.y, cx - f.x);
                mx = Math.cos(toCenter);
                my = Math.sin(toCenter);
              } else if (dist > 220) {
                mx = Math.cos(baseAng);
                my = Math.sin(baseAng);
              } else {
                const strafe = baseAng + Math.PI / 2;
                mx = Math.cos(strafe) * Math.sin(now / 700 + f.x * 0.01);
                my = Math.sin(strafe) * Math.sin(now / 700 + f.x * 0.01);
              }
              if (OBSTACLES.some((ob) => circleRectResolve(f.x + mx * 20, f.y + my * 20, PLAYER_RADIUS, ob).hit)) {
                const tangent = Math.atan2(my, mx) + (f.name.length % 2 === 0 ? Math.PI / 2 : -Math.PI / 2);
                mx = Math.cos(tangent);
                my = Math.sin(tangent);
              }
              wantsFire = dist < 410 && now > sim.startedAt + 1400;
              if (f.hp < 50 && now > f.shieldCdUntil) reqShield = true;
            }
          } else {
            const remoteIn = roomRef.current.inputs?.[f.id]?.data as
              | {
                  mx?: number;
                  my?: number;
                  angle?: number;
                  fire?: boolean;
                  reload?: boolean;
                  dash?: boolean;
                  shield?: boolean;
                  grenade?: boolean;
                  swapWeapon?: boolean;
                }
              | undefined;
            if (remoteIn) {
              mx = clamp(remoteIn.mx || 0, -1, 1);
              my = clamp(remoteIn.my || 0, -1, 1);
              ang = remoteIn.angle ?? f.angle;
              wantsFire = Boolean(remoteIn.fire);
              reqReload = Boolean(remoteIn.reload);
              reqDash = Boolean(remoteIn.dash);
              reqShield = Boolean(remoteIn.shield);
              reqGrenade = Boolean(remoteIn.grenade);
              reqSwap = Boolean(remoteIn.swapWeapon);
            }
          }

          f.angle = ang;

          if (reqSwap) {
            f.weapon = f.weapon === 'rifle' ? 'scatter' : 'rifle';
            f.ammo = getWeaponMaxAmmo(f.weapon);
            f.reloadingUntil = 0;
            if (f.id === playerId) playSfx('click');
          }

          const maxAmmo = getWeaponMaxAmmo(f.weapon);
          if (reqReload && f.ammo < maxAmmo && now > f.reloadingUntil) {
            f.reloadingUntil = now + 950;
          }
          if (f.reloadingUntil > 0 && now >= f.reloadingUntil) {
            f.ammo = maxAmmo;
            f.reloadingUntil = 0;
          }

          // Mini Militia jetpack dash hop
          if (reqDash && now > f.dashCdUntil && (mx !== 0 || my !== 0)) {
            f.dashCdUntil = now + 2400;
            f.vx += mx * 360;
            f.vy += my * 360;
            if (f.id === playerId) playSfx('boost');
            addBurst(f.x, f.y, '#fbbf24', 7, 110);
          }

          if (reqShield && now > f.shieldCdUntil) {
            f.shieldActiveUntil = now + 1800;
            f.shieldCdUntil = now + 5000;
          }

          // Explosive grenade toss
          if (reqGrenade && f.grenades > 0 && now > f.grenadeCdUntil && now > sim.startedAt + 1400) {
            f.grenades -= 1;
            f.grenadeCdUntil = now + 900;
            if (f.id === playerId) playSfx('move');
            sim.grenades.push({
              x: f.x + Math.cos(f.angle) * 18,
              y: f.y + Math.sin(f.angle) * 18,
              vx: Math.cos(f.angle) * 260,
              vy: Math.sin(f.angle) * 260,
              ownerId: f.id,
              detonateAt: now + 1100,
            });
          }

          // Controlled Surviv.io-paced top-down speed (162 px/s)
          const moveSpeed = 162;
          f.vx = f.vx * Math.pow(0.84, dt * 60) + mx * moveSpeed * (1 - Math.pow(0.84, dt * 60));
          f.vy = f.vy * Math.pow(0.84, dt * 60) + my * moveSpeed * (1 - Math.pow(0.84, dt * 60));

          f.x = clamp(f.x + f.vx * dt, PLAYER_RADIUS + 10, WORLD_W - PLAYER_RADIUS - 10);
          f.y = clamp(f.y + f.vy * dt, PLAYER_RADIUS + 10, WORLD_H - PLAYER_RADIUS - 10);

          for (const ob of OBSTACLES) {
            const res = circleRectResolve(f.x, f.y, PLAYER_RADIUS, ob);
            f.x = res.x;
            f.y = res.y;
          }

          if (Math.hypot(f.x - cx, f.y - cy) > sim.zoneRadius) {
            f.hp = Math.max(0, f.hp - dt * 11);
            if (f.hp <= 0) {
              f.alive = false;
              addBurst(f.x, f.y, '#ef4444', 18);
            }
          }

          if (wantsFire && now > f.fireCdUntil && now > f.reloadingUntil && now > sim.startedAt + 1400) {
            if (f.ammo > 0) {
              f.ammo -= 1;
              if (f.weapon === 'rifle') {
                f.fireCdUntil = now + (f.isBot ? 255 : 185);
                sim.bullets.push({
                  x: f.x + Math.cos(f.angle) * (PLAYER_RADIUS + 6),
                  y: f.y + Math.sin(f.angle) * (PLAYER_RADIUS + 6),
                  vx: Math.cos(f.angle) * 530,
                  vy: Math.sin(f.angle) * 530,
                  dmg: 18,
                  ownerId: f.id,
                  color: f.color,
                  life: 1.45,
                });
              } else {
                f.fireCdUntil = now + (f.isBot ? 480 : 390);
                for (const offset of [-0.14, 0, 0.14]) {
                  const a = f.angle + offset;
                  sim.bullets.push({
                    x: f.x + Math.cos(a) * (PLAYER_RADIUS + 6),
                    y: f.y + Math.sin(a) * (PLAYER_RADIUS + 6),
                    vx: Math.cos(a) * 470,
                    vy: Math.sin(a) * 470,
                    dmg: 9,
                    ownerId: f.id,
                    color: '#fbbf24',
                    life: 0.72,
                  });
                }
              }
              if (f.id === playerId) {
                playSfx('shoot');
                sim.shake = Math.min(3.5, sim.shake + 1.2);
              }
              if (f.ammo === 0) f.reloadingUntil = now + 950;
            }
          }
        }

        // Update grenades
        const nextGrenades: Grenade[] = [];
        for (const g of sim.grenades) {
          g.vx *= Math.pow(0.92, dt * 60);
          g.vy *= Math.pow(0.92, dt * 60);
          g.x = clamp(g.x + g.vx * dt, 16, WORLD_W - 16);
          g.y = clamp(g.y + g.vy * dt, 16, WORLD_H - 16);
          for (const ob of OBSTACLES) {
            const res = circleRectResolve(g.x, g.y, 7, ob);
            if (res.hit) {
              g.x = res.x;
              g.y = res.y;
              g.vx *= -0.45;
              g.vy *= -0.45;
            }
          }
          if (now >= g.detonateAt) {
            playSfx('hit');
            addBurst(g.x, g.y, '#fb923c', 22, 210);
            sim.shake = Math.min(11, sim.shake + 6.5);
            for (const target of sim.fighters) {
              if (!target.alive) continue;
              const d = Math.hypot(target.x - g.x, target.y - g.y);
              if (d < 92) {
                const dmg = Math.round(44 * (1 - d / 92));
                const shieldAbsorb = Math.min(target.shield, dmg);
                target.shield -= shieldAbsorb;
                target.hp -= dmg - shieldAbsorb;
                if (target.id === playerId) sim.dmgFlash = 0.5;
                if (target.hp <= 0) {
                  target.hp = 0;
                  target.alive = false;
                  const shooter = sim.fighters.find((s) => s.id === g.ownerId);
                  if (shooter && shooter.id !== target.id) shooter.kills += 1;
                }
              }
            }
          } else {
            nextGrenades.push(g);
          }
        }
        sim.grenades = nextGrenades;

        // Update bullets
        const nextBullets: Bullet[] = [];
        for (const b of sim.bullets) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;
          if (b.life <= 0 || b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H) continue;

          if (OBSTACLES.some((ob) => b.x >= ob.x && b.x <= ob.x + ob.w && b.y >= ob.y && b.y <= ob.y + ob.h)) {
            addBurst(b.x, b.y, '#cbd5e1', 3, 70);
            continue;
          }

          let hitFighter = false;
          for (const target of sim.fighters) {
            if (!target.alive || target.id === b.ownerId) continue;
            if (Math.hypot(b.x - target.x, b.y - target.y) <= PLAYER_RADIUS + 4) {
              hitFighter = true;
              const shieldBubble = now < target.shieldActiveUntil;
              const dmg = shieldBubble ? Math.max(2, Math.round(b.dmg * 0.3)) : b.dmg;
              if (target.id === playerId) {
                playSfx('hit');
                sim.shake = Math.min(9, sim.shake + 4.2);
                sim.dmgFlash = 0.4;
              } else if (b.ownerId === playerId) {
                playSfx('hit');
              }
              if (target.shield > 0 && !shieldBubble) {
                const absorb = Math.min(target.shield, dmg);
                target.shield -= absorb;
                target.hp -= dmg - absorb;
              } else {
                target.hp -= dmg;
              }
              addBurst(b.x, b.y, shieldBubble ? '#38bdf8' : '#ef4444', 6);
              if (target.hp <= 0) {
                target.hp = 0;
                target.alive = false;
                const shooter = sim.fighters.find((s) => s.id === b.ownerId);
                if (shooter) {
                  shooter.kills += 1;
                  shooter.grenades = Math.min(3, shooter.grenades + 1);
                }
                addBurst(target.x, target.y, target.color, 18);
              }
              break;
            }
          }
          if (!hitFighter) nextBullets.push(b);
        }
        sim.bullets = nextBullets;

        // Winner evaluation (last alive OR only 1 connected player left)
        const aliveNow = sim.fighters.filter((f) => f.alive);
        if (!sim.winnerName && (sim.fighters.length === 1 || (aliveNow.length <= 1 && sim.fighters.length > 1))) {
          const champ = aliveNow[0] || sim.fighters[0];
          sim.winnerName = champ?.name || 'Draw';
          const me = sim.fighters.find((f) => f.id === playerId);
          const myWon = champ?.id === playerId;
          playSfx(myWon ? 'win' : 'lose');
          recordBattlegroundStat(myWon, me?.kills || 0);
        }

        if (now - lastNetPush > 95) {
          lastNetPush = now;
          updateRoom(
            (prev) => ({
              ...prev,
              state: {
                fighters: sim.fighters,
                bullets: sim.bullets,
                grenades: sim.grenades,
                zoneRadius: sim.zoneRadius,
                winnerName: sim.winnerName,
              },
            }),
            true
          );
        }
      }

      // Smooth player-centered camera follow
      const focusTarget = sim.fighters.find((f) => f.id === playerId && f.alive) || sim.fighters.find((f) => f.alive) || sim.fighters[0];
      if (focusTarget) {
        cam.x += (focusTarget.x - cam.x) * Math.min(1, dt * 10);
        cam.y += (focusTarget.y - cam.y) * Math.min(1, dt * 10);
      }

      sim.shake = Math.max(0, sim.shake - dt * 28);
      sim.dmgFlash = Math.max(0, sim.dmgFlash - dt * 1.6);
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) sim.particles.splice(i, 1);
      }

      // Render world through centered camera + zoom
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

        const sx = sim.shake > 0 ? (Math.random() - 0.5) * sim.shake * 2 : 0;
        const sy = sim.shake > 0 ? (Math.random() - 0.5) * sim.shake * 2 : 0;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#142316';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);

        ctx.save();
        ctx.translate(VIEW_W / 2 + sx, VIEW_H / 2 + sy);
        ctx.scale(scale, scale);
        ctx.translate(-cam.x, -cam.y);

        // Draw cached static terrain layer cleanly in 1 blit
        if (terrainCacheRef.current) {
          ctx.drawImage(terrainCacheRef.current, 0, 0);
        }

        // Subtle tactical aim line for local player
        const localF = sim.fighters.find((f) => f.id === playerId && f.alive);
        if (localF) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(localF.x, localF.y);
          ctx.lineTo(localF.x + Math.cos(localF.angle) * 210, localF.y + Math.sin(localF.angle) * 210);
          ctx.stroke();
          ctx.restore();
        }

        // Shrinking Storm Zone Ring
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(WORLD_W / 2, WORLD_H / 2, sim.zoneRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Grenades
        for (const g of sim.grenades) {
          ctx.fillStyle = '#1f2937';
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(g.x, g.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Bullets
        ctx.fillStyle = '#fef08a';
        for (const b of sim.bullets) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Detailed 2D Top-Down Tactical Fighters (shoulders, helmet/visor, walk bob, weapon barrel, muzzle flash)
        for (const f of sim.fighters) {
          if (!f.alive) continue;
          let rx = f.x;
          let ry = f.y;
          if (!isHost && f.id !== playerId) {
            const prev = remoteInterpRef.current[f.id] || { x: f.x, y: f.y, angle: f.angle };
            rx = prev.x + (f.x - prev.x) * 0.35;
            ry = prev.y + (f.y - prev.y) * 0.35;
            remoteInterpRef.current[f.id] = { x: rx, y: ry, angle: f.angle };
          }

          if (now < f.shieldActiveUntil) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(rx, ry, PLAYER_RADIUS + 8, 0, Math.PI * 2);
            ctx.stroke();
          }

          const moveSpeedMag = Math.hypot(f.vx, f.vy);
          const stride = moveSpeedMag > 15 ? Math.sin(now * 0.016) * 3.2 : 0;
          const muzzleActive = f.fireCdUntil - now > (f.weapon === 'rifle' ? 120 : 315);
          const recoil = muzzleActive ? -2.8 : 0;

          ctx.save();
          ctx.translate(rx, ry);

          // Soft contact shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
          ctx.beginPath();
          ctx.ellipse(2, 4, PLAYER_RADIUS + 1, PLAYER_RADIUS * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(f.angle);

          // Animated tactical boots during movement
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.ellipse(stride - 2, -9, 5, 3.2, 0, 0, Math.PI * 2);
          ctx.ellipse(-stride - 2, 9, 5, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Shoulders & tactical vest
          ctx.fillStyle = f.color;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-10, -14, 19, 28, 7);
          ctx.fill();
          ctx.stroke();

          // Dark armor chest plate detail
          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.beginPath();
          ctx.roundRect(-6, -9, 12, 18, 4);
          ctx.fill();

          // Equipped weapon + recoil
          ctx.save();
          ctx.translate(recoil, 0);
          if (f.weapon === 'rifle') {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(3, -2.5, 25, 5);
            ctx.fillStyle = '#475569';
            ctx.fillRect(10, -3.2, 11, 6.4);
          } else {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(1, -3.2, 9, 6.4);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(8, -3.8, 15, 7.6);
            ctx.fillStyle = '#475569';
            ctx.fillRect(12, -2, 10, 4);
          }

          // Hands gripping weapon
          ctx.fillStyle = '#e2b48d';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(8, 5, 3.2, 0, Math.PI * 2);
          ctx.arc(15, -3.5, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Muzzle flash cone
          if (muzzleActive) {
            const barrelTip = f.weapon === 'rifle' ? 28 : 23;
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.moveTo(barrelTip, 0);
            ctx.lineTo(barrelTip + 11, -5.5);
            ctx.lineTo(barrelTip + 14, 0);
            ctx.lineTo(barrelTip + 11, 5.5);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // Combat helmet + forward visor stripe
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(-1, 0, 10.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Team color helmet accent + visor arc
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(1.5, 0, 6.8, -0.8, 0.8);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.arc(-3, -3, 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();

          // Name + HP
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.name, rx, ry - 27);

          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(rx - 18, ry - 23, 36, 4);
          ctx.fillStyle = f.hp > 40 ? '#22c55e' : '#ef4444';
          ctx.fillRect(rx - 18, ry - 23, 36 * (f.hp / 100), 4);
        }

        // Particles
        for (const p of sim.particles) {
          ctx.globalAlpha = Math.max(0, p.life * 2);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        // Compact Corner Radar Minimap (proportional to 2200x1560 arena)
        const mmW = 108;
        const mmH = 76;
        const mmX = VIEW_W - mmW - 10;
        const mmY = VIEW_H - mmH - 10;
        ctx.fillStyle = 'rgba(9, 14, 18, 0.72)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(mmX, mmY, mmW, mmH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
        ctx.beginPath();
        ctx.arc(
          mmX + mmW / 2,
          mmY + mmH / 2,
          (sim.zoneRadius / WORLD_W) * mmW,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        for (const f of sim.fighters) {
          if (!f.alive) continue;
          ctx.fillStyle = f.id === playerId ? '#ffffff' : f.color;
          ctx.beginPath();
          ctx.arc(mmX + (f.x / WORLD_W) * mmW, mmY + (f.y / WORLD_H) * mmH, f.id === playerId ? 3 : 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        if (sim.dmgFlash > 0) {
          ctx.fillStyle = `rgba(239, 68, 68, ${sim.dmgFlash * 0.4})`;
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        }

        const elapsedStart = now - sim.startedAt;
        if (elapsedStart < 1550 && !sim.winnerName) {
          const label = elapsedStart < 450 ? '3' : elapsedStart < 950 ? '2' : elapsedStart < 1300 ? '1' : 'DROP IN!';
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);
          ctx.font = '900 42px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = label === 'DROP IN!' ? '#4ade80' : '#fbbf24';
          ctx.fillText(label, VIEW_W / 2, VIEW_H / 2);
        }
      }

      if (now - lastHudSync > 100) {
        lastHudSync = now;
        const me = sim.fighters.find((f) => f.id === playerId);
        if (me) {
          setHud({
            hp: Math.round(me.hp),
            shield: Math.round(me.shield),
            ammo: me.ammo,
            maxAmmo: getWeaponMaxAmmo(me.weapon),
            weapon: me.weapon,
            grenades: me.grenades,
            reloading: me.reloadingUntil > now,
            dashReady: me.dashCdUntil <= now,
            shieldReady: me.shieldCdUntil <= now,
            aliveCount: sim.fighters.filter((f) => f.alive).length,
            winnerName: sim.winnerName,
            kills: me.kills,
          });
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isHost, playerId, pushInput, updateRoom]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseRef.current.screenX = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    mouseRef.current.screenY = ((e.clientY - rect.top) / rect.height) * VIEW_H;
  };

  const handleJoyTouch = (e: React.TouchEvent<HTMLDivElement>, target: 'move' | 'aim') => {
    const t = e.touches[0];
    if (!t) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = clamp((t.clientX - (rect.left + rect.width / 2)) / (rect.width / 2), -1, 1);
    const dy = clamp((t.clientY - (rect.top + rect.height / 2)) / (rect.height / 2), -1, 1);
    if (target === 'move') joyMoveRef.current = { dx, dy };
    else joyAimRef.current = { dx, dy, active: Math.hypot(dx, dy) > 0.15 };
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#0c140e] text-zinc-100 overflow-hidden select-none">
      {/* Minimal Corner HUD Bar */}
      <div className="px-3 py-2 bg-zinc-950/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
            <ArrowLeft size={14} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-16 h-2 bg-white/10 rounded-full overflow-hidden" title={`HP ${hud.hp}`}>
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${hud.hp}%` }} />
            </div>
            <div className="w-10 h-2 bg-white/10 rounded-full overflow-hidden" title={`Shield ${hud.shield}`}>
              <div className="h-full bg-sky-400 transition-all" style={{ width: `${(hud.shield / 50) * 100}%` }} />
            </div>
          </div>
          <span className="text-[11px] font-semibold text-zinc-300">
            {hud.aliveCount} Alive • {hud.kills} KOs
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          {/* Camera Zoom Selector */}
          <div className="flex items-center bg-white/5 border border-white/10 rounded-lg p-0.5">
            {([1, 2, 3] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => changeZoom(z)}
                className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                  zoom === z ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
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

      {/* Player-Centered Arena Canvas */}
      <div className="relative flex-1 w-full flex items-center justify-center p-1.5 sm:p-2 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onMouseMove={handleMouseMove}
          onMouseDown={(e) => {
            if (e.button === 2) actionQueueRef.current.grenade = true;
            else mouseRef.current.down = true;
          }}
          onMouseUp={() => { mouseRef.current.down = false; }}
          onMouseLeave={() => { mouseRef.current.down = false; }}
          onContextMenu={(e) => e.preventDefault()}
          className="w-auto h-auto max-w-full max-h-full object-contain aspect-[860/540] rounded-xl border border-white/15 shadow-2xl cursor-crosshair"
        />

        {/* Minimal Bottom-Left Active Weapon & Utility Pill */}
        <div className="hidden md:flex absolute bottom-4 left-4 items-center gap-2 bg-black/75 backdrop-blur-md border border-white/15 px-3 py-1.5 rounded-xl text-[11px]">
          <button
            type="button"
            onClick={() => { actionQueueRef.current.swapWeapon = true; }}
            className="font-bold text-amber-300 hover:underline"
            title="Switch Rifle / Scatter (Q)"
          >
            {hud.weapon === 'rifle' ? '1: Rifle' : '2: Scatter'}
          </button>
          <span className="font-mono text-white">
            {hud.reloading ? 'Reload...' : `${hud.ammo}/${hud.maxAmmo}`}
          </span>
          <span className="text-white/20">|</span>
          <button
            type="button"
            onClick={() => { actionQueueRef.current.grenade = true; }}
            className="flex items-center gap-1 text-orange-300"
            title="Toss Grenade (G / Right-Click)"
          >
            <Flame size={12} /> ×{hud.grenades} [G]
          </button>
          <span className="text-white/20">|</span>
          <span className={hud.dashReady ? 'text-emerald-300' : 'text-zinc-500'}>Dash [Space]</span>
        </div>

        {/* Mobile Dual Joysticks + Compact Action Pills */}
        <div className="md:hidden absolute bottom-3 left-3 right-3 flex items-end justify-between pointer-events-none select-none touch-none">
          <div
            onTouchStart={(e) => { e.preventDefault(); handleJoyTouch(e, 'move'); }}
            onTouchMove={(e) => { e.preventDefault(); handleJoyTouch(e, 'move'); }}
            onTouchEnd={() => { joyMoveRef.current = { dx: 0, dy: 0 }; }}
            onTouchCancel={() => { joyMoveRef.current = { dx: 0, dy: 0 }; }}
            className="pointer-events-auto w-24 h-24 rounded-full bg-white/10 border border-white/25 backdrop-blur-sm flex items-center justify-center touch-none"
          >
            <span className="text-[10px] font-bold text-white/75">MOVE</span>
          </div>

          <div className="pointer-events-auto flex flex-col gap-1.5 touch-none">
            <div className="flex gap-1.5">
              <button
                type="button"
                onPointerDown={(e) => { e.preventDefault(); actionQueueRef.current.swapWeapon = true; }}
                className="px-2.5 py-1.5 rounded-full bg-amber-600/90 text-white text-[10px] font-bold touch-none"
              >
                {hud.weapon === 'rifle' ? 'Rifle' : 'Scatter'}
              </button>
              <button
                type="button"
                onPointerDown={(e) => { e.preventDefault(); actionQueueRef.current.grenade = true; }}
                className="px-2.5 py-1.5 rounded-full bg-orange-600/90 text-white text-[10px] font-bold touch-none"
              >
                Frag ×{hud.grenades}
              </button>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onPointerDown={(e) => { e.preventDefault(); actionQueueRef.current.dash = true; }}
                className="px-2.5 py-1.5 rounded-full bg-emerald-600/85 text-white text-[10px] font-bold touch-none"
              >
                Jet
              </button>
              <button
                type="button"
                onPointerDown={(e) => { e.preventDefault(); actionQueueRef.current.reload = true; }}
                className="px-2.5 py-1.5 rounded-full bg-zinc-700/90 text-white text-[10px] font-bold touch-none"
              >
                Reload
              </button>
            </div>
          </div>

          <div
            onTouchStart={(e) => { e.preventDefault(); handleJoyTouch(e, 'aim'); }}
            onTouchMove={(e) => { e.preventDefault(); handleJoyTouch(e, 'aim'); }}
            onTouchEnd={() => { joyAimRef.current = { dx: 0, dy: 0, active: false }; }}
            onTouchCancel={() => { joyAimRef.current = { dx: 0, dy: 0, active: false }; }}
            className="pointer-events-auto w-24 h-24 rounded-full bg-rose-500/20 border border-rose-400/40 backdrop-blur-sm flex items-center justify-center touch-none"
          >
            <Crosshair size={18} className="text-rose-300" />
          </div>
        </div>

        {/* Pause / Winner Overlay */}
        {(paused || hud.winnerName) && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <div className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              {hud.winnerName ? 'Survivor Crowned' : 'Paused'}
            </div>
            <div className="text-2xl font-extrabold text-white">
              {hud.winnerName ? `${hud.winnerName} Wins!` : 'Battleground Paused'}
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
                  onClick={resetArena}
                  className="px-5 py-2 rounded-full bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <RotateCcw size={14} /> Play Again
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
