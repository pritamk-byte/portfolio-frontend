'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, Command, Image as ImageIcon, Moon, Layers, Camera, ShoppingBag, Calculator } from 'lucide-react';
import { useOS } from '@/context/OSContext';
import { APP_REGISTRY } from '@/lib/appRegistry';
import { PORTFOLIO_PROJECTS, VIRTUAL_FILES } from '@/lib/portfolioData';

export default function Spotlight() {
  const {
    installedApps,
    isAppInstalled,
    themeMode,
    setThemeMode,
    setMissionControlOpen,
    triggerScreenshot,
  } = useOS();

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
    const handleOpenSpotlight = () => setIsOpen((prev) => !prev);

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

  // Inline quick math evaluator for Spotlight (e.g. "12 * 8")
  const mathEval = useMemo(() => {
    const trimmed = query.trim();
    if (!/^[0-9+\-*/().\s%]+$/.test(trimmed) || !/[+\-*/%]/.test(trimmed)) return null;
    try {
      const val = new Function(`"use strict"; return (${trimmed});`)();
      if (typeof val === 'number' && Number.isFinite(val)) return String(val);
    } catch { /* ignore */ }
    return null;
  }, [query]);

  const searchItems = useMemo(() => {
    const appEntries = installedApps.map((a) => ({
      id: a.id,
      name: a.label,
      type: a.category,
      icon: a.icon,
    }));

    const uninstalledEntries = APP_REGISTRY.filter((a) => !a.isCore && !isAppInstalled(a.id)).map((a) => ({
      id: `install:${a.id}`,
      name: `Get ${a.label} (App Store)`,
      type: 'App Store',
      icon: ShoppingBag,
    }));

    const projectEntries = PORTFOLIO_PROJECTS.map((p) => ({
      id: `url:${p.url}`,
      name: `${p.name} — Live Project`,
      type: 'Portfolio',
      icon: Layers,
    }));

    const fileEntries = VIRTUAL_FILES.map((f) => ({
      id: 'vscode',
      name: `${f.name} (${f.lang})`,
      type: 'Workspace File',
      icon: APP_REGISTRY.find((a) => a.id === 'vscode')!.icon,
    }));

    const actionEntries = [
      { id: 'action:wallpaper', name: 'Switch Desktop Wallpaper', type: 'Quick Action', icon: ImageIcon },
      { id: 'action:theme', name: 'Toggle Dark / Light / Midnight Theme', type: 'Quick Action', icon: Moon },
      { id: 'action:mission', name: 'Open Mission Control', type: 'Quick Action', icon: Layers },
      { id: 'action:screenshot', name: 'Take Screen Snapshot', type: 'Quick Action', icon: Camera },
    ];

    return [...appEntries, ...actionEntries, ...projectEntries, ...fileEntries, ...uninstalledEntries];
  }, [installedApps, isAppInstalled]);

  const filteredResults = useMemo(() => {
    const q = query.toLowerCase();
    const list = searchItems.filter(
      (item) => item.name.toLowerCase().includes(q) || item.type.toLowerCase().includes(q)
    );
    if (mathEval !== null) {
      return [{ id: `math:${mathEval}`, name: `= ${mathEval}`, type: 'Calculator', icon: Calculator }, ...list];
    }
    return list;
  }, [searchItems, query, mathEval]);

  const launchApp = (itemId: string) => {
    if (itemId.startsWith('math:')) {
      navigator.clipboard?.writeText(itemId.slice(5)).catch(() => {});
    } else if (itemId.startsWith('url:')) {
      window.open(itemId.slice(4), '_blank');
    } else if (itemId.startsWith('install:')) {
      window.dispatchEvent(new CustomEvent('launch-app', { detail: 'appstore' }));
    } else if (itemId === 'action:wallpaper') {
      window.dispatchEvent(new Event('next-wallpaper'));
    } else if (itemId === 'action:theme') {
      const modes: ('Dark' | 'Light' | 'Midnight')[] = ['Dark', 'Light', 'Midnight'];
      const next = modes[(modes.indexOf(themeMode) + 1) % modes.length];
      setThemeMode(next);
    } else if (itemId === 'action:mission') {
      setMissionControlOpen(true);
    } else if (itemId === 'action:screenshot') {
      triggerScreenshot();
    } else {
      window.dispatchEvent(new CustomEvent('launch-app', { detail: itemId }));
    }
    setIsOpen(false);
  };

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
      launchApp(filteredResults[selectedIndex]?.id || filteredResults[0].id);
    }
  };

  if (!isOpen || !isUnlocked) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[18vh] px-4">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm transition-opacity" onClick={() => setIsOpen(false)} />

      <div className="relative w-full max-w-[650px] glass-panel border border-os-border rounded-2xl shadow-[0_30px_60px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col animate-[fadeIn_0.15s_ease-out]">
        <div className="flex items-center px-4 h-14 border-b border-os-border">
          <Search size={20} className="opacity-60 mr-3" strokeWidth={1.75} />
          <input
            ref={inputRef}
            type="text"
            placeholder="Spotlight Search — apps, projects, files, or math (e.g. 24*7)..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            className="flex-1 bg-transparent text-base sm:text-lg text-os-text placeholder:text-os-muted outline-none font-light"
          />
          <div className="flex items-center gap-1 text-[10px] opacity-60 font-mono bg-os-surface px-2 py-1 rounded">
            <Command size={10} /> <span>K</span>
          </div>
        </div>

        {filteredResults.length > 0 ? (
          <div className="max-h-[340px] overflow-y-auto py-2 mac-scrollbar">
            {filteredResults.slice(0, 18).map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={`${item.id}-${idx}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => launchApp(item.id)}
                  className={`flex items-center px-4 py-2 mx-2 rounded-lg cursor-default transition-colors ${
                    isSelected ? 'bg-[#0058d0] text-white' : 'text-os-text hover:bg-white/5'
                  }`}
                >
                  <Icon size={17} className={`mr-3 ${isSelected ? 'text-white' : 'opacity-75'}`} />
                  <span className="flex-1 text-sm truncate">{item.name}</span>
                  <span className={`text-xs ${isSelected ? 'text-white/80' : 'opacity-50'}`}>{item.type}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-4 py-8 text-center opacity-60 text-sm">
            No results found for &quot;{query}&quot;
          </div>
        )}
      </div>
    </div>
  );
}
