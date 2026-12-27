'use client';
import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, RotateCcw, Trophy } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordWin, recordGamePlayed } from '@/lib/gameStats';

const FIVE_WORDS = [
  'STACK', 'REACT', 'FRAME', 'LOGIC', 'SWIFT', 'CLOUD', 'ASYNC', 'CLASS',
  'ARRAY', 'FETCH', 'SHELL', 'ROUTE', 'BUILD', 'SCALE', 'TOKEN', 'CACHE',
  'CRANE', 'AUDIO', 'PIXEL', 'SPARK', 'GRAPH', 'QUERY', 'INDEX', 'BYTES',
];

const BOT_VOCAB = ['CRANE', 'AUDIO', 'SLATE', 'STARE', 'REACT', 'STACK', 'LOGIC', 'CLOUD', 'BYTES', 'GRAPH'];

interface PlayerAttempt {
  guesses: string[];
  solved: boolean;
  solvedAt: number | null;
}

interface WordleDuelState {
  targetWord: string;
  attempts: Record<string, PlayerAttempt>;
  winnerName: string | null;
}

function makeWordleState(players: { id: string }[]): WordleDuelState {
  const targetWord = FIVE_WORDS[Math.floor(Math.random() * FIVE_WORDS.length)];
  const attempts: Record<string, PlayerAttempt> = {};
  players.forEach((p) => {
    attempts[p.id] = { guesses: [], solved: false, solvedAt: null };
  });
  return { targetWord, attempts, winnerName: null };
}

