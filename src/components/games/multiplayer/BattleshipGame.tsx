'use client';
import { useEffect } from 'react';
import { ArrowLeft, RotateCcw, Shuffle, Check, Crosshair } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordWin } from '@/lib/gameStats';

const SIZE = 8;
const SHIPS = [5, 4, 3, 3, 2];

interface BoardSide {
  ships: boolean[][];
  shots: ('hit' | 'miss' | null)[][];
  ready: boolean;
}

interface BattleshipState {
  phase: 'setup' | 'battle' | 'over';
  sides: Record<string, BoardSide>;
  turnPlayerId: string;
  winnerId: string | null;
}

function emptyMatrix<T>(val: T): T[][] {
  return Array(SIZE).fill(null).map(() => Array(SIZE).fill(val));
}

function randomFleet(): boolean[][] {
  const grid = emptyMatrix(false);
  for (const len of SHIPS) {
    let placed = false;
    for (let attempt = 0; attempt < 200 && !placed; attempt++) {
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? SIZE : SIZE - len + 1));
      const c = Math.floor(Math.random() * (horiz ? SIZE - len + 1 : SIZE));
      let clear = true;
      for (let i = 0; i < len; i++) {
        if (grid[horiz ? r : r + i][horiz ? c + i : c]) clear = false;
      }
      if (clear) {
        for (let i = 0; i < len; i++) grid[horiz ? r : r + i][horiz ? c + i : c] = true;
        placed = true;
      }
    }
  }
  return grid;
}

function allSunk(side: BoardSide): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (side.ships[r][c] && side.shots[r][c] !== 'hit') return false;
    }
  }
  return true;
}

