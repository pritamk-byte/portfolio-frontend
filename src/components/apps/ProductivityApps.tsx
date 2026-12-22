'use client';
import { useState, useEffect } from 'react';
import {
  CalendarDays, Plus, Trash2, Check, Clock, Play, Pause, RotateCcw,
  Flag, Kanban, SquarePen, Download, StickyNote
} from 'lucide-react';

// 1. CALENDAR & REMINDERS
export function CalendarApp() {
  const [date] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(date.getDate());
  const [events, setEvents] = useState<Record<string, { id: string; text: string; done: boolean }[]>>({});
  const [newText, setNewText] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('pritam_os_calendar_events');
      if (saved) setEvents(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  const saveEvents = (next: typeof events) => {
    setEvents(next);
    localStorage.setItem('pritam_os_calendar_events', JSON.stringify(next));
  };

  const year = date.getFullYear();
  const month = date.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();
  const dateKey = `${year}-${month + 1}-${selectedDay}`;
  const dayEvents = events[dateKey] || [];

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    const next = {
      ...events,
      [dateKey]: [...dayEvents, { id: String(Date.now()), text: newText.trim(), done: false }],
    };
    saveEvents(next);
    setNewText('');
  };

  const toggleEvent = (id: string) => {
    const next = {
      ...events,
      [dateKey]: dayEvents.map((ev) => (ev.id === id ? { ...ev, done: !ev.done } : ev)),
    };
    saveEvents(next);
  };

  const removeEvent = (id: string) => {
    const next = {
      ...events,
      [dateKey]: dayEvents.filter((ev) => ev.id !== id),
    };
    saveEvents(next);
  };

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-os-window text-os-text overflow-hidden select-none">
      <div className="flex-1 p-5 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarDays size={18} className="text-rose-400" />
            <h2 className="text-base font-bold">{date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
          </div>
          <span className="text-xs text-os-muted">Today: {date.toLocaleDateString()}</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-os-muted mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1.5 flex-1">
          {Array.from({ length: firstDay }).map((_, i) => <div key={`b-${i}`} />)}
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
            const k = `${year}-${month + 1}-${d}`;
            const count = (events[k] || []).length;
            const isSelected = d === selectedDay;
            const isToday = d === date.getDate();
            return (
              <button
                key={d}
                onClick={() => setSelectedDay(d)}
                className={`rounded-xl border flex flex-col items-center justify-center p-1 transition-all ${
                  isSelected
                    ? 'bg-rose-600 text-white border-rose-400 shadow'
                    : isToday
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : 'bg-os-surface/40 border-os-border hover:bg-os-surface/80'
                }`}
              >
                <span className="text-xs font-semibold">{d}</span>
                {count > 0 && <span className={`w-1.5 h-1.5 rounded-full mt-0.5 ${isSelected ? 'bg-white' : 'bg-rose-400'}`} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="w-full md:w-72 bg-os-panel border-t md:border-t-0 md:border-l border-os-border p-4 flex flex-col">
        <h3 className="text-xs font-bold uppercase tracking-wider text-os-muted mb-3">
          Reminders • {date.toLocaleDateString('en-US', { month: 'short' })} {selectedDay}
        </h3>
        <form onSubmit={addEvent} className="flex gap-1.5 mb-3">
          <input
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Add reminder..."
            className="flex-1 bg-os-surface/70 border border-os-border rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-rose-500"
          />
          <button type="submit" className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white">
            <Plus size={14} />
          </button>
        </form>
        <div className="flex-1 overflow-y-auto space-y-1.5 mac-scrollbar">
          {dayEvents.length === 0 ? (
            <p className="text-xs text-os-muted text-center py-8">No reminders for this day.</p>
          ) : (
            dayEvents.map((ev) => (
              <div key={ev.id} className="flex items-center gap-2 p-2 rounded-lg bg-os-surface/50 border border-os-border text-xs">
                <button
                  onClick={() => toggleEvent(ev.id)}
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${ev.done ? 'bg-emerald-500 border-emerald-400 text-white' : 'border-os-muted'}`}
                >
                  {ev.done && <Check size={10} />}
                </button>
                <span className={`flex-1 truncate ${ev.done ? 'line-through opacity-50' : ''}`}>{ev.text}</span>
                <button onClick={() => removeEvent(ev.id)} className="text-os-muted hover:text-rose-400">
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// 2. CLOCK, STOPWATCH & POMODORO
export function ClockPomodoroApp() {
  const [tab, setTab] = useState<'world' | 'stopwatch' | 'pomodoro'>('pomodoro');
  const [now, setNow] = useState(new Date());

  // Stopwatch
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);

  // Pomodoro
  const [pomoMode, setPomoMode] = useState<'focus' | 'break'>('focus');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!swRunning) return;
    const t = setInterval(() => setSwMs((m) => m + 50), 50);
    return () => clearInterval(t);
  }, [swRunning]);

  useEffect(() => {
    if (!pomoRunning) return;
    const t = setInterval(() => {
      setPomoSec((s) => {
        if (s <= 1) {
          setPomoRunning(false);
          const nextMode = pomoMode === 'focus' ? 'break' : 'focus';
          setPomoMode(nextMode);
          return nextMode === 'focus' ? 25 * 60 : 5 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [pomoRunning, pomoMode]);

  const zones = [
    { city: 'Bengaluru (IST)', tz: 'Asia/Kolkata' },
    { city: 'San Francisco (PST)', tz: 'America/Los_Angeles' },
    { city: 'New York (EST)', tz: 'America/New_York' },
    { city: 'London (GMT)', tz: 'Europe/London' },
    { city: 'Tokyo (JST)', tz: 'Asia/Tokyo' },
  ];

  const formatSw = (ms: number) => {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-5 select-none">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Clock size={18} className="text-amber-400" />
          <h2 className="text-sm font-bold">Clock &amp; Focus</h2>
        </div>
        <div className="flex bg-os-surface/70 border border-os-border rounded-lg p-0.5 text-xs">
          {([['pomodoro', 'Pomodoro'], ['stopwatch', 'Stopwatch'], ['world', 'World Clock']] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1 rounded-md transition-colors ${tab === id ? 'bg-amber-600 text-white font-semibold' : 'text-os-muted hover:text-os-text'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'pomodoro' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-5">
          <div className="flex gap-2">
            <button
              onClick={() => { setPomoRunning(false); setPomoMode('focus'); setPomoSec(25 * 60); }}
              className={`px-3 py-1 rounded-full text-xs font-semibold ${pomoMode === 'focus' ? 'bg-amber-600 text-white' : 'bg-white/5 text-os-muted'}`}
            >
              Focus (25m)
            </button>
            <button
              onClick={() => { setPomoRunning(false); setPomoMode('break'); setPomoSec(5 * 60); }}
              className={`px-3 py-1 rounded-full text-xs font-semibold ${pomoMode === 'break' ? 'bg-emerald-600 text-white' : 'bg-white/5 text-os-muted'}`}
            >
              Break (5m)
            </button>
          </div>
          <div className="text-6xl font-mono font-bold tracking-tight">
            {String(Math.floor(pomoSec / 60)).padStart(2, '0')}:{String(pomoSec % 60).padStart(2, '0')}
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setPomoRunning((r) => !r)}
              className="px-5 py-2 rounded-full bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {pomoRunning ? <Pause size={14} /> : <Play size={14} />}
              {pomoRunning ? 'Pause' : 'Start Session'}
            </button>
            <button
              onClick={() => { setPomoRunning(false); setPomoSec(pomoMode === 'focus' ? 25 * 60 : 5 * 60); }}
              className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>
      )}

      {tab === 'stopwatch' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-0">
          <div className="text-5xl font-mono font-bold">{formatSw(swMs)}</div>
          <div className="flex gap-2">
            <button onClick={() => setSwRunning((r) => !r)} className="px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5">
              {swRunning ? <Pause size={13} /> : <Play size={13} />} {swRunning ? 'Stop' : 'Start'}
            </button>
            <button onClick={() => setLaps((l) => [swMs, ...l])} disabled={!swRunning} className="px-4 py-2 rounded-full bg-white/10 disabled:opacity-30 text-xs flex items-center gap-1.5">
              <Flag size={13} /> Lap
            </button>
            <button onClick={() => { setSwRunning(false); setSwMs(0); setLaps([]); }} className="px-4 py-2 rounded-full bg-white/10 text-xs">
              Reset
            </button>
          </div>
          {laps.length > 0 && (
            <div className="w-full max-w-xs max-h-36 overflow-y-auto bg-os-surface/40 border border-os-border rounded-xl p-2 space-y-1 text-xs font-mono mac-scrollbar">
              {laps.map((l, idx) => (
                <div key={idx} className="flex justify-between px-2 py-1">
                  <span className="text-os-muted">Lap {laps.length - idx}</span>
                  <span>{formatSw(l)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'world' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto mac-scrollbar">
          {zones.map((z) => (
            <div key={z.tz} className="p-4 rounded-xl bg-os-surface/50 border border-os-border flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold">{z.city}</div>
                <div className="text-[11px] text-os-muted">{now.toLocaleDateString('en-US', { timeZone: z.tz, weekday: 'short', month: 'short', day: 'numeric' })}</div>
              </div>
              <div className="text-lg font-mono font-bold text-amber-400">
                {now.toLocaleTimeString('en-US', { timeZone: z.tz, hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 3. KANBAN TASK BOARD
interface TaskCard { id: string; title: string; col: 'todo' | 'doing' | 'done'; }
const KANBAN_KEY = 'pritam_os_kanban';
const INITIAL_TASKS: TaskCard[] = [
  { id: '1', title: 'Review ConnectAlumni Spring Boot API', col: 'todo' },
  { id: '2', title: 'Upgrade Pritam_OS with App Store', col: 'doing' },
  { id: '3', title: 'Ship ESP 6-Tier RBAC Platform', col: 'done' },
];

export function KanbanApp() {
  const [tasks, setTasks] = useState<TaskCard[]>(INITIAL_TASKS);
  const [input, setInput] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KANBAN_KEY);
      if (saved) setTasks(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  const persist = (next: TaskCard[]) => {
    setTasks(next);
    localStorage.setItem(KANBAN_KEY, JSON.stringify(next));
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    persist([{ id: String(Date.now()), title: input.trim(), col: 'todo' }, ...tasks]);
    setInput('');
  };

  const moveTask = (id: string, col: TaskCard['col']) => {
    persist(tasks.map((t) => (t.id === id ? { ...t, col } : t)));
  };

  const cols: { id: TaskCard['col']; label: string; color: string }[] = [
    { id: 'todo', label: 'To Do', color: 'border-sky-500/40' },
    { id: 'doing', label: 'In Progress', color: 'border-amber-500/40' },
    { id: 'done', label: 'Done', color: 'border-emerald-500/40' },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-4 gap-3 overflow-hidden select-none">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Kanban size={18} className="text-blue-400" />
          <h2 className="text-sm font-bold">Kanban Task Board</h2>
        </div>
        <form onSubmit={addTask} className="flex gap-1.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="New task..."
            className="bg-os-surface/70 border border-os-border rounded-lg px-3 py-1.5 text-xs outline-none focus:border-blue-500"
          />
          <button type="submit" className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1">
            <Plus size={13} /> Add
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 flex-1 min-h-0">
        {cols.map((col) => {
          const items = tasks.filter((t) => t.col === col.id);
          return (
            <div key={col.id} className={`bg-os-panel/70 border-t-2 ${col.color} border-x border-b border-os-border rounded-xl p-3 flex flex-col min-h-0`}>
              <div className="flex items-center justify-between text-xs font-bold mb-2.5">
                <span>{col.label}</span>
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px]">{items.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 mac-scrollbar">
                {items.map((item) => (
                  <div key={item.id} className="p-2.5 rounded-lg bg-os-surface/70 border border-os-border text-xs space-y-2">
                    <div className="font-medium leading-snug">{item.title}</div>
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex gap-1">
                        {col.id !== 'todo' && (
                          <button onClick={() => moveTask(item.id, 'todo')} className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15">To Do</button>
                        )}
                        {col.id !== 'doing' && (
                          <button onClick={() => moveTask(item.id, 'doing')} className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15">Doing</button>
                        )}
                        {col.id !== 'done' && (
                          <button onClick={() => moveTask(item.id, 'done')} className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30">Done</button>
                        )}
                      </div>
                      <button onClick={() => persist(tasks.filter((t) => t.id !== item.id))} className="text-os-muted hover:text-rose-400">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 4. MARKDOWN STUDIO
export function MarkdownStudioApp() {
  const [md, setMd] = useState(`# Pritam_OS Architecture Notes\n\n## Highlights\n- **Centralized App Registry** with localStorage persistence\n- **Monaco + Piston API** for Java, Python, C, and C++\n- **Hybrid Music Player** with local + online streams\n\n> Code strictly dictates the form.\n\n\`npm run build\` — Ready for production.`);

  useEffect(() => {
    const saved = localStorage.getItem('pritam_os_markdown_draft');
    if (saved) setMd(saved);
  }, []);

  const updateMd = (val: string) => {
    setMd(val);
    localStorage.setItem('pritam_os_markdown_draft', val);
  };

  const downloadMd = () => {
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'notes.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderLines = (src: string) =>
    src.split('\n').map((line, i) => {
      if (line.startsWith('### ')) return <h3 key={i} className="text-sm font-bold mt-3 mb-1">{line.slice(4)}</h3>;
      if (line.startsWith('## ')) return <h2 key={i} className="text-base font-bold mt-4 mb-1.5 text-sky-400">{line.slice(3)}</h2>;
      if (line.startsWith('# ')) return <h1 key={i} className="text-xl font-extrabold mb-2 pb-1 border-b border-os-border">{line.slice(2)}</h1>;
      if (line.startsWith('> ')) return <blockquote key={i} className="border-l-2 border-sky-400 pl-3 italic text-os-muted my-2">{line.slice(2)}</blockquote>;
      if (line.startsWith('- ')) return <li key={i} className="ml-4 list-disc text-xs leading-relaxed">{line.slice(2)}</li>;
      return <p key={i} className="text-xs leading-relaxed my-1">{line || '\u00A0'}</p>;
    });

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text overflow-hidden">
      <div className="h-10 px-4 border-b border-os-border flex items-center justify-between bg-os-panel shrink-0">
        <div className="flex items-center gap-2 text-xs font-bold">
          <SquarePen size={15} className="text-sky-400" /> Markdown Studio
        </div>
        <div className="flex items-center gap-3 text-[11px] text-os-muted">
          <span>{md.trim().split(/\s+/).filter(Boolean).length} words</span>
          <button onClick={downloadMd} className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1">
            <Download size={12} /> Export .md
          </button>
        </div>
      </div>
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 min-h-0">
        <textarea
          value={md}
          onChange={(e) => updateMd(e.target.value)}
          className="w-full h-full bg-os-panel/50 p-4 font-mono text-xs outline-none resize-none border-b md:border-b-0 md:border-r border-os-border mac-scrollbar"
        />
        <div className="w-full h-full p-5 overflow-y-auto mac-scrollbar">
          {renderLines(md)}
        </div>
      </div>
    </div>
  );
}

// 5. STICKIES BOARD
interface StickyItem { id: string; text: string; color: string; }
const STICKY_COLORS = [
  'bg-amber-300/90 text-zinc-900',
  'bg-sky-300/90 text-zinc-900',
  'bg-emerald-300/90 text-zinc-900',
  'bg-rose-300/90 text-zinc-900',
];

export function StickiesApp() {
  const [notes, setNotes] = useState<StickyItem[]>([
    { id: '1', text: 'Tip: Press Cmd/Ctrl + K for Spotlight or Ctrl + Up for Mission Control!', color: STICKY_COLORS[0] },
    { id: '2', text: 'Check out VS Code for Java, Python, C & C++ live execution.', color: STICKY_COLORS[1] },
  ]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('pritam_os_stickies');
      if (saved) setNotes(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  const save = (next: StickyItem[]) => {
    setNotes(next);
    localStorage.setItem('pritam_os_stickies', JSON.stringify(next));
  };

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-4 gap-3 overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold">
          <StickyNote size={16} className="text-yellow-400" /> Stickies Board
        </div>
        <button
          onClick={() => save([{ id: String(Date.now()), text: 'New note...', color: STICKY_COLORS[notes.length % STICKY_COLORS.length] }, ...notes])}
          className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-900 text-xs font-bold flex items-center gap-1"
        >
          <Plus size={13} /> New Note
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 flex-1 overflow-y-auto mac-scrollbar">
        {notes.map((n) => (
          <div key={n.id} className={`${n.color} rounded-xl p-3 flex flex-col shadow-lg min-h-[150px]`}>
            <div className="flex justify-end mb-1">
              <button onClick={() => save(notes.filter((x) => x.id !== n.id))} className="opacity-60 hover:opacity-100">
                <Trash2 size={13} />
              </button>
            </div>
            <textarea
              value={n.text}
              onChange={(e) => save(notes.map((x) => (x.id === n.id ? { ...x, text: e.target.value } : x)))}
              className="flex-1 bg-transparent resize-none outline-none text-xs font-medium leading-relaxed"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
