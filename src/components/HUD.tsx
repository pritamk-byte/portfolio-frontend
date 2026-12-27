'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Minus, Maximize2, Check, Monitor, Folder, Bell, Trash2 } from 'lucide-react';
import { APP_REGISTRY, DEFAULT_PINNED_APPS, getAppById } from '@/lib/appRegistry';
import { notifyOS } from '@/lib/portfolioData';
import { useOS } from '@/context/OSContext';
import AppErrorBoundary from './AppErrorBoundary';
import { isSfxMuted } from '@/lib/soundEffects';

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
import AppStore from './AppStore';
import ScreenshotOverlay from './ScreenshotOverlay';

import ChessGame from './games/ChessGame';
import Game2048 from './games/Game2048';
import TypingTrainerGame from './games/TypingTrainerGame';
import GameHub from './games/GameHub';
import TypingSpeedCheckApp from './apps/TypingSpeedCheckApp';
import SnapshotsGalleryApp from './apps/SnapshotsGalleryApp';
import { CalendarApp, ClockPomodoroApp, KanbanApp, StickiesApp } from './apps/ProductivityApps';
import { RegexLabApp, DiffCheckerApp, ApiClientApp } from './apps/DeveloperApps';
import { ColorStudioApp, ConverterApp, SecurityToolsApp, QrStudioApp, DiskUtilityApp } from './apps/UtilityApps';

interface OsNotification {
  id: number;
  title: string;
  message: string;
  variant: 'info' | 'success' | 'warning';
}

let sharedAudioCtx: AudioContext | null = null;

const playSystemSound = (type: 'pop' | 'click') => {
  if (typeof window === 'undefined') return;
  if (isSfxMuted() || localStorage.getItem('pritam_os_sounds') === 'false') return;
  const savedVol = localStorage.getItem('pritam_os_volume');
  const masterVolume = savedVol !== null ? parseInt(savedVol) / 100 : 0.25;
  if (masterVolume === 0) return;

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const ctx = sharedAudioCtx;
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
  } catch { /* ignore */ }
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

