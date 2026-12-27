'use client';
import { useState, useEffect, useRef } from 'react';
import { Eye, EyeOff, Send, Vote, RotateCcw, ShieldAlert, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordGamePlayed } from '@/lib/gameStats';
import {
  loadImpostorBank,
  drawImpostorPair,
  type ImpostorBankData,
  type ImpostorPairEntry,
} from '@/lib/wordBanks';

interface ImpostorState {
  roundId: number;
  pair: ImpostorPairEntry;
  impostorId: string;
  mrWhiteMode: boolean;
  phase: 'hints' | 'vote' | 'reveal';
  turnIdx: number;
  clues: { playerId: string; name: string; word: string }[];
  votes: Record<string, string>;
  eliminatedId: string | null;
  chat: { name: string; text: string }[];
}

function buildRoundState(
  players: { id: string }[],
  bank: ImpostorBankData | null,
  category = 'All'
): ImpostorState {
  const pair = drawImpostorPair(bank, category);
  const imp = players[Math.floor(Math.random() * players.length)]?.id || '';
  return {
    roundId: Date.now(),
    pair,
    impostorId: imp,
    mrWhiteMode: Math.random() < 0.2,
    phase: 'hints',
    turnIdx: 0,
    clues: [],
    votes: {},
    eliminatedId: null,
    chat: [
      {
        name: 'System',
        text: `Category: ${pair.category} • Roles assigned secretly! Take turns submitting a 1-word hint.`,
      },
    ],
  };
}

