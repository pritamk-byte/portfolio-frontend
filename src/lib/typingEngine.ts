export type TypingLessonCategory =
  | 'home-row'
  | 'top-bottom'
  | 'numbers-symbols'
  | 'code-syntax'
  | 'speed-prose';

export interface TypingLesson {
  id: string;
  title: string;
  category: TypingLessonCategory;
  categoryLabel: string;
  focusKeys: string;
  targetWpm: number;
  text: string;
}

export const TYPING_LESSONS: TypingLesson[] = [
  {
    id: 'lesson-home-1',
    title: 'Home Row Mastery (A S D F J K L ;)',
    category: 'home-row',
    categoryLabel: 'Lesson 1 • Home Row',
    focusKeys: 'ASDF JKL;',
    targetWpm: 35,
    text: 'asdf jkl; fjdk slaj asks lads fall salad flask half dash glad flash lass sad ask lad all fall;',
  },
  {
    id: 'lesson-home-2',
    title: 'Home Row Reach (G H & Flow)',
    category: 'home-row',
    categoryLabel: 'Lesson 2 • Center Reach',
    focusKeys: 'G H A S D F J K L',
    targetWpm: 40,
    text: 'glad half hall flag shall dash gash hash jag lag sag hag lash flash glass flask; a glad lad had a small hall.',
  },
  {
    id: 'lesson-top-1',
    title: 'Top & Bottom Row Accuracy',
    category: 'top-bottom',
    categoryLabel: 'Lesson 3 • All Letters',
    focusKeys: 'Q-P / Z-M',
    targetWpm: 48,
    text: 'quick brown foxes jump over lazy dogs while quiet developers write clean typed queries by moving fingers back to home row.',
  },
  {
    id: 'lesson-top-2',
    title: 'Capitalization & Rhythm Flow',
    category: 'top-bottom',
    categoryLabel: 'Lesson 4 • Shift Rhythm',
    focusKeys: 'Shift + Capitals',
    targetWpm: 52,
    text: 'Pritam builds scalable Next.js interfaces and Spring Boot APIs with PostgreSQL indexing for fast queries.',
  },
  {
    id: 'lesson-sym-1',
    title: 'Numbers, Brackets & Operators',
    category: 'numbers-symbols',
    categoryLabel: 'Lesson 5 • Symbols',
    focusKeys: '0-9 () {} [] =>',
    targetWpm: 45,
    text: 'const port = 8080; const retries = 3; return items.filter((x) => x.score >= 95 && x.id !== "0");',
  },
  {
    id: 'lesson-code-1',
    title: 'Clean TypeScript Function',
    category: 'code-syntax',
    categoryLabel: 'Lesson 6 • Code Drill',
    focusKeys: 'TypeScript Syntax',
    targetWpm: 55,
    text: 'export async function fetchUser(id: string): Promise<User | null> { const res = await fetch(`/api/users/${id}`); return res.ok ? res.json() : null; }',
  },
  {
    id: 'lesson-prose-1',
    title: 'Architecture Speed Test',
    category: 'speed-prose',
    categoryLabel: 'Speed Test • Prose',
    focusKeys: 'Full Keyboard',
    targetWpm: 65,
    text: 'Clean architecture separates business rules from databases and frameworks so systems stay reliable, testable, and effortless to scale under heavy production load.',
  },
  {
    id: 'lesson-prose-2',
    title: 'Distributed Systems Sprint',
    category: 'speed-prose',
    categoryLabel: 'Speed Test • Systems',
    focusKeys: 'Full Keyboard',
    targetWpm: 70,
    text: 'Well-indexed PostgreSQL tables turn expensive sequential scans into predictable logarithmic lookups, while circuit breakers protect downstream microservices during traffic spikes.',
  },
];

export const RACE_PROMPTS: string[] = TYPING_LESSONS.slice(2).map((l) => l.text);

export interface TypingMetrics {
  correctChars: number;
  incorrectChars: number;
  accuracy: number;
  wpm: number;
  rawWpm: number;
  cpm: number;
  progressPct: number;
}

export function computeTypingMetrics(
  typed: string,
  target: string,
  elapsedSeconds: number
): TypingMetrics {
  let correctChars = 0;
  let incorrectChars = 0;
  const len = Math.min(typed.length, target.length);
  for (let i = 0; i < len; i++) {
    if (typed[i] === target[i]) correctChars++;
    else incorrectChars++;
  }
  const safeMin = Math.max(elapsedSeconds / 60, 1 / 120); // min 0.5s window prevents spike
  const wpm = typed.length > 0 ? Math.max(0, Math.round(correctChars / 5 / safeMin)) : 0;
  const rawWpm = typed.length > 0 ? Math.max(0, Math.round(typed.length / 5 / safeMin)) : 0;
  const cpm = typed.length > 0 ? Math.max(0, Math.round(correctChars / safeMin)) : 0;
  const accuracy = typed.length > 0 ? Math.round((correctChars / typed.length) * 100) : 100;
  const progressPct = target.length > 0 ? Math.min(100, Math.round((correctChars / target.length) * 100)) : 0;
  return { correctChars, incorrectChars, accuracy, wpm, rawWpm, cpm, progressPct };
}
