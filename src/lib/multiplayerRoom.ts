'use client';
import { connectRoomMqtt } from './mqttTransport';

export type SinglePlayerGameId =
  | 'chess'
  | 'minesweeper'
  | 'tetris'
  | 'snake'
  | 'game2048'
  | 'typing-trainer';

export type MultiplayerGameId =
  | 'impostor'
  | 'battleground'
  | 'drift-racing'
  | 'tron-arena'
  | 'connect4'
  | 'dots-boxes'
  | 'battleship'
  | 'spy-words'
  | 'wordle-duel'
  | 'type-racer';

export type GameId = SinglePlayerGameId | MultiplayerGameId;

export interface RoomPlayer {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  color: string;
  team?: 'red' | 'blue';
  role?: 'spymaster' | 'operative';
  lastSeen?: number;
}

export interface RoomSnapshot<TState = unknown> {
  code: string;
  gameId: MultiplayerGameId;
  phase: 'lobby' | 'playing';
  hostId: string;
  players: RoomPlayer[];
  state: TState | null;
  inputs: Record<string, { data: unknown; ts: number }>;
  seq: number;
  updatedAt: number;
}

export const PLAYER_COLORS = [
  '#38bdf8',
  '#f43f5e',
  '#34d399',
  '#fbbf24',
  '#a78bfa',
  '#fb923c',
  '#f472b6',
  '#22d3ee',
];

export const BOT_NAMES = ['NovaBot', 'PixelAI', 'Vortex', 'ByteFox', 'Echo9', 'HyperBot', 'Zeta'];

const LOCAL_ROOM_PREFIX = 'pritam_os_mp_room_';

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function getOrCreateClientPlayerId(): string {
  if (typeof window === 'undefined') return 'ssr-player';
  let id = sessionStorage.getItem('pritam_os_mp_player_id');
  if (!id) {
    id = `p-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
    sessionStorage.setItem('pritam_os_mp_player_id', id);
  }
  return id;
}

export function readLocalRoom(code: string): RoomSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${LOCAL_ROOM_PREFIX}${code}`);
    if (!raw) return null;
    return JSON.parse(raw) as RoomSnapshot;
  } catch {
    return null;
  }
}

export function writeLocalRoom(room: RoomSnapshot) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${LOCAL_ROOM_PREFIX}${room.code}`, JSON.stringify(room));
  } catch {
    /* ignore quota */
  }
}

export function broadcastRoomMessage(code: string, payload: unknown) {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(`pritam_os_room_${code}`);
    ch.postMessage(payload);
    ch.close();
  } catch {
    /* ignore */
  }
}

export async function createRoomRemoteOrLocal(params: {
  gameId: MultiplayerGameId;
  playerId: string;
  playerName: string;
}): Promise<RoomSnapshot> {
  const code = generateRoomCode();
  const initialRoom: RoomSnapshot = {
    code,
    gameId: params.gameId,
    phase: 'lobby',
    hostId: params.playerId,
    players: [
      {
        id: params.playerId,
        name: params.playerName.trim() || 'Player 1',
        isHost: true,
        isBot: false,
        ready: true,
        color: PLAYER_COLORS[0],
        lastSeen: Date.now(),
      },
    ],
    state: null,
    inputs: {},
    seq: 1,
    updatedAt: Date.now(),
  };

  writeLocalRoom(initialRoom);

  try {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        code,
        gameId: params.gameId,
        playerId: params.playerId,
        playerName: params.playerName,
        color: PLAYER_COLORS[0],
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.room) {
        writeLocalRoom(data.room);
        return data.room;
      }
    }
  } catch {
    /* local + MQTT active inside ActiveRoomView */
  }

  return initialRoom;
}

export async function joinRoomRemoteOrLocal(params: {
  code: string;
  playerId: string;
  playerName: string;
}): Promise<{ room: RoomSnapshot | null; error?: string }> {
  const cleanCode = params.code.trim().toUpperCase();
  if (!cleanCode) return { room: null, error: 'Enter a room code' };

  const name = params.playerName.trim() || 'Player';
  const color = PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)];

  // 1. Check same-device local storage first
  const local = readLocalRoom(cleanCode);
  if (local) {
    const existing = local.players.find((p) => p.id === params.playerId);
    if (!existing && local.players.length < 8) {
      local.players.push({ id: params.playerId, name, isHost: false, isBot: false, ready: true, color, lastSeen: Date.now() });
    }
    local.seq += 1;
    local.updatedAt = Date.now();
    writeLocalRoom(local);
    broadcastRoomMessage(cleanCode, { type: 'room-update', room: local });
  }

  // 2. Try REST API (works when both devices hit same Node instance / Render)
  try {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'join',
        code: cleanCode,
        playerId: params.playerId,
        playerName: name,
        color,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.room) {
        writeLocalRoom(data.room);
        broadcastRoomMessage(cleanCode, { type: 'room-update', room: data.room });
        return { room: data.room };
      }
    }
  } catch {
    /* fallback below */
  }

  if (local) return { room: local };

  // 3. Cross-device serverless fallback via MQTT-over-WSS handshake with Host
  const mqttResolved = await new Promise<RoomSnapshot | null>((resolve) => {
    let settled = false;
    const finish = (snap: RoomSnapshot | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      conn.close();
      resolve(snap);
    };

    const conn = connectRoomMqtt(
      cleanCode,
      (subTopic, payload) => {
        const msg = payload as { type?: string; room?: RoomSnapshot } | null;
        if (subTopic === 'sync' && msg?.type === 'room-update' && msg.room?.code === cleanCode) {
          const r = msg.room;
          if (!r.players.some((p) => p.id === params.playerId) && r.players.length < 8) {
            r.players = [...r.players, { id: params.playerId, name, isHost: false, isBot: false, ready: true, color, lastSeen: Date.now() }];
          }
          finish(r);
        }
      },
      (isConnected) => {
        if (isConnected) {
          conn.publish('ctrl', {
            type: 'join-request',
            player: { id: params.playerId, name, isHost: false, isBot: false, ready: true, color, lastSeen: Date.now() },
          });
        }
      }
    );

    const timer = setTimeout(() => finish(null), 2600);
  });

  if (mqttResolved) {
    writeLocalRoom(mqttResolved);
    return { room: mqttResolved };
  }

  return {
    room: null,
    error: `Room "${cleanCode}" not found. Ask the Host to keep their lobby open and check the 6-character code.`,
  };
}
