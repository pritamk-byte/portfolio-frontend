'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { Keyboard, RotateCcw, Trophy, Zap, CheckCircle2 } from 'lucide-react';

const BEST_WPM_KEY = 'pritam_os_codetyping_best';

interface CodeSnippet {
  id: string;
  lang: 'Java' | 'Python' | 'TypeScript' | 'C++';
  title: string;
  code: string;
}

const SNIPPETS: CodeSnippet[] = [
  {
    id: 'java-stream',
    lang: 'Java',
    title: 'Spring Boot Service',
    code: `public List<String> topSkills(List<Skill> skills) {
    return skills.stream()
        .filter(s -> s.getLevel() >= 85)
        .map(Skill::getName)
        .sorted()
        .toList();
}`,
  },
  {
    id: 'python-bfs',
    lang: 'Python',
    title: 'Graph BFS Traversal',
    code: `from collections import deque

def bfs(graph, start):
    visited = {start}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        for nxt in graph.get(node, []):
            if nxt not in visited:
                visited.add(nxt)
                queue.append(nxt)
    return visited`,
  },
  {
    id: 'ts-debounce',
    lang: 'TypeScript',
    title: 'Generic Debounce Hook',
    code: `export function debounce<T extends (...args: unknown[]) => void>(
  fn: T,
  waitMs: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}`,
  },
  {
    id: 'cpp-binary',
    lang: 'C++',
    title: 'Binary Search',
    code: `int binarySearch(const vector<int>& nums, int target) {
    int left = 0, right = (int)nums.size() - 1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (nums[mid] == target) return mid;
        if (nums[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
}`,
  },
];

export default function CodeTypingGame() {
  const [snippetIdx, setSnippetIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [bestWpm, setBestWpm] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const snippet = SNIPPETS[snippetIdx];
  const target = snippet.code;
  const isFinished = typed === target;

  useEffect(() => {
    const saved = localStorage.getItem(BEST_WPM_KEY);
    if (saved && !isNaN(parseInt(saved))) setBestWpm(parseInt(saved));
  }, []);

  useEffect(() => {
    if (!startTime || endTime) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [startTime, endTime]);

  const stats = useMemo(() => {
    let correctChars = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === target[i]) correctChars++;
    }
    const accuracy = typed.length > 0 ? Math.round((correctChars / typed.length) * 100) : 100;
    const elapsedSec = startTime ? Math.max(0.5, ((endTime || now) - startTime) / 1000) : 0;
    const wpm = startTime ? Math.round((correctChars / 5) / (elapsedSec / 60)) : 0;
    return { correctChars, accuracy, elapsedSec, wpm };
  }, [typed, target, startTime, endTime, now]);

  useEffect(() => {
    if (isFinished && startTime && !endTime) {
      const fin = Date.now();
      setEndTime(fin);
      const elapsedSec = Math.max(0.5, (fin - startTime) / 1000);
      const finalWpm = Math.round((target.length / 5) / (elapsedSec / 60));
      if (finalWpm > bestWpm) {
        setBestWpm(finalWpm);
        localStorage.setItem(BEST_WPM_KEY, String(finalWpm));
      }
    }
  }, [isFinished, startTime, endTime, target.length, bestWpm]);

  const resetTest = (newIdx = snippetIdx) => {
    setSnippetIdx(newIdx);
    setTyped('');
    setStartTime(null);
    setEndTime(null);
    setTimeout(() => inputRef.current?.focus(), 30);
  };

  const handleChange = (val: string) => {
    if (isFinished) return;
    if (!startTime && val.length > 0) {
      setStartTime(Date.now());
      setNow(Date.now());
    }
    setTyped(val.slice(0, target.length));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      handleChange(typed + '    ');
    }
  };

  return (
    <div
      className="w-full h-full flex flex-col bg-[#0f1117] text-zinc-100 p-5 gap-4 overflow-hidden select-none"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Keyboard size={18} className="text-cyan-400" />
          <h2 className="text-sm font-bold">Code Typing Speed Test</h2>
        </div>

        <div className="flex items-center gap-1.5">
          {SNIPPETS.map((s, i) => (
            <button
              key={s.id}
              onClick={(e) => { e.stopPropagation(); resetTest(i); }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                snippetIdx === i ? 'bg-cyan-600 text-white' : 'bg-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              {s.lang}
            </button>
          ))}
        </div>
      </div>

      {/* Live Metrics */}
      <div className="grid grid-cols-4 gap-2.5">
        <div className="bg-white/5 border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-zinc-400 flex items-center gap-1"><Zap size={11} className="text-cyan-400" /> WPM</div>
          <div className="text-xl font-bold text-cyan-300 mt-0.5">{stats.wpm}</div>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-zinc-400">Accuracy</div>
          <div className="text-xl font-bold text-emerald-400 mt-0.5">{stats.accuracy}%</div>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-zinc-400">Progress</div>
          <div className="text-xl font-bold mt-0.5">{Math.round((typed.length / target.length) * 100)}%</div>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
          <div className="text-[10px] uppercase text-amber-400 flex items-center gap-1"><Trophy size={11} /> Best WPM</div>
          <div className="text-xl font-bold text-amber-300 mt-0.5">{bestWpm}</div>
        </div>
      </div>

      {/* Code Prompt + Hidden Input */}
      <div className="relative flex-1 bg-[#161922] border border-white/10 rounded-2xl p-5 font-mono text-sm leading-relaxed overflow-y-auto mac-scrollbar">
        <div className="text-[11px] text-zinc-500 mb-3 flex items-center justify-between">
          <span>{snippet.lang} — {snippet.title} (Click &amp; start typing; Tab inserts 4 spaces)</span>
          <button
            onClick={(e) => { e.stopPropagation(); resetTest(); }}
            className="flex items-center gap-1 text-cyan-400 hover:underline"
          >
            <RotateCcw size={12} /> Restart
          </button>
        </div>

        <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-7">
          {target.split('').map((ch, idx) => {
            const isTyped = idx < typed.length;
            const isCurrent = idx === typed.length;
            const isMatch = isTyped && typed[idx] === ch;
            return (
              <span
                key={idx}
                className={
                  isCurrent
                    ? 'bg-cyan-400/30 text-white border-b-2 border-cyan-400'
                    : isTyped
                    ? isMatch
                      ? 'text-emerald-400'
                      : 'bg-red-500/30 text-red-300'
                    : 'text-zinc-500'
                }
              >
                {ch === '\n' && isTyped && typed[idx] !== '\n' ? '↵\n' : ch}
              </span>
            );
          })}
        </pre>

        <textarea
          ref={inputRef}
          value={typed}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="absolute inset-0 opacity-0 cursor-text resize-none"
          aria-label="Code typing input"
        />
      </div>

      {isFinished && (
        <div className="flex items-center justify-between bg-emerald-500/15 border border-emerald-500/30 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
            <CheckCircle2 size={16} />
            Completed in {stats.elapsedSec.toFixed(1)}s at {stats.wpm} WPM ({stats.accuracy}% accuracy)!
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); resetTest((snippetIdx + 1) % SNIPPETS.length); }}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
          >
            Next Snippet
          </button>
        </div>
      )}
    </div>
  );
}
