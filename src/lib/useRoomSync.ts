'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  readLocalRoom,
  writeLocalRoom,
  broadcastRoomMessage,
  type RoomPlayer,
  type RoomSnapshot,
} from './multiplayerRoom';
import { connectRoomMqtt, type RoomTransportConnection } from './mqttTransport';

export function useRoomChannel<TState = unknown>(
  initialRoom: RoomSnapshot<TState>,
  playerId: string
) {
  const [room, setRoom] = useState<RoomSnapshot<TState>>(initialRoom);
  const [transportConnected, setTransportConnected] = useState(false);

  const roomRef = useRef<RoomSnapshot<TState>>(initialRoom);
  roomRef.current = room;

  const lastRemoteStatePushRef = useRef(0);
  const lastRemoteInputPushRef = useRef(0);
  const mqttRef = useRef<RoomTransportConnection | null>(null);
  const presenceRef = useRef<Record<string, number>>({});
  const joinedAtRef = useRef(Date.now());

  useEffect(() => {
    const now = Date.now();
    for (const p of initialRoom.players) {
      if (!p.isBot && !presenceRef.current[p.id]) {
        presenceRef.current[p.id] = p.lastSeen || now;
      }
    }
  }, [initialRoom.players]);

  const mergeRemoteInputs = useCallback(
    (incomingInputs: Record<string, { data: unknown; ts: number }> | undefined) => {
      if (!incomingInputs) return;
      setRoom((prev) => {
        let changed = false;
        const merged = { ...prev.inputs };
        for (const [pid, entry] of Object.entries(incomingInputs)) {
          if (pid === playerId) continue;
          const existingTs = merged[pid]?.ts || 0;
          if (entry && entry.ts > existingTs) {
            merged[pid] = entry;
            changed = true;
          }
        }
        return changed ? { ...prev, inputs: merged } : prev;
      });
    },
    [playerId]
  );

  const applyIncoming = useCallback(
    (incoming: RoomSnapshot<TState>) => {
      if (!incoming || incoming.code !== roomRef.current.code) return;
      mergeRemoteInputs(incoming.inputs);

      setRoom((prev) => {
        // Ignore stale snapshots unless timestamp is strictly newer or sequence advanced
        const isHostSelf = prev.hostId === playerId;
        const incomingFromHost = incoming.hostId === prev.hostId;
        const newerByTime = incoming.updatedAt > prev.updatedAt + 20;
        const newerBySeq = incoming.seq > prev.seq;

        if (!newerBySeq && !newerByTime) return prev;

        // If host is running continuous real-time canvas game, host keeps its own authoritative physics
        if (isHostSelf && incomingFromHost && prev.phase === 'playing' && !newerByTime) {
          return prev;
        }

        const mergedPlayers =
          incoming.players.length >= prev.players.length || newerBySeq ? incoming.players : prev.players;

        // Concurrent per-player state preservation for Wordle Duel & Type Racer Duel
        let mergedState = incoming.state;
        if (incoming.gameId === 'wordle-duel' && prev.state && incoming.state) {
          const ps = prev.state as { targetWord?: string; attempts?: Record<string, { guesses: string[]; solved: boolean; solvedAt: number | null }>; winnerName?: string | null };
          const is = incoming.state as typeof ps;
          if (ps.targetWord === is.targetWord && ps.attempts && is.attempts) {
            const combined: Record<string, { guesses: string[]; solved: boolean; solvedAt: number | null }> = { ...is.attempts };
            for (const [pid, pa] of Object.entries(ps.attempts)) {
              const ia = combined[pid];
              if (!ia || pa.guesses.length > ia.guesses.length || (pa.solved && !ia.solved)) {
                combined[pid] = pa;
              }
            }
            mergedState = { ...is, attempts: combined, winnerName: is.winnerName || ps.winnerName || null } as TState;
          }
        } else if (incoming.gameId === 'type-racer' && prev.state && incoming.state) {
          const ps = prev.state as { startedAt?: number; racers?: Record<string, { progressPct: number; wpm: number; accuracy: number; finishedAt: number | null }>; winnerName?: string | null };
          const is = incoming.state as typeof ps;
          if (ps.startedAt === is.startedAt && ps.racers && is.racers) {
            const combined = { ...is.racers };
            for (const [pid, pr] of Object.entries(ps.racers)) {
              const ir = combined[pid];
              if (!ir || pr.progressPct > ir.progressPct || (pr.finishedAt && !ir.finishedAt)) {
                combined[pid] = pr;
              }
            }
            mergedState = { ...is, racers: combined, winnerName: is.winnerName || ps.winnerName || null } as TState;
          }
        }

        const next: RoomSnapshot<TState> = {
          ...incoming,
          state: mergedState,
          players: mergedPlayers,
          inputs: { ...prev.inputs, ...incoming.inputs },
        };
        writeLocalRoom(next);
        return next;
      });
    },
    [playerId, mergeRemoteInputs]
  );

  useEffect(() => {
    const code = initialRoom.code;

    // 1. Same-browser tab channel
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(`pritam_os_room_${code}`);
      channel.onmessage = (ev) => {
        if (ev.data?.type === 'room-update' && ev.data?.room) {
          applyIncoming(ev.data.room);
        } else if (ev.data?.type === 'player-input' && ev.data?.playerId && ev.data.playerId !== playerId) {
          setRoom((prev) => ({
            ...prev,
            inputs: {
              ...prev.inputs,
              [ev.data.playerId]: { data: ev.data.input, ts: Date.now() },
            },
          }));
        }
      };
    }

    // 2. Cross-device WebSocket Pub/Sub (works even on Vercel serverless across phones/PCs)
    const mqtt = connectRoomMqtt(
      code,
      (subTopic, payload) => {
        const msg = payload as {
          type?: string;
          room?: RoomSnapshot<TState>;
          player?: RoomPlayer;
          playerId?: string;
          input?: unknown;
          ts?: number;
        } | null;
        if (!msg) return;

        if (subTopic === 'sync' && msg.type === 'room-update' && msg.room) {
          if (msg.playerId === playerId) return;
          applyIncoming(msg.room);
        } else if (subTopic === 'in' && msg.type === 'player-input' && msg.playerId && msg.playerId !== playerId) {
          setRoom((prev) => ({
            ...prev,
            inputs: {
              ...prev.inputs,
              [msg.playerId!]: { data: msg.input, ts: msg.ts || Date.now() },
            },
          }));
        } else if (subTopic === 'ctrl' && msg.type === 'heartbeat' && msg.playerId && msg.playerId !== playerId) {
          presenceRef.current[msg.playerId] = Date.now();
        } else if (subTopic === 'ctrl' && msg.type === 'player-leave' && msg.playerId) {
          const leftId = msg.playerId;
          delete presenceRef.current[leftId];
          setRoom((prev) => {
            const remaining = prev.players.filter((p) => p.id !== leftId);
            if (remaining.length === 0) return prev;
            const newHost =
              prev.hostId === leftId
                ? (remaining.find((p) => !p.isBot) || remaining[0]).id
                : prev.hostId;
            const nextPlayers = remaining.map((p) => ({ ...p, isHost: p.id === newHost }));
            const nextInputs = { ...prev.inputs };
            delete nextInputs[leftId];
            const next: RoomSnapshot<TState> = {
              ...prev,
              hostId: newHost,
              players: nextPlayers,
              inputs: nextInputs,
              seq: prev.seq + 1,
              updatedAt: Date.now(),
            };
            writeLocalRoom(next);
            return next;
          });
        } else if (subTopic === 'ctrl' && msg.type === 'join-request' && msg.player) {
          // Host welcomes joining remote player and replies immediately with full room snapshot
          const joining = msg.player;
          presenceRef.current[joining.id] = Date.now();
          if (roomRef.current.hostId === playerId) {
            setRoom((prev) => {
              const exists = prev.players.some((p) => p.id === joining.id);
              const nextPlayers = exists
                ? prev.players.map((p) => (p.id === joining.id ? { ...p, ...joining } : p))
                : prev.players.length < 8
                ? [...prev.players, joining]
                : prev.players;
              const next: RoomSnapshot<TState> = {
                ...prev,
                players: nextPlayers,
                seq: prev.seq + 1,
                updatedAt: Date.now(),
              };
              writeLocalRoom(next);
              mqttRef.current?.publish('sync', { type: 'room-update', playerId, room: next });
              broadcastRoomMessage(code, { type: 'room-update', room: next });
              return next;
            });
          }
        }
      },
      (isConnected) => {
        setTransportConnected(isConnected);
        if (isConnected) {
          // Announce presence when reconnecting/joining
          const self = roomRef.current.players.find((p) => p.id === playerId);
          if (roomRef.current.hostId === playerId) {
            mqttRef.current?.publish('sync', { type: 'room-update', playerId, room: roomRef.current });
          } else if (self) {
            mqttRef.current?.publish('ctrl', { type: 'join-request', player: self });
          }
        }
      }
    );
    mqttRef.current = mqtt;

    const onStorage = (e: StorageEvent) => {
      if (e.key === `pritam_os_mp_room_${code}` && e.newValue) {
        try {
          applyIncoming(JSON.parse(e.newValue));
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener('storage', onStorage);

    // 3. Adaptive REST /api/rooms fallback polling (220ms active match, 750ms lobby)
    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    const schedulePoll = () => {
      if (cancelled) return;
      const delay = roomRef.current.phase === 'playing' ? 220 : 750;
      pollTimer = setTimeout(async () => {
        if (cancelled) return;
        try {
          const res = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.room) applyIncoming(data.room);
          } else if (res.status === 404 && roomRef.current.hostId === playerId) {
            // Re-seed room on serverless instance if recycled
            fetch('/api/rooms', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'create',
                code: roomRef.current.code,
                gameId: roomRef.current.gameId,
                playerId,
                playerName: roomRef.current.players.find((p) => p.id === playerId)?.name || 'Host',
                color: roomRef.current.players.find((p) => p.id === playerId)?.color || '#38bdf8',
              }),
            }).catch(() => {});
          }
        } catch {
          /* ignore offline */
        }
        schedulePoll();
      }, delay);
    };
    schedulePoll();

    // 4. Presence heartbeat (every 2.5s) & disconnect eviction sweep (9.5s timeout)
    const heartbeatTimer = setInterval(() => {
      const now = Date.now();
      presenceRef.current[playerId] = now;
      mqttRef.current?.publish('ctrl', { type: 'heartbeat', playerId, ts: now });

      // Host (or oldest remaining human if host timed out) evicts stale peers
      const curr = roomRef.current;
      const staleIds: string[] = [];
      if (now - joinedAtRef.current > 6500) {
        for (const p of curr.players) {
          if (p.isBot || p.id === playerId) continue;
          const seen = presenceRef.current[p.id] ?? p.lastSeen ?? joinedAtRef.current;
          if (now - seen > 9500) staleIds.push(p.id);
        }
      }

      if (staleIds.length > 0) {
        const humansAlive = curr.players.filter((p) => !p.isBot && !staleIds.includes(p.id));
        const hostTimedOut = staleIds.includes(curr.hostId);
        const shouldEvict =
          curr.hostId === playerId || (hostTimedOut && humansAlive[0]?.id === playerId);

        if (shouldEvict) {
          for (const sid of staleIds) {
            delete presenceRef.current[sid];
            mqttRef.current?.publish('ctrl', { type: 'player-leave', playerId: sid });
            fetch('/api/rooms', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'leave', code, playerId: sid }),
            }).catch(() => {});
          }
          setRoom((prev) => {
            const remaining = prev.players.filter((p) => !staleIds.includes(p.id));
            if (remaining.length === 0) return prev;
            const nextHost = remaining.some((p) => p.id === prev.hostId)
              ? prev.hostId
              : (remaining.find((p) => !p.isBot) || remaining[0]).id;
            const nextPlayers = remaining.map((p) => ({ ...p, isHost: p.id === nextHost }));
            const next: RoomSnapshot<TState> = {
              ...prev,
              hostId: nextHost,
              players: nextPlayers,
              seq: prev.seq + 1,
              updatedAt: Date.now(),
            };
            writeLocalRoom(next);
            mqttRef.current?.publish('sync', { type: 'room-update', playerId, room: next });
            broadcastRoomMessage(code, { type: 'room-update', room: next });
            return next;
          });
        }
      }
    }, 2500);

    const onUnload = () => {
      mqttRef.current?.publish('ctrl', { type: 'player-leave', playerId });
      try {
        const payload = JSON.stringify({ action: 'leave', code, playerId });
        if (navigator.sendBeacon) {
          navigator.sendBeacon('/api/rooms', new Blob([payload], { type: 'application/json' }));
        }
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);

    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      clearInterval(heartbeatTimer);
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
      mqtt.close();
      mqttRef.current = null;
      channel?.close();
      window.removeEventListener('storage', onStorage);
    };
  }, [initialRoom.code, playerId, applyIncoming]);

  const updateRoom = useCallback(
    (
      updater: (prev: RoomSnapshot<TState>) => RoomSnapshot<TState>,
      pushRemote = true,
      immediate = false
    ) => {
      setRoom((prev) => {
        const nextBase = updater({
          ...prev,
          seq: prev.seq + 1,
          updatedAt: Date.now(),
        });
        if (nextBase === prev) return prev;
        writeLocalRoom(nextBase);
        broadcastRoomMessage(nextBase.code, { type: 'room-update', room: nextBase });

        const now = Date.now();
        // Continuous 60fps frames set pushRemote=false when MQTT handles live stream, OR throttle REST
        const throttleWindow = immediate || pushRemote ? 0 : 95;
        if (immediate || (pushRemote && now - lastRemoteStatePushRef.current >= throttleWindow)) {
          lastRemoteStatePushRef.current = now;
          mqttRef.current?.publish('sync', { type: 'room-update', playerId, room: nextBase });

          fetch('/api/rooms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: nextBase.hostId === playerId ? 'sync-room' : 'push-state',
              code: nextBase.code,
              playerId,
              gameId: nextBase.gameId,
              phase: nextBase.phase,
              players: nextBase.players,
              state: nextBase.state,
            }),
          }).catch(() => {});
        } else if (now - lastRemoteStatePushRef.current >= 65) {
          // Even during continuous 60fps loops (pushRemote=false for REST), publish live MQTT frame at ~15Hz
          lastRemoteStatePushRef.current = now;
          mqttRef.current?.publish('sync', { type: 'room-update', playerId, room: nextBase });
        }
        return nextBase;
      });
    },
    [playerId]
  );

  const pushInput = useCallback(
    (inputData: unknown) => {
      const code = roomRef.current.code;
      const now = Date.now();
      broadcastRoomMessage(code, { type: 'player-input', playerId, input: inputData });

      setRoom((prev) => ({
        ...prev,
        inputs: {
          ...prev.inputs,
          [playerId]: { data: inputData, ts: now },
        },
      }));

      const local = readLocalRoom(code);
      if (local) {
        local.inputs[playerId] = { data: inputData, ts: now };
        writeLocalRoom(local);
      }

      if (now - lastRemoteInputPushRef.current >= 45) {
        lastRemoteInputPushRef.current = now;
        mqttRef.current?.publish('in', { type: 'player-input', playerId, input: inputData, ts: now });
        fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'push-input',
            code,
            playerId,
            input: inputData,
          }),
        }).catch(() => {});
      }
    },
    [playerId]
  );

  const leaveRoomRemote = useCallback(() => {
    const code = roomRef.current.code;
    mqttRef.current?.publish('ctrl', { type: 'player-leave', playerId });
    fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'leave', code, playerId }),
    }).catch(() => {});
  }, [playerId]);

  return { room, roomRef, updateRoom, pushInput, leaveRoomRemote, transportConnected };
}
