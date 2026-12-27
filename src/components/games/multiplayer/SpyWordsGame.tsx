'use client';
import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Eye, EyeOff, RotateCcw, Send, SkipForward, Users } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordGamePlayed, recordWin } from '@/lib/gameStats';
import {
  loadCodenamesBank,
  drawCodenamesWords,
  type CodenamesBankData,
} from '@/lib/wordBanks';

type CardRole = 'red' | 'blue' | 'neutral' | 'assassin';

interface SpyCard {
  word: string;
  role: CardRole;
  revealed: boolean;
}

interface SpyWordsState {
  boardId: number;
  cards: SpyCard[];
  turn: 'red' | 'blue';
  currentClue: { word: string; count: number; guessesLeft: number } | null;
  winner: 'red' | 'blue' | null;
  log: string;
  category?: string;
}

function createSpyState(bank: CodenamesBankData | null, category = 'All'): SpyWordsState {
  const words = drawCodenamesWords(bank, 25, category);
  const roles: CardRole[] = [
    ...Array(9).fill('red'),
    ...Array(8).fill('blue'),
    ...Array(7).fill('neutral'),
    'assassin',
  ].sort(() => Math.random() - 0.5) as CardRole[];
  return {
    boardId: Date.now() + Math.floor(Math.random() * 1000),
    cards: words.map((word, idx) => ({ word, role: roles[idx], revealed: false })),
    turn: 'red',
    currentClue: null,
    winner: null,
    category,
    log: 'Red Spymaster gives the first clue.',
  };
}

