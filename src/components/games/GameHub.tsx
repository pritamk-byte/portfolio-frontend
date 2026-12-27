'use client';
import { useState, type ComponentType } from 'react';
import {
  Users, Plus, LogIn, Copy, Check, Bot, Play, HelpCircle, ArrowLeft,
  Gamepad2, Trash2, Sparkles
} from 'lucide-react';
import {
  BOT_NAMES,
  PLAYER_COLORS,
  createRoomRemoteOrLocal,
  joinRoomRemoteOrLocal,
  getOrCreateClientPlayerId,
  type MultiplayerGameId,
  type RoomSnapshot,
} from '@/lib/multiplayerRoom';
import { MULTIPLAYER_GAMES, getMultiplayerMeta } from '@/lib/multiplayerCatalog';
import { useRoomChannel } from '@/lib/useRoomSync';
import { notifyOS } from '@/lib/portfolioData';
import HowToPlayModal from '@/components/games/HowToPlayModal';
import type { MultiplayerGameProps } from './multiplayer/types';

import ImpostorGame from './multiplayer/ImpostorGame';
import BattlegroundCanvasGame from './multiplayer/BattlegroundCanvasGame';
import DriftRacingCanvasGame from './multiplayer/DriftRacingCanvasGame';
import TronArenaCanvasGame from './multiplayer/TronArenaCanvasGame';
import ConnectFourGame from './multiplayer/ConnectFourGame';
import DotsAndBoxesGame from './multiplayer/DotsAndBoxesGame';
import BattleshipGame from './multiplayer/BattleshipGame';
import SpyWordsGame from './multiplayer/SpyWordsGame';
import WordleDuelGame from './multiplayer/WordleDuelGame';
import TypeRacerDuelGame from './multiplayer/TypeRacerDuelGame';

