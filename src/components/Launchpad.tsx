'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Search, X, LayoutGrid, User, Code2, Calculator, TerminalSquare,
  SquarePen, Activity, Settings, Mail, Compass, Palette, Camera,
  CloudSun, Music, Gamepad2, Crosshair, Globe, Users, FileText,
  FileCode, Trash2, GitBranch
} from 'lucide-react';

export const LAUNCHPAD_APPS = [
  { id: 'finder', label: 'Finder', category: 'System', icon: LayoutGrid, bg: 'from-blue-500 to-cyan-500' },
  { id: 'vscode', label: 'VS Code', category: 'Developer', icon: Code2, bg: 'from-sky-500 to-blue-700' },
  { id: 'terminal', label: 'Terminal', category: 'Developer', icon: TerminalSquare, bg: 'from-zinc-800 to-emerald-900' },
  { id: 'notes', label: 'Notes', category: 'Productivity', icon: SquarePen, bg: 'from-amber-400 to-orange-500' },
  { id: 'calc', label: 'Calculator', category: 'Utilities', icon: Calculator, bg: 'from-orange-500 to-amber-600' },
  { id: 'activity', label: 'Activity Monitor', category: 'System', icon: Activity, bg: 'from-emerald-500 to-teal-700' },
  { id: 'settings', label: 'System Settings', category: 'System', icon: Settings, bg: 'from-zinc-500 to-zinc-700' },
  { id: 'profile', label: 'System Profile', category: 'Portfolio', icon: User, bg: 'from-indigo-500 to-blue-600' },
  { id: 'contact', label: 'Mail.app', category: 'Communication', icon: Mail, bg: 'from-purple-500 to-indigo-600' },
  { id: 'browser', label: 'WebSphere', category: 'Internet', icon: Compass, bg: 'from-blue-500 to-indigo-600' },
  { id: 'esp', label: 'ESP Core', category: 'Projects', icon: Globe, bg: 'from-cyan-500 to-blue-600' },
  { id: 'alumni', label: 'ConnectAlumni', category: 'Projects', icon: Users, bg: 'from-orange-500 to-rose-600' },
  { id: 'resume', label: 'Resume.pdf', category: 'Portfolio', icon: FileText, bg: 'from-yellow-500 to-amber-600' },
  { id: 'guide', label: 'commands.txt', category: 'Developer', icon: FileCode, bg: 'from-slate-600 to-slate-800' },
  { id: 'paint', label: 'Studio', category: 'Creative', icon: Palette, bg: 'from-pink-500 to-rose-600' },
  { id: 'player', label: 'VibeTunes', category: 'Media', icon: Music, bg: 'from-rose-500 to-pink-600' },
  { id: 'lens', label: 'Lens', category: 'Media', icon: Camera, bg: 'from-zinc-700 to-zinc-900' },
  { id: 'weather', label: 'Forecast', category: 'Utilities', icon: CloudSun, bg: 'from-sky-400 to-blue-600' },
  { id: 'network', label: 'Network', category: 'Portfolio', icon: Users, bg: 'from-indigo-500 to-violet-600' },
  { id: 'snake', label: 'Data Worm', category: 'Games', icon: Gamepad2, bg: 'from-emerald-500 to-green-700' },
  { id: 'minesweeper', label: 'Cyber Sweeper', category: 'Games', icon: Crosshair, bg: 'from-red-500 to-rose-700' },
  { id: 'github', label: 'GitHub', category: 'External', icon: GitBranch, bg: 'from-zinc-700 to-black' },
  { id: 'trash', label: 'Recycle Bin', category: 'System', icon: Trash2, bg: 'from-zinc-600 to-zinc-800' },
];

export default function Launchpad({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = LAUNCHPAD_APPS.filter(
    (app) =>
      app.label.toLowerCase().includes(query.toLowerCase()) ||
      app.category.toLowerCase().includes(query.toLowerCase())
  );

  const launch = (id: string) => {
    if (id === 'github') {
      window.open('https://github.com/pritamk-byte', '_blank');
    } else {
      window.dispatchEvent(new CustomEvent('launch-app', { detail: id }));
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[9995] bg-black/65 backdrop-blur-3xl flex flex-col items-center pt-14 pb-24 px-6 select-none animate-[fadeIn_0.18s_ease-out]"
      onClick={onClose}
    >
      {/* Search Bar */}
      <div
        className="w-full max-w-sm mb-10 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/60" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Applications"
          className="w-full bg-white/10 border border-white/20 rounded-xl py-2 pl-10 pr-9 text-sm text-white placeholder:text-white/50 outline-none focus:bg-white/15 focus:border-white/40 transition-all"
        />
        {query ? (
          <button
            onClick={() => setQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
          >
            <X size={14} />
          </button>
        ) : (
          <button
            onClick={onClose}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-[10px] font-mono"
          >
            ESC
          </button>
        )}
      </div>

      {/* App Grid */}
      <div
        className="w-full max-w-4xl flex-1 overflow-y-auto mac-scrollbar px-2"
        onClick={(e) => e.stopPropagation()}
      >
        {filtered.length > 0 ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-4 gap-y-7 justify-items-center">
            {filtered.map((app) => {
              const Icon = app.icon;
              return (
                <button
                  key={app.id}
                  onClick={() => launch(app.id)}
                  className="group flex flex-col items-center gap-2.5 w-24 focus:outline-none interactive"
                >
                  <div
                    className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${app.bg} flex items-center justify-center shadow-[0_10px_25px_rgba(0,0,0,0.45)] border border-white/20 group-hover:scale-110 group-active:scale-95 transition-transform duration-200`}
                  >
                    <Icon size={30} className="text-white drop-shadow" strokeWidth={1.75} />
                  </div>
                  <span className="text-xs font-medium text-white/90 group-hover:text-white text-center leading-tight truncate w-full">
                    {app.label}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="h-48 flex items-center justify-center text-white/50 text-sm">
            No applications matching "{query}"
          </div>
        )}
      </div>
    </div>
  );
}
