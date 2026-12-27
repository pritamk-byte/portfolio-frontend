'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Eye,
  EyeOff,
  Send,
  Vote,
  RotateCcw,
  ShieldAlert,
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  MessageSquare,
  Fingerprint,
} from 'lucide-react';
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
  const [peekRoundId, setPeekRoundId] = useState<number | null>(null);
  const peekDownAtRef = useRef<number>(0);
  const wasOpenOnDownRef = useRef(false);
  const skipNextClickRef = useRef(false);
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

  if (!state || !state.pair) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0d1018] text-zinc-300 select-none">
        <div className="w-7 h-7 rounded-full border-2 border-rose-400/30 border-t-rose-400 animate-spin" />
        <div className="text-xs text-zinc-400">Dealing secret roles...</div>
      </div>
    );
  }

  if (room.players.length < 2) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0d1018] text-zinc-100 p-6 text-center">
        <div className="text-lg font-extrabold text-amber-400">Match Ended — Players Left</div>
        <p className="text-xs text-zinc-400">Fewer than 2 players remain in the room.</p>
        <button type="button" onClick={onBackToLobby} className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold">
          Back to Lobby
        </button>
      </div>
    );
  }

  const isImpostor = playerId === state.impostorId;
  const isRevealed = peekRoundId === state.roundId;
  const myWord = isImpostor ? (state.mrWhiteMode ? '(Blank — Mr. White!)' : state.pair.impostor) : state.pair.citizen;
  const currentTurnPlayer = room.players[state.turnIdx];
  const isMyHintTurn = state.phase === 'hints' && currentTurnPlayer?.id === playerId;
  const myVote = state.votes[playerId];
  const impostorPlayer = room.players.find((p) => p.id === state.impostorId);
  const eliminatedPlayer = room.players.find((p) => p.id === state.eliminatedId);
  const citizensWon = state.eliminatedId === state.impostorId;
  const totalPlayers = room.players.length;
  const voteCount = Object.keys(state.votes).length;
  const phaseStep = state.phase === 'hints' ? 1 : state.phase === 'vote' ? 2 : 3;
  const phasePct =
    state.phase === 'hints'
      ? Math.round((state.clues.length / Math.max(1, totalPlayers)) * 100)
      : state.phase === 'vote'
      ? Math.round((voteCount / Math.max(1, totalPlayers)) * 100)
      : 100;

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
    <div className="w-full h-full flex flex-col bg-gradient-to-b from-[#0d1018] via-[#10131e] to-[#0a0c12] text-zinc-100 overflow-hidden select-none">
      {/* Sleek Phase Banner */}
      <div className="px-4 py-2.5 bg-[#131724]/95 border-b border-white/10 shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToLobby}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 transition-colors"
            >
              <ArrowLeft size={14} />
            </button>
            <div className="min-w-0">
              <div className="text-xs font-bold flex items-center gap-1.5 truncate">
                <ShieldAlert size={14} className="text-rose-400 shrink-0" />
                <span className="truncate">Impostor • {room.code}</span>
                <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-medium text-zinc-300">
                  {state.pair.category}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1 text-[10px] font-semibold">
              {[
                { step: 1, label: 'Clue Round' },
                { step: 2, label: 'Vote' },
                { step: 3, label: 'Reveal' },
              ].map((s) => (
                <span
                  key={s.step}
                  className={`px-2 py-0.5 rounded-full border transition-colors ${
                    phaseStep === s.step
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                      : phaseStep > s.step
                      ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-zinc-500'
                  }`}
                >
                  {s.step}. {s.label}
                </span>
              ))}
            </div>
            <HowToPlayButton compact onClick={onOpenHelp} />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 rounded-full ${
                state.phase === 'hints'
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                  : state.phase === 'vote'
                  ? 'bg-gradient-to-r from-rose-500 to-pink-500'
                  : 'bg-gradient-to-r from-emerald-400 to-teal-400'
              }`}
              style={{ width: `${Math.max(8, phasePct)}%` }}
            />
          </div>
          <span className="text-[10px] font-semibold text-zinc-300 shrink-0">
            {state.phase === 'hints'
              ? `Clue Round • ${state.clues.length}/${totalPlayers}`
              : state.phase === 'vote'
              ? `Discussion & Voting • ${voteCount}/${totalPlayers}`
              : 'Final Reveal'}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 md:grid-cols-3 gap-3.5 mac-scrollbar">
        {/* Left: Secret Role Card + Clues & Player Ring */}
        <div className="md:col-span-2 flex flex-col gap-3 min-w-0">
          {/* Interactive Tap / Hold Secret Role Card (hidden synchronously every roundId) */}
          <button
            type="button"
            onPointerDown={() => {
              wasOpenOnDownRef.current = peekRoundId === state.roundId;
              skipNextClickRef.current = false;
              if (!wasOpenOnDownRef.current) {
                peekDownAtRef.current = Date.now();
                setPeekRoundId(state.roundId);
              }
            }}
            onPointerUp={() => {
              if (!wasOpenOnDownRef.current && Date.now() - peekDownAtRef.current > 220) {
                setPeekRoundId(null);
                skipNextClickRef.current = true;
              }
            }}
            onPointerLeave={() => {
              if (!wasOpenOnDownRef.current && peekRoundId === state.roundId) {
                setPeekRoundId(null);
              }
            }}
            onPointerCancel={() => {
              if (!wasOpenOnDownRef.current) setPeekRoundId(null);
            }}
            onClick={() => {
              if (skipNextClickRef.current) {
                skipNextClickRef.current = false;
                return;
              }
              if (wasOpenOnDownRef.current) {
                setPeekRoundId(null);
              } else {
                setPeekRoundId(state.roundId);
              }
            }}
            className={`group relative overflow-hidden p-4 rounded-2xl border text-left transition-all cursor-pointer ${
              isRevealed
                ? isImpostor && state.phase === 'reveal'
                  ? 'bg-gradient-to-br from-rose-950/80 via-[#1a1118] to-orange-950/60 border-rose-400/50 shadow-lg shadow-rose-950/30'
                  : 'bg-gradient-to-br from-indigo-950/75 via-[#131826] to-sky-950/50 border-sky-400/45 shadow-lg shadow-sky-950/20'
                : 'bg-gradient-to-br from-[#171b28] via-[#131621] to-[#191522] border-white/15 hover:border-white/30'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  <Fingerprint size={12} className="text-rose-400" />
                  <span>{isRevealed ? 'Secret Identity Active' : 'Tap or Hold Card to Peek Secret Word'}</span>
                </div>

                {isRevealed ? (
                  <div className="mt-1">
                    <div className="text-xl sm:text-2xl font-black tracking-tight text-white">{myWord}</div>
                    <div className="text-[11px] text-sky-300/90 mt-0.5 flex items-center gap-1.5">
                      <span>Topic: {state.pair.category}</span>
                      {state.phase === 'reveal' && (
                        <span className={`font-semibold ${isImpostor ? 'text-rose-300' : 'text-emerald-300'}`}>
                          • {isImpostor ? (state.mrWhiteMode ? 'Mr. White (Blank)' : 'Undercover Impostor') : 'Citizen'}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2">
                    <div className="text-lg sm:text-xl font-extrabold tracking-[0.2em] text-zinc-500">••••••••</div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-300 font-medium">
                      Protected
                    </span>
                  </div>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-white/10 group-hover:bg-white/15 border border-white/10 text-white shrink-0 transition-colors">
                {isRevealed ? <EyeOff size={17} /> : <Eye size={17} />}
              </div>
            </div>
          </button>

          {/* 1-Word Clue Input */}
          {state.phase === 'hints' && (
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
              {isMyHintTurn ? (
                <form onSubmit={submitHint} className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={hintInput}
                    onChange={(e) => setHintInput(e.target.value)}
                    placeholder="Your turn: enter one subtle clue word..."
                    maxLength={24}
                    autoFocus
                    className="flex-1 bg-black/45 border border-amber-400/40 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-300"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <Send size={13} /> Send Clue
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2 text-xs text-zinc-300">
                  <Sparkles size={14} className="text-amber-400 animate-pulse shrink-0" />
                  <span>
                    Waiting for <strong className="text-amber-300">{currentTurnPlayer?.name || 'player'}</strong> to submit a 1-word clue...
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Player Ring / Clue Cards */}
          <div className="p-3.5 rounded-2xl bg-[#131723]/90 border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Players & Clue Bubbles</span>
              <span className="text-zinc-500">{totalPlayers} in room</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {room.players.map((p, idx) => {
                const clue = state.clues.find((c) => c.playerId === p.id);
                const votedCount = Object.values(state.votes).filter((v) => v === p.id).length;
                const isTurn = state.phase === 'hints' && state.turnIdx === idx;
                const isImpReveal = state.phase === 'reveal' && p.id === state.impostorId;
                const initials = p.name.trim().slice(0, 2).toUpperCase() || 'P';
                return (
                  <div
                    key={p.id}
                    className={`relative flex items-center justify-between gap-2.5 p-3 rounded-xl border transition-all ${
                      isImpReveal
                        ? 'bg-rose-500/15 border-rose-400/50 shadow-md shadow-rose-950/25'
                        : isTurn
                        ? 'bg-amber-500/10 border-amber-400/45 shadow-sm'
                        : 'bg-black/35 border-white/10'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-extrabold text-white shrink-0 border-2 shadow-sm"
                        style={{ backgroundColor: `${p.color}33`, borderColor: p.color }}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <span className="truncate">{p.name}</span>
                          {p.id === playerId && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">YOU</span>
                          )}
                          {p.isBot && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-400">BOT</span>
                          )}
                          {isTurn && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 animate-pulse">
                              TURN
                            </span>
                          )}
                        </div>

                        {/* Clue speech bubble under player name */}
                        <div className="mt-1.5">
                          {clue ? (
                            <span className="inline-block px-2.5 py-1 rounded-lg rounded-tl-none bg-sky-500/15 border border-sky-400/30 text-sky-200 font-semibold text-[11px]">
                              “{clue.word}”
                            </span>
                          ) : (
                            <span className="text-[11px] italic text-zinc-500">
                              {isTurn ? 'Thinking of a clue...' : 'No clue yet'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {state.phase === 'vote' && p.id !== playerId && (
                        <button
                          disabled={Boolean(myVote)}
                          onClick={() => castVote(p.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                            myVote === p.id
                              ? 'bg-rose-600 text-white shadow'
                              : myVote
                              ? 'bg-white/5 text-zinc-500 cursor-not-allowed'
                              : 'bg-rose-500/20 hover:bg-rose-600 border border-rose-400/30 text-rose-200 hover:text-white'
                          }`}
                        >
                          <Vote size={12} /> {myVote === p.id ? 'Voted' : 'Vote'}
                        </button>
                      )}

                      {votedCount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/30 text-rose-200">
                          {votedCount} {votedCount === 1 ? 'vote' : 'votes'}
                        </span>
                      )}

                      {isImpReveal && (
                        <span className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500 text-white">
                          Impostor
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dramatic Role & Secret Word Reveal Banner */}
          {state.phase === 'reveal' && (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-[#151824] to-rose-500/20 border border-white/20 shadow-lg space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                  <CheckCircle2 size={18} className={citizensWon ? 'text-emerald-400' : 'text-rose-400'} />
                  {citizensWon
                    ? `Citizens Win! ${impostorPlayer?.name} was unmasked!`
                    : `Impostor Wins! ${eliminatedPlayer?.name || 'Nobody'} took the fall for ${impostorPlayer?.name}.`}
                </div>
                {isHost && (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      title={pairCount ? `${pairCount.toLocaleString()} pairs loaded` : 'Topic Category'}
                      className="bg-black/45 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-zinc-200 outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c} value={c} className="bg-zinc-900">
                          {c === 'All' ? `All (${pairCount ? `${(pairCount / 1000).toFixed(1)}k` : 'Mix'})` : c}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => updateRoom((prev) => ({ ...prev, state: buildRoundState(prev.players, bankRef.current, selectedCategory) }), true, true)}
                      className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#0058d0] to-indigo-600 hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
                    >
                      <RotateCcw size={13} /> Play Again
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-black/40 border border-emerald-400/20">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400">Citizens Word</div>
                  <div className="text-sm font-extrabold text-emerald-300 mt-0.5">{state.pair.citizen}</div>
                </div>
                <div className="p-3 rounded-xl bg-black/40 border border-rose-400/25">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                    Impostor ({impostorPlayer?.name})
                  </div>
                  <div className="text-sm font-extrabold text-rose-300 mt-0.5">
                    {state.mrWhiteMode ? 'Blank (Mr. White)' : state.pair.impostor}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Discussion Chat */}
        <div className="bg-[#131723]/95 border border-white/10 rounded-2xl p-3 flex flex-col min-h-[240px]">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
            <MessageSquare size={12} className="text-sky-400" />
            Discussion Chat
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 text-xs mac-scrollbar pr-1">
            {state.chat.map((c, idx) => (
              <div key={idx} className="bg-white/[0.04] border border-white/5 rounded-xl px-2.5 py-2">
                <span className={`font-bold mr-1.5 ${c.name === 'System' ? 'text-amber-400' : 'text-sky-300'}`}>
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
              placeholder="Discuss suspects..."
              maxLength={120}
              className="flex-1 bg-black/45 border border-white/10 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-sky-400"
            />
            <button type="submit" className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs">
              <Send size={13} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