// --- ORIGINAL CLEAN MACOS WINDOW COMPONENT ---
function DesktopWindow({
  id, title, icon: Icon, isActive, isMinimized, isMobile, zIndex,
  windowCommand, defaultSize, onFocus, onMinimize, onClose, children
}: {
  id: string;
  title: string;
  icon: React.ComponentType<{ size?: number }>;
  isActive: boolean;
  isMinimized: boolean;
  isMobile: boolean;
  zIndex: number;
  windowCommand: { targetId: string; type: string; seq: number } | null;
  defaultSize?: { w: number; h: number; minW?: number; minH?: number };
  onFocus: () => void;
  onMinimize: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const windowRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ width: 900, height: 600 });

  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [snapPreview, setSnapPreview] = useState<'left' | 'right' | 'top' | null>(null);

  const preset = defaultSize || { w: 920, h: 620, minW: 400, minH: 300 };

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const w = Math.min(preset.w, window.innerWidth * 0.92);
    const h = Math.min(preset.h, window.innerHeight * 0.78);
    const rawX = (window.innerWidth - w) / 2 + (Math.floor(Math.random() * 44) - 22);
    const rawY = Math.max(36, (window.innerHeight - h) / 2 - 12 + (Math.floor(Math.random() * 36) - 18));
    setSize({ width: w, height: h });
    setPos(clampWindowPosition(rawX, rawY, w, h));
    setIsReady(true);
    playSystemSound('pop');
  }, [preset.h, preset.w]);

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
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* ignore */ }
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
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* ignore */ }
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
        onPointerDownCapture={(e) => {
          if ((e.target as HTMLElement)?.closest?.('[data-window-controls]')) return;
          onFocus();
        }}
        className={`desktop-window fixed flex flex-col overflow-hidden bg-os-window border border-os-border shadow-2xl rounded-xl ${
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
            <div data-window-controls className="flex gap-2 w-20" onPointerDown={(e) => e.stopPropagation()}>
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

        <div className="flex-1 min-h-0 w-full relative bg-os-window overflow-hidden flex flex-col">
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

// --- ORIGINAL DOCK ITEM STYLING ---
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
  const {
    installedAppIds,
    isAppInstalled,
    uninstallApp,
    activeApp,
    setActiveApp,
    openApps,
    setOpenApps,
    minimizedApps,
    setMinimizedApps,
    windowOrder,
    setWindowOrder,
  } = useOS();

  const [isUnlocked, setIsUnlocked] = useState(false);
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

  const windowOrderRef = useRef(windowOrder);
  const minimizedAppsRef = useRef(minimizedApps);
  const activeAppRef = useRef(activeApp);
  const isAppInstalledRef = useRef(isAppInstalled);
  const notifyTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  windowOrderRef.current = windowOrder;
  minimizedAppsRef.current = minimizedApps;
  activeAppRef.current = activeApp;
  isAppInstalledRef.current = isAppInstalled;

  const focusApp = useCallback((id: string) => {
    setActiveApp((prev) => (prev === id ? prev : id));
    setMinimizedApps((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : prev));
    setWindowOrder((prev) => (prev[prev.length - 1] === id ? prev : [...prev.filter((a) => a !== id), id]));
  }, [setActiveApp, setMinimizedApps, setWindowOrder]);

  const handleCloseApp = useCallback((id: string) => {
    const nextOrder = windowOrderRef.current.filter((app) => app !== id);
    const nextMinimized = minimizedAppsRef.current.filter((app) => app !== id);
    setOpenApps((prev) => prev.filter((app) => app !== id));
    setWindowOrder(nextOrder);
    setMinimizedApps(nextMinimized);
    if (activeAppRef.current === id) {
      const visible = nextOrder.filter((a) => !nextMinimized.includes(a));
      setActiveApp(visible.length > 0 ? visible[visible.length - 1] : null);
    }
  }, [setActiveApp, setMinimizedApps, setOpenApps, setWindowOrder]);

  const handleMinimizeApp = useCallback((id: string) => {
    const currMin = minimizedAppsRef.current;
    const nextMin = currMin.includes(id) ? currMin : [...currMin, id];
    setMinimizedApps(nextMin);
    if (activeAppRef.current === id) {
      const remainingVisible = windowOrderRef.current.filter((app) => app !== id && !nextMin.includes(app));
      setActiveApp(remainingVisible.length > 0 ? remainingVisible[remainingVisible.length - 1] : null);
    }
  }, [setActiveApp, setMinimizedApps]);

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
      setNotifications([]);
      notifyTimersRef.current.forEach((timer) => clearTimeout(timer));
      notifyTimersRef.current.clear();
      setDockContextMenu({ show: false, x: 0, appId: null });
    };

    window.addEventListener('system-unlock', handleUnlock);
    window.addEventListener('system-lock-triggered', handleLock);
    return () => {
      window.removeEventListener('system-unlock', handleUnlock);
      window.removeEventListener('system-lock-triggered', handleLock);
    };
  }, [setActiveApp, setMinimizedApps, setOpenApps, setWindowOrder]);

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

  useEffect(() => {
    const timers = notifyTimersRef.current;
    const handleNotify = (e: Event) => {
      const detail = (e as CustomEvent<OsNotification>).detail;
      if (!detail) return;
      setNotifications((prev) => [detail, ...prev].slice(0, 3));
      const existing = timers.get(detail.id);
      if (existing) clearTimeout(existing);
      const timerId = setTimeout(() => {
        timers.delete(detail.id);
        setNotifications((prev) => prev.filter((n) => n.id !== detail.id));
      }, 3600);
      timers.set(detail.id, timerId);
    };
    window.addEventListener('os-notify', handleNotify);
    return () => {
      window.removeEventListener('os-notify', handleNotify);
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const closeMenu = () => setDockContextMenu((prev) => ({ ...prev, show: false }));
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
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
        const order = windowOrderRef.current;
        if (order.length > 0) setActiveApp(order[order.length - 1]);
        return;
      }
      const currActive = activeAppRef.current;
      if (!currActive) return;
      if (action === 'close-active') handleCloseApp(currActive);
      else if (action === 'minimize-active') handleMinimizeApp(currActive);
      else if (['zoom-active', 'tile-left', 'tile-right'].includes(action)) {
        setWindowCommand({ targetId: currActive, type: action, seq: Date.now() });
      }
    };
    window.addEventListener('window-action', handleWindowAction);
    return () => window.removeEventListener('window-action', handleWindowAction);
  }, [handleCloseApp, handleMinimizeApp, setActiveApp, setMinimizedApps]);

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
      const id = (e as CustomEvent<string>).detail;
      if (!id) return;
      if (id.startsWith('folder-')) {
        const savedCustom = localStorage.getItem('pritam_os_custom_folders');
        if (savedCustom) {
          try { setCustomFolders(JSON.parse(savedCustom)); } catch { setCustomFolders([]); }
        }
      }
      if (id === 'launchpad') {
        setLaunchpadOpen((prev) => !prev);
        return;
      }
      const CONSOLIDATED_HUB_GAMES = new Set([
        'chess',
        'minesweeper',
        'tetris',
        'snake',
        'game2048',
        'typing-trainer',
      ]);
      if (CONSOLIDATED_HUB_GAMES.has(id)) {
        sessionStorage.setItem('pritam_os_pending_hub_game', id);
        setLaunchpadOpen(false);
        setOpenApps((prev) => (prev.includes('gamehub') ? prev : [...prev, 'gamehub']));
        focusApp('gamehub');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('open-gamehub-game', { detail: { gameId: id } }));
        }, 45);
        return;
      }
      const appDef = getAppById(id);
      if (appDef?.externalUrl) {
        window.open(appDef.externalUrl, '_blank');
        return;
      }
      if (appDef && !appDef.isCore && !isAppInstalledRef.current(id)) {
        setOpenApps((prev) => (prev.includes('appstore') ? prev : [...prev, 'appstore']));
        focusApp('appstore');
        return;
      }

      setLaunchpadOpen(false);
      setOpenApps((prev) => (prev.includes(id) ? prev : [...prev, id]));
      focusApp(id);
    };

    window.addEventListener('launch-app', handleLaunch);
    return () => {
      window.removeEventListener('resize', checkMobile);
      window.removeEventListener('launch-app', handleLaunch);
    };
  }, [focusApp, setOpenApps]);

  const getAppInfo = (id: string) => {
    const reg = getAppById(id);
    if (reg) return reg;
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

  const validPinned = pinnedApps.filter((id) => {
    const def = getAppById(id);
    return !def || def.isCore || installedAppIds.includes(id);
  });
  const visibleDockItemIds = Array.from(new Set([...validPinned, ...openApps]));
  const sortedDockItemIds = [
    ...validPinned.filter((id) => visibleDockItemIds.includes(id)),
    ...openApps.filter((id) => !validPinned.includes(id))
  ];
  const currentDockItems = sortedDockItemIds.map((id) => getAppInfo(id)).filter(Boolean) as any[];

  const renderAppContent = (id: string) => {
    switch (id) {
      case 'finder': return <Finder />;
      case 'appstore': return <AppStore />;
      case 'profile': return <SystemProfile />;
      case 'settings': return <SystemSettings />;
      case 'vscode': return <CodeViewer />;
      case 'calc': return <Calculator />;
      case 'terminal': return <InteractiveTerminal />;
      case 'guide': return <TerminalGuide />;
      case 'esp': return <iframe src="https://esp-frontend-s719.vercel.app/" className="w-full h-full border-none bg-white" title="ESP Platform" />;
      case 'alumni': return <iframe src="https://alumni-network-frontend-sepia.vercel.app/" className="w-full h-full border-none bg-white" title="ConnectAlumni" />;
      case 'resume': return <iframe src="/resume.pdf" className="w-full h-full border-none bg-zinc-900" title="Resume" />;
      case 'contact': return <Contact />;
      case 'snake': return <Game isActiveWindow={activeApp === 'snake' && !minimizedApps.includes('snake')} />;
      case 'minesweeper': return <CyberSweeper />;
      case 'chess': return <ChessGame />;
      case 'game2048': return <Game2048 isActiveWindow={activeApp === 'game2048' && !minimizedApps.includes('game2048')} />;
      case 'typing-trainer': return <TypingTrainerGame />;
      case 'gamehub': return <GameHub />;
      case 'typing-check': return <TypingSpeedCheckApp />;
      case 'gallery': return <SnapshotsGalleryApp />;
      case 'calendar': return <CalendarApp />;
      case 'clock': return <ClockPomodoroApp />;
      case 'regex-tester': return <RegexLabApp />;
      case 'color-studio': return <ColorStudioApp />;
      case 'converter': return <ConverterApp />;
      case 'security-tools': return <SecurityToolsApp />;
      case 'diff-checker': return <DiffCheckerApp />;
      case 'kanban': return <KanbanApp />;
      case 'qr-studio': return <QrStudioApp />;
      case 'api-client': return <ApiClientApp />;
      case 'disk-utility': return <DiskUtilityApp />;
      case 'sticky-notes': return <StickiesApp />;
      case 'paint': return <PaintApp />;
      case 'notes': return <NotesApp />;
      case 'network': return <NetworkApp />;
      case 'player': return <VibePlayer />;
      case 'lens': return <LensApp />;
      case 'weather': return <WeatherApp />;
      case 'activity': return <ActivityMonitor openApps={openApps} onQuitApp={handleCloseApp} />;
      case 'browser': return <BrowserApp />;
      case 'trash': return <RecycleBinApp />;
      default:
        if (id.startsWith('folder-')) {
          const folderInfo = getAppInfo(id);
          return <CustomFolder folderName={folderInfo?.title || 'Folder'} />;
        }
        return null;
    }
  };

  if (!isUnlocked) return null;

  const getWindowZIndex = (id: string) => {
    const idx = windowOrder.indexOf(id);
    return 80 + (idx === -1 ? 0 : idx);
  };

  return (
    <>
      <ScreenshotOverlay isUnlocked={isUnlocked} />

      {/* macOS Notification Center Toasts */}
      <div className="fixed top-9 right-4 z-[9996] flex flex-col gap-2 w-72 sm:w-80 pointer-events-none">
        {notifications.map((n) => (
          <div
            key={n.id}
            onClick={() => {
              const t = notifyTimersRef.current.get(n.id);
              if (t) {
                clearTimeout(t);
                notifyTimersRef.current.delete(n.id);
              }
              setNotifications((prev) => prev.filter((item) => item.id !== n.id));
            }}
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
      {dockContextMenu.show && dockContextMenu.appId && (() => {
        const dockAppId = dockContextMenu.appId!;
        const dockAppDef = getAppById(dockAppId);
        const isOptionalDockApp = Boolean(dockAppDef && !dockAppDef.isCore);
        return (
          <div
            className="fixed z-[9999] w-48 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-xl shadow-2xl py-1.5 text-[12px] font-sans text-os-text"
            style={{ bottom: '90px', left: dockContextMenu.x }}
          >
            {dockAppId !== 'launchpad' && dockAppId !== 'github' && (
              <button
                className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white"
                onClick={() => window.dispatchEvent(new CustomEvent('launch-app', { detail: dockAppId }))}
              >
                {minimizedApps.includes(dockAppId) ? 'Show Window' : 'Open'}
              </button>
            )}
            {dockAppDef && (
              <button
                className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white"
                onClick={() =>
                  notifyOS(
                    'Get Info',
                    `${dockAppDef.title} (${dockAppDef.category}) • v${dockAppDef.version} • ${dockAppDef.sizeLabel} • ${dockAppDef.isCore ? 'Core App' : 'Optional'}`,
                    'info'
                  )
                }
              >
                Get Info
              </button>
            )}
            {openApps.includes(dockAppId) && (
              <>
                <button className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white" onClick={() => handleCloseApp(dockAppId)}>
                  Quit
                </button>
                <div className="h-px bg-os-border my-1"></div>
              </>
            )}
            <button
              className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white flex justify-between items-center"
              onClick={() => togglePinApp(dockAppId)}
            >
              <span>{pinnedApps.includes(dockAppId) ? 'Remove from Dock' : 'Keep in Dock'}</span>
              {pinnedApps.includes(dockAppId) && <Check size={12} />}
            </button>
            {isOptionalDockApp && (
              <>
                <div className="h-px bg-os-border my-1"></div>
                <button
                  className="w-full text-left px-4 py-1.5 text-red-400 hover:bg-red-500 hover:text-white flex items-center justify-between"
                  onClick={() => {
                    setDockContextMenu({ show: false, x: 0, appId: null });
                    uninstallApp(dockAppId);
                  }}
                >
                  <span>Uninstall App</span>
                  <Trash2 size={13} />
                </button>
              </>
            )}
          </div>
        );
      })()}

      {/* Mobile Task Switcher */}
      {isMobile && openApps.length > 0 && (
        <div className="fixed top-8 left-2 right-2 h-8 z-[110] flex gap-1 overflow-x-auto bg-os-panel/90 backdrop-blur-md rounded-lg p-1 border border-os-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {openApps.map((appId) => {
            const appInfo = getAppInfo(appId);
            const isAct = activeApp === appId && !minimizedApps.includes(appId);
            return (
              <div
                key={appId}
                onClick={() => { playSystemSound('click'); focusApp(appId); }}
                className={`flex items-center gap-2 px-3 h-full rounded text-[11px] font-sans tracking-wide shrink-0 transition-all duration-150 interactive ${
                  isAct ? 'bg-[#0058d0] text-white font-medium shadow' : 'bg-os-surface/60 text-os-muted'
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
      {openApps.map((appId) => {
        const info = getAppInfo(appId);
        const reg = APP_REGISTRY.find((a) => a.id === appId);
        const content = renderAppContent(appId);
        if (!content || !info) return null;

        return (
          <DesktopWindow
            key={appId}
            id={appId}
            title={info.title || info.label}
            icon={info.icon}
            zIndex={getWindowZIndex(appId)}
            windowCommand={windowCommand}
            defaultSize={reg?.defaultSize}
            isActive={activeApp === appId}
            isMinimized={minimizedApps.includes(appId)}
            isMobile={isMobile}
            onFocus={() => focusApp(appId)}
            onMinimize={() => handleMinimizeApp(appId)}
            onClose={() => handleCloseApp(appId)}
          >
            <AppErrorBoundary appName={info.title || info.label} resetKey={appId}>
              {content}
            </AppErrorBoundary>
          </DesktopWindow>
        );
      })}

      {/* Original macOS Dock */}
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
