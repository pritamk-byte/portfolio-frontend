'use client';
import { useState, useEffect, useRef, type ComponentType } from 'react';
import dynamic from 'next/dynamic';
import {
  Users, Plus, LogIn, Copy, Check, Bot, Play, HelpCircle, ArrowLeft,
  Gamepad2, Trash2, Sparkles, Crown, Bomb, Layers, Activity, Grid2x2,
  Keyboard, ShieldAlert, Crosshair, Flag, Zap, CircleDot, Grid3x3,
  Anchor, Eye, SpellCheck, Gauge, Link2, Radio, CheckCircle2, Clock,
  Volume2, VolumeX, Trophy, Award, RotateCcw, AlertTriangle
} from 'lucide-react';
import {
  BOT_NAMES,
  PLAYER_COLORS,
  createRoomRemoteOrLocal,
  joinRoomRemoteOrLocal,
  getOrCreateClientPlayerId,
  writeLocalRoom,
  type MultiplayerGameId,
  type SinglePlayerGameId,
  type RoomSnapshot,
} from '@/lib/multiplayerRoom';
import {
  MULTIPLAYER_GAMES,
  SINGLE_PLAYER_GAMES,
  getMultiplayerMeta,
  getSinglePlayerMeta,
  type MultiplayerGameMeta,
  type SinglePlayerGameMeta,
} from '@/lib/multiplayerCatalog';
import { useRoomChannel } from '@/lib/useRoomSync';
import { notifyOS } from '@/lib/portfolioData';
import HowToPlayModal from '@/components/games/HowToPlayModal';
import AppErrorBoundary from '@/components/AppErrorBoundary';
import { playSfx, useSfxMuted } from '@/lib/soundEffects';
import {
  getGameStats,
  getUnlockedBadges,
  resetGameStats,
  type GameStats,
} from '@/lib/gameStats';
import type { MultiplayerGameProps } from './multiplayer/types';