export default function SpyWordsGame({
  room,
  playerId,
  isHost,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps<SpyWordsState>) {
  const [clueWord, setClueWord] = useState('');
  const [clueNum, setClueNum] = useState(2);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [categories, setCategories] = useState<string[]>(['All']);
  const [bankCount, setBankCount] = useState<number | null>(null);
  const [bankLoaded, setBankLoaded] = useState(false);
  const [pendingResetFromId, setPendingResetFromId] = useState<number | null>(null);
  const bankRef = useRef<CodenamesBankData | null>(null);
  const initStartedRef = useRef(false);

  useEffect(() => {
    let active = true;
    loadCodenamesBank().then((bank) => {
      if (!active) return;
      bankRef.current = bank;
      setCategories(['All', ...Object.keys(bank.categories)]);
      setBankCount(bank.totalUnique);
      setBankLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isHost || room.state || initStartedRef.current) return;
    initStartedRef.current = true;
    let cancelled = false;

    const init = async () => {
      const bank = await Promise.race([
        loadCodenamesBank(),
        new Promise<CodenamesBankData | null>((resolve) => setTimeout(() => resolve(bankRef.current), 180)),
      ]);
      if (cancelled) return;
      if (bank) bankRef.current = bank;
      updateRoom((prev) => {
        if (prev.state) return prev;
        return { ...prev, state: createSpyState(bankRef.current, selectedCategory) };
      }, true, true);
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [isHost, room.state, selectedCategory, updateRoom]);

  const st = room.state;

  const myPlayer = room.players.find((p) => p.id === playerId);
  const isRoleVerified = Boolean(
    myPlayer && (myPlayer.role === 'spymaster' || myPlayer.role === 'operative')
  );
  const isTransitioningReset =
    pendingResetFromId !== null && st?.boardId === pendingResetFromId;
  const isReady = Boolean(
    st &&
      Array.isArray(st.cards) &&
      st.cards.length === 25 &&
      isRoleVerified &&
      !isTransitioningReset &&
      (!isHost || bankLoaded || st.boardId)
  );

  useEffect(() => {
    if (pendingResetFromId !== null && st?.boardId && st.boardId !== pendingResetFromId) {
      setPendingResetFromId(null);
    }
  }, [pendingResetFromId, st?.boardId]);

  const myTeam: 'red' | 'blue' = myPlayer?.team === 'blue' ? 'blue' : 'red';
  const myRole: 'spymaster' | 'operative' =
    isRoleVerified && myPlayer?.role === 'spymaster' ? 'spymaster' : 'operative';

  const redHumans = room.players.filter((p) => !p.isBot && (p.team || 'red') === 'red');
  const blueHumans = room.players.filter((p) => !p.isBot && p.team === 'blue');
  const activeTurnTeam = st?.turn || 'red';
  const activeTeamHumans = activeTurnTeam === 'red' ? redHumans : blueHumans;
  const activeTeamHasSpymaster = room.players.some(
    (p) => !p.isBot && (p.team || 'red') === activeTurnTeam && p.role === 'spymaster'
  );
  const activeTeamHasOperative = room.players.some(
    (p) => !p.isBot && (p.team || 'red') === activeTurnTeam && p.role !== 'spymaster'
  );

  // 2–3 Player / Bot Fallback Automation:
  // If active team has NO human players (e.g., 2 friends playing together on Red vs automated Blue),
  // OR active team has no human Spymaster, automate that step cleanly after a short natural delay!
  useEffect(() => {
    if (!isHost || !st || st.winner) return;

    if (activeTeamHumans.length === 0) {
      const timer = setTimeout(() => {
        updateRoom(
          (prev) => {
            const s = prev.state;
            if (!s || s.winner) return prev;
            const enemyTeam = s.turn;
            const targetIdx = s.cards.findIndex((c) => !c.revealed && c.role === enemyTeam);
            if (targetIdx === -1) return prev;
            const cards = s.cards.map((c, idx) => (idx === targetIdx ? { ...c, revealed: true } : c));
            const remRed = cards.filter((c) => c.role === 'red' && !c.revealed).length;
            const remBlue = cards.filter((c) => c.role === 'blue' && !c.revealed).length;
            const nextTurn = enemyTeam === 'red' ? 'blue' : 'red';
            let winner: 'red' | 'blue' | null = null;
            if (remRed === 0) winner = 'red';
            else if (remBlue === 0) winner = 'blue';

            return {
              ...prev,
              state: {
                ...s,
                cards,
                turn: nextTurn,
                currentClue: null,
                winner,
                log: winner
                  ? `${winner.toUpperCase()} Team Wins!`
                  : `Automated ${enemyTeam.toUpperCase()} team uncovered ${cards[targetIdx].word}. ${nextTurn.toUpperCase()} Spymaster up!`,
              },
            };
          },
          true,
          true
        );
      }, 1150);
      return () => clearTimeout(timer);
    }

    // If active team has human Operative(s) but NO human Spymaster, auto-generate a hint for their team
    if (!st.currentClue && !activeTeamHasSpymaster && activeTeamHasOperative) {
      const timer = setTimeout(() => {
        updateRoom(
          (prev) => {
            const s = prev.state;
            if (!s || s.winner || s.currentClue) return prev;
            const matchCard = s.cards.find((c) => !c.revealed && c.role === s.turn);
            const hint = matchCard ? `SECTOR-${matchCard.word.slice(0, 2)}` : 'PROTOCOL';
            return {
              ...prev,
              state: {
                ...s,
                currentClue: { word: hint, count: 1, guessesLeft: 2 },
                log: `Auto-Spymaster gave clue "${hint}" (1) for ${s.turn.toUpperCase()} Operatives.`,
              },
            };
          },
          true,
          true
        );
      }, 950);
      return () => clearTimeout(timer);
    }
  }, [isHost, st, activeTeamHumans.length, activeTeamHasSpymaster, activeTeamHasOperative, updateRoom]);

  if (!isReady || !st) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#111218] text-zinc-300 select-none p-6">
        <div className="w-8 h-8 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
        <div className="text-xs font-medium tracking-wide text-zinc-400">
          Syncing teams &amp; encrypted keycard...
        </div>
      </div>
    );
  }

  const redLeft = st.cards.filter((c) => c.role === 'red' && !c.revealed).length;
  const blueLeft = st.cards.filter((c) => c.role === 'blue' && !c.revealed).length;

  const isMyTeamTurn = st.turn === myTeam;
  // Strictly enforce roles:
  // Only active-team Spymaster submits clues; only active-team Operatives guess (or solo-team human fallback)
  const canGiveClue = !st.winner && isMyTeamTurn && !st.currentClue && myRole === 'spymaster';
  const isSoloTeamHuman = activeTeamHumans.length === 1 && activeTeamHumans[0]?.id === playerId;
  const canGuess =
    !st.winner &&
    isMyTeamTurn &&
    Boolean(st.currentClue) &&
    (myRole === 'operative' || isSoloTeamHuman);
  const canEndTurn = !st.winner && isMyTeamTurn && Boolean(st.currentClue) && (myRole === 'operative' || isSoloTeamHuman);

  const submitClue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canGiveClue) return;
    const w = clueWord.trim().split(/\s+/)[0]?.toUpperCase();
    if (!w) return;
    playSfx('move');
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
    if (!canGuess || st.cards[idx]?.revealed) return;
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
          if (winner === myTeam) recordWin();
          else recordGamePlayed();
        } else if (remRed === 0) {
          winner = 'red';
          log = 'All Red Agents uncovered! RED Wins!';
          playSfx(myTeam === 'red' ? 'win' : 'lose');
          if (myTeam === 'red') recordWin();
          else recordGamePlayed();
        } else if (remBlue === 0) {
          winner = 'blue';
          log = 'All Blue Agents uncovered! BLUE Wins!';
          playSfx(myTeam === 'blue' ? 'win' : 'lose');
          if (myTeam === 'blue') recordWin();
          else recordGamePlayed();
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
            log = `All clue guesses used! ${nextTurn.toUpperCase()} Spymaster up.`;
          } else {
            nextClue = { ...nextClue, guessesLeft: left };
          }
        }

        return {
          ...prev,
          state: { ...s, cards, turn: nextTurn, currentClue: nextClue, winner, log },
        };
      },
      true,
      true
    );
  };

  const endTurn = () => {
    if (!canEndTurn) return;
    playSfx('click');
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
          <button type="button" onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
            <ArrowLeft size={14} />
          </button>
          <div>
            <div className="text-sm font-bold flex items-center gap-2">
              <span>Spy Words • {room.code}</span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold ${
                  myTeam === 'red' ? 'bg-rose-600/30 text-rose-300' : 'bg-blue-600/30 text-blue-300'
                }`}
              >
                {myTeam} • {myRole}
              </span>
            </div>
            <div className="text-[11px] text-zinc-400">{st.log}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 border ${
              myRole === 'spymaster'
                ? 'bg-amber-600/25 border-amber-400/50 text-amber-200'
                : 'bg-white/5 border-white/15 text-zinc-300'
            }`}
          >
            {myRole === 'spymaster' ? <Eye size={12} /> : <EyeOff size={12} />}
            {myRole === 'spymaster' ? 'Spymaster Key' : 'Operative'}
          </span>
          {isHost && (
            <>
              <select
                value={selectedCategory}
                onChange={(e) => {
                  const cat = e.target.value;
                  setSelectedCategory(cat);
                  setPendingResetFromId(st.boardId ?? null);
                  updateRoom((p) => ({ ...p, state: createSpyState(bankRef.current, cat) }), true, true);
                }}
                title={bankCount ? `${bankCount.toLocaleString()} words loaded` : 'Word Category'}
                className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-zinc-200 outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c} className="bg-zinc-900">
                    {c === 'All' ? `All (${bankCount ? `${Math.floor(bankCount / 1000)}k+` : 'Mix'})` : c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setPendingResetFromId(st.boardId ?? null);
                  updateRoom((p) => ({ ...p, state: createSpyState(bankRef.current, selectedCategory) }), true, true);
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                title="New Non-Repeating Word Grid"
              >
                <RotateCcw size={14} />
              </button>
            </>
          )}
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      {/* Team Score & Clue Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className={`px-2.5 py-1 rounded-lg bg-rose-600/20 border ${st.turn === 'red' ? 'border-rose-400' : 'border-transparent'} text-rose-300 flex items-center gap-1.5`}>
            <Users size={11} /> RED: {redLeft}
          </span>
          <span className={`px-2.5 py-1 rounded-lg bg-blue-600/20 border ${st.turn === 'blue' ? 'border-blue-400' : 'border-transparent'} text-blue-300 flex items-center gap-1.5`}>
            <Users size={11} /> BLUE: {blueLeft}
          </span>
        </div>

        {!st.winner && (
          <div className="flex items-center gap-2">
            {st.currentClue ? (
              <div className="flex items-center gap-2 text-xs bg-white/10 px-3 py-1 rounded-lg">
                <span>
                  Clue: <strong className="text-amber-300">{st.currentClue.word} ({st.currentClue.count})</strong> • Left: {st.currentClue.guessesLeft}
                </span>
                {canEndTurn && (
                  <button type="button" onClick={endTurn} className="text-sky-400 hover:underline flex items-center gap-0.5 font-semibold">
                    <SkipForward size={12} /> Pass
                  </button>
                )}
              </div>
            ) : canGiveClue ? (
              <form onSubmit={submitClue} className="flex items-center gap-1.5">
                <input
                  value={clueWord}
                  onChange={(e) => setClueWord(e.target.value)}
                  placeholder="1-word clue"
                  className="w-28 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1 text-xs outline-none focus:border-amber-400"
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
            ) : (
              <span className="text-[11px] text-zinc-400">
                Waiting for {st.turn.toUpperCase()} Spymaster clue...
              </span>
            )}
          </div>
        )}
      </div>

      {/* 5x5 Word Grid */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2 flex-1 min-h-0 max-w-3xl w-full mx-auto">
        {st.cards.map((card, idx) => {
          const isMatchCompleted = Boolean(st.winner) && st.cards.some((c) => c.revealed);
          const showKey = isReady && (myRole === 'spymaster' || isMatchCompleted);
          const showRole = card.revealed || showKey;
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
              type="button"
              key={card.word}
              onClick={() => revealCard(idx)}
              disabled={card.revealed || Boolean(st.winner) || !canGuess}
              className={`rounded-xl border p-1 sm:p-2 flex items-center justify-center text-center text-[10px] sm:text-xs font-bold tracking-wide transition-all disabled:cursor-default ${roleClass}`}
            >
              {card.word}
            </button>
          );
        })}
      </div>
    </div>
  );
}
