'use client';
import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, RotateCcw, Keyboard, Trophy } from 'lucide-react';
import { RACE_PROMPTS, computeTypingMetrics } from '@/lib/typingEngine';
import { HowToPlayButton } from '../HowToPlayModal';
import type { MultiplayerGameProps } from './types';
import { playSfx } from '@/lib/soundEffects';
import { recordTypingStat, recordWin } from '@/lib/gameStats';

interface RacerProgress {
  progressPct: number;
  wpm: number;
  accuracy: number;
  finishedAt: number | null;
  targetBotWpm?: number;
}

interface TypeRacerState {
  prompt: string;
  startedAt: number;
  racers: Record<string, RacerProgress>;
  winnerName: string | null;
}

function makeRaceState(players: { id: string; isBot: boolean }[]): TypeRacerState {
  const prompt = RACE_PROMPTS[Math.floor(Math.random() * RACE_PROMPTS.length)];
  const racers: Record<string, RacerProgress> = {};
  players.forEach((p) => {
    racers[p.id] = {
      progressPct: 0,
      wpm: 0,
      accuracy: 100,
      finishedAt: null,
      targetBotWpm: p.isBot ? 42 + Math.floor(Math.random() * 28) : undefined,
    };
  });
  return { prompt, startedAt: Date.now(), racers, winnerName: null };
}