function scoreGuess(guess: string, target: string): ('correct' | 'present' | 'absent')[] {
  const result: ('correct' | 'present' | 'absent')[] = Array(5).fill('absent');
  const counts: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) result[i] = 'correct';
    else counts[target[i]] = (counts[target[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if (counts[ch] > 0) {
      result[i] = 'present';
      counts[ch] -= 1;
    }
  }
  return result;
}

export default function WordleDuelGame({
  room,
  playerId,
  isHost,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps<WordleDuelState>) {
  const [currentGuess, setCurrentGuess] = useState('');

  useEffect(() => {
    if (isHost && !room.state) {
      updateRoom((prev) => ({ ...prev, state: makeWordleState(prev.players) }), true, true);
    }
  }, [isHost, room.state, updateRoom]);

  const st = room.state;

  // Bot guesses gradually
  useEffect(() => {
    if (!isHost || !st || st.winnerName) return;
    const activeBots = room.players.filter(
      (p) => p.isBot && !st.attempts[p.id]?.solved && (st.attempts[p.id]?.guesses.length || 0) < 6
    );
    if (activeBots.length === 0) return;

    const bot = activeBots[0];
    const timer = setTimeout(() => {
      updateRoom(
        (prev) => {
          const s = prev.state;
          if (!s || s.winnerName) return prev;
          const att = s.attempts[bot.id] || { guesses: [], solved: false, solvedAt: null };
          if (att.solved || att.guesses.length >= 6) return prev;
          const pick =
            att.guesses.length >= 3 && Math.random() < 0.45
              ? s.targetWord
              : BOT_VOCAB[Math.floor(Math.random() * BOT_VOCAB.length)];
          const solved = pick === s.targetWord;
          return {
            ...prev,
            state: {
              ...s,
              attempts: {
                ...s.attempts,
                [bot.id]: {
                  guesses: [...att.guesses, pick],
                  solved,
                  solvedAt: solved ? Date.now() : null,
                },
              },
              winnerName: s.winnerName || (solved ? bot.name : null),
            },
          };
        },
        true,
        true
      );
    }, 2400);
    return () => clearTimeout(timer);
  }, [isHost, st, room.players, updateRoom]);

  const submitGuess = useCallback(() => {
    if (!st) return;
    const word = currentGuess.toUpperCase();
    const mine = st.attempts[playerId] || { guesses: [], solved: false, solvedAt: null };
    if (word.length !== 5 || mine.solved || mine.guesses.length >= 6) return;

    setCurrentGuess('');
    const myName = room.players.find((p) => p.id === playerId)?.name || 'You';
    const solved = word === st.targetWord;
    if (solved) {
      playSfx('win');
      recordWin();
    } else {
      playSfx('move');
      if (mine.guesses.length === 5) recordGamePlayed();
    }

    updateRoom(
      (prev) => {
        const s = prev.state;
        if (!s) return prev;
        const cur = s.attempts[playerId] || { guesses: [], solved: false, solvedAt: null };
        return {
          ...prev,
          state: {
            ...s,
            attempts: {
              ...s.attempts,
              [playerId]: {
                guesses: [...cur.guesses, word],
                solved,
                solvedAt: solved ? Date.now() : null,
              },
            },
            winnerName: s.winnerName || (solved ? myName : null),
          },
        };
      },
      true,
      true
    );
  }, [currentGuess, playerId, room.players, st, updateRoom]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        submitGuess();
      } else if (e.key === 'Backspace') {
        playSfx('tick');
        setCurrentGuess((g) => g.slice(0, -1));
      } else if (/^[a-zA-Z]$/.test(e.key) && currentGuess.length < 5) {
        playSfx('tick');
        setCurrentGuess((g) => g + e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentGuess.length, submitGuess]);

  if (!st || !st.targetWord || !st.attempts?.[playerId]) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#101318] text-zinc-300 select-none">
        <div className="w-7 h-7 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
        <div className="text-xs text-zinc-400">Syncing secret word...</div>
      </div>
    );
  }

  const myAtt = st.attempts[playerId] || { guesses: [], solved: false, solvedAt: null };
  const rows = Array.from({ length: 6 }, (_, i) => {
    if (i < myAtt.guesses.length) return myAtt.guesses[i];
    if (i === myAtt.guesses.length && !myAtt.solved) return currentGuess;
    return '';
  });

  const kbRows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-[#101318] text-zinc-100 p-4 gap-4 overflow-y-auto select-none">
      <div className="flex-1 flex flex-col items-center">
        <div className="w-full max-w-[340px] flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
              <ArrowLeft size={14} />
            </button>
            <div className="text-sm font-bold">Wordle Duel • {room.code}</div>
          </div>
          <div className="flex items-center gap-1.5">
            {isHost && (
              <button
                onClick={() => {
                  setCurrentGuess('');
                  updateRoom((p) => ({ ...p, state: makeWordleState(p.players) }), true, true);
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <RotateCcw size={14} />
              </button>
            )}
            <HowToPlayButton compact onClick={onOpenHelp} />
          </div>
        </div>

        {(st.winnerName || myAtt.guesses.length >= 6 || myAtt.solved) && (
          <div className="w-full max-w-[340px] mb-2.5 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <Trophy size={13} /> {st.winnerName ? `${st.winnerName} cracked it!` : 'Out of tries!'}
            </span>
            <span className="font-mono font-bold text-white">Word: {st.targetWord}</span>
          </div>
        )}

        <div className="grid grid-rows-6 gap-1.5 mb-3">
          {rows.map((word, rIdx) => {
            const committed = rIdx < myAtt.guesses.length;
            const states = committed ? scoreGuess(word, st.targetWord) : [];
            return (
              <div key={rIdx} className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: 5 }).map((_, cIdx) => {
                  const ch = word[cIdx] || '';
                  const tag = states[cIdx];
                  const cls = committed
                    ? tag === 'correct'
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : tag === 'present'
                      ? 'bg-amber-500 border-amber-300 text-white'
                      : 'bg-zinc-700 border-zinc-600 text-zinc-200'
                    : ch
                    ? 'bg-white/10 border-white/40 text-white'
                    : 'bg-black/30 border-white/10 text-zinc-500';
                  return (
                    <div
                      key={cIdx}
                      className={`w-11 h-11 rounded-lg border-2 flex items-center justify-center text-lg font-extrabold ${cls}`}
                    >
                      {ch}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Touch Keyboard */}
        <div className="space-y-1 w-full max-w-[360px]">
          {kbRows.map((row, rIdx) => (
            <div key={rIdx} className="flex justify-center gap-1">
              {rIdx === 2 && (
                <button
                  onClick={submitGuess}
                  className="px-2.5 py-2 rounded bg-emerald-600 text-white text-[10px] font-bold"
                >
                  ENTER
                </button>
              )}
              {row.split('').map((ch) => (
                <button
                  key={ch}
                  onClick={() => currentGuess.length < 5 && setCurrentGuess((g) => g + ch)}
                  className="flex-1 max-w-[30px] py-2 rounded bg-white/10 hover:bg-white/20 text-xs font-bold"
                >
                  {ch}
                </button>
              ))}
              {rIdx === 2 && (
                <button
                  onClick={() => setCurrentGuess((g) => g.slice(0, -1))}
                  className="px-2.5 py-2 rounded bg-white/15 text-xs font-bold"
                >
                  ⌫
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Live Duel Progress */}
      <div className="w-full md:w-60 bg-white/[0.04] border border-white/10 rounded-2xl p-3.5 space-y-2.5 shrink-0">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Live Duel Progress</div>
        {room.players.map((p) => {
          const att = st.attempts[p.id] || { guesses: [], solved: false };
          return (
            <div key={p.id} className="p-2.5 rounded-xl bg-black/30 border border-white/10 text-xs flex items-center justify-between">
              <span className="font-semibold truncate">{p.name}</span>
              <span className={`font-mono text-[11px] ${att.solved ? 'text-emerald-400 font-bold' : 'text-zinc-400'}`}>
                {att.solved ? `Solved (${att.guesses.length}/6)` : `${att.guesses.length}/6`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
