'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Search, Command, TerminalSquare, User, Globe, Users, FileText, Mail,
  GitBranch, Code2, Calculator, SquarePen, Activity, Settings, LayoutGrid,
  Rocket, Compass, Palette, Camera, CloudSun, Music, Gamepad2, Crosshair,
  FileCode, Trash2, Image as ImageIcon, Moon
} from 'lucide-react';

const searchData = [
  { id: 'launchpad', name: 'Launchpad', type: 'System', icon: Rocket },
  { id: 'finder', name: 'Finder', type: 'System', icon: LayoutGrid },
  { id: 'vscode', name: 'VS Code', type: 'Developer', icon: Code2 },
  { id: 'terminal', name: 'Terminal', type: 'Developer', icon: TerminalSquare },
  { id: 'notes', name: 'Notes', type: 'Productivity', icon: SquarePen },
  { id: 'calc', name: 'Calculator', type: 'Utility', icon: Calculator },
  { id: 'activity', name: 'Activity Monitor', type: 'System', icon: Activity },
  { id: 'settings', name: 'System Settings', type: 'Preferences', icon: Settings },
  { id: 'profile', name: 'System Profile', type: 'Portfolio', icon: User },
  { id: 'alumni', name: 'ConnectAlumni', type: 'Project', icon: Users },
  { id: 'esp', name: 'ESP Platform', type: 'Project', icon: Globe },
  { id: 'resume', name: 'Resume.pdf', type: 'Document', icon: FileText },
  { id: 'guide', name: 'commands.txt', type: 'Documentation', icon: FileCode },
  { id: 'contact', name: 'Mail Client', type: 'Communication', icon: Mail },
  { id: 'network', name: 'Network & Links', type: 'Portfolio', icon: Users },
  { id: 'browser', name: 'WebSphere Browser', type: 'Internet', icon: Compass },
  { id: 'paint', name: 'Studio (Paint)', type: 'Creative', icon: Palette },
  { id: 'player', name: 'VibeTunes', type: 'Media', icon: Music },
  { id: 'lens', name: 'Lens Camera', type: 'Media', icon: Camera },
  { id: 'weather', name: 'Forecast', type: 'Weather', icon: CloudSun },
  { id: 'snake', name: 'Data Worm', type: 'Game', icon: Gamepad2 },
  { id: 'minesweeper', name: 'Cyber Sweeper', type: 'Game', icon: Crosshair },
  { id: 'trash', name: 'Recycle Bin', type: 'System', icon: Trash2 },
  { id: 'github', name: 'GitHub Profile', type: 'Web Link', icon: GitBranch },
  { id: 'action:wallpaper', name: 'Switch Wallpaper', type: 'Quick Action', icon: ImageIcon },
  { id: 'action:theme', name: 'Toggle Dark / Light / Midnight Theme', type: 'Quick Action', icon: Moon },
];

export default function Spotlight() {
  const [isOpen, setIsOpen] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const checkUnlock = () => {
      const lastActive = localStorage.getItem('pritam_os_last_active');
      setIsUnlocked(Boolean(lastActive && Date.now() - parseInt(lastActive) < 60 * 60 * 1000));
    };
    checkUnlock();

    const handleUnlock = () => setIsUnlocked(true);
    const handleLock = () => {
      setIsUnlocked(false);
      setIsOpen(false);
    };
    const handleOpenSpotlight = () => {
      setIsOpen((prev) => !prev);
    };

    window.addEventListener('system-unlock', handleUnlock);
    window.addEventListener('system-lock-triggered', handleLock);
    window.addEventListener('open-spotlight', handleOpenSpotlight);
    return () => {
      window.removeEventListener('system-unlock', handleUnlock);
      window.removeEventListener('system-lock-triggered', handleLock);
      window.removeEventListener('open-spotlight', handleOpenSpotlight);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isUnlocked) setIsOpen((prev) => !prev);
      }
      if (e.key === 'Escape' && isOpen) {
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isUnlocked]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const filteredResults = searchData.filter(
    (item) =>
      item.name.toLowerCase().includes(query.toLowerCase()) ||
      item.type.toLowerCase().includes(query.toLowerCase())
  );

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredResults.length - 1 ? prev + 1 : prev));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    }
    if (e.key === 'Enter' && filteredResults.length > 0) {
      e.preventDefault();
      launchApp(filteredResults[selectedIndex].id);
    }
  };

  const launchApp = (appId: string) => {
    if (appId === 'github') {
      window.open('https://github.com/pritamk-byte', '_blank');
    } else if (appId === 'action:wallpaper') {
      window.dispatchEvent(new Event('next-wallpaper'));
    } else if (appId === 'action:theme') {
      const modes: ('Dark' | 'Light' | 'Midnight')[] = ['Dark', 'Light', 'Midnight'];
      const curr = (localStorage.getItem('pritam_os_theme') as 'Dark' | 'Light' | 'Midnight') || 'Dark';
      const next = modes[(modes.indexOf(curr) + 1) % modes.length];
      localStorage.setItem('pritam_os_theme', next);
      document.documentElement.setAttribute('data-theme', next.toLowerCase());
      window.dispatchEvent(new CustomEvent('theme-change', { detail: next }));
    } else {
      window.dispatchEvent(new CustomEvent('launch-app', { detail: appId }));
    }
    setIsOpen(false);
  };

  if (!isOpen || !isUnlocked) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[18vh] px-4">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-sm transition-opacity"
        onClick={() => setIsOpen(false)}
      ></div>

      <div className="relative w-full max-w-[650px] bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-2xl shadow-[0_30px_60px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col animate-[fadeIn_0.15s_ease-out]">
        <div className="flex items-center px-4 h-14 border-b border-os-border">
          <Search size={20} className="opacity-60 mr-3" strokeWidth={1.75} />
          <input
            ref={inputRef}
            type="text"
            placeholder="Spotlight Search — apps, projects, actions..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            className="flex-1 bg-transparent text-lg text-os-text placeholder:text-os-muted outline-none font-light"
          />
          <div className="flex items-center gap-1 text-[10px] opacity-60 font-mono bg-os-surface px-2 py-1 rounded">
            <Command size={10} /> <span>K</span>
          </div>
        </div>

        {filteredResults.length > 0 ? (
          <div className="max-h-[340px] overflow-y-auto py-2 mac-scrollbar">
            {filteredResults.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => launchApp(item.id)}
                  className={`flex items-center px-4 py-2 mx-2 rounded-lg cursor-default transition-colors ${
                    isSelected ? 'bg-[#0058d0] text-white' : 'text-os-text hover:bg-white/5'
                  }`}
                >
                  <Icon size={17} className={`mr-3 ${isSelected ? 'text-white' : 'opacity-70'}`} />
                  <span className="flex-1 text-sm">{item.name}</span>
                  <span className={`text-xs ${isSelected ? 'text-white/80' : 'opacity-50'}`}>
                    {item.type}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-4 py-8 text-center opacity-60 text-sm">
            No results found for "{query}"
          </div>
        )}
      </div>
    </div>
  );
}
