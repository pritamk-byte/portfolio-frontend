'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Terminal as TerminalIcon, FileText, Mail, GitBranch, X, Minus, Maximize2,
  Globe, Users, User, LayoutGrid, Gamepad2, Crosshair, FileCode, Palette,
  SquarePen, Monitor, Code2, Calculator as CalcIcon, Check, Music, Camera,
  CloudSun, Activity, Compass, Folder, Trash2, Settings, Rocket, Bell
} from 'lucide-react';

import NetworkApp from './NetworkApp';
import NotesApp from './NotesApp';
import TerminalGuide from './TerminalGuide';
import PaintApp from './PaintApp';
import Game from './Game';
import CyberSweeper from './CyberSweeper';
import Finder from './Finder';
import InteractiveTerminal from './Terminal';
import Contact from './Contact';
import SystemProfile from './SystemProfile';
import CodeViewer from './CodeViewer';
import Calculator from './Calculator';
import VibePlayer from './VibePlayer';
import LensApp from './LensApp';
import WeatherApp from './WeatherApp';
import ActivityMonitor from './ActivityMonitor';
import BrowserApp from './BrowserApp';
import CustomFolder from './CustomFolder';
import RecycleBinApp from './RecycleBinApp';
import SystemSettings from './SystemSettings';
import Launchpad from './Launchpad';

interface OsNotification {
  id: number;
  title: string;
  message: string;
  variant: 'info' | 'success' | 'warning';
}

const DEFAULT_PINNED_APPS = [
  'launchpad', 'finder', 'vscode', 'terminal', 'notes', 'calc', 'activity', 'settings', 'contact', 'github'
];

// --- ZERO-DEPENDENCY SYNTHETIC AUDIO ENGINE ---
const playSystemSound = (type: 'pop' | 'click') => {
  if (typeof window === 'undefined') return;
  if (localStorage.getItem('pritam_os_sounds') === 'false') return;

  const savedVol = localStorage.getItem('pritam_os_volume');
  const masterVolume = savedVol !== null ? parseInt(savedVol) / 100 : 0.25;
  if (masterVolume === 0) return;

  try {
    const AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.2 * masterVolume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'click') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.05);
      gain.gain.setValueAtTime(0.08 * masterVolume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    }
  } catch {
    // Web Audio not supported
  }
};

// --- SYSTEM APP REGISTRY ---
const SYSTEM_APPS = [
  { id: 'launchpad', label: 'Launchpad', icon: Rocket, color: 'text-sky-400', title: 'Launchpad' },
  { id: 'finder', label: 'Finder', icon: LayoutGrid, color: 'text-blue-400', title: 'Finder' },
  { id: 'profile', label: 'System Profile', icon: User, color: 'text-zinc-200', title: 'System Profile' },
  { id: 'settings', label: 'System Settings', icon: Settings, color: 'text-zinc-300', title: 'System Settings' },
  { id: 'vscode', label: 'VS Code', icon: Code2, color: 'text-blue-500', title: 'VS Code - Portfolio Workspace' },
  { id: 'calc', label: 'Calculator', icon: CalcIcon, color: 'text-orange-400', title: 'Calculator' },
  { id: 'terminal', label: 'Terminal', icon: TerminalIcon, color: 'text-emerald-400', title: 'Terminal' },
  { id: 'esp', label: 'ESP Platform', icon: Globe, color: 'text-blue-400', title: 'Preview - ESP Core' },
  { id: 'alumni', label: 'ConnectAlumni', icon: Users, color: 'text-orange-400', title: 'Preview - ConnectAlumni' },
  { id: 'resume', label: 'Resume.pdf', icon: FileText, color: 'text-yellow-400', title: 'Document Viewer' },
  { id: 'contact', label: 'Mail.app', icon: Mail, color: 'text-purple-400', title: 'pritam@os:~/mail_client' },
  { id: 'github', label: 'GitHub', icon: GitBranch, color: 'text-zinc-200', title: 'GitHub' },
  { id: 'snake', label: 'Data Worm', icon: Gamepad2, color: 'text-emerald-400', title: 'Data_Worm.exe' },
  { id: 'minesweeper', label: 'Cyber Sweeper', icon: Crosshair, color: 'text-red-400', title: 'Cyber_Sweeper.exe' },
  { id: 'paint', label: 'Studio', icon: Palette, color: 'text-pink-400', title: 'Studio' },
  { id: 'notes', label: 'Notes', icon: SquarePen, color: 'text-amber-400', title: 'Notes' },
  { id: 'network', label: 'Network', icon: Users, color: 'text-indigo-400', title: 'Network & Contacts' },
  { id: 'guide', label: 'commands.txt', icon: FileCode, color: 'text-zinc-300', title: 'commands.txt - Text Editor' },
  { id: 'player', label: 'VibeTunes', icon: Music, color: 'text-rose-500', title: 'VibeTunes' },
  { id: 'lens', label: 'Lens', icon: Camera, color: 'text-zinc-200', title: 'Lens' },
  { id: 'weather', label: 'Forecast', icon: CloudSun, color: 'text-blue-400', title: 'Forecast' },
  { id: 'activity', label: 'Activity Monitor', icon: Activity, color: 'text-emerald-400', title: 'Activity Monitor' },
  { id: 'browser', label: 'WebSphere', icon: Compass, color: 'text-blue-400', title: 'WebSphere Browser' },
  { id: 'trash', label: 'Recycle Bin', icon: Trash2, color: 'text-zinc-400', title: 'Recycle Bin' }
];

const APP_SIZE_PRESETS: Record<string, { w: number; h: number; minW?: number; minH?: number }> = {
  calc: { w: 340, h: 520, minW: 290, minH: 430 },
  settings: { w: 800, h: 560, minW: 520, minH: 400 },
  terminal: { w: 820, h: 520, minW: 440, minH: 320 },
  vscode: { w: 960, h: 640, minW: 520, minH: 380 },
  notes: { w: 840, h: 560, minW: 480, minH: 360 },
  snake: { w: 540, h: 620, minW: 420, minH: 520 },
  minesweeper: { w: 500, h: 600, minW: 400, minH: 500 },
};

