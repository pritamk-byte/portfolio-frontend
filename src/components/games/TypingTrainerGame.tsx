'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { Keyboard, RotateCcw, Trophy, Clock, Target, Sparkles, CheckCircle2, BookOpen } from 'lucide-react';
import {
  TYPING_LESSONS,
  computeTypingMetrics,
  type TypingLesson,
} from '@/lib/typingEngine';
import HowToPlayModal, { HowToPlayButton } from './HowToPlayModal';
import { playSfx } from '@/lib/soundEffects';
import { recordTypingStat } from '@/lib/gameStats';

const BEST_WPM_KEY = 'pritam_os_typing_studio_best';
const LESSON_PROGRESS_KEY = 'pritam_os_typing_lessons_done';

const FINGER_KEY_HINT: Record<string, string> = {
  a: 'Left Pinky', q: 'Left Pinky', z: 'Left Pinky',
  s: 'Left Ring', w: 'Left Ring', x: 'Left Ring',
  d: 'Left Middle', e: 'Left Middle', c: 'Left Middle',
  f: 'Left Index', r: 'Left Index', v: 'Left Index', g: 'Left Index', t: 'Left Index', b: 'Left Index',
  j: 'Right Index', u: 'Right Index', m: 'Right Index', h: 'Right Index', y: 'Right Index', n: 'Right Index',
  k: 'Right Middle', i: 'Right Middle', ',': 'Right Middle',
  l: 'Right Ring', o: 'Right Ring', '.': 'Right Ring',
  ';': 'Right Pinky', p: 'Right Pinky', '/': 'Right Pinky',
  ' ': 'Thumb (Spacebar)',
};

const HOW_TO_SECTIONS = [
  {
    heading: 'Modes',
    items: [
      'Lesson Mode: Master touch-typing step-by-step from Home Row (ASDF JKL;) up to Top/Bottom rows, symbols, and code.',
      'Timed Test Mode: Race against 15s, 30s, 60s, or 120s countdown timers to measure sustained WPM and accuracy.',
    ],
  },
  {
    heading: 'Live Metrics & Tips',
    items: [
      'Click the prompt card or start typing immediately — Tab does not leave the test; Backspace fixes mistakes.',
      'Keep your index fingers resting lightly on F and J (home row) and aim for 95%+ accuracy before pushing speed.',
    ],
  },
];