function ActiveRoomView({
  initialRoom,
  playerId,
  onLeaveRoom,
}: {
  initialRoom: RoomSnapshot;
  playerId: string;
  onLeaveRoom: () => void;
}) {
  const { room, updateRoom, pushInput } = useRoomChannel(initialRoom, playerId);
  const [copied, setCopied] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const meta = getMultiplayerMeta(room.gameId);
  const isHost = room.hostId === playerId;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      notifyOS('Game Hub', `Room code ${room.code} copied!`, 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const addBot = () => {
    if (!isHost || room.players.length >= meta.maxPlayers) return;
    const idx = room.players.length;
    const botName = BOT_NAMES[idx % BOT_NAMES.length];
    updateRoom((prev) => ({
      ...prev,
      players: [
        ...prev.players,
        {
          id: `bot-${Date.now()}-${idx}`,
          name: botName,
          isHost: false,
          isBot: true,
          color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
        },
      ],
    }));
  };

  const removePlayer = (targetId: string) => {
    if (!isHost || targetId === playerId) return;
    updateRoom((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== targetId),
    }));
  };

  const changeGame = (nextId: MultiplayerGameId) => {
    if (!isHost) return;
    updateRoom((prev) => ({ ...prev, gameId: nextId, state: null }));
  };

  const startMatch = () => {
    if (!isHost) return;
    if (room.players.length < meta.minPlayers) {
      notifyOS('Game Hub', `Need at least ${meta.minPlayers} players (tap + Add Bot to fill seats).`, 'warning');
      return;
    }
    updateRoom((prev) => ({ ...prev, phase: 'playing', state: null }));
  };

  const backToLobby = () => {
    if (isHost) {
      updateRoom((prev) => ({ ...prev, phase: 'lobby', state: null }));
    } else {
      onLeaveRoom();
    }
  };

  const renderTypedGame = <TState,>(
    GameComponent: ComponentType<MultiplayerGameProps<TState>>,
    baseProps: MultiplayerGameProps<unknown>
  ) => {
    const narrowedProps: MultiplayerGameProps<TState> = {
      ...baseProps,
      room: baseProps.room as RoomSnapshot<TState>,
      updateRoom: baseProps.updateRoom as unknown as MultiplayerGameProps<TState>['updateRoom'],
    };
    return <GameComponent {...narrowedProps} />;
  };

  const renderGame = () => {
    const props: MultiplayerGameProps<unknown> = {
      room,
      playerId,
      isHost,
      updateRoom,
      pushInput,
      onBackToLobby: backToLobby,
      onOpenHelp: () => setHelpOpen(true),
    };

    switch (room.gameId) {
      case 'impostor':
        return renderTypedGame(ImpostorGame, props);
      case 'battleground':
        return renderTypedGame(BattlegroundCanvasGame, props);
      case 'drift-racing':
        return renderTypedGame(DriftRacingCanvasGame, props);
      case 'tron-arena':
        return renderTypedGame(TronArenaCanvasGame, props);
      case 'connect4':
        return renderTypedGame(ConnectFourGame, props);
      case 'dots-boxes':
        return renderTypedGame(DotsAndBoxesGame, props);
      case 'battleship':
        return renderTypedGame(BattleshipGame, props);
      case 'spy-words':
        return renderTypedGame(SpyWordsGame, props);
      case 'wordle-duel':
        return renderTypedGame(WordleDuelGame, props);
      case 'type-racer':
        return renderTypedGame(TypeRacerDuelGame, props);
      default:
        return null;
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#0e1118] text-zinc-100 overflow-hidden">
      {room.phase === 'playing' ? (
        <div className="flex-1 min-h-0">{renderGame()}</div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Room Header */}
          <div className="px-4 py-3 bg-[#151a25] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                onClick={onLeaveRoom}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                title="Leave Room"
              >
                <ArrowLeft size={14} />
              </button>
              <div>
                <div className="text-sm font-bold">{meta.title} — Lobby</div>
                <div className="text-[11px] text-zinc-400">
                  {room.players.length}/{meta.maxPlayers} players (Min {meta.minPlayers} to start)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={copyCode}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-mono font-bold flex items-center gap-2"
              >
                <span className="text-zinc-400 font-sans text-[10px] uppercase">Code:</span>
                <span className="text-sky-300 tracking-widest">{room.code}</span>
                {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              </button>
              <button
                onClick={() => setHelpOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs flex items-center gap-1"
              >
                <HelpCircle size={13} className="text-sky-400" /> How to Play
              </button>
            </div>
          </div>

          {/* Lobby Grid: Players + Switch Game + Embedded How-To-Play */}
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-3 gap-4 mac-scrollbar">
            {/* Column 1: Player Roster */}
            <div className="bg-[#151a25] border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Users size={13} /> Players ({room.players.length}/{meta.maxPlayers})
                </div>
                {isHost && room.players.length < meta.maxPlayers && (
                  <button
                    onClick={addBot}
                    className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Bot size={12} /> + Add Bot
                  </button>
                )}
              </div>

              <div className="space-y-2 flex-1">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/10 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                      <span className="font-semibold truncate">{p.name}</span>
                      {p.isHost && <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">HOST</span>}
                      {p.isBot && <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-400">BOT</span>}
                    </div>
                    {isHost && p.id !== playerId && (
                      <button onClick={() => removePlayer(p.id)} className="text-zinc-500 hover:text-rose-400">
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {isHost ? (
                <button
                  onClick={startMatch}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg"
                >
                  <Play size={14} /> Start Match
                </button>
              ) : (
                <div className="text-center text-[11px] text-zinc-400 py-2 bg-black/25 rounded-xl">
                  Waiting for Host to start...
                </div>
              )}
            </div>

            {/* Column 2: Lobby How-to-Play Panel */}
            <div className="bg-[#151a25] border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <HelpCircle size={13} /> How to Play — {meta.title}
              </div>
              <div className="space-y-2.5 text-xs overflow-y-auto mac-scrollbar">
                {meta.howTo.sections.map((sec) => (
                  <div key={sec.heading} className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">{sec.heading}</div>
                    <ul className="space-y-1 text-zinc-300 leading-relaxed">
                      {sec.items.map((it, i) => (
                        <li key={i}>• {it}</li>
                      ))}
                    </ul>
                  </div>
                ))}
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200">
                  <strong>Tip:</strong> {meta.howTo.tip}
                </div>
              </div>
            </div>

            {/* Column 3: Switch Game Mode inside Room */}
            <div className="bg-[#151a25] border border-white/10 rounded-2xl p-4 flex flex-col gap-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">Select Room Game</div>
              <div className="flex-1 overflow-y-auto space-y-1.5 mac-scrollbar pr-1">
                {MULTIPLAYER_GAMES.map((g) => (
                  <button
                    key={g.id}
                    disabled={!isHost}
                    onClick={() => changeGame(g.id)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                      room.gameId === g.id
                        ? 'bg-[#0058d0] border-blue-400/60 text-white'
                        : 'bg-black/25 hover:bg-white/5 border-white/10 text-zinc-300 disabled:opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>{g.title}</span>
                      <span className="text-[9px] opacity-75">{g.minPlayers}-{g.maxPlayers}P</span>
                    </div>
                    <div className="text-[10px] opacity-75 truncate">{g.tagline}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <HowToPlayModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={`How to Play — ${meta.title}`}
        subtitle={meta.howTo.subtitle}
        sections={meta.howTo.sections}
        tip={meta.howTo.tip}
      />
    </div>
  );
}

export default function GameHub() {
  const [playerName, setPlayerName] = useState('PritamGuest');
  const [joinCode, setJoinCode] = useState('');
  const [selectedGame, setSelectedGame] = useState<MultiplayerGameId>('battleground');
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [busy, setBusy] = useState(false);

  const playerId = getOrCreateClientPlayerId();

  const handleCreate = async (gameId: MultiplayerGameId) => {
    setBusy(true);
    try {
      const room = await createRoomRemoteOrLocal({
        gameId,
        playerId,
        playerName,
      });
      setActiveRoom(room);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    try {
      const res = await joinRoomRemoteOrLocal({
        code: joinCode,
        playerId,
        playerName,
      });
      if (res.room) setActiveRoom(res.room);
      else notifyOS('Game Hub', res.error || 'Could not join room', 'warning');
    } finally {
      setBusy(false);
    }
  };

  if (activeRoom) {
    return (
      <ActiveRoomView
        initialRoom={activeRoom}
        playerId={playerId}
        onLeaveRoom={() => setActiveRoom(null)}
      />
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-[#0d1017] text-zinc-100 overflow-y-auto mac-scrollbar select-none p-4 sm:p-6 gap-5">
      {/* Top Banner + Nickname + Create / Join Room Bar */}
      <div className="rounded-2xl bg-gradient-to-br from-indigo-600/25 via-slate-900 to-cyan-600/20 border border-white/15 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300 bg-cyan-500/15 px-2.5 py-0.5 rounded-full mb-2">
            <Sparkles size={11} /> Live Multiplayer Game Hub
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">Play With Friends or Solo Bots</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Create a room to share a code across tabs or devices — or add Bots to test any arena or party game solo.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 shrink-0">
          <input
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={20}
            placeholder="Your Nickname"
            className="bg-black/45 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
          />
          <form onSubmit={handleJoin} className="flex gap-1.5">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={8}
              placeholder="Room Code"
              className="w-28 bg-black/45 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono uppercase text-white outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5"
            >
              <LogIn size={13} /> Join
            </button>
          </form>
        </div>
      </div>

      {/* Quick Create Catalog Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {MULTIPLAYER_GAMES.map((game) => (
          <div
            key={game.id}
            onClick={() => setSelectedGame(game.id)}
            className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
              selectedGame === game.id
                ? 'bg-[#171d2c] border-blue-500/60 shadow-lg'
                : 'bg-[#131722] hover:bg-[#171d2c] border-white/10'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold bg-gradient-to-r ${game.accentClass} text-white`}>
                  {game.modeTag}
                </span>
                <span className="text-[10px] text-zinc-400 font-mono">
                  {game.minPlayers}–{game.maxPlayers}P
                </span>
              </div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Gamepad2 size={14} className="text-cyan-400 shrink-0" />
                {game.title}
              </h3>
              <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{game.tagline}</p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                handleCreate(game.id);
              }}
              className="w-full py-2 rounded-xl bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus size={13} /> Create Room
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
