'use client';
import { useEffect } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordWin, recordGamePlayed } from '@/lib/gameStats';

const GRID = 4; // 4x4 boxes = 5x5 dots

interface DotsState {
  hLines: (number | null)[][]; // [GRID+1][GRID]
  vLines: (number | null)[][]; // [GRID][GRID+1]
  boxes: (number | null)[][];  // [GRID][GRID]
  scores: number[];
  turnIdx: number;
  finished: boolean;
}

function makeInitialDotsState(count: number): DotsState {
  return {
    hLines: Array(GRID + 1).fill(null).map(() => Array(GRID).fill(null)),
    vLines: Array(GRID).fill(null).map(() => Array(GRID + 1).fill(null)),
    boxes: Array(GRID).fill(null).map(() => Array(GRID).fill(null)),
    scores: Array(count).fill(0),
    turnIdx: 0,
    finished: false,
  };
}

function applyEdgeMove(
  st: DotsState,
  kind: 'h' | 'v',
  r: number,
  c: number,
  playerCount: number
): DotsState | null {
  if (st.finished) return null;
  if (kind === 'h' && st.hLines[r][c] !== null) return null;
  if (kind === 'v' && st.vLines[r][c] !== null) return null;

  const hLines = st.hLines.map((row) => [...row]);
  const vLines = st.vLines.map((row) => [...row]);
  const boxes = st.boxes.map((row) => [...row]);
  const scores = [...st.scores];

  if (kind === 'h') hLines[r][c] = st.turnIdx;
  else vLines[r][c] = st.turnIdx;

  let completed = 0;
  for (let br = 0; br < GRID; br++) {
    for (let bc = 0; bc < GRID; bc++) {
      if (
        boxes[br][bc] === null &&
        hLines[br][bc] !== null &&
        hLines[br + 1][bc] !== null &&
        vLines[br][bc] !== null &&
        vLines[br][bc + 1] !== null
      ) {
        boxes[br][bc] = st.turnIdx;
        scores[st.turnIdx] = (scores[st.turnIdx] || 0) + 1;
        completed++;
      }
    }
  }

  const totalDone = scores.reduce((a, b) => a + b, 0);
  const finished = totalDone >= GRID * GRID;
  const nextTurn = completed > 0 || finished ? st.turnIdx : (st.turnIdx + 1) % playerCount;
  return { hLines, vLines, boxes, scores, turnIdx: nextTurn, finished };
}