const clampWindowPosition = (x: number, y: number, w: number, h: number) => {
  if (typeof window === 'undefined') return { x, y };
  const minVisibleX = 120;
  const maxX = Math.max(0, window.innerWidth - minVisibleX);
  const minX = -Math.max(0, w - minVisibleX);
  const maxY = Math.max(28, window.innerHeight - 64);
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(28, Math.min(maxY, Math.min(window.innerHeight - Math.min(80, h), y))),
  };
};

// --- 1. THE REUSABLE OS WINDOW COMPONENT ---
function DesktopWindow({
  id, title, icon: Icon, isActive, isMinimized, isMobile, zIndex,
  windowCommand, onFocus, onMinimize, onClose, children
}: {
  id: string;
  title: string;
  icon: React.ComponentType<{ size?: number }>;
  isActive: boolean;
  isMinimized: boolean;
  isMobile: boolean;
  zIndex: number;
  windowCommand: { targetId: string; type: string; seq: number } | null;
  onFocus: () => void;
  onMinimize: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const windowRef = useRef<HTMLDivElement>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ width: 900, height: 600 });

  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [snapPreview, setSnapPreview] = useState<'left' | 'right' | 'top' | null>(null);

  const preset = APP_SIZE_PRESETS[id] || { w: 920, h: 620, minW: 400, minH: 300 };

  useEffect(() => {
    const w = Math.min(preset.w, window.innerWidth * 0.92);
    const h = Math.min(preset.h, window.innerHeight * 0.78);
    const rawX = (window.innerWidth - w) / 2 + (Math.floor(Math.random() * 44) - 22);
    const rawY = Math.max(36, (window.innerHeight - h) / 2 - 12 + (Math.floor(Math.random() * 36) - 18));
    setSize({ width: w, height: h });
    setPos(clampWindowPosition(rawX, rawY, w, h));
    setIsReady(true);
    playSystemSound('pop');
  }, [preset.h, preset.w]);

  // Keep window inside viewport bounds on resize
  useEffect(() => {
    const handleViewportResize = () => {
      setSize((prevSize) => {
        const clampedW = Math.min(prevSize.width, window.innerWidth - 16);
        const clampedH = Math.min(prevSize.height, window.innerHeight - 60);
        setPos((prevPos) => clampWindowPosition(prevPos.x, prevPos.y, clampedW, clampedH));
        return { width: clampedW, height: clampedH };
      });
    };
    window.addEventListener('resize', handleViewportResize);
    return () => window.removeEventListener('resize', handleViewportResize);
  }, []);

  // Respond to Top Menu Window actions (Zoom, Tile Left, Tile Right)
  useEffect(() => {
    if (!windowCommand || windowCommand.targetId !== id) return;
    if (windowCommand.type === 'zoom-active') {
      setIsMaximized((prev) => !prev);
    } else if (windowCommand.type === 'tile-left') {
      setIsMaximized(false);
      setPos({ x: 0, y: 28 });
      setSize({ width: window.innerWidth / 2, height: window.innerHeight - 28 });
    } else if (windowCommand.type === 'tile-right') {
      setIsMaximized(false);
      setPos({ x: window.innerWidth / 2, y: 28 });
      setSize({ width: window.innerWidth / 2, height: window.innerHeight - 28 });
    }
  }, [windowCommand, id]);

  const handleDragDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onFocus();
    playSystemSound('click');
    if (isMaximized || isMobile) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const rawX = e.clientX - dragStart.current.x;
    const rawY = e.clientY - dragStart.current.y;
    setPos(clampWindowPosition(rawX, rawY, size.width, size.height));

    if (e.clientX < 30) setSnapPreview('left');
    else if (e.clientX > window.innerWidth - 30) setSnapPreview('right');
    else if (e.clientY < 40) setSnapPreview('top');
    else setSnapPreview(null);
  };

  const handleDragUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }

    if (snapPreview) {
      playSystemSound('pop');
      if (snapPreview === 'left') {
        setPos({ x: 0, y: 28 });
        setSize({ width: window.innerWidth / 2, height: window.innerHeight - 28 });
        setIsMaximized(false);
      } else if (snapPreview === 'right') {
        setPos({ x: window.innerWidth / 2, y: 28 });
        setSize({ width: window.innerWidth / 2, height: window.innerHeight - 28 });
        setIsMaximized(false);
      } else if (snapPreview === 'top') {
        setIsMaximized(true);
      }
      setSnapPreview(null);
    }
  };

  const handleResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizing) return;
    const minW = preset.minW || 400;
    const minH = preset.minH || 300;
    let newW = e.clientX - pos.x;
    let newH = e.clientY - pos.y;
    newW = Math.max(minW, Math.min(window.innerWidth - pos.x - 8, newW));
    newH = Math.max(minH, Math.min(window.innerHeight - pos.y - 16, newH));
    setSize({ width: newW, height: newH });
  };

  const handleResizeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizing) return;
    setIsResizing(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  if (!isReady) return null;

  return (
    <>
      {snapPreview && !isMinimized && (
        <div
          className="fixed z-[98] bg-white/10 border-2 border-white/25 backdrop-blur-sm transition-all duration-200 rounded-xl pointer-events-none"
          style={{
            top: '28px',
            bottom: snapPreview === 'top' ? '80px' : '0px',
            left: snapPreview === 'right' ? '50%' : '0px',
            right: snapPreview === 'left' ? '50%' : '0px',
          }}
        />
      )}

      <div
        ref={windowRef}
        onPointerDownCapture={onFocus}
        className={`fixed flex flex-col overflow-hidden bg-os-window border border-os-border shadow-2xl rounded-xl ${
          isMinimized
            ? 'opacity-0 scale-50 translate-y-[20vh] pointer-events-none'
            : isActive
              ? 'shadow-[0_12px_48px_rgba(0,0,0,0.55)] opacity-100 scale-100 translate-y-0 ring-1 ring-white/10'
              : 'opacity-0 pointer-events-none md:pointer-events-auto md:opacity-95 md:hover:opacity-100 scale-100 translate-y-0'
        } ${isDragging || isResizing ? 'transition-none' : 'transition-[opacity,transform] duration-250 ease-out'}`}
        style={
          isMobile
            ? { left: '8px', top: '70px', right: '8px', bottom: '90px', width: 'auto', height: 'auto', zIndex: isActive ? 96 : zIndex }
            : isMaximized
              ? { left: '0px', top: '28px', right: '0px', bottom: '0px', width: 'auto', height: 'auto', borderRadius: '0px', transform: 'none', zIndex }
              : {
                  left: 0,
                  top: 0,
                  transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
                  width: `${size.width}px`,
                  height: `${size.height}px`,
                  willChange: 'transform',
                  zIndex,
                }
        }
      >
        {!isMobile && (
          <div
            onPointerDown={handleDragDown}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragUp}
            onPointerCancel={handleDragUp}
            onDoubleClick={() => setIsMaximized(!isMaximized)}
            className="h-11 bg-os-panel border-b border-os-border flex items-center justify-between px-4 select-none touch-none shrink-0 cursor-grab active:cursor-grabbing"
          >
            <div className="flex gap-2 w-20" onPointerDown={(e) => e.stopPropagation()}>
              <button
                onClick={(e) => { e.stopPropagation(); playSystemSound('click'); onClose(); }}
                aria-label="Close window"
                className="w-3.5 h-3.5 rounded-full bg-[#ff5f57] hover:brightness-110 flex items-center justify-center group interactive"
              >
                <X size={9} className="text-red-950 opacity-0 group-hover:opacity-100" strokeWidth={3} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); playSystemSound('click'); onMinimize(); }}
                aria-label="Minimize window"
                className="w-3.5 h-3.5 rounded-full bg-[#febc2e] hover:brightness-110 flex items-center justify-center group interactive"
              >
                <Minus size={9} className="text-yellow-950 opacity-0 group-hover:opacity-100" strokeWidth={3} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); playSystemSound('click'); setIsMaximized(!isMaximized); }}
                aria-label="Maximize window"
                className="w-3.5 h-3.5 rounded-full bg-[#28c840] hover:brightness-110 flex items-center justify-center group interactive"
              >
                <Maximize2 size={8} className="text-emerald-950 opacity-0 group-hover:opacity-100" strokeWidth={3} />
              </button>
            </div>
            <div className={`text-xs flex items-center gap-2 truncate px-4 ${isActive ? 'text-os-text font-medium' : 'text-os-muted'}`}>
              <Icon size={14} /> <span className="truncate">{title}</span>
            </div>
            <div className="w-20"></div>
          </div>
        )}

        <div className="flex-1 w-full h-full relative bg-os-window overflow-hidden flex flex-col">
          {(isDragging || isResizing) && <div className="absolute inset-0 z-[100] cursor-grabbing"></div>}
          {children}
        </div>

        {!isMaximized && !isMobile && (
          <div
            onPointerDown={(e) => { e.stopPropagation(); onFocus(); setIsResizing(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
            onPointerMove={handleResizeMove}
            onPointerUp={handleResizeEnd}
            onPointerCancel={handleResizeEnd}
            className="absolute bottom-0 right-0 w-6 h-6 cursor-se-resize z-50 flex items-end justify-end p-1 touch-none"
          >
            <div className="w-3 h-3 bg-[radial-gradient(circle,rgba(150,150,150,0.4)_1px,transparent_1px)] bg-[length:4px_4px]"></div>
          </div>
        )}
      </div>
    </>
  );
}

function DockItem({ item, isOpen, isActive, mouseX, baseDockSize, magnificationEnabled, onClick, onContextMenu }: any) {
  const ref = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState(baseDockSize);

  useEffect(() => {
    const isMobileScreen = window.innerWidth < 768;
    const baseSize = isMobileScreen ? 38 : baseDockSize;
    const maxSize = isMobileScreen ? 46 : Math.round(baseDockSize * 1.55);
    const distanceLimit = isMobileScreen ? 80 : 150;

    if (mouseX === null || isMobileScreen || !magnificationEnabled) {
      setSize(baseSize);
      return;
    }

    if (ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const iconCenterX = rect.left + rect.width / 2;
      const distance = Math.abs(mouseX - iconCenterX);

      if (distance < distanceLimit) {
        const scale = Math.cos((distance / distanceLimit) * (Math.PI / 2));
        setSize(baseSize + (maxSize - baseSize) * scale);
      } else {
        setSize(baseSize);
      }
    }
  }, [mouseX, baseDockSize, magnificationEnabled]);

  const Icon = item.icon;
  const isHovering = mouseX !== null && magnificationEnabled;

  return (
    <div className="group relative flex flex-col items-center justify-end shrink-0">
      <div className="absolute -top-12 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-50 hidden md:block">
        <div className="bg-os-window/95 backdrop-blur-md text-os-text text-[11px] font-medium px-3 py-1 rounded-lg border border-os-border shadow-xl whitespace-nowrap">
          {item.label}
        </div>
      </div>
      <button
        ref={ref}
        onClick={onClick}
        onContextMenu={(e) => onContextMenu(e, item.id)}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          willChange: 'width, height',
          transition: `width ${isHovering ? '50ms' : '220ms'} ease-out, height ${isHovering ? '50ms' : '220ms'} ease-out`
        }}
        className={`flex items-center justify-center bg-os-panel/90 border rounded-2xl hover:bg-os-surface origin-bottom shadow-lg interactive focus:outline-none mb-2 ${
          isActive ? 'border-emerald-500/70 ring-1 ring-emerald-500/30' : 'border-os-border hover:border-zinc-400/50'
        }`}
      >
        <Icon className={`${item.color} w-[46%] h-[46%]`} />
      </button>
      <div className={`absolute bottom-0 w-1.5 h-1.5 rounded-full bg-emerald-400 transition-all duration-300 ${isOpen ? 'opacity-100 shadow-[0_0_8px_rgba(52,211,153,0.9)]' : 'opacity-0 translate-y-2'}`}></div>
    </div>
  );
}

