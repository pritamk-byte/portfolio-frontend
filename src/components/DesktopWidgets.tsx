'use client';
import { useState, useEffect } from 'react';
import { Clock, StickyNote, Cpu, Music2, X, Play, Pause, SkipForward } from 'lucide-react';
import { useOS } from '@/context/OSContext';
import { useMusic } from '@/context/MusicContext';

export type DesktopWidgetId = 'clock' | 'notes' | 'telemetry' | 'music';

export const WIDGET_CATALOG: { id: DesktopWidgetId; label: string; description: string }[] = [
  { id: 'clock', label: 'Clock & Date', description: 'Minimal macOS digital clock widget' },
  { id: 'notes', label: 'Quick Note', description: 'Desktop scratchpad note synced locally' },
  { id: 'telemetry', label: 'System Status', description: 'Live open windows & connectivity' },
  { id: 'music', label: 'Mini Player', description: 'Quick play/pause & skip VibeTunes widget' },
];

export const WIDGETS_STORAGE_KEY = 'pritam_os_desktop_widgets';
export const WIDGET_NOTE_STORAGE_KEY = 'pritam_os_widget_quicknote';

export function getSavedWidgets(): DesktopWidgetId[] {
  if (typeof window === 'undefined') return ['clock'];
  try {
    const raw = localStorage.getItem(WIDGETS_STORAGE_KEY);
    if (!raw) return ['clock'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : ['clock'];
  } catch {
    return ['clock'];
  }
}

export function setSavedWidgets(widgets: DesktopWidgetId[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(WIDGETS_STORAGE_KEY, JSON.stringify(widgets));
  window.dispatchEvent(new Event('desktop-widgets-updated'));
}

export default function DesktopWidgets({ visible }: { visible: boolean }) {
  const { openApps, installedApps } = useOS();
  const { currentTrack, isPlaying, togglePlay, nextTrack } = useMusic();
  const [widgets, setWidgets] = useState<DesktopWidgetId[]>(['clock']);
  const [now, setNow] = useState<Date | null>(null);
  const [noteText, setNoteText] = useState('Remember: Try Multiplayer Game Hub or Typing Studio!');

  useEffect(() => {
    setWidgets(getSavedWidgets());
    const savedNote = localStorage.getItem(WIDGET_NOTE_STORAGE_KEY);
    if (savedNote !== null) setNoteText(savedNote);
    setNow(new Date());

    const sync = () => setWidgets(getSavedWidgets());
    window.addEventListener('desktop-widgets-updated', sync);
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.removeEventListener('desktop-widgets-updated', sync);
      clearInterval(t);
    };
  }, []);

  if (!visible || widgets.length === 0) return null;

  const removeWidget = (id: DesktopWidgetId) => {
    const next = widgets.filter((w) => w !== id);
    setWidgets(next);
    setSavedWidgets(next);
  };

  return (
    <div
      className="fixed top-12 left-4 z-[8] hidden sm:flex flex-col gap-3 w-56 pointer-events-none select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {widgets.includes('clock') && (
        <div className="group pointer-events-auto relative rounded-2xl bg-black/45 backdrop-blur-xl border border-white/15 p-3.5 text-white shadow-xl">
          <button
            type="button"
            onClick={() => removeWidget('clock')}
            className="absolute top-2 right-2 p-1 rounded-full bg-white/10 opacity-0 group-hover:opacity-100 hover:bg-red-500/80 transition-opacity"
            title="Remove Clock Widget"
          >
            <X size={10} />
          </button>
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
            <Clock size={11} className="text-sky-400" /> Local Time
          </div>
          <div className="text-2xl font-bold tracking-tight font-mono">
            {now ? now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
          </div>
          <div className="text-[11px] text-zinc-300 mt-0.5">
            {now ? now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }) : ''}
          </div>
        </div>
      )}

      {widgets.includes('notes') && (
        <div className="group pointer-events-auto relative rounded-2xl bg-amber-300/90 text-zinc-900 border border-amber-200/60 p-3 shadow-xl">
          <button
            type="button"
            onClick={() => removeWidget('notes')}
            className="absolute top-2 right-2 p-1 rounded-full bg-black/10 opacity-0 group-hover:opacity-100 hover:bg-red-500 hover:text-white transition-opacity"
            title="Remove Note Widget"
          >
            <X size={10} />
          </button>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-700 mb-1.5">
            <StickyNote size={11} /> Sticky Note
          </div>
          <textarea
            value={noteText}
            onChange={(e) => {
              setNoteText(e.target.value);
              localStorage.setItem(WIDGET_NOTE_STORAGE_KEY, e.target.value);
            }}
            rows={3}
            className="w-full bg-transparent text-xs font-medium resize-none outline-none leading-snug"
            placeholder="Jot down a note..."
          />
        </div>
      )}

      {widgets.includes('telemetry') && (
        <div className="group pointer-events-auto relative rounded-2xl bg-black/45 backdrop-blur-xl border border-white/15 p-3.5 text-white shadow-xl">
          <button
            type="button"
            onClick={() => removeWidget('telemetry')}
            className="absolute top-2 right-2 p-1 rounded-full bg-white/10 opacity-0 group-hover:opacity-100 hover:bg-red-500/80 transition-opacity"
            title="Remove System Widget"
          >
            <X size={10} />
          </button>
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-400 mb-2">
            <Cpu size={11} className="text-emerald-400" /> Pritam_OS Status
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-white/5 rounded-lg p-2">
              <div className="text-[10px] text-zinc-400">Open Apps</div>
              <div className="font-bold text-emerald-400">{openApps.length}</div>
            </div>
            <div className="bg-white/5 rounded-lg p-2">
              <div className="text-[10px] text-zinc-400">Installed</div>
              <div className="font-bold text-sky-400">{installedApps.length}</div>
            </div>
          </div>
        </div>
      )}

      {widgets.includes('music') && (
        <div className="group pointer-events-auto relative rounded-2xl bg-black/45 backdrop-blur-xl border border-white/15 p-3 text-white shadow-xl">
          <button
            type="button"
            onClick={() => removeWidget('music')}
            className="absolute top-2 right-2 p-1 rounded-full bg-white/10 opacity-0 group-hover:opacity-100 hover:bg-red-500/80 transition-opacity"
            title="Remove Music Widget"
          >
            <X size={10} />
          </button>
          <div className="flex items-center gap-2.5 pr-4">
            <img src={currentTrack.cover} alt={currentTrack.title} className="w-9 h-9 rounded-lg object-cover shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold truncate flex items-center gap-1">
                <Music2 size={10} className="text-rose-400 shrink-0" /> {currentTrack.title}
              </div>
              <div className="text-[10px] text-zinc-400 truncate">{currentTrack.artist}</div>
            </div>
          </div>
          <div className="flex items-center justify-end gap-1.5 mt-2">
            <button
              type="button"
              onClick={togglePlay}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-semibold flex items-center gap-1"
            >
              {isPlaying ? <Pause size={10} /> : <Play size={10} />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={nextTrack}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              title="Next Track"
            >
              <SkipForward size={11} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
