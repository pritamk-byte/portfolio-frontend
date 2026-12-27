'use client';
import { useEffect } from 'react';
import { ArrowLeft, RotateCcw, Trophy } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordWin, recordGamePlayed } from '@/lib/gameStats';

const ROWS = 6;
const COLS = 7;

interface Connect4State {
  board: (0 | 1 | 2)[][];
  turnPlayerIdx: 0 | 1;
  winnerIdx: 0 | 1 | 'draw' | null;
}

function emptyBoard(): (0 | 1 | 2)[][] {
  return Array(ROWS)
    .fill(null)
    .map(() => Array(COLS).fill(0));
}

function checkWinner(board: (0 | 1 | 2)[][]): 1 | 2 | 'draw' | null {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      for (const [dr, dc] of dirs) {
        let count = 1;
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === p) count++;
          else break;
        }
        if (count === 4) return p;
      }
    }
  }
  if (board[0].every((cell) => cell !== 0)) return 'draw';
  return null;
}

function dropDiscInCol(board: (0 | 1 | 2)[][], col: number, mark: 1 | 2) {
  const next = board.map((r) => [...r]);
  for (let r = ROWS - 1; r >= 0; r--) {
    if (next[r][col] === 0) {
      next[r][col] = mark;
      return next;
    }
  }
  return null;
}

