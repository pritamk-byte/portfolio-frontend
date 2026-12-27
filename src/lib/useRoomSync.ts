'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  readLocalRoom,
  writeLocalRoom,
  broadcastRoomMessage,
  type RoomSnapshot,
} from './multiplayerRoom';

export function useRoomChannel<TState = unknown>(
  initialRoom: RoomSnapshot<TState>,
  playerId: string
) {
  const [room, setRoom] = useState<RoomSnapshot<TState>>(initialRoom);
  const roomRef = useRef<RoomSnapshot<TState>>(initialRoom);
  roomRef.current = room;
  const lastRemotePushRef = useRef(0);
  const seqRef = useRef(initialRoom.seq || 1);

  const applyIncoming = useCallback((incoming: RoomSnapshot<TState>) => {
    if (!incoming || incoming.code !== roomRef.current.code) return;
    setRoom((prev) => {
      if (incoming.seq <= prev.seq && incoming.updatedAt <= prev.updatedAt) return prev;
      writeLocalRoom(incoming);
      return incoming;
    });
  }, []);

  useEffect(() => {
    const code = initialRoom.code;
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(`pritam_os_room_${code}`);
      channel.onmessage = (ev) => {
        if (ev.data?.type === 'room-update' && ev.data?.room) {
          applyIncoming(ev.data.room);
        } else if (ev.data?.type === 'player-input' && ev.data?.playerId && roomRef.current.hostId === playerId) {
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

    // Lightweight remote sync poll so cross-device rooms also stay fresh
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`);
        if (res.ok) {
          const data = await res.json();
          if (data?.room) applyIncoming(data.room);
        }
      } catch {
        /* local mode */
      }
    }, 900);

    return () => {
      channel?.close();
      window.removeEventListener('storage', onStorage);
      clearInterval(poll);
    };
  }, [initialRoom.code, playerId, applyIncoming]);

  const updateRoom = useCallback(
    (updater: (prev: RoomSnapshot<TState>) => RoomSnapshot<TState>, pushRemote = true) => {
      setRoom((prev) => {
        seqRef.current = Math.max(seqRef.current + 1, prev.seq + 1);
        const next = updater({ ...prev, seq: seqRef.current, updatedAt: Date.now() });
        writeLocalRoom(next);
        broadcastRoomMessage(next.code, { type: 'room-update', room: next });

        const now = Date.now();
        if (pushRemote && now - lastRemotePushRef.current >= 90) {
          lastRemotePushRef.current = now;
          fetch('/api/rooms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: next.hostId === playerId ? 'sync-room' : 'push-state',
              code: next.code,
              playerId,
              gameId: next.gameId,
              phase: next.phase,
              players: next.players,
              state: next.state,
            }),
          }).catch(() => {});
        }
        return next;
      });
    },
    [playerId]
  );

  const pushInput = useCallback(
    (inputData: unknown) => {
      const code = roomRef.current.code;
      broadcastRoomMessage(code, { type: 'player-input', playerId, input: inputData });
      setRoom((prev) => ({
        ...prev,
        inputs: {
          ...prev.inputs,
          [playerId]: { data: inputData, ts: Date.now() },
        },
      }));
      const local = readLocalRoom(code);
      if (local) {
        local.inputs[playerId] = { data: inputData, ts: Date.now() };
        writeLocalRoom(local);
      }
      const now = Date.now();
      if (now - lastRemotePushRef.current >= 80) {
        lastRemotePushRef.current = now;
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

  return { room, roomRef, updateRoom, pushInput };
}
