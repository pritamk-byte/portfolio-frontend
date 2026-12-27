'use client';
import { useState, useEffect } from 'react';
import { ArrowLeft, Eye, EyeOff, RotateCcw, Send, SkipForward } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordGamePlayed } from '@/lib/gameStats';

type CardRole = 'red' | 'blue' | 'neutral' | 'assassin';

interface SpyCard {
  word: string;
  role: CardRole;
  revealed: boolean;
}

interface SpyWordsState {
  cards: SpyCard[];
  turn: 'red' | 'blue';
  currentClue: { word: string; count: number; guessesLeft: number } | null;
  winner: 'red' | 'blue' | null;
  log: string;
}

const WORD_POOL = [
  'PYTHON', 'JAVA', 'SERVER', 'DOCKER', 'KERNEL', 'CLOUD', 'SIGNAL', 'ORBIT',
  'CIPHER', 'MATRIX', 'LASER', 'ANCHOR', 'BRIDGE', 'COMPASS', 'CASTLE', 'SPARK',
  'PIXEL', 'ENGINE', 'ATLAS', 'PHOENIX', 'NEBULA', 'PRISM', 'SHIELD', 'QUANTUM',
  'CANYON', 'FOREST', 'GLACIER', 'DRIFT', 'PULSE', 'TURBO', 'ROCKET', 'VAULT',
];

function createSpyState(): SpyWordsState {
  const words = [...WORD_POOL].sort(() => Math.random() - 0.5).slice(0, 25);
  const roles: CardRole[] = [
    ...Array(9).fill('red'),
    ...Array(8).fill('blue'),
    ...Array(7).fill('neutral'),
    'assassin',
  ].sort(() => Math.random() - 0.5) as CardRole[];
  return {
    cards: words.map((word, idx) => ({ word, role: roles[idx], revealed: false })),
    turn: 'red',
    currentClue: null,
    winner: null,
    log: 'Red Spymaster gives the first clue.',
  };
}