export default function BattleshipGame({
  room,
  playerId,
  isHost,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps<BattleshipState>) {
  const players = room.players.slice(0, 2);

  const createInitialState = (): BattleshipState => {
    const sides: Record<string, BoardSide> = {};
    players.forEach((p) => {
      sides[p.id] = {
        ships: randomFleet(),
        shots: emptyMatrix(null),
        ready: p.isBot,
      };
    });
    return {
      phase: 'setup',
      sides,
      turnPlayerId: players[0]?.id || playerId,
      winnerId: null,
    };
  };

  useEffect(() => {
    if (isHost && !room.state && players.length >= 2) {
      updateRoom((prev) => ({ ...prev, state: createInitialState() }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, room.state, players.length]);

  const st = room.state;

  // Bot firing logic when it's bot turn
  useEffect(() => {
    if (!isHost || !st || st.phase !== 'battle') return;
    const curr = players.find((p) => p.id === st.turnPlayerId);
    if (!curr?.isBot) return;
    const opponent = players.find((p) => p.id !== curr.id);
    if (!opponent) return;

    const timer = setTimeout(() => {
      const oppSide = st.sides[opponent.id];
      const huntTargets: [number, number][] = [];
      const parityTargets: [number, number][] = [];
      const allTargets: [number, number][] = [];

      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (oppSide.shots[r][c] === null) {
            allTargets.push([r, c]);
            if ((r + c) % 2 === 0) parityTargets.push([r, c]);
            const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
            if (dirs.some(([dr, dc]) => oppSide.shots[r + dr]?.[c + dc] === 'hit')) {
              huntTargets.push([r, c]);
            }
          }
        }
      }
      if (allTargets.length === 0) return;
      const pool = huntTargets.length > 0 ? huntTargets : parityTargets.length > 0 ? parityTargets : allTargets;
      const [tr, tc] = pool[Math.floor(Math.random() * pool.length)];
      const nextShots = oppSide.shots.map((row) => [...row]);
      nextShots[tr][tc] = oppSide.ships[tr][tc] ? 'hit' : 'miss';
      const nextSide: BoardSide = { ...oppSide, shots: nextShots };
      const won = allSunk(nextSide);
      updateRoom(
        (prev) => ({
          ...prev,
          state: prev.state
            ? {
                ...prev.state,
                sides: { ...prev.state.sides, [opponent.id]: nextSide },
                turnPlayerId: opponent.id,
                phase: won ? 'over' : 'battle',
                winnerId: won ? curr.id : null,
              }
            : prev.state,
        }),
        true,
        true
      );
    }, 550);
    return () => clearTimeout(timer);
  }, [isHost, st, players, updateRoom]);

  if (!st || !st.sides?.[playerId]) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0c141d] text-zinc-300 select-none">
        <div className="w-7 h-7 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
        <div className="text-xs text-zinc-400">Deploying naval fleet...</div>
      </div>
    );
  }

  if (players.length < 2) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[#0c141d] text-zinc-200 select-none">
        <div className="text-sm font-bold text-amber-300">Opponent Disconnected</div>
        <p className="text-xs text-zinc-400 max-w-xs">
          Battleship requires 2 connected players. Return to the lobby to invite another player or start a solo bot match.
        </p>
        <button
          onClick={onBackToLobby}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white"
        >
          Back to Lobby
        </button>
      </div>
    );
  }

  const oppPlayer = players.find((p) => p.id !== playerId) || players[1];
  const oppSide = oppPlayer ? st.sides[oppPlayer.id] : undefined;
  if (!oppSide) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0c141d] text-zinc-300 select-none">
        <div className="w-7 h-7 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
        <div className="text-xs text-zinc-400">Syncing opponent fleet...</div>
      </div>
    );
  }
  const me = st.sides[playerId];
  const isMyTurn = st.phase === 'battle' && st.turnPlayerId === playerId;
  const winnerPlayer = players.find((p) => p.id === st.winnerId);

  const randomizeMine = () => {
    if (st.phase !== 'setup') return;
    updateRoom(
      (prev) => {
        if (!prev.state) return prev;
        return {
          ...prev,
          state: {
            ...prev.state,
            sides: {
              ...prev.state.sides,
              [playerId]: { ...prev.state.sides[playerId], ships: randomFleet() },
            },
          },
        };
      },
      true,
      true
    );
  };

  const markReady = () => {
    updateRoom(
      (prev) => {
        if (!prev.state) return prev;
        const nextSides = {
          ...prev.state.sides,
          [playerId]: { ...prev.state.sides[playerId], ready: true },
        };
        const bothReady = players.every((p) => nextSides[p.id]?.ready);
        return {
          ...prev,
          state: {
            ...prev.state,
            sides: nextSides,
            phase: bothReady ? 'battle' : 'setup',
          },
        };
      },
      true,
      true
    );
  };

  const fireAt = (r: number, c: number) => {
    if (!isMyTurn || !oppSide || oppSide.shots[r][c] !== null) return;
    const nextShots = oppSide.shots.map((row) => [...row]);
    const isHit = oppSide.ships[r][c];
    nextShots[r][c] = isHit ? 'hit' : 'miss';
    const nextOppSide: BoardSide = { ...oppSide, shots: nextShots };
    const won = allSunk(nextOppSide);
    if (won) {
      playSfx('win');
      recordWin();
    } else {
      playSfx(isHit ? 'hit' : 'tick');
    }
    updateRoom(
      (prev) => {
        if (!prev.state) return prev;
        return {
          ...prev,
          state: {
            ...prev.state,
            sides: { ...prev.state.sides, [oppPlayer.id]: nextOppSide },
            turnPlayerId: oppPlayer.id,
            phase: won ? 'over' : 'battle',
            winnerId: won ? playerId : null,
          },
        };
      },
      true,
      true
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#0c141d] text-zinc-100 p-4 overflow-y-auto select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
            <ArrowLeft size={14} />
          </button>
          <div>
            <div className="text-sm font-bold flex items-center gap-1.5">
              <Crosshair size={14} className="text-sky-400" /> Battleship • Room {room.code}
            </div>
            <div className="text-[11px] text-zinc-400">
              {st.phase === 'setup'
                ? 'Arrange fleet and lock Ready'
                : st.phase === 'over'
                ? `${winnerPlayer?.name} sunk the entire fleet!`
                : isMyTurn
                ? 'Your Turn — Fire at Enemy Waters!'
                : `Waiting for ${oppPlayer.name}...`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {isHost && (
            <button
              onClick={() => updateRoom((p) => ({ ...p, state: createInitialState() }), true, true)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      {st.phase === 'setup' && me && (
        <div className="flex items-center gap-2 mb-3">
          <button
            onClick={randomizeMine}
            disabled={me.ready}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs flex items-center gap-1.5"
          >
            <Shuffle size={13} /> Randomize Fleet
          </button>
          <button
            onClick={markReady}
            disabled={me.ready}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Check size={13} /> {me.ready ? 'Waiting Opponent...' : 'Ready for Battle'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 items-start max-w-3xl mx-auto w-full">
        {/* Your Fleet */}
        <div className="bg-[#121c28] border border-white/10 rounded-2xl p-3.5">
          <div className="text-xs font-bold mb-2 text-zinc-300">Your Fleet (8×8)</div>
          <div className="grid grid-cols-8 gap-1 aspect-square">
            {me?.ships.map((row, r) =>
              row.map((hasShip, c) => {
                const shot = me.shots[r][c];
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`rounded flex items-center justify-center text-[11px] font-bold ${
                      shot === 'hit'
                        ? 'bg-rose-600 text-white'
                        : shot === 'miss'
                        ? 'bg-slate-700 text-slate-300'
                        : hasShip
                        ? 'bg-sky-500/50 border border-sky-300/40'
                        : 'bg-black/30'
                    }`}
                  >
                    {shot === 'hit' ? '✕' : shot === 'miss' ? '•' : ''}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Enemy Radar */}
        <div className="bg-[#121c28] border border-white/10 rounded-2xl p-3.5">
          <div className="text-xs font-bold mb-2 text-sky-300">Enemy Waters ({oppPlayer.name})</div>
          <div className="grid grid-cols-8 gap-1 aspect-square">
            {oppSide?.shots.map((row, r) =>
              row.map((shot, c) => {
                const revealShip = st.phase === 'over' && Boolean(st.winnerId) && oppSide.ships[r][c];
                return (
                  <button
                    key={`${r}-${c}`}
                    onClick={() => fireAt(r, c)}
                    disabled={!isMyTurn || shot !== null}
                    className={`rounded flex items-center justify-center text-xs font-bold transition-colors ${
                      shot === 'hit'
                        ? 'bg-rose-600 text-white'
                        : shot === 'miss'
                        ? 'bg-slate-700 text-slate-300'
                        : revealShip
                        ? 'bg-amber-500/40 border border-amber-400/60'
                        : isMyTurn
                        ? 'bg-black/35 hover:bg-sky-500/35 border border-white/5'
                        : 'bg-black/30'
                    }`}
                  >
                    {shot === 'hit' ? '✕' : shot === 'miss' ? '•' : ''}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