export default function DotsAndBoxesGame({
  room,
  playerId,
  isHost,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps<DotsState>) {
  const players = room.players.slice(0, 4);

  useEffect(() => {
    if (isHost && !room.state) {
      updateRoom((prev) => ({ ...prev, state: makeInitialDotsState(Math.max(2, players.length)) }), true, true);
    }
  }, [isHost, room.state, players.length, updateRoom]);

  const st = room.state;

  // Bot turns
  useEffect(() => {
    if (!isHost || !st || st.finished) return;
    const curr = players[st.turnIdx];
    if (!curr?.isBot) return;
    const timer = setTimeout(() => {
      const candidates: { kind: 'h' | 'v'; r: number; c: number; completes: boolean }[] = [];
      for (let r = 0; r <= GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          if (st.hLines[r][c] === null) {
            const sim = applyEdgeMove(st, 'h', r, c, players.length);
            const completes = Boolean(sim && sim.scores[st.turnIdx] > st.scores[st.turnIdx]);
            candidates.push({ kind: 'h', r, c, completes });
          }
        }
      }
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c <= GRID; c++) {
          if (st.vLines[r][c] === null) {
            const sim = applyEdgeMove(st, 'v', r, c, players.length);
            const completes = Boolean(sim && sim.scores[st.turnIdx] > st.scores[st.turnIdx]);
            candidates.push({ kind: 'v', r, c, completes });
          }
        }
      }
      if (candidates.length === 0) return;
      const completing = candidates.filter((x) => x.completes);
      const pick =
        completing.length > 0
          ? completing[0]
          : candidates[Math.floor(Math.random() * candidates.length)];
      const next = applyEdgeMove(st, pick.kind, pick.r, pick.c, players.length);
      if (next) updateRoom((prev) => ({ ...prev, state: next }), true, true);
    }, 420);
    return () => clearTimeout(timer);
  }, [isHost, st, players, updateRoom]);

  if (!st || !Array.isArray(st.hLines)) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0f1419] text-zinc-300 select-none">
        <div className="w-7 h-7 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
        <div className="text-xs text-zinc-400">Preparing Dots &amp; Boxes grid...</div>
      </div>
    );
  }

  if (players.length < 2) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0f1419] text-zinc-100 p-6 text-center">
        <div className="text-lg font-extrabold text-emerald-400">Opponent Disconnected</div>
        <p className="text-xs text-zinc-400">Remaining player wins by forfeit! Return to lobby to rematch.</p>
        <button type="button" onClick={onBackToLobby} className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold">
          Back to Lobby
        </button>
      </div>
    );
  }

  const safeTurnIdx = st.turnIdx % players.length;
  const currPlayer = players[safeTurnIdx];
  const isMyTurn = !st.finished && currPlayer?.id === playerId;
  const maxScore = Math.max(...st.scores);
  const winners = players.filter((_, idx) => st.scores[idx] === maxScore);

  const clickEdge = (kind: 'h' | 'v', r: number, c: number) => {
    if (!isMyTurn) return;
    const next = applyEdgeMove(st, kind, r, c, players.length);
    if (next) {
      if (next.finished) {
        const top = Math.max(...next.scores);
        const myIdx = players.findIndex((p) => p.id === playerId);
        const won = myIdx >= 0 && next.scores[myIdx] === top;
        playSfx(won ? 'win' : 'lose');
        if (won) recordWin();
        else recordGamePlayed();
      } else {
        playSfx('move');
      }
      updateRoom((prev) => ({ ...prev, state: next }), true, true);
    }
  };

  return (
    <div className="w-full h-full flex flex-col items-center bg-[#0f1419] text-zinc-100 p-4 overflow-y-auto select-none">
      <div className="w-full max-w-[480px] flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
            <ArrowLeft size={14} />
          </button>
          <div>
            <div className="text-sm font-bold">Dots &amp; Boxes • Room {room.code}</div>
            <div className="text-[11px] text-zinc-400">
              {st.finished
                ? `Winner: ${winners.map((w) => w.name).join(' & ')}`
                : `${currPlayer?.name}'s Turn`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {isHost && (
            <button
              onClick={() => updateRoom((p) => ({ ...p, state: makeInitialDotsState(players.length) }), true, true)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      {/* Score Strip */}
      <div className="w-full max-w-[480px] grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        {players.map((p, idx) => (
          <div
            key={p.id}
            className={`p-2 rounded-xl border text-xs flex items-center justify-between ${
              st.turnIdx === idx && !st.finished ? 'border-emerald-400 bg-emerald-500/15' : 'border-white/10 bg-white/5'
            }`}
          >
            <span className="truncate font-semibold flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
              {p.name}
            </span>
            <span className="font-bold">{st.scores[idx] ?? 0}</span>
          </div>
        ))}
      </div>

      {/* Interactive Dots & Edges Matrix */}
      <div className="bg-[#161e26] border border-white/10 rounded-2xl p-5 shadow-2xl">
        <div className="flex flex-col">
          {Array.from({ length: GRID * 2 + 1 }).map((_, rr) => {
            const isDotRow = rr % 2 === 0;
            const rIdx = Math.floor(rr / 2);
            return (
              <div key={rr} className="flex items-center">
                {Array.from({ length: GRID * 2 + 1 }).map((__, cc) => {
                  const isDotCol = cc % 2 === 0;
                  const cIdx = Math.floor(cc / 2);

                  if (isDotRow && isDotCol) {
                    return <div key={cc} className="w-3.5 h-3.5 rounded-full bg-zinc-200 z-10 shrink-0" />;
                  }

                  if (isDotRow && !isDotCol) {
                    const owner = st.hLines[rIdx][cIdx];
                    return (
                      <button
                        key={cc}
                        onClick={() => clickEdge('h', rIdx, cIdx)}
                        disabled={!isMyTurn || owner !== null}
                        className="w-12 sm:w-14 h-4 flex items-center justify-center group"
                      >
                        <div
                          className="w-full h-1.5 rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              owner !== null ? players[owner]?.color || '#38bdf8' : isMyTurn ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)',
                          }}
                        />
                      </button>
                    );
                  }

                  if (!isDotRow && isDotCol) {
                    const owner = st.vLines[rIdx][cIdx];
                    return (
                      <button
                        key={cc}
                        onClick={() => clickEdge('v', rIdx, cIdx)}
                        disabled={!isMyTurn || owner !== null}
                        className="w-3.5 h-12 sm:h-14 flex items-center justify-center group"
                      >
                        <div
                          className="w-1.5 h-full rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              owner !== null ? players[owner]?.color || '#38bdf8' : isMyTurn ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)',
                          }}
                        />
                      </button>
                    );
                  }

                  const boxOwner = st.boxes[rIdx][cIdx];
                  return (
                    <div
                      key={cc}
                      className="w-12 sm:w-14 h-12 sm:h-14 flex items-center justify-center text-xs font-bold rounded transition-colors"
                      style={{
                        backgroundColor:
                          boxOwner !== null ? `${players[boxOwner]?.color || '#38bdf8'}33` : 'transparent',
                        color: boxOwner !== null ? players[boxOwner]?.color || '#fff' : 'transparent',
                      }}
                    >
                      {boxOwner !== null ? players[boxOwner]?.name.slice(0, 2).toUpperCase() : ''}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