export default function SpyWordsGame({
  room,
  isHost,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps<SpyWordsState>) {
  const [spymasterView, setSpymasterView] = useState(false);
  const [clueWord, setClueWord] = useState('');
  const [clueNum, setClueNum] = useState(2);

  useEffect(() => {
    if (isHost && !room.state) {
      updateRoom((prev) => ({ ...prev, state: createSpyState() }), true, true);
    }
  }, [isHost, room.state, updateRoom]);

  const st = room.state;

  if (!st) return null;

  const redLeft = st.cards.filter((c) => c.role === 'red' && !c.revealed).length;
  const blueLeft = st.cards.filter((c) => c.role === 'blue' && !c.revealed).length;

  const submitClue = (e: React.FormEvent) => {
    e.preventDefault();
    const w = clueWord.trim().split(/\s+/)[0]?.toUpperCase();
    if (!w || st.winner) return;
    setClueWord('');
    updateRoom(
      (prev) => {
        if (!prev.state) return prev;
        return {
          ...prev,
          state: {
            ...prev.state,
            currentClue: { word: w, count: clueNum, guessesLeft: clueNum + 1 },
            log: `${prev.state.turn.toUpperCase()} Spymaster clue: "${w}" (${clueNum})`,
          },
        };
      },
      true,
      true
    );
  };

  const revealCard = (idx: number) => {
    if (st.winner || st.cards[idx]?.revealed) return;
    updateRoom(
      (prev) => {
        const s = prev.state;
        if (!s || s.cards[idx].revealed || s.winner) return prev;
        const cards = s.cards.map((c, i) => (i === idx ? { ...c, revealed: true } : c));
        const picked = cards[idx];
        let nextTurn = s.turn;
        let nextClue = s.currentClue;
        let winner: 'red' | 'blue' | null = null;
        let log = `${s.turn.toUpperCase()} revealed ${picked.word}`;

        const remRed = cards.filter((c) => c.role === 'red' && !c.revealed).length;
        const remBlue = cards.filter((c) => c.role === 'blue' && !c.revealed).length;

        if (picked.role === 'assassin') {
          winner = s.turn === 'red' ? 'blue' : 'red';
          log = `ASSASSIN triggered (${picked.word})! ${winner.toUpperCase()} Team Wins!`;
          playSfx('error');
          recordGamePlayed();
        } else if (remRed === 0) {
          winner = 'red';
          log = 'All Red Agents uncovered! RED Wins!';
          playSfx('win');
          recordGamePlayed();
        } else if (remBlue === 0) {
          winner = 'blue';
          log = 'All Blue Agents uncovered! BLUE Wins!';
          playSfx('win');
          recordGamePlayed();
        } else if (picked.role !== s.turn) {
          nextTurn = s.turn === 'red' ? 'blue' : 'red';
          nextClue = null;
          log = `${picked.word} was ${picked.role.toUpperCase()}. Turn passes to ${nextTurn.toUpperCase()}.`;
          playSfx('move');
        } else if (nextClue) {
          playSfx('click');
          const left = nextClue.guessesLeft - 1;
          if (left <= 0) {
            nextTurn = s.turn === 'red' ? 'blue' : 'red';
            nextClue = null;
          } else {
            nextClue = { ...nextClue, guessesLeft: left };
          }
        }

        return {
          ...prev,
          state: { cards, turn: nextTurn, currentClue: nextClue, winner, log },
        };
      },
      true,
      true
    );
  };

  const endTurn = () => {
    updateRoom(
      (prev) => {
        if (!prev.state || prev.state.winner) return prev;
        const next = prev.state.turn === 'red' ? 'blue' : 'red';
        return {
          ...prev,
          state: { ...prev.state, turn: next, currentClue: null, log: `Turn ended. ${next.toUpperCase()} Spymaster up.` },
        };
      },
      true,
      true
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#111218] text-zinc-100 p-3 sm:p-4 overflow-y-auto select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
            <ArrowLeft size={14} />
          </button>
          <div>
            <div className="text-sm font-bold">Spy Words (Codenames) • Room {room.code}</div>
            <div className="text-[11px] text-zinc-400">{st.log}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSpymasterView((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 border ${
              spymasterView ? 'bg-amber-600 border-amber-400 text-white' : 'bg-white/5 border-white/15 text-zinc-300'
            }`}
          >
            {spymasterView ? <Eye size={12} /> : <EyeOff size={12} />}
            {spymasterView ? 'Spymaster View' : 'Operative View'}
          </button>
          {isHost && (
            <button
              onClick={() => updateRoom((p) => ({ ...p, state: createSpyState() }), true, true)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      {/* Team Counters & Clue Input */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className={`px-2.5 py-1 rounded-lg bg-rose-600/20 border ${st.turn === 'red' ? 'border-rose-400' : 'border-transparent'} text-rose-300`}>
            RED Left: {redLeft}
          </span>
          <span className={`px-2.5 py-1 rounded-lg bg-blue-600/20 border ${st.turn === 'blue' ? 'border-blue-400' : 'border-transparent'} text-blue-300`}>
            BLUE Left: {blueLeft}
          </span>
        </div>

        {!st.winner && (
          <div className="flex items-center gap-2">
            {st.currentClue ? (
              <div className="flex items-center gap-2 text-xs bg-white/10 px-3 py-1 rounded-lg">
                <span>
                  Clue: <strong className="text-amber-300">{st.currentClue.word} ({st.currentClue.count})</strong> • Left: {st.currentClue.guessesLeft}
                </span>
                <button onClick={endTurn} className="text-sky-400 hover:underline flex items-center gap-0.5 font-semibold">
                  <SkipForward size={12} /> Pass
                </button>
              </div>
            ) : (
              <form onSubmit={submitClue} className="flex items-center gap-1.5">
                <input
                  value={clueWord}
                  onChange={(e) => setClueWord(e.target.value)}
                  placeholder="1-word clue"
                  className="w-28 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1 text-xs outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={9}
                  value={clueNum}
                  onChange={(e) => setClueNum(Math.max(1, Math.min(9, parseInt(e.target.value) || 1)))}
                  className="w-12 bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs text-center outline-none"
                />
                <button type="submit" className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white">
                  <Send size={13} />
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* 5x5 Word Grid */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2 flex-1 min-h-0 max-w-3xl w-full mx-auto">
        {st.cards.map((card, idx) => {
          const showRole = card.revealed || spymasterView || Boolean(st.winner);
          const roleClass = !showRole
            ? 'bg-[#1e222d] hover:bg-[#2a3040] border-white/15 text-zinc-100'
            : card.role === 'red'
            ? card.revealed
              ? 'bg-rose-600 text-white border-rose-300'
              : 'bg-rose-950/80 text-rose-200 border-rose-500/60'
            : card.role === 'blue'
            ? card.revealed
              ? 'bg-blue-600 text-white border-blue-300'
              : 'bg-blue-950/80 text-blue-200 border-blue-500/60'
            : card.role === 'assassin'
            ? 'bg-zinc-950 text-amber-400 border-amber-500'
            : card.revealed
            ? 'bg-stone-600 text-stone-100 border-stone-400'
            : 'bg-stone-800/70 text-stone-300 border-stone-600';

          return (
            <button
              key={card.word}
              onClick={() => revealCard(idx)}
              disabled={card.revealed || Boolean(st.winner)}
              className={`rounded-xl border p-1 sm:p-2 flex items-center justify-center text-center text-[10px] sm:text-xs font-bold tracking-wide transition-all ${roleClass}`}
            >
              {card.word}
            </button>
          );
        })}
      </div>
    </div>
  );
}
