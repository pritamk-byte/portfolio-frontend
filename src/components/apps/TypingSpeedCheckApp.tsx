'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { Gauge, RotateCcw, Trophy, Clock, CheckCircle2, History } from 'lucide-react';

const HISTORY_KEY = 'pritam_os_typing_check_history';

const PASSAGES: Record<string, string[]> = {
  Engineering: [
    'Clean architecture separates core business logic from frameworks and databases so systems stay testable, resilient, and fast to evolve.',
    'Indexing relational tables carefully turns expensive full scans into predictable logarithmic lookups under heavy production traffic.',
    'Distributed systems trade strict consistency for availability during partitions, making idempotency keys and retries essential.',
  ],
  Quotes: [
    'Simplicity is prerequisite for reliability. Programs must be written for people to read, and only incidentally for machines to execute.',
    'Make it work, make it right, make it fast. Premature optimization is the root of all evil when clarity has not been achieved.',
  ],
  Numbers: [
    'Server node 1042 processed 89,450 requests in 42ms with 99.98% uptime across 6 regions on port 8080 and 5432.',
  ],
};

interface TypingRun {
  wpm: number;
  cpm: number;
  accuracy: number;
  duration: number;
  date: string;
}

export default function TypingSpeedCheckApp() {
  const [category, setCategory] = useState<'Engineering' | 'Quotes' | 'Numbers'>('Engineering');
  const [durationLimit, setDurationLimit] = useState<15 | 30 | 60>(30);
  const [passageIdx, setPassageIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [timeLeft, setTimeLeft] = useState(30);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [history, setHistory] = useState<TypingRun[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const text = PASSAGES[category][passageIdx % PASSAGES[category].length];

  useEffect(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) setHistory(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!started || finished) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [started, finished]);

  const metrics = useMemo(() => {
    let correct = 0;
    let errors = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === text[i]) correct++;
      else errors++;
    }
    const elapsedSec = Math.max(1, durationLimit - timeLeft);
    const wpm = started ? Math.round((correct / 5) / (elapsedSec / 60)) : 0;
    const cpm = started ? Math.round(correct / (elapsedSec / 60)) : 0;
    const accuracy = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 100;
    return { correct, errors, wpm, cpm, accuracy };
  }, [typed, text, durationLimit, timeLeft, started]);

  useEffect(() => {
    if (finished && typed.length > 0) {
      const run: TypingRun = {
        wpm: metrics.wpm,
        cpm: metrics.cpm,
        accuracy: metrics.accuracy,
        duration: durationLimit - timeLeft || durationLimit,
        date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setHistory((prev) => {
        const next = [run, ...prev].slice(0, 8);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        return next;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const reset = (nextDuration = durationLimit, nextCat = category, nextIdx = passageIdx) => {
    setDurationLimit(nextDuration);
    setCategory(nextCat);
    setPassageIdx(nextIdx);
    setTyped('');
    setTimeLeft(nextDuration);
    setStarted(false);
    setFinished(false);
    setTimeout(() => inputRef.current?.focus(), 30);
  };

  const handleInput = (val: string) => {
    if (finished) return;
    if (!started && val.length > 0) setStarted(true);
    const sliced = val.slice(0, text.length);
    setTyped(sliced);
    if (sliced.length >= text.length) {
      setFinished(true);
    }
  };

  const bestWpm = history.reduce((m, r) => Math.max(m, r.wpm), 0);

  return (
    <div
      className="w-full h-full flex flex-col bg-os-window text-os-text p-5 gap-4 overflow-y-auto mac-scrollbar select-none"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center">
            <Gauge size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold">Typing Speed Check</h2>
            <p className="text-[11px] text-os-muted">Live WPM, CPM &amp; precision tracker</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <div className="flex bg-os-surface/70 border border-os-border rounded-lg p-0.5 text-[11px]">
            {(['Engineering', 'Quotes', 'Numbers'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => reset(durationLimit, cat, 0)}
                className={`px-2.5 py-1 rounded-md transition-colors ${category === cat ? 'bg-teal-600 text-white font-semibold' : 'text-os-muted hover:text-os-text'}`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex bg-os-surface/70 border border-os-border rounded-lg p-0.5 text-[11px]">
            {([15, 30, 60] as const).map((sec) => (
              <button
                key={sec}
                onClick={() => reset(sec, category, passageIdx)}
                className={`px-2 py-1 rounded-md transition-colors ${durationLimit === sec ? 'bg-blue-600 text-white font-semibold' : 'text-os-muted hover:text-os-text'}`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border">
          <div className="text-[10px] uppercase text-os-muted flex items-center gap-1"><Clock size={11} /> Time</div>
          <div className={`text-xl font-bold mt-0.5 ${timeLeft <= 5 && started ? 'text-rose-400' : 'text-sky-400'}`}>{timeLeft}s</div>
        </div>
        <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border">
          <div className="text-[10px] uppercase text-os-muted">WPM</div>
          <div className="text-xl font-bold text-teal-400 mt-0.5">{metrics.wpm}</div>
        </div>
        <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border">
          <div className="text-[10px] uppercase text-os-muted">CPM</div>
          <div className="text-xl font-bold mt-0.5">{metrics.cpm}</div>
        </div>
        <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border">
          <div className="text-[10px] uppercase text-os-muted">Accuracy</div>
          <div className="text-xl font-bold text-emerald-400 mt-0.5">{metrics.accuracy}%</div>
        </div>
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
          <div className="text-[10px] uppercase text-amber-400 flex items-center gap-1"><Trophy size={11} /> Best</div>
          <div className="text-xl font-bold text-amber-300 mt-0.5">{bestWpm}</div>
        </div>
      </div>

      {/* Typing Stage */}
      <div className="relative p-5 rounded-2xl bg-os-panel border border-os-border min-h-[150px] flex flex-col justify-between">
        <div className="text-base sm:text-lg leading-relaxed font-mono tracking-wide">
          {text.split('').map((ch, i) => {
            const isTyped = i < typed.length;
            const isCurr = i === typed.length;
            const ok = isTyped && typed[i] === ch;
            return (
              <span
                key={i}
                className={
                  isCurr
                    ? 'bg-teal-500/30 border-b-2 border-teal-400 text-os-text'
                    : isTyped
                    ? ok
                      ? 'text-emerald-400'
                      : 'bg-rose-500/30 text-rose-300 underline'
                    : 'text-os-muted/60'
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
          onChange={(e) => handleInput(e.target.value)}
          spellCheck={false}
          autoFocus
          className="absolute inset-0 opacity-0 cursor-text resize-none"
          aria-label="Typing speed check input"
        />

        <div className="flex items-center justify-between pt-4 mt-4 border-t border-os-border/50 text-[11px] text-os-muted z-10">
          <span>{started ? `Errors: ${metrics.errors}` : 'Start typing anywhere above to begin timer...'}</span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              reset(durationLimit, category, passageIdx + 1);
            }}
            className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-os-text flex items-center gap-1.5"
          >
            <RotateCcw size={12} /> New Passage
          </button>
        </div>
      </div>

      {finished && (
        <div className="flex items-center justify-between bg-teal-500/15 border border-teal-500/30 rounded-xl px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-teal-300">
            <CheckCircle2 size={16} />
            Result: {metrics.wpm} WPM ({metrics.cpm} CPM) • {metrics.accuracy}% Accuracy
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              reset(durationLimit, category, passageIdx + 1);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Recent Runs */}
      {history.length > 0 && (
        <div className="bg-os-surface/35 border border-os-border rounded-xl p-3">
          <div className="text-[11px] font-semibold flex items-center gap-1.5 mb-2 text-os-muted">
            <History size={12} /> Recent Sessions
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {history.slice(0, 4).map((r, i) => (
              <div key={i} className="bg-os-panel/70 border border-os-border rounded-lg p-2 text-[11px]">
                <div className="font-bold text-teal-400">{r.wpm} WPM</div>
                <div className="text-os-muted text-[10px]">{r.accuracy}% • {r.duration}s • {r.date}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