export default function ConnectFourGame({
  room,
  playerId,
  isHost,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps<Connect4State>) {
  const activeTwo = room.players.slice(0, 2);

  useEffect(() => {
    if (isHost && !room.state) {
      updateRoom(
        (prev) => ({
          ...prev,
          state: { board: emptyBoard(), turnPlayerIdx: 0, winnerIdx: null },
        }),
        true,
        true
      );
    }
  }, [isHost, room.state, updateRoom]);

  const st = room.state;

  // Host triggers Bot column move
  useEffect(() => {
    if (!isHost || !st || st.winnerIdx !== null) return;
    const current = activeTwo[st.turnPlayerIdx];
    if (!current?.isBot) return;
    const timer = setTimeout(() => {
      const mark = (st.turnPlayerIdx + 1) as 1 | 2;
      const oppMark = mark === 1 ? 2 : 1;
      const validCols = Array.from({ length: COLS }, (_, c) => c).filter((c) => st.board[0][c] === 0);
      if (validCols.length === 0) return;

      let chosen = validCols.includes(3) ? 3 : validCols[Math.floor(Math.random() * validCols.length)];
      for (const c of validCols) {
        const sim = dropDiscInCol(st.board, c, mark);
        if (sim && checkWinner(sim) === mark) { chosen = c; break; }
      }
      if (chosen !== undefined) {
        for (const c of validCols) {
          const simBlock = dropDiscInCol(st.board, c, oppMark);
          if (simBlock && checkWinner(simBlock) === oppMark) { chosen = c; break; }
        }
      }

      const nextBoard = dropDiscInCol(st.board, chosen, mark);
      if (!nextBoard) return;
      const w = checkWinner(nextBoard);
      updateRoom(
        (prev) => ({
          ...prev,
          state: {
            board: nextBoard,
            turnPlayerIdx: st.turnPlayerIdx === 0 ? 1 : 0,
            winnerIdx: w === 'draw' ? 'draw' : w ? ((w - 1) as 0 | 1) : null,
          },
        }),
        true,
        true
      );
    }, 450);
    return () => clearTimeout(timer);
  }, [isHost, st, activeTwo, updateRoom]);

  if (!st || !Array.isArray(st.board)) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0f1320] text-zinc-300 select-none">
        <div className="w-7 h-7 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
        <div className="text-xs text-zinc-400">Preparing Connect 4 board...</div>
      </div>
    );
  }

  if (activeTwo.length < 2) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0f1320] text-zinc-100 p-6 text-center">
        <div className="text-lg font-extrabold text-emerald-400">Opponent Disconnected</div>
        <p className="text-xs text-zinc-400">You win by forfeit! Return to lobby to add a Bot or invite another friend.</p>
        <button type="button" onClick={onBackToLobby} className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold">
          Back to Lobby
        </button>
      </div>
    );
  }

  const p1 = activeTwo[0];
  const p2 = activeTwo[1];
  const current = activeTwo[st.turnPlayerIdx];
  const canMove = st.winnerIdx === null && current?.id === playerId;

  const handleColClick = (col: number) => {
    if (!canMove) return;
    const mark = (st.turnPlayerIdx + 1) as 1 | 2;
    const nextBoard = dropDiscInCol(st.board, col, mark);
    if (!nextBoard) return;
    const w = checkWinner(nextBoard);
    if (w && w !== 'draw') {
      const wonByMe = activeTwo[w - 1]?.id === playerId;
      playSfx(wonByMe ? 'win' : 'lose');
      if (wonByMe) recordWin();
      else recordGamePlayed();
    } else if (w === 'draw') {
      playSfx('move');
      recordGamePlayed();
    } else {
      playSfx('drop');
    }
    updateRoom(
      (prev) => ({
        ...prev,
        state: {
          board: nextBoard,
          turnPlayerIdx: st.turnPlayerIdx === 0 ? 1 : 0,
          winnerIdx: w === 'draw' ? 'draw' : w ? ((w - 1) as 0 | 1) : null,
        },
      }),
      true,
      true
    );
  };

  return (
    <div className="w-full h-full flex flex-col items-center bg-[#0f1320] text-zinc-100 p-4 overflow-y-auto select-none">
      <div className="w-full max-w-[460px] flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
            <ArrowLeft size={14} />
          </button>
          <div>
            <div className="text-sm font-bold">Connect 4 • Room {room.code}</div>
            <div className="text-[11px] text-zinc-400">
              {st.winnerIdx === 'draw'
                ? 'Draw Game!'
                : st.winnerIdx !== null
                ? `${activeTwo[st.winnerIdx]?.name || 'Player'} Wins!`
                : `${current?.name || 'Player'}'s Turn`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isHost && (
            <button
              onClick={() => updateRoom((p) => ({ ...p, state: { board: emptyBoard(), turnPlayerIdx: 0, winnerIdx: null } }), true, true)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
              title="Reset Board"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      <div className="w-full max-w-[460px] grid grid-cols-2 gap-2 mb-3 text-xs">
        <div className={`p-2 rounded-xl border flex items-center gap-2 ${st.turnPlayerIdx === 0 && st.winnerIdx === null ? 'border-rose-400 bg-rose-500/15' : 'border-white/10 bg-white/5'}`}>
          <span className="w-3.5 h-3.5 rounded-full bg-rose-500 shrink-0" />
          <span className="truncate font-semibold">{p1?.name || 'Player 1'}</span>
        </div>
        <div className={`p-2 rounded-xl border flex items-center gap-2 ${st.turnPlayerIdx === 1 && st.winnerIdx === null ? 'border-amber-400 bg-amber-500/15' : 'border-white/10 bg-white/5'}`}>
          <span className="w-3.5 h-3.5 rounded-full bg-amber-400 shrink-0" />
          <span className="truncate font-semibold">{p2?.name || 'Player 2'}</span>
        </div>
      </div>

      <div className="w-full max-w-[460px] bg-[#16337a] border-2 border-blue-400/30 rounded-2xl p-2.5 sm:p-3 shadow-2xl">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {st.board.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                onClick={() => handleColClick(c)}
                disabled={!canMove || st.board[0][c] !== 0}
                className="aspect-square rounded-full bg-[#090d16] p-1 flex items-center justify-center hover:brightness-125 transition-all"
              >
                <div
                  className={`w-full h-full rounded-full transition-all duration-200 ${
                    cell === 1
                      ? 'bg-rose-500 shadow-[inset_0_-3px_6px_rgba(0,0,0,0.4)]'
                      : cell === 2
                      ? 'bg-amber-400 shadow-[inset_0_-3px_6px_rgba(0,0,0,0.4)]'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            ))
          )}
        </div>
      </div>

      {st.winnerIdx !== null && (
        <div className="mt-4 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold">
          <Trophy size={15} className="text-amber-400" />
          <span>{st.winnerIdx === 'draw' ? 'Match tied!' : `${activeTwo[st.winnerIdx]?.name} connected 4!`}</span>
        </div>
      )}
    </div>
  );
}
