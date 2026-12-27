'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Shield, Zap, RefreshCw, Crosshair } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordBattlegroundStat } from '@/lib/gameStats';

const ARENA_W = 860;
const ARENA_H = 540;
const PLAYER_RADIUS = 14;
const MAX_AMMO = 10;

interface Crate {
  x: number;
  y: number;
  w: number;
  h: number;
}

const CRATES: Crate[] = [
  { x: 180, y: 120, w: 68, h: 68 },
  { x: 612, y: 120, w: 68, h: 68 },
  { x: 180, y: 352, w: 68, h: 68 },
  { x: 612, y: 352, w: 68, h: 68 },
  { x: 390, y: 230, w: 80, h: 80 },
  { x: 380, y: 78, w: 100, h: 32 },
  { x: 380, y: 430, w: 100, h: 32 },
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
  ammo: number;
  reloadingUntil: number;
  dashCdUntil: number;
  shieldCdUntil: number;
  shieldActiveUntil: number;
  fireCdUntil: number;
  alive: boolean;
  kills: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerId: string;
  color: string;
  life: number;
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
  reloading: boolean;
  dashPct: number;
  shieldPct: number;
  aliveCount: number;
  winnerName: string | null;
  kills: number;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function circleRectResolve(cx: number, cy: number, r: number, rect: Crate) {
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

function spawnFighters(players: { id: string; name: string; color: string; isBot: boolean }[]): Fighter[] {
  const spawns: [number, number][] = [
    [90, 90], [770, 450], [770, 90], [90, 450],
    [430, 45], [430, 495], [70, 270], [790, 270],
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
      ammo: MAX_AMMO,
      reloadingUntil: 0,
      dashCdUntil: 0,
      shieldCdUntil: 0,
      shieldActiveUntil: 0,
      fireCdUntil: 0,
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
  const keysRef = useRef<Record<string, boolean>>({});
  const mouseRef = useRef({ x: ARENA_W / 2, y: ARENA_H / 2, down: false });
  const joyMoveRef = useRef({ dx: 0, dy: 0 });
  const joyAimRef = useRef({ dx: 0, dy: 0, active: false });
  const actionQueueRef = useRef({ reload: false, dash: false, shield: false });

  const simRef = useRef<{
    fighters: Fighter[];
    bullets: Bullet[];
    particles: Particle[];
    zoneRadius: number;
    winnerName: string | null;
    startedAt: number;
    shake: number;
    dmgFlash: number;
  }>({
    fighters: spawnFighters(room.players),
    bullets: [],
    particles: [],
    zoneRadius: 460,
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
    ammo: MAX_AMMO,
    reloading: false,
    dashPct: 100,
    shieldPct: 100,
    aliveCount: room.players.length,
    winnerName: null,
    kills: 0,
  });

  const resetArena = () => {
    const fresh = {
      fighters: spawnFighters(roomRef.current.players),
      bullets: [],
      particles: [],
      zoneRadius: 460,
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
          state: { fighters: fresh.fighters, bullets: [], zoneRadius: fresh.zoneRadius, winnerName: null },
        }),
        true,
        true
      );
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      keysRef.current[k] = true;
      if (k === 'r') actionQueueRef.current.reload = true;
      if (k === 'shift' || e.code === 'Space') {
        e.preventDefault();
        actionQueueRef.current.dash = true;
      }
      if (k === 'e') actionQueueRef.current.shield = true;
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

    const addBurst = (x: number, y: number, color: string, count = 8) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 50 + Math.random() * 140;
        simRef.current.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          life: 0.45,
          size: 2 + Math.random() * 2.5,
        });
      }
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const sim = simRef.current;

      // Local input read
      const k = keysRef.current;
      let moveX = (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0);
      let moveY = (k['s'] || k['arrowdown'] ? 1 : 0) - (k['w'] || k['arrowup'] ? 1 : 0);
      if (Math.hypot(joyMoveRef.current.dx, joyMoveRef.current.dy) > 0.1) {
        moveX = joyMoveRef.current.dx;
        moveY = joyMoveRef.current.dy;
      }
      const mag = Math.hypot(moveX, moveY);
      if (mag > 1) {
        moveX /= mag;
        moveY /= mag;
      }

      const localFighter = sim.fighters.find((f) => f.id === playerId);
      const localAngle = joyAimRef.current.active
        ? Math.atan2(joyAimRef.current.dy, joyAimRef.current.dx)
        : localFighter
        ? Math.atan2(mouseRef.current.y - localFighter.y, mouseRef.current.x - localFighter.x)
        : 0;
      const firing = mouseRef.current.down || joyAimRef.current.active;

      const wantedReload = actionQueueRef.current.reload;
      const wantedDash = actionQueueRef.current.dash;
      const wantedShield = actionQueueRef.current.shield;
      actionQueueRef.current = { reload: false, dash: false, shield: false };

      if (!isHost) {
        if (now - lastNetPush > 45) {
          lastNetPush = now;
          pushInput({
            mx: moveX,
            my: moveY,
            angle: localAngle,
            fire: firing,
            reload: wantedReload,
            dash: wantedDash,
            shield: wantedShield,
          });
        }
        const remoteState = roomRef.current.state as
          | { fighters?: Fighter[]; bullets?: Bullet[]; zoneRadius?: number; winnerName?: string | null }
          | null;
        if (remoteState?.fighters) {
          sim.fighters = remoteState.fighters;
          sim.bullets = remoteState.bullets || [];
          sim.zoneRadius = remoteState.zoneRadius ?? sim.zoneRadius;
          sim.winnerName = remoteState.winnerName ?? null;
        }
      } else {
        // Host Authoritative Simulation @ 60 FPS
        if (!sim.winnerName) {
          sim.zoneRadius = Math.max(90, sim.zoneRadius - dt * 6.5);
        }

        const cx = ARENA_W / 2;
        const cy = ARENA_H / 2;

        for (const f of sim.fighters) {
          if (!f.alive) continue;

          let mx = 0;
          let my = 0;
          let ang = f.angle;
          let wantsFire = false;
          let reqReload = false;
          let reqDash = false;
          let reqShield = false;

          if (f.id === playerId) {
            mx = moveX;
            my = moveY;
            ang = localAngle;
            wantsFire = firing;
            reqReload = wantedReload;
            reqDash = wantedDash;
            reqShield = wantedShield;
          } else if (f.isBot) {
            const enemies = sim.fighters.filter((e) => e.id !== f.id && e.alive);
            const target = enemies.sort(
              (a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y)
            )[0];
            if (target) {
              const dist = Math.hypot(target.x - f.x, target.y - f.y);
              const baseAng = Math.atan2(target.y - f.y, target.x - f.x);
              // Organic human-like aim wobble instead of pixel-perfect aimbot
              const wobble = Math.sin(now / 260 + f.x * 0.03) * 0.13;
              ang = baseAng + wobble;
              const distFromCenter = Math.hypot(f.x - cx, f.y - cy);
              if (distFromCenter > sim.zoneRadius - 40) {
                const toCenter = Math.atan2(cy - f.y, cx - f.x);
                mx = Math.cos(toCenter);
                my = Math.sin(toCenter);
              } else if (dist > 205) {
                mx = Math.cos(baseAng);
                my = Math.sin(baseAng);
              } else {
                const strafe = baseAng + Math.PI / 2;
                mx = Math.cos(strafe) * Math.sin(now / 650 + f.x * 0.01);
                my = Math.sin(strafe) * Math.sin(now / 650 + f.x * 0.01);
              }
              // Crate bump recovery so bots smoothly slide around obstacles
              if (CRATES.some((cr) => circleRectResolve(f.x + mx * 18, f.y + my * 18, PLAYER_RADIUS, cr).hit)) {
                const tangent = Math.atan2(my, mx) + (f.name.length % 2 === 0 ? Math.PI / 2 : -Math.PI / 2);
                mx = Math.cos(tangent);
                my = Math.sin(tangent);
              }
              wantsFire = dist < 395 && now > sim.startedAt + 1500;
              if (f.hp < 50 && now > f.shieldCdUntil) reqShield = true;
            }
          } else {
            const remoteIn = roomRef.current.inputs?.[f.id]?.data as
              | { mx?: number; my?: number; angle?: number; fire?: boolean; reload?: boolean; dash?: boolean; shield?: boolean }
              | undefined;
            if (remoteIn) {
              mx = clamp(remoteIn.mx || 0, -1, 1);
              my = clamp(remoteIn.my || 0, -1, 1);
              ang = remoteIn.angle ?? f.angle;
              wantsFire = Boolean(remoteIn.fire);
              reqReload = Boolean(remoteIn.reload);
              reqDash = Boolean(remoteIn.dash);
              reqShield = Boolean(remoteIn.shield);
            }
          }

          f.angle = ang;

          if (reqReload && f.ammo < MAX_AMMO && now > f.reloadingUntil) {
            f.reloadingUntil = now + 950;
          }
          if (f.reloadingUntil > 0 && now >= f.reloadingUntil) {
            f.ammo = MAX_AMMO;
            f.reloadingUntil = 0;
          }

          if (reqDash && now > f.dashCdUntil && (mx !== 0 || my !== 0)) {
            f.dashCdUntil = now + 2600;
            f.vx += mx * 540;
            f.vy += my * 540;
            if (f.id === playerId) playSfx('boost');
            addBurst(f.x, f.y, f.color, 6);
          }

          if (reqShield && now > f.shieldCdUntil) {
            f.shieldActiveUntil = now + 1800;
            f.shieldCdUntil = now + 5200;
          }

          const moveSpeed = 205;
          f.vx = f.vx * Math.pow(0.08, dt) + mx * moveSpeed;
          f.vy = f.vy * Math.pow(0.08, dt) + my * moveSpeed;
          f.x = clamp(f.x + f.vx * dt, PLAYER_RADIUS + 6, ARENA_W - PLAYER_RADIUS - 6);
          f.y = clamp(f.y + f.vy * dt, PLAYER_RADIUS + 6, ARENA_H - PLAYER_RADIUS - 6);

          for (const crate of CRATES) {
            const res = circleRectResolve(f.x, f.y, PLAYER_RADIUS, crate);
            f.x = res.x;
            f.y = res.y;
          }

          // Shrinking safe zone damage
          if (Math.hypot(f.x - cx, f.y - cy) > sim.zoneRadius) {
            f.hp = Math.max(0, f.hp - dt * 13);
            if (f.hp <= 0) {
              f.alive = false;
              addBurst(f.x, f.y, '#ef4444', 18);
            }
          }

          if (wantsFire && now > f.fireCdUntil && now > f.reloadingUntil && now > sim.startedAt + 1500) {
            if (f.ammo > 0) {
              f.ammo -= 1;
              f.fireCdUntil = now + (f.isBot ? 235 : 170);
              if (f.id === playerId) {
                playSfx('shoot');
                sim.shake = Math.min(4, sim.shake + 1.4);
              }
              const speed = 580;
              sim.bullets.push({
                x: f.x + Math.cos(f.angle) * (PLAYER_RADIUS + 6),
                y: f.y + Math.sin(f.angle) * (PLAYER_RADIUS + 6),
                vx: Math.cos(f.angle) * speed,
                vy: Math.sin(f.angle) * speed,
                ownerId: f.id,
                color: f.color,
                life: 1.5,
              });
              if (f.ammo === 0) f.reloadingUntil = now + 950;
            }
          }
        }

        // Update bullets
        const nextBullets: Bullet[] = [];
        for (const b of sim.bullets) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;
          if (b.life <= 0 || b.x < 0 || b.x > ARENA_W || b.y < 0 || b.y > ARENA_H) continue;

          if (CRATES.some((cr) => b.x >= cr.x && b.x <= cr.x + cr.w && b.y >= cr.y && b.y <= cr.y + cr.h)) {
            addBurst(b.x, b.y, '#94a3b8', 4);
            continue;
          }

          let hitFighter = false;
          for (const target of sim.fighters) {
            if (!target.alive || target.id === b.ownerId) continue;
            if (Math.hypot(b.x - target.x, b.y - target.y) <= PLAYER_RADIUS + 4) {
              hitFighter = true;
              const shieldBubble = now < target.shieldActiveUntil;
              const dmg = shieldBubble ? 5 : 17;
              if (target.id === playerId) {
                playSfx('hit');
                sim.shake = Math.min(10, sim.shake + 5.5);
                sim.dmgFlash = 0.45;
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
              addBurst(b.x, b.y, shieldBubble ? '#38bdf8' : '#fb7185', 7);
              if (target.hp <= 0) {
                target.hp = 0;
                target.alive = false;
                const shooter = sim.fighters.find((s) => s.id === b.ownerId);
                if (shooter) shooter.kills += 1;
                addBurst(target.x, target.y, target.color, 20);
              }
              break;
            }
          }
          if (!hitFighter) nextBullets.push(b);
        }
        sim.bullets = nextBullets;

        const aliveNow = sim.fighters.filter((f) => f.alive);
        if (aliveNow.length <= 1 && !sim.winnerName && sim.fighters.length > 1) {
          sim.winnerName = aliveNow[0]?.name || 'Draw';
          const me = sim.fighters.find((f) => f.id === playerId);
          const myWon = aliveNow[0]?.id === playerId;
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
                zoneRadius: sim.zoneRadius,
                winnerName: sim.winnerName,
              },
            }),
            true
          );
        }
      }

      // Decay camera shake & flash + Particles update
      sim.shake = Math.max(0, sim.shake - dt * 28);
      sim.dmgFlash = Math.max(0, sim.dmgFlash - dt * 1.6);
      sim.particles = sim.particles
        .map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, life: p.life - dt }))
        .filter((p) => p.life > 0);

      // Render Arena Canvas (HiDPI crisp)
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
        const sx = sim.shake > 0 ? (Math.random() - 0.5) * sim.shake * 2 : 0;
        const sy = sim.shake > 0 ? (Math.random() - 0.5) * sim.shake * 2 : 0;
        ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
        ctx.fillStyle = '#090d14';
        ctx.fillRect(-12, -12, ARENA_W + 24, ARENA_H + 24);

        // Tactical Grid
        ctx.strokeStyle = 'rgba(255,255,255,0.045)';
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

        // Danger Gas Outer Tint + Safe Zone Ring
        ctx.save();
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(ARENA_W / 2, ARENA_H / 2, sim.zoneRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Crates Cover
        for (const cr of CRATES) {
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(cr.x, cr.y, cr.w, cr.h, 8);
          ctx.fill();
          ctx.stroke();
        }

        // Bullets
        for (const b of sim.bullets) {
          ctx.save();
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Fighters with smooth interpolation for non-host remote rendering
        for (const f of sim.fighters) {
          if (!f.alive) continue;
          let rx = f.x;
          let ry = f.y;
          let rAng = f.angle;
          if (!isHost && f.id !== playerId) {
            const prev = remoteInterpRef.current[f.id] || { x: f.x, y: f.y, angle: f.angle };
            rx = prev.x + (f.x - prev.x) * 0.35;
            ry = prev.y + (f.y - prev.y) * 0.35;
            rAng = f.angle;
            remoteInterpRef.current[f.id] = { x: rx, y: ry, angle: rAng };
          }

          if (now < f.shieldActiveUntil) {
            ctx.save();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(rx, ry, PLAYER_RADIUS + 7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(rAng);
          ctx.fillStyle = f.color;
          ctx.shadowColor = f.color;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(6, -3, 15, 6);
          ctx.restore();

          // Name & HP bar
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.name, rx, ry - 26);

          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(rx - 18, ry - 22, 36, 4);
          ctx.fillStyle = f.hp > 40 ? '#22c55e' : '#ef4444';
          ctx.fillRect(rx - 18, ry - 22, 36 * (f.hp / 100), 4);
        }

        for (const p of sim.particles) {
          ctx.globalAlpha = Math.max(0, p.life * 2);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (sim.dmgFlash > 0) {
          ctx.fillStyle = `rgba(244, 63, 94, ${sim.dmgFlash * 0.45})`;
          ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        }
        const elapsedStart = now - sim.startedAt;
        if (elapsedStart < 1700 && !sim.winnerName) {
          const label = elapsedStart < 550 ? '3' : elapsedStart < 1100 ? '2' : elapsedStart < 1450 ? '1' : 'FIGHT!';
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(0, 0, ARENA_W, ARENA_H);
          ctx.font = '900 44px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = label === 'FIGHT!' ? '#34d399' : '#fbbf24';
          ctx.fillText(label, ARENA_W / 2, ARENA_H / 2);
          ctx.restore();
        }
      }

      if (now - lastHudSync > 90) {
        lastHudSync = now;
        const me = sim.fighters.find((f) => f.id === playerId);
        if (me) {
          setHud({
            hp: Math.round(me.hp),
            shield: Math.round(me.shield),
            ammo: me.ammo,
            reloading: me.reloadingUntil > now,
            dashPct: me.dashCdUntil <= now ? 100 : Math.max(0, Math.round(100 - ((me.dashCdUntil - now) / 2600) * 100)),
            shieldPct:
              me.shieldCdUntil <= now ? 100 : Math.max(0, Math.round(100 - ((me.shieldCdUntil - now) / 5200) * 100)),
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
    mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * ARENA_W;
    mouseRef.current.y = ((e.clientY - rect.top) / rect.height) * ARENA_H;
  };

  const handleJoyTouch = (
    e: React.TouchEvent<HTMLDivElement>,
    target: 'move' | 'aim'
  ) => {
    const t = e.touches[0];
    if (!t) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = clamp((t.clientX - (rect.left + rect.width / 2)) / (rect.width / 2), -1, 1);
    const dy = clamp((t.clientY - (rect.top + rect.height / 2)) / (rect.height / 2), -1, 1);
    if (target === 'move') joyMoveRef.current = { dx, dy };
    else joyAimRef.current = { dx, dy, active: Math.hypot(dx, dy) > 0.15 };
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#080b10] text-zinc-100 overflow-hidden select-none">
      {/* Compact HUD Bar */}
      <div className="px-3 py-2 bg-[#121722] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15">
            <ArrowLeft size={14} />
          </button>
          <span className="font-bold text-orange-400">Battleground</span>
          <span className="text-[11px] text-zinc-400">Alive: {hud.aliveCount} • Kills: {hud.kills}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400">HP</span>
            <div className="w-16 h-2 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${hud.hp}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400">Shield</span>
            <div className="w-12 h-2 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-sky-400 transition-all" style={{ width: `${(hud.shield / 50) * 100}%` }} />
            </div>
          </div>
          <span className="px-2 py-0.5 rounded bg-white/10 font-mono">
            {hud.reloading ? 'Reloading...' : `${hud.ammo}/${MAX_AMMO}`}
          </span>
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      {/* Arena Viewport */}
      <div className="relative flex-1 w-full flex items-center justify-center p-2 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={ARENA_W}
          height={ARENA_H}
          onMouseMove={handleMouseMove}
          onMouseDown={() => { mouseRef.current.down = true; }}
          onMouseUp={() => { mouseRef.current.down = false; }}
          onMouseLeave={() => { mouseRef.current.down = false; }}
          className="w-auto h-auto max-w-full max-h-full object-contain aspect-[860/540] rounded-xl border border-white/15 shadow-2xl cursor-crosshair"
        />

        {/* Desktop Ability Cooldown Pills */}
        <div className="hidden md:flex absolute bottom-4 left-1/2 -translate-x-1/2 items-center gap-2.5 bg-black/75 border border-white/15 px-3.5 py-1.5 rounded-full text-[11px]">
          <button
            onClick={() => { actionQueueRef.current.dash = true; }}
            className="flex items-center gap-1 text-amber-300"
          >
            <Zap size={12} /> Dash [Shift]: {hud.dashPct}%
          </button>
          <span className="text-white/20">|</span>
          <button
            onClick={() => { actionQueueRef.current.shield = true; }}
            className="flex items-center gap-1 text-sky-300"
          >
            <Shield size={12} /> Shield [E]: {hud.shieldPct}%
          </button>
          <span className="text-white/20">|</span>
          <button
            onClick={() => { actionQueueRef.current.reload = true; }}
            className="flex items-center gap-1 text-zinc-300"
          >
            <RefreshCw size={12} /> Reload [R]
          </button>
        </div>

        {/* Mobile Dual Virtual Joysticks + Action Buttons */}
        <div className="md:hidden absolute bottom-3 left-3 right-3 flex items-end justify-between pointer-events-none select-none touch-none">
          <div
            onTouchStart={(e) => { e.preventDefault(); handleJoyTouch(e, 'move'); }}
            onTouchMove={(e) => { e.preventDefault(); handleJoyTouch(e, 'move'); }}
            onTouchEnd={() => { joyMoveRef.current = { dx: 0, dy: 0 }; }}
            onTouchCancel={() => { joyMoveRef.current = { dx: 0, dy: 0 }; }}
            className="pointer-events-auto w-24 h-24 rounded-full bg-white/10 border border-white/25 backdrop-blur-sm flex items-center justify-center touch-none select-none"
          >
            <span className="text-[10px] font-bold text-white/70">MOVE</span>
          </div>

          <div className="pointer-events-auto flex flex-col gap-1.5 touch-none">
            <button type="button" onPointerDown={(e) => { e.preventDefault(); actionQueueRef.current.dash = true; }} className="px-3 py-1.5 rounded-full bg-amber-600/85 active:bg-amber-500 text-white text-[10px] font-bold touch-none">
              Dash
            </button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); actionQueueRef.current.shield = true; }} className="px-3 py-1.5 rounded-full bg-sky-600/85 active:bg-sky-500 text-white text-[10px] font-bold touch-none">
              Shield
            </button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); actionQueueRef.current.reload = true; }} className="px-3 py-1.5 rounded-full bg-zinc-700/90 active:bg-zinc-600 text-white text-[10px] font-bold touch-none">
              Reload
            </button>
          </div>

          <div
            onTouchStart={(e) => { e.preventDefault(); handleJoyTouch(e, 'aim'); }}
            onTouchMove={(e) => { e.preventDefault(); handleJoyTouch(e, 'aim'); }}
            onTouchEnd={() => { joyAimRef.current = { dx: 0, dy: 0, active: false }; }}
            onTouchCancel={() => { joyAimRef.current = { dx: 0, dy: 0, active: false }; }}
            className="pointer-events-auto w-24 h-24 rounded-full bg-rose-500/20 border border-rose-400/40 backdrop-blur-sm flex items-center justify-center touch-none select-none"
          >
            <Crosshair size={18} className="text-rose-300" />
          </div>
        </div>

        {/* Winner Overlay */}
        {hud.winnerName && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <div className="text-xs uppercase tracking-widest text-amber-400 font-bold">Match Over</div>
            <div className="text-2xl font-extrabold text-white">{hud.winnerName} Wins!</div>
            {isHost ? (
              <button
                type="button"
                onClick={resetArena}
                className="px-5 py-2 rounded-full bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw size={14} /> Play Again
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
