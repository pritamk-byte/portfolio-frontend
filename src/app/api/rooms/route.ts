import { NextResponse } from 'next/server';

interface StoredRoomPlayer {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  color: string;
  lastSeen: number;
}

interface StoredRoom {
  code: string;
  gameId: string;
  phase: 'lobby' | 'playing';
  hostId: string;
  players: StoredRoomPlayer[];
  state: Record<string, unknown> | null;
  inputs: Record<string, { data: unknown; ts: number }>;
  seq: number;
  updatedAt: number;
}

const ROOM_TTL_MS = 30 * 60 * 1000;
const MAX_ROOMS = 300;
const CODE_RE = /^[A-Z0-9]{4,8}$/;

const globalStore = globalThis as unknown as {
  __pritamOsRooms?: Map<string, StoredRoom>;
};
const rooms: Map<string, StoredRoom> =
  globalStore.__pritamOsRooms || (globalStore.__pritamOsRooms = new Map<string, StoredRoom>());

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n<>]/g, '').trim().slice(0, maxLen);
}

function pruneExpired() {
  const cutoff = Date.now() - ROOM_TTL_MS;
  for (const [key, room] of rooms.entries()) {
    if (room.updatedAt < cutoff) rooms.delete(key);
  }
}

export async function GET(request: Request) {
  pruneExpired();
  const { searchParams } = new URL(request.url);
  const code = sanitizeText(searchParams.get('code'), 8).toUpperCase();
  if (!CODE_RE.test(code)) {
    return NextResponse.json({ error: 'Invalid room code' }, { status: 400 });
  }
  const room = rooms.get(code);
  if (!room) {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  }
  return NextResponse.json({ room });
}

export async function POST(request: Request) {
  pruneExpired();
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const action = sanitizeText(body.action, 24);
    const code = sanitizeText(body.code, 8).toUpperCase();
    const playerId = sanitizeText(body.playerId, 48);

    if (!CODE_RE.test(code) || !playerId) {
      return NextResponse.json({ error: 'Missing or invalid room parameters' }, { status: 400 });
    }

    const now = Date.now();

    if (action === 'create') {
      if (rooms.size >= MAX_ROOMS) {
        const oldest = Array.from(rooms.keys())[0];
        if (oldest) rooms.delete(oldest);
      }
      const name = sanitizeText(body.playerName, 24) || 'Host';
      const gameId = sanitizeText(body.gameId, 32) || 'battleground';
      const color = sanitizeText(body.color, 16) || '#38bdf8';

      const room: StoredRoom = {
        code,
        gameId,
        phase: 'lobby',
        hostId: playerId,
        players: [{ id: playerId, name, isHost: true, isBot: false, ready: true, color, lastSeen: now }],
        state: null,
        inputs: {},
        seq: 1,
        updatedAt: now,
      };
      rooms.set(code, room);
      return NextResponse.json({ room });
    }

    const room = rooms.get(code);
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (action === 'join') {
      const name = sanitizeText(body.playerName, 24) || 'Player';
      const color = sanitizeText(body.color, 16) || '#34d399';
      const existing = room.players.find((p) => p.id === playerId);
      if (existing) {
        existing.name = name;
        existing.lastSeen = now;
      } else if (room.players.length < 8) {
        room.players.push({ id: playerId, name, isHost: false, isBot: false, ready: true, color, lastSeen: now });
      }
      room.seq += 1;
      room.updatedAt = now;
      return NextResponse.json({ room });
    }

    if (action === 'toggle-ready') {
      const target = room.players.find((p) => p.id === playerId);
      if (target) {
        target.ready = typeof body.ready === 'boolean' ? body.ready : !target.ready;
        target.lastSeen = now;
        room.seq += 1;
        room.updatedAt = now;
      }
      return NextResponse.json({ room });
    }

    if (action === 'leave') {
      room.players = room.players.filter((p) => p.id !== playerId);
      delete room.inputs[playerId];
      if (room.players.filter((p) => !p.isBot).length === 0) {
        rooms.delete(code);
        return NextResponse.json({ closed: true });
      }
      if (room.hostId === playerId && room.players.length > 0) {
        const nextHost = room.players.find((p) => !p.isBot) || room.players[0];
        room.hostId = nextHost.id;
        room.players = room.players.map((p) => ({ ...p, isHost: p.id === nextHost.id }));
      }
      room.seq += 1;
      room.updatedAt = now;
      return NextResponse.json({ room });
    }

    if (action === 'sync-room' && room.hostId === playerId) {
      if (typeof body.gameId === 'string') room.gameId = sanitizeText(body.gameId, 32);
      if (body.phase === 'lobby' || body.phase === 'playing') room.phase = body.phase;
      if (Array.isArray(body.players)) {
        room.players = body.players.slice(0, 8).map((p: StoredRoomPlayer) => ({
          id: sanitizeText(p.id, 48),
          name: sanitizeText(p.name, 24) || 'Player',
          isHost: Boolean(p.isHost),
          isBot: Boolean(p.isBot),
          ready: p.ready !== false,
          color: sanitizeText(p.color, 16) || '#38bdf8',
          lastSeen: now,
        }));
      }
      if (body.state !== undefined) room.state = body.state;
      room.seq += 1;
      room.updatedAt = now;
      return NextResponse.json({ room });
    }

    if (action === 'push-state') {
      const serialized = JSON.stringify(body.state || {});
      if (serialized.length > 65000) {
        return NextResponse.json({ error: 'State payload too large' }, { status: 413 });
      }
      room.state = body.state;
      room.seq += 1;
      room.updatedAt = now;
      return NextResponse.json({ room });
    }

    if (action === 'push-input') {
      room.inputs[playerId] = { data: body.input, ts: now };
      room.updatedAt = now;
      return NextResponse.json({ ok: true, seq: room.seq });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Room service error' }, { status: 500 });
  }
}