export default function TypeRacerDuelGame({
  room,
  playerId,
  isHost,
  updateRoom,
  onBackToLobby,
  onOpenHelp,
}: MultiplayerGameProps<TypeRacerState>) {
  const [typed, setTyped] = useState('');
  const [now, setNow] = useState(Date.now());
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isHost && !room.state) {
      updateRoom((prev) => ({ ...prev, state: makeRaceState(prev.players) }), true, true);
    }
  }, [isHost, room.state, updateRoom]);

  const st = room.state;

  // Timer tick + Host Bot simulation linked to prompt length
  useEffect(() => {
    if (!st) return;
    const t = setInterval(() => {
      const curr = Date.now();
      setNow(curr);
      if (isHost && !st.winnerName) {
        const elapsedMin = Math.max(0.01, (curr - st.startedAt) / 60000);
        const bots = room.players.filter((p) => p.isBot && !st.racers[p.id]?.finishedAt);
        if (bots.length > 0) {
          updateRoom((prev) => {
            const s = prev.state;
            if (!s) return prev;
            const nextRacers = { ...s.racers };
            let nextWinner = s.winnerName;
            for (const b of prev.players.filter((p) => p.isBot)) {
              const r = nextRacers[b.id];
              if (!r || r.finishedAt) continue;
              const botWpm = r.targetBotWpm || 48;
              const charsDone = botWpm * 5 * elapsedMin;
              const pct = Math.min(100, Math.round((charsDone / s.prompt.length) * 100));
              const done = pct >= 100;
              nextRacers[b.id] = {
                ...r,
                progressPct: pct,
                wpm: botWpm,
                accuracy: 97,
                finishedAt: done ? curr : null,
              };
              if (done && !nextWinner) nextWinner = b.name;
            }
            return { ...prev, state: { ...s, racers: nextRacers, winnerName: nextWinner } };
          }, true);
        }
      }
    }, 350);
    return () => clearInterval(t);
  }, [isHost, st, room.players, updateRoom]);

  useEffect(() => {
    setTyped('');
  }, [st?.startedAt]);

  if (!st || !st.prompt) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#10131b] text-zinc-300 select-none">
        <div className="w-7 h-7 rounded-full border-2 border-indigo-400/30 border-t-indigo-400 animate-spin" />
        <div className="text-xs text-zinc-400">Preparing track prompt...</div>
      </div>
    );
  }

  const elapsedSec = Math.max(0.5, (now - st.startedAt) / 1000);
  const myMetrics = computeTypingMetrics(typed, st.prompt, elapsedSec);

  const handleTyping = (val: string) => {
    const capped = val.slice(0, st.prompt.length);
    if (capped.length > typed.length) {
      const idx = capped.length - 1;
      playSfx(capped[idx] === st.prompt[idx] ? 'tick' : 'error');
    }
    setTyped(capped);
    const m = computeTypingMetrics(capped, st.prompt, elapsedSec);
    const finished = m.correctChars >= st.prompt.length;
    if (finished) {
      playSfx('win');
      recordTypingStat(m.wpm, m.accuracy);
      if (!st.winnerName) recordWin();
    }
    const myName = room.players.find((p) => p.id === playerId)?.name || 'You';

    updateRoom(
      (prev) => {
        const s = prev.state;
        if (!s) return prev;
        return {
          ...prev,
          state: {
            ...s,
            racers: {
              ...s.racers,
              [playerId]: {
                progressPct: m.progressPct,
                wpm: m.wpm,
                accuracy: m.accuracy,
                finishedAt: finished ? Date.now() : null,
              },
            },
            winnerName: s.winnerName || (finished ? myName : null),
          },
        };
      },
      true,
      finished
    );
  };

  return (
    <div
      className="w-full h-full flex flex-col bg-[#0e1117] text-zinc-100 p-4 gap-3.5 overflow-y-auto select-none"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <button onClick={onBackToLobby} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
            <ArrowLeft size={14} />
          </button>
          <div>
            <div className="text-sm font-bold flex items-center gap-1.5">
              <Keyboard size={15} className="text-teal-400" /> Type Racer Duel • Room {room.code}
            </div>
            <div className="text-[11px] text-zinc-400">Powered by Pritam_OS Typing Studio Engine</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-mono font-bold text-teal-300">
            {myMetrics.wpm} WPM • {myMetrics.accuracy}%
          </span>
          {isHost && (
            <button
              onClick={() => {
                setTyped('');
                updateRoom((p) => ({ ...p, state: makeRaceState(p.players) }), true, true);
              }}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <HowToPlayButton compact onClick={onOpenHelp} />
        </div>
      </div>

      {/* Live Progress Track */}
      <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
        {room.players.map((p) => {
          const prog = st.racers[p.id] || { progressPct: 0, wpm: 0, accuracy: 100 };
          return (
            <div key={p.id} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.name}
                </span>
                <span className="font-mono text-zinc-300">{prog.wpm} WPM • {prog.progressPct}%</span>
              </div>
              <div className="h-2 bg-black/40 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-200 rounded-full"
                  style={{ width: `${prog.progressPct}%`, backgroundColor: p.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {st.winnerName && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300 flex items-center gap-2">
          <Trophy size={15} className="text-amber-400" />
          {st.winnerName} crossed the finish line first!
        </div>
      )}

      {/* Typing Prompt Card */}
      <div className="relative flex-1 min-h-[160px] bg-[#151923] border border-white/10 rounded-2xl p-5 font-mono text-base sm:text-lg leading-8">
        <div>
          {st.prompt.split('').map((ch, idx) => {
            const isTyped = idx < typed.length;
            const isCurr = idx === typed.length;
            const ok = isTyped && typed[idx] === ch;
            return (
              <span
                key={idx}
                className={
                  isCurr
                    ? 'bg-teal-400/35 text-white border-b-2 border-teal-400'
                    : isTyped
                    ? ok
                      ? 'text-emerald-400'
                      : 'bg-rose-500/35 text-rose-200 underline'
                    : 'text-zinc-500'
                }
              >
                {ch}
              </span>
            );
          })}
        </div>

        <textarea
          ref={inputRef}
          value={typed}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Tab') e.preventDefault(); }}
          spellCheck={false}
          autoComplete="off"
          autoFocus
          className="absolute inset-0 opacity-0 cursor-text resize-none"
          aria-label="Type Racer input"
        />
      </div>
    </div>
  );
}