export default function TypingTrainerGame() {
  const [mode, setMode] = useState<'lesson' | 'timed'>('lesson');
  const [lessonIdx, setLessonIdx] = useState(0);
  const [timerLimit, setTimerLimit] = useState<15 | 30 | 60 | 120>(60);
  const [timeLeft, setTimeLeft] = useState<number>(60);

  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [bestWpm, setBestWpm] = useState(0);
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);

  const currentLesson: TypingLesson = TYPING_LESSONS[lessonIdx] || TYPING_LESSONS[0];
  const target = currentLesson.text;
  const isFinished = Boolean(endedAt);

  useEffect(() => {
    try {
      const b = localStorage.getItem(BEST_WPM_KEY);
      if (b && !isNaN(parseInt(b))) setBestWpm(parseInt(b));
      const done = localStorage.getItem(LESSON_PROGRESS_KEY);
      if (done) {
        const parsed = JSON.parse(done);
        if (Array.isArray(parsed)) setCompletedLessons(parsed);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!startedAt || endedAt) return;
    const interval = setInterval(() => {
      const currNow = Date.now();
      setNow(currNow);
      if (mode === 'timed') {
        const elapsed = Math.floor((currNow - startedAt) / 1000);
        const rem = Math.max(0, timerLimit - elapsed);
        setTimeLeft(rem);
        if (rem <= 0) setEndedAt(currNow);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [startedAt, endedAt, mode, timerLimit]);

  const elapsedSeconds = useMemo(() => {
    if (!startedAt) return 0;
    const stop = endedAt || now;
    return Math.max(0.5, (stop - startedAt) / 1000);
  }, [startedAt, endedAt, now]);

  const metrics = useMemo(
    () => computeTypingMetrics(typed, target, elapsedSeconds),
    [typed, target, elapsedSeconds]
  );

  useEffect(() => {
    if (!endedAt) return;
    playSfx('win');
    recordTypingStat(metrics.wpm, metrics.accuracy);
    if (metrics.wpm > bestWpm && metrics.accuracy >= 80) {
      setBestWpm(metrics.wpm);
      localStorage.setItem(BEST_WPM_KEY, String(metrics.wpm));
    }
    if (mode === 'lesson' && metrics.accuracy >= 85 && !completedLessons.includes(currentLesson.id)) {
      const next = [...completedLessons, currentLesson.id];
      setCompletedLessons(next);
      localStorage.setItem(LESSON_PROGRESS_KEY, JSON.stringify(next));
    }
  }, [endedAt, metrics.wpm, metrics.accuracy, bestWpm, mode, currentLesson.id, completedLessons]);

  const resetRun = (nextIdx = lessonIdx, nextMode = mode, nextLimit = timerLimit) => {
    setLessonIdx(nextIdx);
    setMode(nextMode);
    setTimerLimit(nextLimit);
    setTimeLeft(nextLimit);
    setTyped('');
    setStartedAt(null);
    setEndedAt(null);
    setNow(Date.now());
    setTimeout(() => inputRef.current?.focus(), 30);
  };

  const handleInput = (val: string) => {
    if (isFinished) return;
    if (!startedAt && val.length > 0) {
      const t = Date.now();
      setStartedAt(t);
      setNow(t);
    }
    const capped = val.slice(0, target.length);
    if (capped.length > typed.length) {
      const idx = capped.length - 1;
      playSfx(capped[idx] === target[idx] ? 'tick' : 'error');
    }
    setTyped(capped);
    if (capped.length >= target.length) {
      setEndedAt(Date.now());
    }
  };

  const nextChar = target[typed.length] || '';
  const fingerHint = FINGER_KEY_HINT[nextChar.toLowerCase()] || (nextChar ? 'Shift / Reach' : 'Complete');

  return (
    <div
      className="w-full h-full flex bg-[#0e1117] text-zinc-100 overflow-hidden select-none"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Left Desktop Sidebar: Structured Lessons */}
      <aside
        className="w-60 bg-[#141821] border-r border-white/10 p-3 flex flex-col gap-2.5 shrink-0 hidden md:flex"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-1">
          <BookOpen size={15} className="text-cyan-400" />
          <div>
            <div className="text-xs font-bold">Structured Lessons</div>
            <div className="text-[10px] text-zinc-400">{completedLessons.length}/{TYPING_LESSONS.length} completed</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 mac-scrollbar pr-0.5">
          {TYPING_LESSONS.map((lesson, idx) => {
            const active = idx === lessonIdx;
            const done = completedLessons.includes(lesson.id);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => resetRun(idx, mode, timerLimit)}
                className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                  active
                    ? 'bg-[#0058d0] border-blue-400/50 text-white'
                    : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/5 text-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] opacity-80 mb-0.5">
                  <span>{lesson.categoryLabel}</span>
                  {done && <CheckCircle2 size={11} className="text-emerald-300 shrink-0" />}
                </div>
                <div className="text-xs font-semibold truncate">{lesson.title}</div>
                <div className="text-[10px] opacity-70 mt-0.5">Target: {lesson.targetWpm} WPM</div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Desktop Typing Workspace */}
      <div className="flex-1 flex flex-col p-5 gap-4 overflow-y-auto mac-scrollbar min-w-0">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Keyboard size={17} />
            </div>
            <div>
              <h2 className="text-sm font-bold">{currentLesson.title}</h2>
              <p className="text-[11px] text-zinc-400">
                Focus keys: <span className="font-mono text-cyan-300">{currentLesson.focusKeys}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-white/5 border border-white/10 rounded-lg p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => resetRun(lessonIdx, 'lesson', timerLimit)}
                className={`px-2.5 py-1 rounded-md ${mode === 'lesson' ? 'bg-cyan-600 text-white font-semibold' : 'text-zinc-400'}`}
              >
                Lesson
              </button>
              <button
                type="button"
                onClick={() => resetRun(lessonIdx, 'timed', timerLimit)}
                className={`px-2.5 py-1 rounded-md ${mode === 'timed' ? 'bg-cyan-600 text-white font-semibold' : 'text-zinc-400'}`}
              >
                Timed Test
              </button>
            </div>

            {mode === 'timed' && (
              <div className="flex bg-white/5 border border-white/10 rounded-lg p-0.5 text-[11px]">
                {([15, 30, 60, 120] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => resetRun(lessonIdx, 'timed', sec)}
                    className={`px-2 py-1 rounded-md ${timerLimit === sec ? 'bg-[#0058d0] text-white font-semibold' : 'text-zinc-400'}`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            )}

            <HowToPlayButton onClick={() => setHelpOpen(true)} />
          </div>
        </div>

        {/* Mobile Lesson Selector */}
        <div className="md:hidden" onClick={(e) => e.stopPropagation()}>
          <select
            value={lessonIdx}
            onChange={(e) => resetRun(parseInt(e.target.value), mode, timerLimit)}
            className="w-full bg-[#161b26] border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-100 outline-none"
          >
            {TYPING_LESSONS.map((l, i) => (
              <option key={l.id} value={i}>{l.categoryLabel} — {l.title}</option>
            ))}
          </select>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
            <div className="text-[10px] uppercase text-zinc-400 flex items-center gap-1"><Sparkles size={11} className="text-cyan-400" /> WPM</div>
            <div className="text-2xl font-bold text-cyan-300 mt-0.5">{metrics.wpm}</div>
          </div>
          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
            <div className="text-[10px] uppercase text-zinc-400">Accuracy</div>
            <div className="text-2xl font-bold text-emerald-400 mt-0.5">{metrics.accuracy}%</div>
          </div>
          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
            <div className="text-[10px] uppercase text-zinc-400 flex items-center gap-1"><Clock size={11} className="text-sky-400" /> {mode === 'timed' ? 'Time Left' : 'Elapsed'}</div>
            <div className="text-2xl font-bold mt-0.5">
              {mode === 'timed' ? `${timeLeft}s` : `${elapsedSeconds.toFixed(1)}s`}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
            <div className="text-[10px] uppercase text-zinc-400 flex items-center gap-1"><Target size={11} className="text-purple-400" /> Target</div>
            <div className="text-2xl font-bold text-purple-300 mt-0.5">{currentLesson.targetWpm}</div>
          </div>
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <div className="text-[10px] uppercase text-amber-400 flex items-center gap-1"><Trophy size={11} /> Best WPM</div>
            <div className="text-2xl font-bold text-amber-300 mt-0.5">{bestWpm}</div>
          </div>
        </div>

        {/* Prompt Surface */}
        <div className="relative flex-1 min-h-[190px] bg-[#151923] border border-white/10 rounded-2xl p-6 flex flex-col justify-between">
          <div className="relative z-10 flex items-center justify-between text-[11px] text-zinc-400 mb-3">
            <span>
              Next Key: <strong className="font-mono text-white px-1.5 py-0.5 rounded bg-white/10">{nextChar === ' ' ? 'SPACE' : nextChar || 'DONE'}</strong> • {fingerHint}
            </span>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); resetRun(lessonIdx, mode, timerLimit); }}
              className="flex items-center gap-1 text-cyan-400 hover:underline"
            >
              <RotateCcw size={12} /> Restart
            </button>
          </div>

          <div className="font-mono text-lg sm:text-xl leading-9 tracking-wide break-words select-none">
            {target.split('').map((ch, idx) => {
              const isTyped = idx < typed.length;
              const isCurr = idx === typed.length;
              const ok = isTyped && typed[idx] === ch;
              return (
                <span
                  key={idx}
                  className={
                    isCurr
                      ? 'bg-cyan-400/35 text-white border-b-2 border-cyan-400 rounded-xs'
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
            onChange={(e) => handleInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Tab') e.preventDefault(); }}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            autoFocus
            className="absolute inset-0 opacity-0 cursor-text resize-none"
            aria-label="Typing studio input"
          />

          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-zinc-400">
            <span>Errors: {metrics.incorrectChars} • Raw WPM: {metrics.rawWpm}</span>
            <span>{metrics.progressPct}% Complete</span>
          </div>
        </div>

        {isFinished && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <CheckCircle2 size={16} />
              Finished at {metrics.wpm} WPM ({metrics.accuracy}% accuracy, {metrics.cpm} CPM)!
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); resetRun(lessonIdx, mode, timerLimit); }}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-semibold"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); resetRun((lessonIdx + 1) % TYPING_LESSONS.length, mode, timerLimit); }}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                Next Lesson
              </button>
            </div>
          </div>
        )}
      </div>

      <HowToPlayModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Typing Studio Guide"
        subtitle="Desktop touch-typing trainer & timed test"
        sections={HOW_TO_SECTIONS}
        tip="Look at the Next Key + finger hint bar above the prompt so every finger learns its home position."
      />
    </div>
  );
}