export default function ImpostorGame({
  room,
  playerId,
  isHost,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps<ImpostorState>) {
  const [hideWord, setHideWord] = useState(false);
  const [hintInput, setHintInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [categories, setCategories] = useState<string[]>(['All']);
  const [pairCount, setPairCount] = useState<number | null>(null);
  const bankRef = useRef<ImpostorBankData | null>(null);
  const initStartedRef = useRef(false);

  useEffect(() => {
    let active = true;
    loadImpostorBank().then((bank) => {
      if (!active) return;
      bankRef.current = bank;
      setCategories(['All', ...Object.keys(bank.categories)]);
      setPairCount(bank.totalPairs);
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
        loadImpostorBank(),
        new Promise<ImpostorBankData | null>((resolve) => setTimeout(() => resolve(bankRef.current), 180)),
      ]);
      if (cancelled) return;
      if (bank) bankRef.current = bank;
      updateRoom((prev) => {
        if (prev.state) return prev;
        return { ...prev, state: buildRoundState(prev.players, bankRef.current, selectedCategory) };
      }, true, true);
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [isHost, room.state, selectedCategory, updateRoom]);

  const state = room.state;

  // Host drives Bot hints & Bot votes cleanly
  useEffect(() => {
    if (!isHost || !state) return;

    if (room.players.length < 2) return;

    if (state.phase === 'hints' && state.turnIdx >= room.players.length) {
      updateRoom((prev) => {
        if (!prev.state || prev.state.phase !== 'hints') return prev;
        return {
          ...prev,
          state: {
            ...prev.state,
            phase: 'vote',
            chat: [...prev.state.chat, { name: 'System', text: 'Hint turn ended after disconnect — Vote now!' }],
          },
        };
      }, true, true);
      return;
    }

    if (state.phase === 'hints') {
      const currentPlayer = room.players[state.turnIdx];
      if (!currentPlayer) return;
      if (currentPlayer.isBot) {
        const timer = setTimeout(() => {
          updateRoom(
            (prev) => {
              const st = prev.state;
              if (!st || st.phase !== 'hints') return prev;
              const p = prev.players[st.turnIdx];
              if (!p || !p.isBot) return prev;
              const isImp = p.id === st.impostorId;
              const pool = isImp ? st.pair.hints.impostor : st.pair.hints.citizen;
              const used = new Set(st.clues.map((c) => c.word.toLowerCase()));
              const pick = pool.find((w) => !used.has(w.toLowerCase())) || pool[Math.floor(Math.random() * pool.length)];
              const nextClues = [...st.clues, { playerId: p.id, name: p.name, word: pick }];
              const nextTurn = st.turnIdx + 1;
              const finishedHints = nextTurn >= prev.players.length;
              return {
                ...prev,
                state: {
                  ...st,
                  clues: nextClues,
                  turnIdx: nextTurn,
                  phase: finishedHints ? 'vote' : 'hints',
                  chat: finishedHints
                    ? [...st.chat, { name: 'System', text: 'All 1-word hints are in! Discuss & vote for the Impostor.' }]
                    : st.chat,
                },
              };
            },
            true,
            true
          );
        }, 700);
        return () => clearTimeout(timer);
      }
    }

    if (state.phase === 'vote') {
      const pendingBots = room.players.filter((p) => p.isBot && !state.votes[p.id]);
      if (pendingBots.length > 0) {
        const bot = pendingBots[0];
        const timer = setTimeout(() => {
          updateRoom(
            (prev) => {
              const st = prev.state;
              if (!st || st.phase !== 'vote' || st.votes[bot.id]) return prev;
              const candidates = prev.players.filter((p) => p.id !== bot.id);
              const target = candidates[Math.floor(Math.random() * candidates.length)]?.id || prev.players[0].id;
              const nextVotes = { ...st.votes, [bot.id]: target };
              const allVoted = prev.players.every((p) => Boolean(nextVotes[p.id]));
              let eliminatedId = st.eliminatedId;
              if (allVoted) {
                const counts: Record<string, number> = {};
                Object.values(nextVotes).forEach((v) => {
                  counts[v] = (counts[v] || 0) + 1;
                });
                eliminatedId = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
              }
              return {
                ...prev,
                state: {
                  ...st,
                  votes: nextVotes,
                  eliminatedId,
                  phase: allVoted ? 'reveal' : 'vote',
                },
              };
            },
            true,
            true
          );
        }, 650);
        return () => clearTimeout(timer);
      }
    }
  }, [isHost, state, room.players, updateRoom]);

  if (!state) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#121318] text-zinc-400 text-xs">
        Assigning secret roles...
      </div>
    );
  }

  if (room.players.length < 2) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#11131a] text-zinc-100 p-6 text-center">
        <div className="text-lg font-extrabold text-amber-400">Match Ended — Players Left</div>
        <p className="text-xs text-zinc-400">Fewer than 2 players remain in the room.</p>
        <button type="button" onClick={onBackToLobby} className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold">
          Back to Lobby
        </button>
      </div>
    );
  }

  const isImpostor = playerId === state.impostorId;
  const myWord = isImpostor ? (state.mrWhiteMode ? '(Blank — Mr. White!)' : state.pair.impostor) : state.pair.citizen;
  const currentTurnPlayer = room.players[state.turnIdx];
  const isMyHintTurn = state.phase === 'hints' && currentTurnPlayer?.id === playerId;
  const myVote = state.votes[playerId];
  const impostorPlayer = room.players.find((p) => p.id === state.impostorId);
  const eliminatedPlayer = room.players.find((p) => p.id === state.eliminatedId);
  const citizensWon = state.eliminatedId === state.impostorId;

  const submitHint = (e: React.FormEvent) => {
    e.preventDefault();
    const oneWord = hintInput.trim().split(/\s+/)[0] || '';
    if (!oneWord || !isMyHintTurn) return;
    playSfx('move');
    setHintInput('');
    updateRoom(
      (prev) => {
        const st = prev.state;
        if (!st || st.phase !== 'hints') return prev;
        const p = prev.players.find((pl) => pl.id === playerId);
        const nextClues = [...st.clues, { playerId, name: p?.name || 'You', word: oneWord }];
        const nextTurn = st.turnIdx + 1;
        const done = nextTurn >= prev.players.length;
        return {
          ...prev,
          state: {
            ...st,
            clues: nextClues,
            turnIdx: nextTurn,
            phase: done ? 'vote' : 'hints',
            chat: done ? [...st.chat, { name: 'System', text: 'All hints submitted! Cast your vote.' }] : st.chat,
          },
        };
      },
      true,
      true
    );
  };

  const castVote = (targetId: string) => {
    if (state.phase !== 'vote' || myVote) return;
    playSfx('click');
    updateRoom(
      (prev) => {
        const st = prev.state;
        if (!st || st.phase !== 'vote') return prev;
        const nextVotes = { ...st.votes, [playerId]: targetId };
        const allVoted = prev.players.every((p) => Boolean(nextVotes[p.id]));
        let eliminatedId = st.eliminatedId;
        if (allVoted) {
          const counts: Record<string, number> = {};
          Object.values(nextVotes).forEach((v) => {
            counts[v] = (counts[v] || 0) + 1;
          });
          eliminatedId = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
          recordGamePlayed();
        }
        return {
          ...prev,
          state: {
            ...st,
            votes: nextVotes,
            eliminatedId,
            phase: allVoted ? 'reveal' : 'vote',
          },
        };
      },
      true,
      true
    );
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = chatInput.trim();
    if (!msg) return;
    setChatInput('');
    const me = room.players.find((p) => p.id === playerId);
    updateRoom(
      (prev) => {
        if (!prev.state) return prev;
        return {
          ...prev,
          state: {
            ...prev.state,
            chat: [...prev.state.chat.slice(-24), { name: me?.name || 'Player', text: msg }],
          },
        };
      },
      true,
      true
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#11131a] text-zinc-100 overflow-hidden select-none">
      {/* Top Bar */}
      <div className="px-4 py-2.5 bg-[#181b25] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15">
            <ArrowLeft size={14} />
          </button>
          <div>
            <div className="text-xs font-bold flex items-center gap-1.5">
              <ShieldAlert size={14} className="text-rose-400" />
              Impostor / Undercover • Room {room.code}
            </div>
            <div className="text-[10px] text-zinc-400 uppercase tracking-wider">
              Phase: {state.phase === 'hints' ? '1-Word Hints' : state.phase === 'vote' ? 'Discuss & Vote' : 'Role Reveal'}
            </div>
          </div>
        </div>

        <HowToPlayButton compact onClick={onOpenHelp} />
      </div>

      <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-3 gap-4 mac-scrollbar">
        {/* Left: Secret Word Card & Clues */}
        <div className="md:col-span-2 flex flex-col gap-3 min-w-0">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-500/15 via-slate-900 to-amber-500/10 border border-white/15 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">Your Secret Word (Click eye to hide)</div>
              <div className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5 text-white">
                {hideWord ? '•••••••' : myWord}
              </div>
              {!hideWord && state.phase === 'reveal' && (
                <div className="text-[11px] text-amber-300 mt-1">
                  Role: {isImpostor ? (state.mrWhiteMode ? 'Mr. White (Blank)' : 'Undercover Impostor') : 'Citizen'}
                </div>
              )}
            </div>
            <button
              onClick={() => setHideWord((h) => !h)}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
              title={hideWord ? 'Show Word' : 'Hide Word'}
            >
              {hideWord ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          </div>

          {/* 1-Word Hint Input or Turn Banner */}
          {state.phase === 'hints' && (
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
              {isMyHintTurn ? (
                <form onSubmit={submitHint} className="flex gap-2">
                  <input
                    value={hintInput}
                    onChange={(e) => setHintInput(e.target.value)}
                    placeholder="Type a 1-word hint for your secret word..."
                    maxLength={24}
                    autoFocus
                    className="flex-1 bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-xs outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Send size={13} /> Submit Hint
                  </button>
                </form>
              ) : (
                <div className="text-xs text-zinc-300">
                  Waiting for <strong className="text-amber-300">{currentTurnPlayer?.name || 'player'}</strong> to give a 1-word hint...
                </div>
              )}
            </div>
          )}

          {/* Clue Board */}
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Player Clues ({state.clues.length}/{room.players.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {room.players.map((p) => {
                const clue = state.clues.find((c) => c.playerId === p.id);
                const votedCount = Object.values(state.votes).filter((v) => v === p.id).length;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/30 border border-white/10"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                        <span className="truncate">{p.name}</span>
                        {p.isBot && <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-400">BOT</span>}
                      </div>
                      <div className="text-xs text-sky-300 font-mono mt-0.5">
                        {clue ? `"${clue.word}"` : 'Waiting...'}
                      </div>
                    </div>

                    {state.phase === 'vote' && p.id !== playerId && (
                      <button
                        disabled={Boolean(myVote)}
                        onClick={() => castVote(p.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                          myVote === p.id
                            ? 'bg-rose-600 text-white'
                            : myVote
                            ? 'bg-white/5 text-zinc-500'
                            : 'bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white'
                        }`}
                      >
                        <Vote size={12} /> {myVote === p.id ? 'Voted' : 'Vote'}
                      </button>
                    )}

                    {state.phase === 'reveal' && votedCount > 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300">
                        {votedCount} vote{votedCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reveal Banner */}
          {state.phase === 'reveal' && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 to-rose-500/15 border border-white/20 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <CheckCircle2 size={17} className={citizensWon ? 'text-emerald-400' : 'text-rose-400'} />
                  {citizensWon
                    ? `Citizens Win! ${impostorPlayer?.name} was caught!`
                    : `Impostor Wins! ${eliminatedPlayer?.name || 'Nobody'} was voted out instead of ${impostorPlayer?.name}.`}
                </div>
                {isHost && (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      title={pairCount ? `${pairCount.toLocaleString()} pairs loaded` : 'Topic Category'}
                      className="bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-xs text-zinc-200 outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c} value={c} className="bg-zinc-900">
                          {c === 'All' ? `All (${pairCount ? `${(pairCount / 1000).toFixed(1)}k` : 'Mix'})` : c}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => updateRoom((prev) => ({ ...prev, state: buildRoundState(prev.players, bankRef.current, selectedCategory) }), true, true)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <RotateCcw size={13} /> Rematch
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-black/30">
                  <span className="text-zinc-400">Citizen Word: </span>
                  <strong className="text-emerald-300">{state.pair.citizen}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-black/30">
                  <span className="text-zinc-400">Impostor ({impostorPlayer?.name}): </span>
                  <strong className="text-rose-300">{state.mrWhiteMode ? 'Blank (Mr. White)' : state.pair.impostor}</strong>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Discussion Chat */}
        <div className="bg-[#161923] border border-white/10 rounded-2xl p-3 flex flex-col min-h-[240px]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">Discussion Chat</div>
          <div className="flex-1 overflow-y-auto space-y-2 text-xs mac-scrollbar pr-1">
            {state.chat.map((c, idx) => (
              <div key={idx} className="bg-white/[0.04] rounded-lg px-2.5 py-1.5">
                <span className={`font-semibold mr-1.5 ${c.name === 'System' ? 'text-amber-400' : 'text-sky-300'}`}>
                  {c.name}:
                </span>
                <span className="text-zinc-200">{c.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={sendChat} className="flex gap-1.5 mt-2.5">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Discuss..."
              maxLength={120}
              className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-sky-400"
            />
            <button type="submit" className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs">
              <Send size={13} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