function GameChunkLoader({ label = 'Loading game engine...' }: { label?: string }) {
  return (
    <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center gap-3 bg-[#080c15] text-zinc-300 select-none p-6">
      <div className="relative w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
        <div className="w-6 h-6 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
      </div>
      <div className="text-xs font-medium tracking-wide text-zinc-400">{label}</div>
    </div>
  );
}

// Code-split single-player games loaded on demand
const ChessGame = dynamic(() => import('./ChessGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Grandmaster Chess..." />,
});
const CyberSweeper = dynamic(() => import('../CyberSweeper'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading CyberSweeper..." />,
});
const TetrisGame = dynamic(() => import('./TetrisGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Neon Tetris..." />,
});
const SnakeGame = dynamic(() => import('../Game'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Canvas Snake..." />,
});
const Game2048 = dynamic(() => import('./Game2048'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading 2048 Neon..." />,
});
const TypingTrainerGame = dynamic(() => import('./TypingTrainerGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Typing Studio..." />,
});

// Code-split multiplayer games loaded on demand
const ImpostorGame = dynamic(() => import('./multiplayer/ImpostorGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Impostor..." />,
});
const BattlegroundCanvasGame = dynamic(() => import('./multiplayer/BattlegroundCanvasGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Initializing 60 FPS Battleground..." />,
});
const DriftRacingCanvasGame = dynamic(() => import('./multiplayer/DriftRacingCanvasGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Initializing 60 FPS Drift Circuit..." />,
});
const TronArenaCanvasGame = dynamic(() => import('./multiplayer/TronArenaCanvasGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Initializing Light-Cycle Grid..." />,
});
const ConnectFourGame = dynamic(() => import('./multiplayer/ConnectFourGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Connect 4..." />,
});
const DotsAndBoxesGame = dynamic(() => import('./multiplayer/DotsAndBoxesGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Dots & Boxes..." />,
});
const BattleshipGame = dynamic(() => import('./multiplayer/BattleshipGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Battleship..." />,
});
const SpyWordsGame = dynamic(() => import('./multiplayer/SpyWordsGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Spy Words..." />,
});
const WordleDuelGame = dynamic(() => import('./multiplayer/WordleDuelGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Wordle Duel..." />,
});
const TypeRacerDuelGame = dynamic(() => import('./multiplayer/TypeRacerDuelGame'), {
  ssr: false,
  loading: () => <GameChunkLoader label="Loading Type Racer Duel..." />,
});

function ensureSpyWordsTeams(
  players: RoomSnapshot['players'],
  forceRebalance = false
): RoomSnapshot['players'] {
  if (forceRebalance) {
    let redCount = 0;
    let blueCount = 0;
    return players.map((p, idx) => {
      const team: 'red' | 'blue' = idx % 2 === 0 ? 'red' : 'blue';
      const role: 'spymaster' | 'operative' =
        (team === 'red' && redCount === 0) || (team === 'blue' && blueCount === 0)
          ? 'spymaster'
          : 'operative';
      if (team === 'red') redCount += 1;
      else blueCount += 1;
      return { ...p, team, role };
    });
  }

  let redCnt = players.filter((p) => p.team === 'red').length;
  let blueCnt = players.filter((p) => p.team === 'blue').length;
  const withTeams = players.map((p) => {
    if (p.team === 'red' || p.team === 'blue') return p;
    const team: 'red' | 'blue' = redCnt <= blueCnt ? 'red' : 'blue';
    if (team === 'red') redCnt += 1;
    else blueCnt += 1;
    return { ...p, team };
  });

  const hasRedSpy = withTeams.some((p) => p.team === 'red' && p.role === 'spymaster');
  const hasBlueSpy = withTeams.some((p) => p.team === 'blue' && p.role === 'spymaster');
  let assignedRed = hasRedSpy;
  let assignedBlue = hasBlueSpy;

  return withTeams.map((p) => {
    if (p.team === 'red' && !assignedRed) {
      assignedRed = true;
      return { ...p, role: 'spymaster' };
    }
    if (p.team === 'blue' && !assignedBlue) {
      assignedBlue = true;
      return { ...p, role: 'spymaster' };
    }
    return { ...p, role: p.role === 'spymaster' ? 'spymaster' : 'operative' };
  });
}

function getSoloBotTargetCount(gameId: MultiplayerGameId): number {
  switch (gameId) {
    case 'battleground':
    case 'drift-racing':
    case 'tron-arena':
    case 'spy-words':
      return 3; // 4 total players in arena / teams
    case 'impostor':
    case 'wordle-duel':
    case 'type-racer':
      return 2; // 3 total players
    default:
      return 1; // 1v1 (connect4, battleship, dots-boxes)
  }
}

function createBotPlayers(startIndex: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const idx = startIndex + i;
    return {
      id: `bot-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      name: BOT_NAMES[idx % BOT_NAMES.length],
      isHost: false,
      isBot: true,
      ready: true,
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
    };
  });
}

function GameTileIcon({
  iconName,
  iconBg,
  size = 'md',
}: {
  iconName: SinglePlayerGameMeta['iconName'] | MultiplayerGameMeta['iconName'];
  iconBg: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const boxClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : 'w-11 h-11 rounded-2xl';
  const px = size === 'sm' ? 18 : size === 'lg' ? 26 : 22;

  const renderGlyph = () => {
    switch (iconName) {
      case 'crown':
        return <Crown size={px} />;
      case 'bomb':
        return <Bomb size={px} />;
      case 'blocks':
        return <Layers size={px} />;
      case 'snake':
        return <Activity size={px} />;
      case 'hash':
        return <Grid2x2 size={px} />;
      case 'keyboard':
        return <Keyboard size={px} />;
      case 'venetian-mask':
        return <ShieldAlert size={px} />;
      case 'crosshair':
        return <Crosshair size={px} />;
      case 'flag-checkered':
        return <Flag size={px} />;
      case 'zap':
        return <Zap size={px} />;
      case 'circle-dot':
        return <CircleDot size={px} />;
      case 'grid-3x3':
        return <Grid3x3 size={px} />;
      case 'anchor':
        return <Anchor size={px} />;
      case 'eye':
        return <Eye size={px} />;
      case 'spell-check':
        return <SpellCheck size={px} />;
      case 'gauge':
        return <Gauge size={px} />;
      default:
        return <Gamepad2 size={px} />;
    }
  };

  return (
    <div
      className={`${boxClass} ${iconBg} shrink-0 flex items-center justify-center text-white shadow-[0_6px_18px_rgba(0,0,0,0.45)] ring-1 ring-white/25`}
    >
      {renderGlyph()}
    </div>
  );
}

function ActiveRoomView({
  initialRoom,
  playerId,
  onLeaveRoom,
}: {
  initialRoom: RoomSnapshot;
  playerId: string;
  onLeaveRoom: () => void;
}) {
  const { room, updateRoom, pushInput, leaveRoomRemote, transportConnected } = useRoomChannel(initialRoom, playerId);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [sfxMuted, toggleSfxMuted] = useSfxMuted();
  const handleLeave = () => {
    leaveRoomRemote();
    onLeaveRoom();
  };

  const meta = getMultiplayerMeta(room.gameId);
  const isHost = room.hostId === playerId;
  const selfPlayer = room.players.find((p) => p.id === playerId);
  const selfReady = selfPlayer?.ready ?? true;

  const copyCode = async () => {
    playSfx('click');
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied('code');
      notifyOS('Game Hub', `Room code ${room.code} copied!`, 'success');
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* ignore */
    }
  };

  const copyInviteLink = async () => {
    playSfx('click');
    try {
      const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
      await navigator.clipboard.writeText(url);
      setCopied('link');
      notifyOS('Game Hub', `Invite link for ${room.code} copied!`, 'success');
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* ignore */
    }
  };

  const toggleReady = () => {
    playSfx('click');
    updateRoom(
      (prev) => ({
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, ready: !p.ready } : p
        ),
      }),
      true,
      true
    );
    fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle-ready',
        code: room.code,
        playerId,
        ready: !selfReady,
      }),
    }).catch(() => {});
  };

  const addBot = () => {
    if (!isHost || room.players.length >= meta.maxPlayers) return;
    playSfx('click');
    const bots = createBotPlayers(room.players.length, 1);
    updateRoom(
      (prev) => ({
        ...prev,
        players: [...prev.players, ...bots],
      }),
      true,
      true
    );
  };

  const soloFillAndStart = () => {
    if (!isHost) return;
    playSfx('move');
    const targetPlayers = Math.min(
      meta.maxPlayers,
      Math.max(meta.minPlayers, 1 + getSoloBotTargetCount(room.gameId))
    );
    const needed = Math.max(0, targetPlayers - room.players.length);
    const newBots = needed > 0 ? createBotPlayers(room.players.length, needed) : [];
    updateRoom(
      (prev) => {
        const merged = [...prev.players, ...newBots].slice(0, meta.maxPlayers);
        return {
          ...prev,
          players: prev.gameId === 'spy-words' ? ensureSpyWordsTeams(merged) : merged,
          phase: 'playing',
          state: null,
        };
      },
      true,
      true
    );
  };

  const setMyTeam = (team: 'red' | 'blue') => {
    playSfx('click');
    updateRoom(
      (prev) => ({
        ...prev,
        players: prev.players.map((p) => {
          if (p.id !== playerId) return p;
          const teamAlreadyHasSpy = prev.players.some(
            (other) => other.id !== playerId && other.team === team && other.role === 'spymaster'
          );
          return { ...p, team, role: p.role === 'spymaster' && !teamAlreadyHasSpy ? 'spymaster' : 'operative' };
        }),
      }),
      true,
      true
    );
  };

  const setMyRole = (role: 'spymaster' | 'operative') => {
    playSfx('click');
    updateRoom(
      (prev) => {
        const me = prev.players.find((p) => p.id === playerId);
        const myTeam = me?.team || 'red';
        return {
          ...prev,
          players: prev.players.map((p) => {
            if (p.id === playerId) return { ...p, team: myTeam, role };
            if (role === 'spymaster' && p.team === myTeam && p.role === 'spymaster') {
              return { ...p, role: 'operative' };
            }
            return p;
          }),
        };
      },
      true,
      true
    );
  };

  const autoBalanceSpyTeams = () => {
    if (!isHost) return;
    playSfx('click');
    updateRoom(
      (prev) => ({
        ...prev,
        players: ensureSpyWordsTeams(prev.players, true),
      }),
      true,
      true
    );
  };

  const removePlayer = (targetId: string) => {
    if (!isHost || targetId === playerId) return;
    playSfx('click');
    updateRoom(
      (prev) => ({
        ...prev,
        players: prev.players.filter((p) => p.id !== targetId),
      }),
      true,
      true
    );
  };

  const changeGame = (nextId: MultiplayerGameId) => {
    if (!isHost) return;
    playSfx('click');
    updateRoom(
      (prev) => ({
        ...prev,
        gameId: nextId,
        players: nextId === 'spy-words' ? ensureSpyWordsTeams(prev.players) : prev.players,
        state: null,
      }),
      true,
      true
    );
  };

  const startMatch = () => {
    if (!isHost) return;
    if (room.players.length < meta.minPlayers) {
      playSfx('error');
      notifyOS('Game Hub', `Need at least ${meta.minPlayers} players (or click Play vs Bot).`, 'warning');
      return;
    }
    const unready = room.players.filter((p) => !p.isHost && !p.isBot && !p.ready);
    if (unready.length > 0) {
      playSfx('error');
      notifyOS('Game Hub', `${unready.map((p) => p.name).join(', ')} must click Ready first.`, 'warning');
      return;
    }
    playSfx('move');
    updateRoom(
      (prev) => ({
        ...prev,
        players: prev.gameId === 'spy-words' ? ensureSpyWordsTeams(prev.players) : prev.players,
        phase: 'playing',
        state: null,
      }),
      true,
      true
    );
  };

  const backToLobby = () => {
    playSfx('click');
    if (isHost) {
      updateRoom((prev) => ({ ...prev, phase: 'lobby', state: null }), true, true);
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
    return (
      <AppErrorBoundary appName={meta.title} resetKey={`${room.code}-${room.gameId}`}>
        <GameComponent {...narrowedProps} />
      </AppErrorBoundary>
    );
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

  const readyCount = room.players.filter((p) => p.ready || p.isBot || p.isHost).length;

  return (
    <div className="w-full h-full min-h-0 flex flex-col bg-[#080c15] text-zinc-100 overflow-hidden">
      {room.phase === 'playing' ? (
        <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden">{renderGame()}</div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Room Header */}
          <div className="px-3.5 sm:px-4 py-3 bg-zinc-950/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => { playSfx('click'); handleLeave(); }}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors shrink-0"
                title="Leave Room"
              >
                <ArrowLeft size={15} />
              </button>
              <GameTileIcon iconName={meta.iconName} iconBg={meta.iconBg} size="sm" />
              <div className="min-w-0">
                <div className="text-sm font-bold truncate flex items-center gap-2">
                  <span>{meta.title}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wide ${
                      transportConnected
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-400/25'
                    }`}
                  >
                    <Radio size={10} className={transportConnected ? 'animate-pulse' : ''} />
                    {transportConnected ? 'Live Sync' : 'Syncing...'}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  {room.players.length}/{meta.maxPlayers} players • Min {meta.minPlayers} • {readyCount} ready
                </div>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-1.5">
              <button
                type="button"
                onClick={toggleSfxMuted}
                className={`p-1.5 rounded-xl border text-xs flex items-center justify-center transition-colors ${
                  sfxMuted
                    ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                    : 'bg-white/10 hover:bg-white/15 border-white/10 text-zinc-200'
                }`}
                title={sfxMuted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
              >
                {sfxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <button
                type="button"
                onClick={copyCode}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-mono font-bold flex items-center gap-1.5"
              >
                <span className="text-zinc-400 font-sans text-[10px] uppercase">Code</span>
                <span className="text-sky-300 tracking-widest">{room.code}</span>
                {copied === 'code' ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              </button>
              <button
                type="button"
                onClick={copyInviteLink}
                className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-200 text-xs font-medium flex items-center gap-1.5"
              >
                {copied === 'link' ? <Check size={13} className="text-emerald-400" /> : <Link2 size={13} />}
                <span className="hidden sm:inline">Invite Link</span>
              </button>
              <button
                type="button"
                onClick={() => { playSfx('click'); setHelpOpen(true); }}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs flex items-center gap-1.5"
              >
                <HelpCircle size={13} className="text-sky-400" />
                <span className="hidden sm:inline">How to Play</span>
              </button>
            </div>
          </div>

          {/* Lobby Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Players List */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Users size={13} className="text-sky-400" />
                    Players in Room ({room.players.length}/{meta.maxPlayers})
                  </h3>
                  <div className="flex items-center gap-2">
                    {!isHost && (
                      <button
                        type="button"
                        onClick={toggleReady}
                        className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                          selfReady
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                            : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                        }`}
                      >
                        {selfReady ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                        {selfReady ? 'Ready' : 'Tap when Ready'}
                      </button>
                    )}
                    {isHost && room.players.length < meta.maxPlayers && (
                      <button
                        type="button"
                        onClick={addBot}
                        className="px-2.5 py-1 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/30 text-purple-200 text-xs font-medium flex items-center gap-1"
                      >
                        <Bot size={13} />
                        + Add Bot
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  {room.players.map((p) => {
                    const isReady = p.ready || p.isBot || p.isHost;
                    return (
                      <div
                        key={p.id}
                        className="px-3 py-2.5 rounded-xl bg-zinc-900/75 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-zinc-950 shrink-0"
                            style={{ backgroundColor: p.color }}
                          >
                            {p.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="text-sm font-medium truncate">
                            {p.name} {p.id === playerId && <span className="text-sky-400 text-xs">(You)</span>}
                          </span>
                          {p.isHost && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold shrink-0">
                              HOST
                            </span>
                          )}
                          {p.isBot && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold shrink-0">
                              BOT
                            </span>
                          )}
                          {room.gameId === 'spy-words' && p.team && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 uppercase ${
                                p.team === 'red'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-400/25'
                                  : 'bg-blue-500/20 text-blue-300 border border-blue-400/25'
                              }`}
                            >
                              {p.team} • {p.role === 'spymaster' ? 'Spymaster' : 'Operative'}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              isReady
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                                : 'bg-zinc-800 text-zinc-400 border border-white/10'
                            }`}
                          >
                            {isReady ? 'Ready' : 'Waiting'}
                          </span>
                          {isHost && p.id !== playerId && (
                            <button
                              type="button"
                              onClick={() => removePlayer(p.id)}
                              className="p-1 text-zinc-400 hover:text-rose-400"
                              title="Remove player"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Codenames / Spy Words Team & Spymaster Controls */}
              {room.gameId === 'spy-words' && (
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                        Codenames Teams &amp; Spymasters
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        1 Spymaster per team sees the keycard. Supports 2–3 player fallback vs automated enemy reveals!
                      </div>
                    </div>
                    {isHost && (
                      <button
                        type="button"
                        onClick={autoBalanceSpyTeams}
                        className="px-2.5 py-1 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-200 text-xs font-semibold"
                      >
                        Auto-Balance
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMyTeam('red')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        selfPlayer?.team === 'red'
                          ? 'bg-rose-600 text-white border-rose-400'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25'
                      }`}
                    >
                      Join Red Team
                    </button>
                    <button
                      type="button"
                      onClick={() => setMyTeam('blue')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        selfPlayer?.team === 'blue'
                          ? 'bg-blue-600 text-white border-blue-400'
                          : 'bg-blue-500/15 text-blue-300 border-blue-500/30 hover:bg-blue-500/25'
                      }`}
                    >
                      Join Blue Team
                    </button>
                    <div className="h-5 w-px bg-white/10 hidden sm:block" />
                    <button
                      type="button"
                      onClick={() => setMyRole(selfPlayer?.role === 'spymaster' ? 'operative' : 'spymaster')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        selfPlayer?.role === 'spymaster'
                          ? 'bg-amber-600 text-white border-amber-400'
                          : 'bg-white/10 text-zinc-200 border-white/15 hover:bg-white/15'
                      }`}
                    >
                      {selfPlayer?.role === 'spymaster' ? 'Role: Spymaster (Tap to step down)' : 'Claim Spymaster'}
                    </button>
                  </div>
                </div>
              )}

              {/* Game Switcher inside Lobby */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 sm:p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5">
                  {isHost ? 'Switch Room Game' : `Host Selected: ${meta.title}`}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {MULTIPLAYER_GAMES.map((g) => (
                    <button
                      type="button"
                      key={g.id}
                      disabled={!isHost}
                      onClick={() => changeGame(g.id)}
                      className={`px-2.5 py-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                        room.gameId === g.id
                          ? 'bg-sky-500/20 border-sky-400 text-white shadow-[0_0_14px_rgba(56,189,248,0.2)]'
                          : 'bg-zinc-900/60 border-white/10 text-zinc-300 hover:bg-white/10 disabled:opacity-60'
                      }`}
                    >
                      <GameTileIcon iconName={g.iconName} iconBg={g.iconBg} size="sm" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold truncate">{g.title}</div>
                        <div className="text-[9px] text-zinc-400 truncate">
                          {g.minPlayers}–{g.maxPlayers}p
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Embedded How-to-Play + Start Match / Play vs Bot */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400 mb-2">
                    <HelpCircle size={14} /> How to Play — {meta.title}
                  </div>
                  <p className="text-xs text-zinc-300 mb-3">{meta.howTo.subtitle}</p>
                  <div className="space-y-2.5 text-[11px] text-zinc-300">
                    {meta.howTo.sections.map((sec) => (
                      <div key={sec.heading} className="bg-zinc-900/75 border border-white/10 rounded-xl p-2.5">
                        <div className="font-semibold text-white mb-1">{sec.heading}</div>
                        <ul className="space-y-1 list-disc pl-4 text-zinc-400">
                          {sec.items.map((it) => (
                            <li key={it}>{it}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                {isHost ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={startMatch}
                      className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all bg-gradient-to-r ${meta.accentClass} text-white shadow-lg hover:brightness-110 active:scale-[0.99]`}
                    >
                      <Play size={16} />
                      Start Match ({room.players.length} Players)
                    </button>
                    {room.players.length < meta.maxPlayers && (
                      <button
                        type="button"
                        onClick={soloFillAndStart}
                        className="w-full py-2.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/30 text-purple-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Bot size={14} />
                        Play vs Bot (Auto-Fill &amp; Start)
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="w-full py-3 rounded-xl bg-zinc-900/80 border border-white/10 text-center text-xs text-zinc-300">
                    Connected to Host • Waiting for host to start...
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <HowToPlayModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={`How to Play ${meta.title}`}
        subtitle={meta.howTo.subtitle}
        sections={meta.howTo.sections}
        tip={meta.howTo.tip}
      />
    </div>
  );
}

function GameStatsPanel({
  stats,
  onRequestReset,
}: {
  stats: GameStats;
  onRequestReset: () => void;
}) {
  const badges = getUnlockedBadges(stats);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="space-y-4 pb-3">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
          <div className="text-[10px] uppercase text-zinc-400">Sessions Completed</div>
          <div className="text-2xl font-extrabold text-white mt-0.5">{stats.gamesPlayed}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/25">
          <div className="text-[10px] uppercase text-emerald-300">Total Wins</div>
          <div className="text-2xl font-extrabold text-emerald-300 mt-0.5">{stats.totalWins}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-400/25">
          <div className="text-[10px] uppercase text-cyan-300">Best Typing Speed</div>
          <div className="text-2xl font-extrabold text-cyan-300 mt-0.5">
            {stats.typingBestWpm} <span className="text-xs font-normal">WPM</span>
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Best Accuracy: {stats.typingBestAccuracy}%</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/25">
          <div className="text-[10px] uppercase text-amber-300">Badges Unlocked</div>
          <div className="text-2xl font-extrabold text-amber-300 mt-0.5">
            {unlockedCount}/{badges.length}
          </div>
        </div>
      </div>

      {/* Records Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Trophy size={13} className="text-amber-400" /> Arcade &amp; Arena Records
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/10">
              <div className="text-zinc-400 text-[10px]">Chess AI Record</div>
              <div className="font-bold text-white mt-0.5">
                {stats.chess.wins}W • {stats.chess.draws}D • {stats.chess.losses}L
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/10">
              <div className="text-zinc-400 text-[10px]">Battleground</div>
              <div className="font-bold text-orange-300 mt-0.5">
                {stats.battleground.wins} Wins • {stats.battleground.eliminations} KOs
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/10">
              <div className="text-zinc-400 text-[10px]">Drift Racing</div>
              <div className="font-bold text-sky-300 mt-0.5">
                {stats.driftRacing.wins} Wins{stats.driftRacing.bestLapMs ? ` • ${(stats.driftRacing.bestLapMs / 1000).toFixed(2)}s lap` : ''}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/10">
              <div className="text-zinc-400 text-[10px]">Neon Light-Cycle</div>
              <div className="font-bold text-fuchsia-300 mt-0.5">{stats.tron.wins} Wins</div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Sparkles size={13} className="text-sky-400" /> Solo High Scores &amp; Best Times
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/10">
              <div className="text-zinc-400 text-[10px]">Neon Tetris</div>
              <div className="font-bold text-cyan-300 mt-0.5">{stats.tetrisBestScore} pts</div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/10">
              <div className="text-zinc-400 text-[10px]">Canvas Snake</div>
              <div className="font-bold text-emerald-300 mt-0.5">{stats.snakeBestScore} pts</div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/10">
              <div className="text-zinc-400 text-[10px]">2048 Neon</div>
              <div className="font-bold text-purple-300 mt-0.5">{stats.score2048Best} pts</div>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-900/70 border border-white/10">
              <div className="text-zinc-400 text-[10px]">CyberSweeper ({stats.minesweeper.wins}W)</div>
              <div className="font-bold text-rose-300 mt-0.5 text-[11px]">
                E:{stats.minesweeper.easyBestSec ?? '—'}s • M:{stats.minesweeper.mediumBestSec ?? '—'}s • H:{stats.minesweeper.hardBestSec ?? '—'}s
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Achievements / Badges */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Award size={14} className="text-amber-400" /> Unlockable Badges
          </div>
          <button
            type="button"
            onClick={onRequestReset}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-[11px] font-semibold transition-colors"
          >
            <RotateCcw size={12} />
            Reset Stats
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
                b.unlocked
                  ? 'bg-amber-500/10 border-amber-400/40 text-white'
                  : 'bg-zinc-900/50 border-white/10 text-zinc-500 opacity-75'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  b.unlocked ? 'bg-amber-500 text-zinc-950 shadow-md' : 'bg-zinc-800 text-zinc-500'
                }`}
              >
                <Award size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{b.title}</div>
                <div className="text-[10px] leading-snug opacity-80">{b.description}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function GameHub() {
  const [playerId] = useState(() => getOrCreateClientPlayerId());
  const [playerName, setPlayerName] = useState(() => {
    if (typeof window === 'undefined') return 'Player';
    return localStorage.getItem('pritam_os_mp_name') || 'Player';
  });
  const [selectedGame, setSelectedGame] = useState<MultiplayerGameId>('battleground');
  const [joinCode, setJoinCode] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'multiplayer' | 'single' | 'stats'>('all');
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [activeSingleGame, setActiveSingleGame] = useState<SinglePlayerGameId | null>(null);
  const [singleHelpOpen, setSingleHelpOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [stats, setStats] = useState<GameStats>(() => getGameStats());
  const [busy, setBusy] = useState(false);
  const busyLockRef = useRef(false);
  const [sfxMuted, toggleSfxMuted] = useSfxMuted();

  const saveName = (val: string) => {
    setPlayerName(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('pritam_os_mp_name', val);
    }
  };

  useEffect(() => {
    setStats(getGameStats());
    const refreshStats = () => setStats(getGameStats());
    window.addEventListener('game-stats-updated', refreshStats);
    return () => window.removeEventListener('game-stats-updated', refreshStats);
  }, []);

  // Close Stats reset confirmation cleanly on Esc without closing window
  useEffect(() => {
    if (!confirmResetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setConfirmResetOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [confirmResetOpen]);

  // Support deep-links (`?room=XXXXXX` URL or opening a specific single/multi game from OS)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    if (urlRoom && urlRoom.trim()) {
      setJoinCode(urlRoom.trim().toUpperCase());
    }

    const pending = sessionStorage.getItem('pritam_os_pending_hub_game');
    if (pending) {
      sessionStorage.removeItem('pritam_os_pending_hub_game');
      const isSingle = SINGLE_PLAYER_GAMES.some((g) => g.id === pending);
      const isMulti = MULTIPLAYER_GAMES.some((g) => g.id === pending);
      if (isSingle) setActiveSingleGame(pending as SinglePlayerGameId);
      else if (isMulti) setSelectedGame(pending as MultiplayerGameId);
    }

    const handleDeepLink = (e: Event) => {
      const detail = (e as CustomEvent<{ gameId?: string }>).detail;
      if (!detail?.gameId) return;
      if (SINGLE_PLAYER_GAMES.some((g) => g.id === detail.gameId)) {
        setActiveRoom(null);
        setActiveSingleGame(detail.gameId as SinglePlayerGameId);
      } else if (MULTIPLAYER_GAMES.some((g) => g.id === detail.gameId)) {
        setActiveSingleGame(null);
        setSelectedGame(detail.gameId as MultiplayerGameId);
      }
    };

    window.addEventListener('open-gamehub-game', handleDeepLink);
    return () => window.removeEventListener('open-gamehub-game', handleDeepLink);
  }, []);

  const handleCreateRoom = async (gameIdOverride?: MultiplayerGameId) => {
    if (busyLockRef.current) return;
    busyLockRef.current = true;
    playSfx('click');
    setBusy(true);
    try {
      const targetId = gameIdOverride ?? selectedGame;
      setSelectedGame(targetId);
      const room = await createRoomRemoteOrLocal({
        gameId: targetId,
        playerId,
        playerName: playerName || 'Host',
      });
      setActiveSingleGame(null);
      setActiveRoom(room);
    } finally {
      busyLockRef.current = false;
      setBusy(false);
    }
  };

  const handleSoloPractice = async (gameId: MultiplayerGameId) => {
    if (busyLockRef.current) return;
    busyLockRef.current = true;
    playSfx('move');
    setBusy(true);
    try {
      setSelectedGame(gameId);
      const room = await createRoomRemoteOrLocal({
        gameId,
        playerId,
        playerName: playerName || 'Player',
      });
      const bots = createBotPlayers(room.players.length, getSoloBotTargetCount(gameId));
      const mergedPlayers = [...room.players, ...bots];
      const soloRoom: RoomSnapshot = {
        ...room,
        players: gameId === 'spy-words' ? ensureSpyWordsTeams(mergedPlayers) : mergedPlayers,
        phase: 'playing',
        state: null,
        seq: room.seq + 1,
        updatedAt: Date.now(),
      };
      writeLocalRoom(soloRoom);
      setActiveSingleGame(null);
      setActiveRoom(soloRoom);
    } finally {
      busyLockRef.current = false;
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    const cleanCode = joinCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6);
    if (cleanCode.length < 4 || busyLockRef.current) return;
    busyLockRef.current = true;
    playSfx('click');
    setBusy(true);
    try {
      const res = await joinRoomRemoteOrLocal({
        code: cleanCode,
        playerId,
        playerName: playerName || 'Guest',
      });
      if (res.room) {
        playSfx('move');
        setActiveSingleGame(null);
        setActiveRoom(res.room);
      } else {
        playSfx('error');
        notifyOS('Game Hub', res.error || 'Could not join room.', 'warning');
      }
    } finally {
      busyLockRef.current = false;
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

  if (activeSingleGame) {
    const singleMeta = getSinglePlayerMeta(activeSingleGame);
    return (
      <div className="w-full h-full min-h-0 flex flex-col bg-[#080c14] text-zinc-100 overflow-hidden">
        <div className="shrink-0 px-3.5 py-2.5 bg-zinc-950/90 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => { playSfx('click'); setActiveSingleGame(null); }}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft size={14} />
              <span>Arcade Hub</span>
            </button>
            <GameTileIcon iconName={singleMeta.iconName} iconBg={singleMeta.iconBg} size="sm" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{singleMeta.title}</div>
              <div className="text-[10px] text-zinc-400 truncate">{singleMeta.badgeText}</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleSfxMuted}
              className={`p-1.5 rounded-xl border transition-colors ${
                sfxMuted
                  ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                  : 'bg-white/10 hover:bg-white/15 border-white/10 text-zinc-200'
              }`}
              title={sfxMuted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
            >
              {sfxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <button
              type="button"
              onClick={() => { playSfx('click'); setSingleHelpOpen(true); }}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-medium flex items-center gap-1.5"
            >
              <HelpCircle size={13} className="text-sky-400" />
              <span>Guide</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden">
          <AppErrorBoundary appName={singleMeta.title} resetKey={activeSingleGame}>
            {activeSingleGame === 'chess' && <ChessGame />}
            {activeSingleGame === 'minesweeper' && <CyberSweeper />}
            {activeSingleGame === 'tetris' && <TetrisGame />}
            {activeSingleGame === 'snake' && <SnakeGame isActiveWindow />}
            {activeSingleGame === 'game2048' && <Game2048 isActiveWindow />}
            {activeSingleGame === 'typing-trainer' && <TypingTrainerGame />}
          </AppErrorBoundary>
        </div>

        <HowToPlayModal
          isOpen={singleHelpOpen}
          onClose={() => setSingleHelpOpen(false)}
          title={`How to Play ${singleMeta.title}`}
          subtitle={singleMeta.howTo.subtitle}
          sections={singleMeta.howTo.sections}
          tip={singleMeta.howTo.tip}
        />
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-0 flex flex-col bg-gradient-to-br from-[#070b14] via-[#0c1220] to-[#080d17] text-zinc-100 overflow-hidden select-none relative">
      {/* Arcade Header */}
      <div className="px-4 sm:px-5 py-3.5 bg-zinc-950/75 backdrop-blur-md border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-fuchsia-600 flex items-center justify-center shadow-[0_6px_20px_rgba(99,102,241,0.4)] ring-1 ring-white/25">
            <Gamepad2 size={21} className="text-white" />
          </div>
          <div>
            <div className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-1.5">
              <span>Pritam_OS Arcade &amp; Multiplayer Hub</span>
              <Sparkles size={14} className="text-amber-400" />
            </div>
            <div className="text-[11px] text-zinc-400">
              16 Playable Titles • 6 Solo Classics + 10 Real-Time Rooms &amp; Bot Practice
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={toggleSfxMuted}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0 ${
              sfxMuted
                ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                : 'bg-white/10 hover:bg-white/15 border-white/15 text-zinc-200'
            }`}
            title={sfxMuted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
          >
            {sfxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            <span className="hidden md:inline">{sfxMuted ? 'Muted' : 'SFX On'}</span>
          </button>
          <span className="text-[11px] text-zinc-400 shrink-0">Nickname:</span>
          <input
            type="text"
            value={playerName}
            maxLength={16}
            onChange={(e) => saveName(e.target.value)}
            className="flex-1 sm:w-32 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
            placeholder="Your nickname"
          />
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 space-y-5">
        {/* Room Quick Action Dock */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Create Room */}
          <div className="rounded-2xl bg-white/[0.04] backdrop-blur-sm border border-white/10 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <Plus size={15} className="text-sky-400" /> Host Multiplayer Room
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 font-semibold">
                  Cross-Device Ready
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Create a shareable 6-letter room or jump straight into Solo Practice vs AI Bots.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-zinc-900/80 border border-white/10 text-xs text-zinc-200 truncate">
                Selected: <strong className="text-sky-300">{getMultiplayerMeta(selectedGame).title}</strong>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSoloPractice(selectedGame)}
                className="px-3 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/30 disabled:opacity-50 text-xs font-bold text-purple-200 flex items-center gap-1.5 shrink-0"
              >
                <Bot size={14} /> Solo vs Bots
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleCreateRoom()}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:brightness-110 disabled:opacity-50 text-xs font-bold text-white flex items-center gap-1.5 shadow-md shrink-0"
              >
                <Plus size={14} /> Host Room
              </button>
            </div>
          </div>

          {/* Join Room */}
          <div className="rounded-2xl bg-white/[0.04] backdrop-blur-sm border border-white/10 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2 mb-1">
                <LogIn size={15} className="text-emerald-400" /> Join Friend’s Room
              </div>
              <p className="text-xs text-zinc-400">
                Enter a 6-character code or open a friend’s <code className="text-zinc-300">?room=</code> link.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={joinCode}
                maxLength={6}
                onChange={(e) => setJoinCode(e.target.value.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6))}
                onKeyDown={(e) => e.key === 'Enter' && handleJoinRoom()}
                placeholder="e.g. K7M9PQ"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-zinc-900/90 border border-white/15 text-xs font-mono uppercase tracking-widest text-white focus:outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                disabled={busy || joinCode.trim().length < 4}
                onClick={handleJoinRoom}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 text-xs font-bold shrink-0"
              >
                Join
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: 'All 16 Games' },
              { id: 'multiplayer', label: 'Multiplayer & Bots (10)' },
              { id: 'single', label: 'Single Player Arcade (6)' },
              { id: 'stats', label: 'Stats & Badges' },
            ] as const
          ).map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => { playSfx('click'); setFilterTab(tab.id); }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5 ${
                filterTab === tab.id
                  ? 'bg-sky-500 text-zinc-950 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                  : 'bg-white/[0.06] text-zinc-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              {tab.id === 'stats' && <Trophy size={12} />}
              {tab.label}
            </button>
          ))}
        </div>

        {filterTab === 'stats' && (
          <GameStatsPanel stats={stats} onRequestReset={() => { playSfx('click'); setConfirmResetOpen(true); }} />
        )}

        {/* Single-Player Arcade Grid */}
        {(filterTab === 'all' || filterTab === 'single') && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Single Player &amp; Local Arcade
              </h2>
              <span className="text-[11px] text-zinc-500">Tap any card to launch instantly</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SINGLE_PLAYER_GAMES.map((g) => (
                <button
                  type="button"
                  key={g.id}
                  onClick={() => { playSfx('click'); setActiveSingleGame(g.id); }}
                  className="group text-left p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-white/25 transition-all flex items-start gap-3.5 active:scale-[0.99]"
                >
                  <GameTileIcon iconName={g.iconName} iconBg={g.iconBg} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-bold text-white truncate group-hover:text-sky-300 transition-colors">
                        {g.title}
                      </span>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-200 font-semibold shrink-0">
                        {g.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed mb-2">
                      {g.tagline}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                      <Play size={10} /> {g.badgeText}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Multiplayer Rooms Grid */}
        {(filterTab === 'all' || filterTab === 'multiplayer') && (
          <section className="pb-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Real-Time Multiplayer &amp; Bot Arena
              </h2>
              <span className="text-[11px] text-zinc-500">Host a room or jump into Solo vs Bots</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {MULTIPLAYER_GAMES.map((g) => {
                const isSelected = selectedGame === g.id;
                return (
                  <div
                    key={g.id}
                    onClick={() => { playSfx('hover'); setSelectedGame(g.id); }}
                    className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-sky-500/15 border-sky-400/70 shadow-[0_0_24px_rgba(56,189,248,0.18)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <GameTileIcon iconName={g.iconName} iconBg={g.iconBg} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-sm font-bold text-white truncate">{g.title}</span>
                          <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-200 font-semibold shrink-0">
                            {g.modeTag}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                          {g.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/10">
                      <span className="text-[10px] font-semibold text-sky-300 flex items-center gap-1 truncate">
                        <Users size={11} className="shrink-0" /> {g.badgeText}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSoloPractice(g.id);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/30 text-[10px] font-bold text-purple-200 flex items-center gap-1 transition-all active:scale-95"
                          title="Jump in immediately against AI Bots"
                        >
                          <Bot size={11} />
                          Solo
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCreateRoom(g.id);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all bg-gradient-to-r ${g.accentClass} text-white hover:brightness-110 active:scale-95`}
                        >
                          Host
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Reset Stats Confirmation Modal (Esc-safe) */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-[9998] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setConfirmResetOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#151822] border border-white/15 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertTriangle size={18} />
              <h3 className="text-sm font-bold text-white">Reset All Arcade Stats?</h3>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              This clears saved wins, best lap times, typing WPM records, high scores, and unlocked badges in localStorage.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200"
              >
                Cancel (Esc)
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setStats(resetGameStats());
                  setConfirmResetOpen(false);
                  notifyOS('Game Hub', 'All arcade stats and badges reset.', 'info');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white"
              >
                Reset Stats
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
