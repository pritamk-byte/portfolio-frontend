'use client';
import { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useOS } from '@/context/OSContext';

export default function Launchpad({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { installedApps } = useOS();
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

  const launchable = installedApps.filter((a) => !a.isOverlay);
  const filtered = launchable.filter(
    (app) =>
      app.label.toLowerCase().includes(query.toLowerCase()) ||
      app.category.toLowerCase().includes(query.toLowerCase())
  );

  const launch = (id: string) => {
    window.dispatchEvent(new CustomEvent('launch-app', { detail: id }));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[9995] bg-black/65 backdrop-blur-3xl flex flex-col items-center pt-14 pb-24 px-6 select-none animate-[fadeIn_0.18s_ease-out]"
      onClick={onClose}
    >
      <div className="w-full max-w-sm mb-10 relative" onClick={(e) => e.stopPropagation()}>
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/60" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Installed Applications"
          className="w-full bg-white/10 border border-white/20 rounded-xl py-2 pl-10 pr-9 text-sm text-white placeholder:text-white/50 outline-none focus:bg-white/15 focus:border-white/40 transition-all"
        />
        {query ? (
          <button onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white">
            <X size={14} />
          </button>
        ) : (
          <button onClick={onClose} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-[10px] font-mono">
            ESC
          </button>
        )}
      </div>

      <div className="w-full max-w-4xl flex-1 overflow-y-auto mac-scrollbar px-2" onClick={(e) => e.stopPropagation()}>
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
                    className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${app.bgGradient} flex items-center justify-center shadow-[0_10px_25px_rgba(0,0,0,0.45)] border border-white/20 group-hover:scale-110 group-active:scale-95 transition-transform duration-200`}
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
            No applications matching &quot;{query}&quot;
          </div>
        )}
      </div>
    </div>
  );
}