export default function HUD() {
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [openApps, setOpenApps] = useState<string[]>([]);
  const [windowOrder, setWindowOrder] = useState<string[]>([]);
  const [activeApp, setActiveApp] = useState<string | null>(null);
  const [minimizedApps, setMinimizedApps] = useState<string[]>([]);
  const [windowCommand, setWindowCommand] = useState<{ targetId: string; type: string; seq: number } | null>(null);

  const [launchpadOpen, setLaunchpadOpen] = useState(false);
  const [notifications, setNotifications] = useState<OsNotification[]>([]);

  const [mouseX, setMouseX] = useState<number | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [showDock, setShowDock] = useState(true);
  const [dockBaseSize, setDockBaseSize] = useState(52);
  const [dockMag, setDockMag] = useState(true);
  const [showMobileNotice, setShowMobileNotice] = useState(false);

  const [pinnedApps, setPinnedApps] = useState<string[]>(DEFAULT_PINNED_APPS);
  const [dockContextMenu, setDockContextMenu] = useState<{ show: boolean; x: number; appId: string | null }>({ show: false, x: 0, appId: null });

  const [customFolders, setCustomFolders] = useState<any[]>([]);

  const focusApp = useCallback((id: string) => {
    setActiveApp(id);
    setMinimizedApps((prev) => prev.filter((a) => a !== id));
    setWindowOrder((prev) => [...prev.filter((a) => a !== id), id]);
  }, []);

  const handleCloseApp = useCallback((id: string) => {
    const nextOrder = windowOrder.filter((app) => app !== id);
    const nextMinimized = minimizedApps.filter((app) => app !== id);
    setOpenApps((prev) => prev.filter((app) => app !== id));
    setWindowOrder(nextOrder);
    setMinimizedApps(nextMinimized);
    if (activeApp === id) {
      const visible = nextOrder.filter((a) => !nextMinimized.includes(a));
      setActiveApp(visible.length > 0 ? visible[visible.length - 1] : null);
    }
  }, [activeApp, minimizedApps, windowOrder]);

  const handleMinimizeApp = useCallback((id: string) => {
    const nextMin = minimizedApps.includes(id) ? minimizedApps : [...minimizedApps, id];
    setMinimizedApps(nextMin);
    if (activeApp === id) {
      const remainingVisible = windowOrder.filter((app) => app !== id && !nextMin.includes(app));
      setActiveApp(remainingVisible.length > 0 ? remainingVisible[remainingVisible.length - 1] : null);
    }
  }, [activeApp, minimizedApps, windowOrder]);

  useEffect(() => {
    const checkAuthStatus = () => {
      const EXPIRATION_TIME_MS = 60 * 60 * 1000;
      const lastActive = localStorage.getItem('pritam_os_last_active');
      if (lastActive && (Date.now() - parseInt(lastActive) < EXPIRATION_TIME_MS)) {
        setIsUnlocked(true);
      } else {
        setIsUnlocked(false);
      }
    };

    checkAuthStatus();

    const handleUnlock = () => setIsUnlocked(true);
    const handleLock = () => {
      setIsUnlocked(false);
      setOpenApps([]);
      setWindowOrder([]);
      setActiveApp(null);
      setMinimizedApps([]);
      setLaunchpadOpen(false);
      setDockContextMenu({ show: false, x: 0, appId: null });
    };

    window.addEventListener('system-unlock', handleUnlock);
    window.addEventListener('system-lock-triggered', handleLock);

    return () => {
      window.removeEventListener('system-unlock', handleUnlock);
      window.removeEventListener('system-lock-triggered', handleLock);
    };
  }, []);

  useEffect(() => {
    const savedPinned = localStorage.getItem('pritam_os_dock_pinned');
    if (savedPinned) {
      try {
        const parsed = JSON.parse(savedPinned);
        if (Array.isArray(parsed) && parsed.length > 0) setPinnedApps(parsed);
      } catch {
        setPinnedApps(DEFAULT_PINNED_APPS);
      }
    }

    const savedDockSize = localStorage.getItem('pritam_os_dock_size');
    if (savedDockSize) setDockBaseSize(parseInt(savedDockSize) || 52);

    const savedDockMag = localStorage.getItem('pritam_os_dock_mag');
    if (savedDockMag !== null) setDockMag(savedDockMag !== 'false');

    const handleDockSettings = (e: Event) => {
      const detail = (e as CustomEvent<{ size: number; magnification: boolean }>).detail;
      if (detail) {
        setDockBaseSize(detail.size);
        setDockMag(detail.magnification);
      }
    };

    window.addEventListener('dock-settings-change', handleDockSettings);
    return () => window.removeEventListener('dock-settings-change', handleDockSettings);
  }, []);

  const togglePinApp = (id: string) => {
    setPinnedApps((prev) => {
      const newPinned = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id];
      localStorage.setItem('pritam_os_dock_pinned', JSON.stringify(newPinned));
      return newPinned;
    });
  };

  // Global notifications listener
  useEffect(() => {
    const handleNotify = (e: Event) => {
      const detail = (e as CustomEvent<OsNotification>).detail;
      if (!detail) return;
      setNotifications((prev) => [detail, ...prev].slice(0, 3));
      setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== detail.id));
      }, 3600);
    };
    window.addEventListener('os-notify', handleNotify);
    return () => window.removeEventListener('os-notify', handleNotify);
  }, []);

  useEffect(() => {
    const closeMenu = () => setDockContextMenu((prev) => ({ ...prev, show: false }));
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  // Global Escape & Menu Bar Window Actions
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dockContextMenu.show) {
          setDockContextMenu((prev) => ({ ...prev, show: false }));
        } else if (showMobileNotice) {
          setShowMobileNotice(false);
          localStorage.setItem('pritam_os_mobile_notice', 'true');
        } else if (notifications.length > 0) {
          setNotifications([]);
        }
      }
    };
    const handleOpenLaunchpad = () => setLaunchpadOpen((prev) => !prev);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-launchpad', handleOpenLaunchpad);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-launchpad', handleOpenLaunchpad);
    };
  }, [dockContextMenu.show, showMobileNotice, notifications.length]);

  useEffect(() => {
    const handleWindowAction = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      if (action === 'bring-all-front') {
        setMinimizedApps([]);
        if (windowOrder.length > 0) setActiveApp(windowOrder[windowOrder.length - 1]);
        return;
      }
      if (!activeApp) return;
      if (action === 'close-active') handleCloseApp(activeApp);
      else if (action === 'minimize-active') handleMinimizeApp(activeApp);
      else if (['zoom-active', 'tile-left', 'tile-right'].includes(action)) {
        setWindowCommand({ targetId: activeApp, type: action, seq: Date.now() });
      }
    };
    window.addEventListener('window-action', handleWindowAction);
    return () => window.removeEventListener('window-action', handleWindowAction);
  }, [activeApp, windowOrder, handleCloseApp, handleMinimizeApp]);

  useEffect(() => {
    if (isUnlocked && isMobile) {
      const hasSeenNotice = localStorage.getItem('pritam_os_mobile_notice');
      if (!hasSeenNotice) {
        const timer = setTimeout(() => {
          setShowMobileNotice(true);
          playSystemSound('pop');
        }, 2500);
        return () => clearTimeout(timer);
      }
    }
  }, [isUnlocked, isMobile]);

  const dismissMobileNotice = () => {
    setShowMobileNotice(false);
    localStorage.setItem('pritam_os_mobile_notice', 'true');
  };

  useEffect(() => {
    const handleToggleDock = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      setShowDock(customEvent.detail);
    };
    window.addEventListener('toggle-dock', handleToggleDock);
    return () => window.removeEventListener('toggle-dock', handleToggleDock);
  }, []);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);

    const handleLaunch = (e: Event) => {
      const savedCustom = localStorage.getItem('pritam_os_custom_folders');
      if (savedCustom) {
        try {
          setCustomFolders(JSON.parse(savedCustom));
        } catch {
          setCustomFolders([]);
        }
      }

      const customEvent = e as CustomEvent<string>;
      const id = customEvent.detail;

      if (id === 'launchpad') {
        setLaunchpadOpen((prev) => !prev);
        return;
      }
      if (id === 'github') {
        window.open('https://github.com/pritamk-byte', '_blank');
        return;
      }

      setLaunchpadOpen(false);
      setOpenApps((prev: string[]) => (prev.includes(id) ? prev : [...prev, id]));
      focusApp(id);
    };

    window.addEventListener('launch-app', handleLaunch);
    return () => {
      window.removeEventListener('resize', checkMobile);
      window.removeEventListener('launch-app', handleLaunch);
    };
  }, [focusApp]);

  const getAppInfo = (id: string) => {
    const staticApp = SYSTEM_APPS.find((app) => app.id === id);
    if (staticApp) return staticApp;

    if (id.startsWith('folder-')) {
      const folderData = customFolders.find((f) => f.id === id);
      return {
        id,
        label: folderData?.label || 'Folder',
        icon: Folder,
        color: 'text-blue-400',
        title: folderData?.label || 'Folder'
      };
    }
    return null;
  };

  const visibleDockItemIds = Array.from(new Set([...pinnedApps, ...openApps]));
  const sortedDockItemIds = [
    ...pinnedApps.filter((id) => visibleDockItemIds.includes(id)),
    ...openApps.filter((id) => !pinnedApps.includes(id))
  ];
  const currentDockItems = sortedDockItemIds.map((id) => getAppInfo(id)).filter(Boolean) as any[];

  if (!isUnlocked) return null;

  const getWindowZIndex = (id: string) => {
    const idx = windowOrder.indexOf(id);
    return 80 + (idx === -1 ? 0 : idx);
  };

  return (
    <>
      {/* macOS Notification Center Toasts */}
      <div className="fixed top-9 right-4 z-[9996] flex flex-col gap-2 w-72 sm:w-80 pointer-events-none">
        {notifications.map((n) => (
          <div
            key={n.id}
            onClick={() => setNotifications((prev) => prev.filter((item) => item.id !== n.id))}
            className="pointer-events-auto bg-os-window/95 backdrop-blur-2xl border border-os-border rounded-2xl p-3.5 shadow-2xl flex items-start gap-3 cursor-pointer animate-[fadeIn_0.2s_ease-out]"
          >
            <div className={`p-2 rounded-xl shrink-0 ${
              n.variant === 'success' ? 'bg-emerald-500/20 text-emerald-400' :
              n.variant === 'warning' ? 'bg-amber-500/20 text-amber-400' :
              'bg-blue-500/20 text-blue-400'
            }`}>
              <Bell size={15} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-os-text truncate">{n.title}</div>
              <div className="text-[11px] text-os-muted leading-snug mt-0.5">{n.message}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Launchpad Fullscreen Overlay */}
      <Launchpad isOpen={launchpadOpen} onClose={() => setLaunchpadOpen(false)} />

      {/* Mobile Notice Banner */}
      <div className={`fixed top-4 left-4 right-4 z-[9999] transition-all duration-500 ease-out transform ${showMobileNotice ? 'translate-y-0 opacity-100' : '-translate-y-24 opacity-0 pointer-events-none'}`}>
        <div className="bg-os-window/95 backdrop-blur-2xl border border-os-border p-4 rounded-2xl shadow-2xl flex items-start gap-4 max-w-sm mx-auto">
          <div className="bg-blue-500/20 p-2 rounded-full shrink-0">
            <Monitor size={20} className="text-blue-400" />
          </div>
          <div className="flex-1 mt-0.5">
            <h4 className="text-os-text text-sm font-semibold mb-1">Desktop Recommended</h4>
            <p className="text-os-muted text-xs leading-relaxed">For the full Pritam_OS experience with draggable windows and multitasking, please visit on a PC.</p>
          </div>
          <button onClick={dismissMobileNotice} className="text-os-muted hover:text-os-text p-1 shrink-0 bg-white/5 rounded-full hover:bg-white/10 transition-colors">
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Dock Context Menu */}
      {dockContextMenu.show && dockContextMenu.appId && (
        <div
          className="fixed z-[9999] w-48 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-xl shadow-2xl py-1.5 text-[12px] font-sans text-os-text"
          style={{ bottom: '90px', left: dockContextMenu.x }}
        >
          {dockContextMenu.appId !== 'launchpad' && dockContextMenu.appId !== 'github' && (
            <button
              className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('launch-app', { detail: dockContextMenu.appId }));
              }}
            >
              {minimizedApps.includes(dockContextMenu.appId) ? 'Show Window' : 'Open'}
            </button>
          )}
          {openApps.includes(dockContextMenu.appId) && (
            <>
              <button
                className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white"
                onClick={() => handleCloseApp(dockContextMenu.appId!)}
              >
                Quit
              </button>
              <div className="h-px bg-os-border my-1"></div>
            </>
          )}
          <button
            className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white flex justify-between items-center"
            onClick={() => togglePinApp(dockContextMenu.appId!)}
          >
            <span>{pinnedApps.includes(dockContextMenu.appId) ? 'Remove from Dock' : 'Keep in Dock'}</span>
            {pinnedApps.includes(dockContextMenu.appId) && <Check size={12} />}
          </button>
        </div>
      )}

      {/* Mobile Task Switcher */}
      {isMobile && openApps.length > 0 && (
        <div className="fixed top-8 left-2 right-2 h-8 z-[110] flex gap-1 overflow-x-auto bg-os-panel/90 backdrop-blur-md rounded-lg p-1 border border-os-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {openApps.map((appId) => {
            const appInfo = getAppInfo(appId);
            const isActive = activeApp === appId && !minimizedApps.includes(appId);
            return (
              <div
                key={appId}
                onClick={() => {
                  playSystemSound('click');
                  focusApp(appId);
                }}
                className={`flex items-center gap-2 px-3 h-full rounded text-[11px] font-sans tracking-wide shrink-0 transition-all duration-150 interactive ${
                  isActive ? 'bg-[#0058d0] text-white font-medium shadow' : 'bg-os-surface/60 text-os-muted'
                }`}
              >
                <span>{appInfo?.label}</span>
                <X size={10} className="hover:text-red-400 p-0.5" onClick={(e) => { e.stopPropagation(); playSystemSound('click'); handleCloseApp(appId); }} />
              </div>
            );
          })}
        </div>
      )}

      {/* Window Stack */}
      <>
        {openApps.includes('finder') && (
          <DesktopWindow id="finder" title="Finder" icon={LayoutGrid} zIndex={getWindowZIndex('finder')} windowCommand={windowCommand} isActive={activeApp === 'finder'} isMinimized={minimizedApps.includes('finder')} isMobile={isMobile} onFocus={() => focusApp('finder')} onMinimize={() => handleMinimizeApp('finder')} onClose={() => handleCloseApp('finder')}>
            <Finder />
          </DesktopWindow>
        )}
        {openApps.includes('profile') && (
          <DesktopWindow id="profile" title="System Profile" icon={User} zIndex={getWindowZIndex('profile')} windowCommand={windowCommand} isActive={activeApp === 'profile'} isMinimized={minimizedApps.includes('profile')} isMobile={isMobile} onFocus={() => focusApp('profile')} onMinimize={() => handleMinimizeApp('profile')} onClose={() => handleCloseApp('profile')}>
            <SystemProfile />
          </DesktopWindow>
        )}
        {openApps.includes('settings') && (
          <DesktopWindow id="settings" title="System Settings" icon={Settings} zIndex={getWindowZIndex('settings')} windowCommand={windowCommand} isActive={activeApp === 'settings'} isMinimized={minimizedApps.includes('settings')} isMobile={isMobile} onFocus={() => focusApp('settings')} onMinimize={() => handleMinimizeApp('settings')} onClose={() => handleCloseApp('settings')}>
            <SystemSettings />
          </DesktopWindow>
        )}
        {openApps.includes('vscode') && (
          <DesktopWindow id="vscode" title="VS Code - Portfolio Workspace" icon={Code2} zIndex={getWindowZIndex('vscode')} windowCommand={windowCommand} isActive={activeApp === 'vscode'} isMinimized={minimizedApps.includes('vscode')} isMobile={isMobile} onFocus={() => focusApp('vscode')} onMinimize={() => handleMinimizeApp('vscode')} onClose={() => handleCloseApp('vscode')}>
            <CodeViewer />
          </DesktopWindow>
        )}
        {openApps.includes('calc') && (
          <DesktopWindow id="calc" title="Calculator" icon={CalcIcon} zIndex={getWindowZIndex('calc')} windowCommand={windowCommand} isActive={activeApp === 'calc'} isMinimized={minimizedApps.includes('calc')} isMobile={isMobile} onFocus={() => focusApp('calc')} onMinimize={() => handleMinimizeApp('calc')} onClose={() => handleCloseApp('calc')}>
            <Calculator />
          </DesktopWindow>
        )}
        {openApps.includes('terminal') && (
          <DesktopWindow id="terminal" title="visitor@pritam-os:~$" icon={TerminalIcon} zIndex={getWindowZIndex('terminal')} windowCommand={windowCommand} isActive={activeApp === 'terminal'} isMinimized={minimizedApps.includes('terminal')} isMobile={isMobile} onFocus={() => focusApp('terminal')} onMinimize={() => handleMinimizeApp('terminal')} onClose={() => handleCloseApp('terminal')}>
            <InteractiveTerminal />
          </DesktopWindow>
        )}
        {openApps.includes('guide') && (
          <DesktopWindow id="guide" title="commands.txt - Text Editor" icon={FileCode} zIndex={getWindowZIndex('guide')} windowCommand={windowCommand} isActive={activeApp === 'guide'} isMinimized={minimizedApps.includes('guide')} isMobile={isMobile} onFocus={() => focusApp('guide')} onMinimize={() => handleMinimizeApp('guide')} onClose={() => handleCloseApp('guide')}>
            <TerminalGuide />
          </DesktopWindow>
        )}
        {openApps.includes('esp') && (
          <DesktopWindow id="esp" title="Preview - ESP Core" icon={Globe} zIndex={getWindowZIndex('esp')} windowCommand={windowCommand} isActive={activeApp === 'esp'} isMinimized={minimizedApps.includes('esp')} isMobile={isMobile} onFocus={() => focusApp('esp')} onMinimize={() => handleMinimizeApp('esp')} onClose={() => handleCloseApp('esp')}>
            <iframe src="https://esp-frontend-s719.vercel.app/" className="w-full h-full border-none bg-white" title="ESP Platform" />
          </DesktopWindow>
        )}
        {openApps.includes('alumni') && (
          <DesktopWindow id="alumni" title="Preview - ConnectAlumni" icon={Users} zIndex={getWindowZIndex('alumni')} windowCommand={windowCommand} isActive={activeApp === 'alumni'} isMinimized={minimizedApps.includes('alumni')} isMobile={isMobile} onFocus={() => focusApp('alumni')} onMinimize={() => handleMinimizeApp('alumni')} onClose={() => handleCloseApp('alumni')}>
            <iframe src="https://alumni-network-frontend-sepia.vercel.app/" className="w-full h-full border-none bg-white" title="ConnectAlumni" />
          </DesktopWindow>
        )}
        {openApps.includes('resume') && (
          <DesktopWindow id="resume" title="Document Viewer" icon={FileText} zIndex={getWindowZIndex('resume')} windowCommand={windowCommand} isActive={activeApp === 'resume'} isMinimized={minimizedApps.includes('resume')} isMobile={isMobile} onFocus={() => focusApp('resume')} onMinimize={() => handleMinimizeApp('resume')} onClose={() => handleCloseApp('resume')}>
            <iframe src="/resume.pdf" className="w-full h-full border-none bg-zinc-900" title="Resume" />
          </DesktopWindow>
        )}
        {openApps.includes('contact') && (
          <DesktopWindow id="contact" title="pritam@os:~/mail_client" icon={Mail} zIndex={getWindowZIndex('contact')} windowCommand={windowCommand} isActive={activeApp === 'contact'} isMinimized={minimizedApps.includes('contact')} isMobile={isMobile} onFocus={() => focusApp('contact')} onMinimize={() => handleMinimizeApp('contact')} onClose={() => handleCloseApp('contact')}>
            <Contact />
          </DesktopWindow>
        )}
        {openApps.includes('snake') && (
          <DesktopWindow id="snake" title="Data_Worm.exe" icon={Gamepad2} zIndex={getWindowZIndex('snake')} windowCommand={windowCommand} isActive={activeApp === 'snake'} isMinimized={minimizedApps.includes('snake')} isMobile={isMobile} onFocus={() => focusApp('snake')} onMinimize={() => handleMinimizeApp('snake')} onClose={() => handleCloseApp('snake')}>
            <Game isActiveWindow={activeApp === 'snake' && !minimizedApps.includes('snake')} />
          </DesktopWindow>
        )}
        {openApps.includes('minesweeper') && (
          <DesktopWindow id="minesweeper" title="Cyber_Sweeper.exe" icon={Crosshair} zIndex={getWindowZIndex('minesweeper')} windowCommand={windowCommand} isActive={activeApp === 'minesweeper'} isMinimized={minimizedApps.includes('minesweeper')} isMobile={isMobile} onFocus={() => focusApp('minesweeper')} onMinimize={() => handleMinimizeApp('minesweeper')} onClose={() => handleCloseApp('minesweeper')}>
            <CyberSweeper />
          </DesktopWindow>
        )}
        {openApps.includes('paint') && (
          <DesktopWindow id="paint" title="Studio" icon={Palette} zIndex={getWindowZIndex('paint')} windowCommand={windowCommand} isActive={activeApp === 'paint'} isMinimized={minimizedApps.includes('paint')} isMobile={isMobile} onFocus={() => focusApp('paint')} onMinimize={() => handleMinimizeApp('paint')} onClose={() => handleCloseApp('paint')}>
            <PaintApp />
          </DesktopWindow>
        )}
        {openApps.includes('notes') && (
          <DesktopWindow id="notes" title="Notes" icon={SquarePen} zIndex={getWindowZIndex('notes')} windowCommand={windowCommand} isActive={activeApp === 'notes'} isMinimized={minimizedApps.includes('notes')} isMobile={isMobile} onFocus={() => focusApp('notes')} onMinimize={() => handleMinimizeApp('notes')} onClose={() => handleCloseApp('notes')}>
            <NotesApp />
          </DesktopWindow>
        )}
        {openApps.includes('network') && (
          <DesktopWindow id="network" title="Network & Contacts" icon={Users} zIndex={getWindowZIndex('network')} windowCommand={windowCommand} isActive={activeApp === 'network'} isMinimized={minimizedApps.includes('network')} isMobile={isMobile} onFocus={() => focusApp('network')} onMinimize={() => handleMinimizeApp('network')} onClose={() => handleCloseApp('network')}>
            <NetworkApp />
          </DesktopWindow>
        )}
        {openApps.includes('player') && (
          <DesktopWindow id="player" title="VibeTunes" icon={Music} zIndex={getWindowZIndex('player')} windowCommand={windowCommand} isActive={activeApp === 'player'} isMinimized={minimizedApps.includes('player')} isMobile={isMobile} onFocus={() => focusApp('player')} onMinimize={() => handleMinimizeApp('player')} onClose={() => handleCloseApp('player')}>
            <VibePlayer />
          </DesktopWindow>
        )}
        {openApps.includes('lens') && (
          <DesktopWindow id="lens" title="Lens" icon={Camera} zIndex={getWindowZIndex('lens')} windowCommand={windowCommand} isActive={activeApp === 'lens'} isMinimized={minimizedApps.includes('lens')} isMobile={isMobile} onFocus={() => focusApp('lens')} onMinimize={() => handleMinimizeApp('lens')} onClose={() => handleCloseApp('lens')}>
            <LensApp />
          </DesktopWindow>
        )}
        {openApps.includes('weather') && (
          <DesktopWindow id="weather" title="Forecast" icon={CloudSun} zIndex={getWindowZIndex('weather')} windowCommand={windowCommand} isActive={activeApp === 'weather'} isMinimized={minimizedApps.includes('weather')} isMobile={isMobile} onFocus={() => focusApp('weather')} onMinimize={() => handleMinimizeApp('weather')} onClose={() => handleCloseApp('weather')}>
            <WeatherApp />
          </DesktopWindow>
        )}
        {openApps.includes('activity') && (
          <DesktopWindow id="activity" title="Activity Monitor" icon={Activity} zIndex={getWindowZIndex('activity')} windowCommand={windowCommand} isActive={activeApp === 'activity'} isMinimized={minimizedApps.includes('activity')} isMobile={isMobile} onFocus={() => focusApp('activity')} onMinimize={() => handleMinimizeApp('activity')} onClose={() => handleCloseApp('activity')}>
            <ActivityMonitor openApps={openApps} onQuitApp={handleCloseApp} />
          </DesktopWindow>
        )}
        {openApps.includes('browser') && (
          <DesktopWindow id="browser" title="WebSphere Browser" icon={Compass} zIndex={getWindowZIndex('browser')} windowCommand={windowCommand} isActive={activeApp === 'browser'} isMinimized={minimizedApps.includes('browser')} isMobile={isMobile} onFocus={() => focusApp('browser')} onMinimize={() => handleMinimizeApp('browser')} onClose={() => handleCloseApp('browser')}>
            <BrowserApp />
          </DesktopWindow>
        )}
        {openApps.includes('trash') && (
          <DesktopWindow id="trash" title="Recycle Bin" icon={Trash2} zIndex={getWindowZIndex('trash')} windowCommand={windowCommand} isActive={activeApp === 'trash'} isMinimized={minimizedApps.includes('trash')} isMobile={isMobile} onFocus={() => focusApp('trash')} onMinimize={() => handleMinimizeApp('trash')} onClose={() => handleCloseApp('trash')}>
            <RecycleBinApp />
          </DesktopWindow>
        )}

        {openApps.filter((id) => id.startsWith('folder-')).map((folderId) => {
          const folderInfo = getAppInfo(folderId);
          return (
            <DesktopWindow
              key={folderId}
              id={folderId}
              title={folderInfo?.title || 'Folder'}
              icon={Folder}
              zIndex={getWindowZIndex(folderId)}
              windowCommand={windowCommand}
              isActive={activeApp === folderId}
              isMinimized={minimizedApps.includes(folderId)}
              isMobile={isMobile}
              onFocus={() => focusApp(folderId)}
              onMinimize={() => handleMinimizeApp(folderId)}
              onClose={() => handleCloseApp(folderId)}
            >
              <CustomFolder folderName={folderInfo?.title || 'Folder'} />
            </DesktopWindow>
          );
        })}
      </>

      {/* macOS Dock */}
      <div className={`fixed left-1/2 -translate-x-1/2 z-[100] max-w-[95vw] md:max-w-none transition-all duration-500 ease-in-out ${showDock ? 'bottom-3.5 opacity-100' : '-bottom-32 opacity-0 pointer-events-none'}`}>
        <div
          onMouseMove={(e) => setMouseX(e.clientX)}
          onMouseLeave={() => setMouseX(null)}
          className="flex items-end gap-2 md:gap-2.5 px-3 md:px-4 pb-2 pt-3 bg-os-panel/85 backdrop-blur-2xl border border-os-border rounded-3xl shadow-[0_20px_40px_rgba(0,0,0,0.65)] overflow-x-auto md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ height: `${Math.max(68, dockBaseSize + 22)}px` }}
        >
          {currentDockItems.map((item) => (
            <DockItem
              key={item.id}
              item={item}
              isOpen={openApps.includes(item.id) || (item.id === 'launchpad' && launchpadOpen)}
              isActive={(activeApp === item.id && !minimizedApps.includes(item.id)) || (item.id === 'launchpad' && launchpadOpen)}
              mouseX={mouseX}
              baseDockSize={dockBaseSize}
              magnificationEnabled={dockMag}
              onContextMenu={(e: React.MouseEvent, id: string) => {
                e.preventDefault();
                e.stopPropagation();
                setDockContextMenu({
                  show: true,
                  x: Math.min(e.clientX, window.innerWidth - 200),
                  appId: id
                });
              }}
              onClick={(e: React.MouseEvent) => {
                e.preventDefault();
                playSystemSound('click');
                if (item.id === 'launchpad') {
                  setLaunchpadOpen((prev) => !prev);
                  return;
                }
                if (item.id === 'github') {
                  window.open('https://github.com/pritamk-byte', '_blank');
                  return;
                }
                setLaunchpadOpen(false);
                setOpenApps((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
                focusApp(item.id);
              }}
            />
          ))}
        </div>
      </div>
    </>
  );
}
