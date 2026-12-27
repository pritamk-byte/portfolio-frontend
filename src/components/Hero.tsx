'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Command, ArrowRight, Folder, EyeOff, Eye, Trash2, X, Moon, RotateCcw, Power,
  Image as ImageIcon, Wifi, WifiOff, BatteryMedium, Loader2, ShoppingBag, Camera, Check, LayoutGrid
} from 'lucide-react';
import { WALLPAPERS, notifyOS } from '@/lib/portfolioData';
import { getAppById } from '@/lib/appRegistry';
import { useOS } from '@/context/OSContext';
import DesktopWidgets, { WIDGET_CATALOG, getSavedWidgets, setSavedWidgets, type DesktopWidgetId } from './DesktopWidgets';

const EXPIRATION_TIME_MS = 60 * 60 * 1000;

const WallpaperLayer = ({ activeIdx }: { activeIdx: number }) => {
  const safeIdx = Math.max(0, Math.min(WALLPAPERS.length - 1, activeIdx));
  return (
    <div className="absolute inset-0 z-0 bg-[#121214] overflow-hidden pointer-events-none">
      {WALLPAPERS.map((wp, idx) => (
        <div
          key={wp.id}
          className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${safeIdx === idx ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
        >
          {wp.type === 'css' ? (
            <div className="absolute inset-0 w-full h-full" style={{ background: wp.gradient }} />
          ) : (
            <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('${wp.url}')` }} />
          )}
        </div>
      ))}
    </div>
  );
};

function DraggableIcon({
  item, index, isSelected, renameTarget, onClearRenameTarget, onClick, onDoubleClick, onRename, onContextMenu
}: {
  item: any;
  index: number;
  isSelected: boolean;
  renameTarget: string | null;
  onClearRenameTarget: () => void;
  onClick: (e: React.MouseEvent, id: string) => void;
  onDoubleClick: (id: string) => void;
  onRename: (id: string, newLabel: string) => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
}) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [isReady, setIsReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [renamingValue, setRenamingValue] = useState(item.label);

  const dragStart = useRef({ x: 0, y: 0 });
  const originalPos = useRef({ x: 0, y: 0 });
  const pointerDownPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const computeLayout = () => {
      const screenWidth = window.innerWidth;
      const screenHeight = window.innerHeight;
      const rightMargin = screenWidth < 768 ? 16 : 28;
      const topMargin = 48;
      const verticalSpacing = 92;
      const horizontalSpacing = 88;

      const maxPerColumn = Math.max(1, Math.floor((screenHeight - topMargin - 110) / verticalSpacing));
      const column = Math.floor(index / maxPerColumn);
      const row = index % maxPerColumn;

      setPos({
        x: Math.max(12, screenWidth - rightMargin - 76 - column * horizontalSpacing),
        y: topMargin + row * verticalSpacing
      });
      setIsReady(true);
    };

    computeLayout();
    window.addEventListener('resize', computeLayout);
    return () => window.removeEventListener('resize', computeLayout);
  }, [index]);

  useEffect(() => {
    setRenamingValue(item.label);
  }, [item.label]);

  useEffect(() => {
    if (renameTarget === item.id) {
      setIsEditing(true);
      onClearRenameTarget();
    }
  }, [renameTarget, item.id, onClearRenameTarget]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditing) return;
    e.stopPropagation();
    onClick(e as unknown as React.MouseEvent, item.id);
    setIsDragging(true);
    originalPos.current = { x: pos.x, y: pos.y };
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
    dragStart.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.current.x, e.clientY - pointerDownPos.current.y);
    if (dist < 4) return;
    let newX = e.clientX - dragStart.current.x;
    let newY = e.clientY - dragStart.current.y;
    newX = Math.max(8, Math.min(window.innerWidth - 84, newX));
    newY = Math.max(34, Math.min(window.innerHeight - 130, newY));
    setPos({ x: newX, y: newY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* ignore */ }

    const moved = Math.hypot(e.clientX - pointerDownPos.current.x, e.clientY - pointerDownPos.current.y);
    if (moved < 5) {
      setPos({ x: originalPos.current.x, y: originalPos.current.y });
      return;
    }

    const currentRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const allIcons = document.querySelectorAll('.desktop-icon');
    let hasOverlap = false;

    allIcons.forEach((icon) => {
      if (icon === e.currentTarget) return;
      const rect = icon.getBoundingClientRect();
      if (
        currentRect.left < rect.right + 12 &&
        currentRect.right > rect.left - 12 &&
        currentRect.top < rect.bottom + 12 &&
        currentRect.bottom > rect.top - 12
      ) {
        hasOverlap = true;
      }
    });

    if (hasOverlap) {
      setPos({ x: originalPos.current.x, y: originalPos.current.y });
    }
  };

  const submitRename = () => {
    setIsEditing(false);
    const trimmed = renamingValue.trim();
    if (trimmed && trimmed !== item.label) onRename(item.id, trimmed);
    else setRenamingValue(item.label);
  };

  if (!isReady) return null;

  const Icon = item.icon;

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!isEditing) onDoubleClick(item.id);
      }}
      onContextMenu={(e) => onContextMenu(e, item.id)}
      className={`absolute flex flex-col items-center gap-1 w-18 group touch-none desktop-icon ${
        isDragging ? 'cursor-grabbing z-50 transition-none' : 'cursor-default z-10 transition-all duration-200 ease-out'
      }`}
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
    >
      <div
        className={`w-13 h-13 flex items-center justify-center rounded-xl transition-all duration-150 ${
          isSelected ? 'bg-white/20 border border-white/35 shadow-lg backdrop-blur-sm' : 'bg-transparent border border-transparent group-hover:bg-white/5'
        }`}
      >
        <Icon size={30} className={`${item.color} ${item.fill || ''} drop-shadow-lg`} strokeWidth={1.6} />
      </div>

      {isEditing ? (
        <input
          type="text"
          value={renamingValue}
          autoFocus
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => setRenamingValue(e.target.value)}
          onBlur={submitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitRename();
            if (e.key === 'Escape') {
              setIsEditing(false);
              setRenamingValue(item.label);
            }
          }}
          className="w-full text-[11px] font-medium px-1 bg-blue-600 border border-blue-400 text-white rounded text-center outline-none focus:ring-0"
        />
      ) : (
        <div
          onDoubleClick={(e) => {
            if (item.isCustomFolder || item.id.startsWith('folder-')) {
              e.stopPropagation();
              setIsEditing(true);
            }
          }}
          className={`text-[11px] font-medium px-1.5 py-0.5 rounded text-center leading-tight tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] select-none w-full overflow-hidden text-ellipsis line-clamp-2 wrap-break-word ${
            isSelected ? 'bg-blue-600 text-white' : 'text-zinc-100 bg-transparent'
          }`}
        >
          {item.label}
        </div>
      )}
    </div>
  );
}

export default function Hero() {
  const { installedApps, lockIdleSeconds, triggerScreenshot, uninstallApp } = useOS();

  const [progress, setProgress] = useState<number>(0);
  const [bootStage, setBootStage] = useState<'loading' | 'login' | 'desktop'>('loading');

  const [desktopWpIdx, setDesktopWpIdx] = useState(0);
  const [lockWpIdx, setLockWpIdx] = useState(1);

  const [contextMenu, setContextMenu] = useState<{ show: boolean; x: number; y: number; targetId: string | null }>({ show: false, x: 0, y: 0, targetId: null });
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [isSubmittingLogin, setIsSubmittingLogin] = useState(false);

  // LOCK SCREEN & SCREENSAVER STATE
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [isScreensaverActive, setIsScreensaverActive] = useState(false);
  const isScreensaverRef = useRef(false);
  isScreensaverRef.current = isScreensaverActive;
  const [currentTime, setCurrentTime] = useState(new Date());
  const passwordInputRef = useRef<HTMLInputElement>(null);

  // STATUS & POWER
  const [batteryLevel, setBatteryLevel] = useState(100);
  const [isOnline, setIsOnline] = useState(true);
  const [isAsleep, setIsAsleep] = useState(false);
  const [isShuttingDown, setIsShuttingDown] = useState(false);
  const [isPoweredOff, setIsPoweredOff] = useState(false);

  const [showIcons, setShowIcons] = useState(true);
  const [showDock, setShowDock] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [customFolders, setCustomFolders] = useState<any[]>([]);
  const [activeWidgets, setActiveWidgets] = useState<DesktopWidgetId[]>(['clock']);

  const loadCustomFolders = () => {
    const savedCustomIcons = localStorage.getItem('pritam_os_custom_folders');
    if (savedCustomIcons) {
      try {
        const parsed = JSON.parse(savedCustomIcons);
        setCustomFolders(parsed.map((folder: any) => ({ ...folder, icon: Folder })));
      } catch {
        setCustomFolders([]);
      }
    } else {
      setCustomFolders([]);
    }
  };

  const icons = useMemo(() => {
    const appIcons = installedApps
      .filter((a) => a.showOnDesktop !== false)
      .map((a) => ({
        id: a.id,
        label: a.label,
        icon: a.icon,
        color: a.color,
        fill: a.fill || '',
        isCustomFolder: false,
      }));
    return [...appIcons, ...customFolders];
  }, [installedApps, customFolders]);

  useEffect(() => {
    const checkViewport = () => setIsMobile(window.innerWidth < 768);
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  useEffect(() => {
    if (bootStage !== 'desktop') return;
    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (roomParam && roomParam.trim()) {
      const t = setTimeout(() => {
        window.dispatchEvent(new CustomEvent('launch-app', { detail: 'gamehub' }));
      }, 250);
      return () => clearTimeout(t);
    }
  }, [bootStage]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        setBatteryLevel(Math.round(battery.level * 100));
        battery.addEventListener('levelchange', () => setBatteryLevel(Math.round(battery.level * 100)));
      }).catch(() => {});
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeString = currentTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const secondsString = currentTime.toLocaleTimeString('en-US', { second: '2-digit' }).slice(-2);
  const dateString = currentTime.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const longDateString = currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  // LOCK SCREEN INACTIVITY TIMER -> SMOOTH AMBIENT SCREENSAVER
  useEffect(() => {
    if (bootStage !== 'login' || showPasswordPrompt || isAsleep || isPoweredOff || isShuttingDown) {
      setIsScreensaverActive(false);
      return;
    }

    let idleTimer: ReturnType<typeof setTimeout>;
    const startTimer = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        setIsScreensaverActive(true);
      }, Math.max(5, lockIdleSeconds) * 1000);
    };

    const wakeActivity = () => {
      if (isScreensaverRef.current) setIsScreensaverActive(false);
      startTimer();
    };

    startTimer();
    window.addEventListener('mousemove', wakeActivity);
    window.addEventListener('keydown', wakeActivity);
    window.addEventListener('pointerdown', wakeActivity);
    window.addEventListener('touchstart', wakeActivity);

    return () => {
      clearTimeout(idleTimer);
      window.removeEventListener('mousemove', wakeActivity);
      window.removeEventListener('keydown', wakeActivity);
      window.removeEventListener('pointerdown', wakeActivity);
      window.removeEventListener('touchstart', wakeActivity);
    };
  }, [bootStage, showPasswordPrompt, isAsleep, isPoweredOff, isShuttingDown, lockIdleSeconds]);

  useEffect(() => {
    if (!isAsleep) return;
    const wakeUp = () => setIsAsleep(false);
    const timeoutId = setTimeout(() => {
      window.addEventListener('keydown', wakeUp);
      window.addEventListener('mousemove', wakeUp);
      window.addEventListener('click', wakeUp);
    }, 300);

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('keydown', wakeUp);
      window.removeEventListener('mousemove', wakeUp);
      window.removeEventListener('click', wakeUp);
    };
  }, [isAsleep]);

  useEffect(() => {
    const handleAnyKey = (e: KeyboardEvent) => {
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
      if (bootStage === 'login' && !isAsleep && !isPoweredOff && !isShuttingDown) {
        if (isScreensaverActive) {
          setIsScreensaverActive(false);
          return;
        }
        if (!showPasswordPrompt) {
          setShowPasswordPrompt(true);
        } else if (e.key === 'Escape') {
          setShowPasswordPrompt(false);
        }
      }
    };
    window.addEventListener('keydown', handleAnyKey);
    return () => window.removeEventListener('keydown', handleAnyKey);
  }, [bootStage, showPasswordPrompt, isScreensaverActive, isAsleep, isPoweredOff, isShuttingDown]);

  useEffect(() => {
    if (showPasswordPrompt && passwordInputRef.current) {
      setTimeout(() => passwordInputRef.current?.focus(), 350);
    }
  }, [showPasswordPrompt]);

  useEffect(() => {
    const savedDWP = localStorage.getItem('pritam_os_desktop_wp');
    if (savedDWP !== null) {
      const idx = parseInt(savedDWP);
      if (!isNaN(idx)) setDesktopWpIdx(idx % WALLPAPERS.length);
    }

    const savedLWP = localStorage.getItem('pritam_os_lockscreen_wp');
    if (savedLWP !== null) {
      const idx = parseInt(savedLWP);
      if (!isNaN(idx)) setLockWpIdx(idx % WALLPAPERS.length);
    }

    const savedIcons = localStorage.getItem('pritam_os_show_icons');
    if (savedIcons !== null) setShowIcons(savedIcons === 'true');

    const savedDock = localStorage.getItem('pritam_os_show_dock');
    if (savedDock !== null) {
      setShowDock(savedDock === 'true');
      setTimeout(() => window.dispatchEvent(new CustomEvent('toggle-dock', { detail: savedDock === 'true' })), 500);
    }

    loadCustomFolders();
    setActiveWidgets(getSavedWidgets());
    const syncWidgets = () => setActiveWidgets(getSavedWidgets());
    window.addEventListener('desktop-widgets-updated', syncWidgets);

    const lastActive = localStorage.getItem('pritam_os_last_active');
    const now = Date.now();

    if (lastActive && (now - parseInt(lastActive) < EXPIRATION_TIME_MS)) {
      localStorage.setItem('pritam_os_last_active', now.toString());
      setProgress(100);
      setBootStage('desktop');
      setTimeout(() => window.dispatchEvent(new Event('system-unlock')), 100);
    } else {
      localStorage.removeItem('pritam_os_last_active');
    }

    const handleNextDesktopWp = () => {
      setDesktopWpIdx((prev) => {
        const next = (prev + 1) % WALLPAPERS.length;
        window.dispatchEvent(new CustomEvent('wallpaper-updated', { detail: next }));
        return next;
      });
    };
    const handleSetDesktopWp = (e: Event) => {
      const idx = (e as CustomEvent<number>).detail;
      if (typeof idx === 'number') setDesktopWpIdx(idx % WALLPAPERS.length);
    };
    const handleSetLockWp = (e: Event) => {
      const idx = (e as CustomEvent<number>).detail;
      if (typeof idx === 'number') setLockWpIdx(idx % WALLPAPERS.length);
    };
    const handleToggleIconsEvt = () => {
      setShowIcons((prev) => {
        const next = !prev;
        localStorage.setItem('pritam_os_show_icons', String(next));
        return next;
      });
    };
    const handleSetIconsVisible = (e: Event) => setShowIcons((e as CustomEvent<boolean>).detail);
    const handleRequestToggleDock = () => {
      setShowDock((prev) => {
        const next = !prev;
        localStorage.setItem('pritam_os_show_dock', String(next));
        window.dispatchEvent(new CustomEvent('toggle-dock', { detail: next }));
        return next;
      });
    };
    const handleToggleDockSync = (e: Event) => setShowDock((e as CustomEvent<boolean>).detail);
    const handleSystemLock = () => {
      localStorage.removeItem('pritam_os_last_active');
      setBootStage('login');
      setShowPasswordPrompt(false);
      setIsScreensaverActive(false);
      setIsSubmittingLogin(false);
      window.dispatchEvent(new Event('system-lock-triggered'));
    };
    const handleSystemSleep = () => setIsAsleep(true);
    const handleSystemShutdown = () => {
      localStorage.removeItem('pritam_os_last_active');
      window.dispatchEvent(new Event('system-lock-triggered'));
      setIsShuttingDown(true);
      setTimeout(() => {
        setIsShuttingDown(false);
        setIsPoweredOff(true);
      }, 2200);
    };
    const handleSystemRestart = () => {
      localStorage.removeItem('pritam_os_last_active');
      window.dispatchEvent(new Event('system-lock-triggered'));
      setIsShuttingDown(true);
      setTimeout(() => window.location.reload(), 1800);
    };

    window.addEventListener('sync-folders', loadCustomFolders);
    window.addEventListener('next-wallpaper', handleNextDesktopWp);
    window.addEventListener('set-wallpaper', handleSetDesktopWp);
    window.addEventListener('set-lockscreen-wallpaper', handleSetLockWp);
    window.addEventListener('toggle-icons', handleToggleIconsEvt);
    window.addEventListener('set-icons-visible', handleSetIconsVisible);
    window.addEventListener('request-toggle-dock', handleRequestToggleDock);
    window.addEventListener('toggle-dock', handleToggleDockSync);
    window.addEventListener('system-lock', handleSystemLock);
    window.addEventListener('system-sleep', handleSystemSleep);
    window.addEventListener('system-shutdown', handleSystemShutdown);
    window.addEventListener('system-restart', handleSystemRestart);

    return () => {
      window.removeEventListener('sync-folders', loadCustomFolders);
      window.removeEventListener('next-wallpaper', handleNextDesktopWp);
      window.removeEventListener('set-wallpaper', handleSetDesktopWp);
      window.removeEventListener('set-lockscreen-wallpaper', handleSetLockWp);
      window.removeEventListener('toggle-icons', handleToggleIconsEvt);
      window.removeEventListener('set-icons-visible', handleSetIconsVisible);
      window.removeEventListener('request-toggle-dock', handleRequestToggleDock);
      window.removeEventListener('toggle-dock', handleToggleDockSync);
      window.removeEventListener('system-lock', handleSystemLock);
      window.removeEventListener('system-sleep', handleSystemSleep);
      window.removeEventListener('system-shutdown', handleSystemShutdown);
      window.removeEventListener('system-restart', handleSystemRestart);
      window.removeEventListener('desktop-widgets-updated', syncWidgets);
    };
  }, []);

  useEffect(() => {
    const handleCreateFolderEvt = () => {
      const folderId = `folder-${Date.now()}`;
      const newFolder = { id: folderId, label: 'Untitled Folder', icon: Folder, color: 'text-blue-400', fill: 'fill-blue-400/20', isCustomFolder: true };
      setCustomFolders((prev) => {
        const updated = [...prev, newFolder];
        const serializable = updated.map((f) => ({ id: f.id, label: f.label, color: f.color, fill: f.fill, isCustomFolder: true }));
        localStorage.setItem('pritam_os_custom_folders', JSON.stringify(serializable));
        return updated;
      });
    };
    window.addEventListener('create-folder', handleCreateFolderEvt);
    return () => window.removeEventListener('create-folder', handleCreateFolderEvt);
  }, []);

  useEffect(() => {
    localStorage.setItem('pritam_os_desktop_wp', desktopWpIdx.toString());
  }, [desktopWpIdx]);

  useEffect(() => {
    localStorage.setItem('pritam_os_lockscreen_wp', lockWpIdx.toString());
  }, [lockWpIdx]);

  useEffect(() => {
    if (bootStage !== 'loading') return;
    const lastActive = localStorage.getItem('pritam_os_last_active');
    if (lastActive && (Date.now() - parseInt(lastActive) < EXPIRATION_TIME_MS)) return;

    const interval = setInterval(() => {
      setProgress((prev: number) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => setBootStage('login'), 350);
          return 100;
        }
        return prev + Math.floor(Math.random() * 22) + 8;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [bootStage]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape' && contextMenu.show) {
        setContextMenu((prev) => ({ ...prev, show: false }));
      }
      if (bootStage !== 'desktop') return;
      const target = e.target as HTMLElement | null;
      const tag = document.activeElement?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable ||
        target?.closest('.desktop-window')
      ) return;

      if (e.key === 'Enter' && selectedIcon) {
        launchApp(selectedIcon);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIcon && selectedIcon.startsWith('folder-')) {
        handleDeleteFolder(selectedIcon);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIcon, bootStage, contextMenu.show]);

  useEffect(() => {
    const closeMenu = () => setContextMenu((prev) => ({ ...prev, show: false }));
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  const handleDesktopContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (bootStage !== 'desktop') return;
    const x = Math.min(e.clientX, window.innerWidth - 240);
    const y = Math.min(e.clientY, window.innerHeight - 280);
    setContextMenu({ show: true, x, y, targetId: null });
  };

  const handleIconContextMenu = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (bootStage !== 'desktop') return;
    const x = Math.min(e.clientX, window.innerWidth - 220);
    const y = Math.min(e.clientY, window.innerHeight - 160);
    setContextMenu({ show: true, x, y, targetId: id });
    setSelectedIcon(id);
  };

  const handleLogin = () => {
    if (isSubmittingLogin || bootStage !== 'login') return;
    setIsSubmittingLogin(true);
    localStorage.setItem('pritam_os_last_active', Date.now().toString());

    setTimeout(() => {
      setBootStage('desktop');
      setShowPasswordPrompt(false);
      setIsScreensaverActive(false);
      setIsSubmittingLogin(false);
      window.dispatchEvent(new Event('system-unlock'));
      setTimeout(() => window.dispatchEvent(new CustomEvent('launch-app', { detail: 'profile' })), 600);
    }, 250);
  };

  const launchApp = (appId: string) => {
    window.dispatchEvent(new CustomEvent('launch-app', { detail: appId }));
    setSelectedIcon(null);
  };

  // Single click selects; double-click opens
  const handleIconClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSelectedIcon(id);
  };

  const toggleWidget = (widgetId: DesktopWidgetId) => {
    const curr = getSavedWidgets();
    const next = curr.includes(widgetId) ? curr.filter((w) => w !== widgetId) : [...curr, widgetId];
    setSavedWidgets(next);
    setActiveWidgets(next);
  };

  const toggleIcons = () => {
    const newVal = !showIcons;
    setShowIcons(newVal);
    localStorage.setItem('pritam_os_show_icons', String(newVal));
  };

  const toggleDock = () => {
    const newVal = !showDock;
    setShowDock(newVal);
    localStorage.setItem('pritam_os_show_dock', String(newVal));
    window.dispatchEvent(new CustomEvent('toggle-dock', { detail: newVal }));
  };

  const createNewFolder = () => {
    window.dispatchEvent(new Event('create-folder'));
    notifyOS('Desktop', 'Created Untitled Folder', 'success');
  };

  const handleRenameFolder = (id: string, newLabel: string) => {
    setCustomFolders((prev) => {
      const updated = prev.map((icon) => (icon.id === id ? { ...icon, label: newLabel } : icon));
      const serializable = updated.map((f) => ({ id: f.id, label: f.label, color: f.color, fill: f.fill, isCustomFolder: true }));
      localStorage.setItem('pritam_os_custom_folders', JSON.stringify(serializable));
      return updated;
    });
  };

  const handleDeleteFolder = (id: string) => {
    if (!id.startsWith('folder-')) return;
    const folderToDelete = customFolders.find((icon) => icon.id === id);
    if (!folderToDelete) return;

    const recycled = JSON.parse(localStorage.getItem('pritam_os_recycled_items') || '[]');
    recycled.push({
      id: folderToDelete.id,
      label: folderToDelete.label,
      color: folderToDelete.color,
      fill: folderToDelete.fill,
      isCustomFolder: true,
      deletedAt: Date.now()
    });
    localStorage.setItem('pritam_os_recycled_items', JSON.stringify(recycled));

    setCustomFolders((prev) => {
      const updated = prev.filter((icon) => icon.id !== id);
      const serializable = updated.map((f) => ({ id: f.id, label: f.label, color: f.color, fill: f.fill, isCustomFolder: true }));
      localStorage.setItem('pritam_os_custom_folders', JSON.stringify(serializable));
      return updated;
    });

    if (selectedIcon === id) setSelectedIcon(null);
    setContextMenu({ show: false, x: 0, y: 0, targetId: null });
    window.dispatchEvent(new Event('trash-emptied'));
    notifyOS('Recycle Bin', `Moved "${folderToDelete.label}" to Trash`, 'info');
  };

  const handleEmptyTrash = () => {
    localStorage.setItem('pritam_os_recycled_items', '[]');
    setContextMenu({ show: false, x: 0, y: 0, targetId: null });
    window.dispatchEvent(new Event('trash-emptied'));
    notifyOS('Recycle Bin', 'Trash emptied', 'success');
  };

  const handlePowerOn = () => {
    setIsPoweredOff(false);
    setIsSubmittingLogin(false);
    setBootStage('loading');
    setProgress(0);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-0 bg-black overflow-hidden select-none"
        onContextMenu={handleDesktopContextMenu}
        onClick={() => setSelectedIcon(null)}
      >
        <WallpaperLayer activeIdx={desktopWpIdx} />

        <DesktopWidgets visible={bootStage === 'desktop'} />

        <div className={`absolute inset-0 z-10 transition-opacity duration-300 ${bootStage === 'desktop' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
          {showIcons && (
            isMobile ? (
              <div className="w-full h-full overflow-y-auto pt-12 pb-28 px-4 grid grid-cols-4 gap-x-2 gap-y-4 content-start pointer-events-auto">
                {icons.map((item) => {
                  const IconComponent = item.icon;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        launchApp(item.id);
                      }}
                      className="flex flex-col items-center justify-start gap-1.5 p-1.5 rounded-2xl active:scale-90 transition-transform"
                    >
                      <div className="w-[52px] h-[52px] rounded-2xl bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
                        <IconComponent size={28} className={`${item.color} ${item.fill || ''}`} strokeWidth={1.65} />
                      </div>
                      <span className="text-[11px] font-medium text-white text-center leading-tight line-clamp-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="relative w-full h-full pointer-events-auto">
                {icons.map((item, index) => (
                  <DraggableIcon
                    key={item.id}
                    item={item}
                    index={index}
                    isSelected={selectedIcon === item.id}
                    renameTarget={renameTarget}
                    onClearRenameTarget={() => setRenameTarget(null)}
                    onClick={handleIconClick}
                    onDoubleClick={() => launchApp(item.id)}
                    onRename={handleRenameFolder}
                    onContextMenu={handleIconContextMenu}
                  />
                ))}
              </div>
            )
          )}
        </div>

        {contextMenu.show && bootStage === 'desktop' && (
          <div
            className="fixed z-[9999] w-56 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-xl shadow-2xl py-1.5 text-[12px] font-sans text-os-text"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          >
            {contextMenu.targetId === 'trash' ? (
              <>
                <button onClick={() => launchApp('trash')} className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white">Open</button>
                <div className="h-px bg-os-border my-1"></div>
                <button onClick={handleEmptyTrash} className="w-full text-left px-4 py-1.5 text-red-400 hover:bg-red-500 hover:text-white flex items-center justify-between">
                  Empty Recycle Bin <Trash2 size={14} />
                </button>
              </>
            ) : contextMenu.targetId ? (() => {
              const targetApp = getAppById(contextMenu.targetId!);
              const isOptionalApp = Boolean(targetApp && !targetApp.isCore);
              return (
                <>
                  <button onClick={() => launchApp(contextMenu.targetId!)} className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white">
                    Open
                  </button>
                  <button
                    onClick={() => {
                      const target = icons.find((i) => i.id === contextMenu.targetId);
                      const infoDetail = targetApp
                        ? `${targetApp.title} (${targetApp.category}) • v${targetApp.version} • ${targetApp.sizeLabel} • ${targetApp.isCore ? 'Core App' : 'Optional'}`
                        : `${target?.label || contextMenu.targetId} — Desktop Folder`;
                      notifyOS('Get Info', infoDetail, 'info');
                    }}
                    className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white"
                  >
                    Get Info
                  </button>
                  {isOptionalApp && (
                    <>
                      <div className="h-px bg-os-border my-1"></div>
                      <button
                        onClick={() => {
                          const id = contextMenu.targetId!;
                          if (selectedIcon === id) setSelectedIcon(null);
                          setContextMenu({ show: false, x: 0, y: 0, targetId: null });
                          uninstallApp(id);
                        }}
                        className="w-full text-left px-4 py-1.5 text-red-400 hover:bg-red-500 hover:text-white flex items-center justify-between"
                      >
                        Uninstall App <Trash2 size={14} />
                      </button>
                    </>
                  )}
                  {contextMenu.targetId.startsWith('folder-') && (
                    <>
                      <button onClick={() => setRenameTarget(contextMenu.targetId)} className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white">Rename</button>
                      <div className="h-px bg-os-border my-1"></div>
                      <button onClick={() => handleDeleteFolder(contextMenu.targetId!)} className="w-full text-left px-4 py-1.5 text-red-400 hover:bg-red-500 hover:text-white flex items-center justify-between">
                        Move to Trash <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </>
              );
            })() : (
              <>
                <button onClick={createNewFolder} className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white">New Folder</button>
                <button onClick={() => launchApp('appstore')} className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white flex items-center gap-2">
                  <ShoppingBag size={12} /> App Store...
                </button>
                <button onClick={() => window.dispatchEvent(new Event('open-spotlight'))} className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white flex justify-between items-center">
                  <span>Spotlight Search</span><span className="text-[10px] opacity-60 font-mono tracking-widest">⌘K</span>
                </button>
                <button onClick={() => window.dispatchEvent(new Event('open-launchpad'))} className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white">
                  Open Launchpad
                </button>
                <button onClick={triggerScreenshot} className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white flex items-center gap-2">
                  <Camera size={12} /> Take Screenshot
                </button>
                <div className="h-px bg-os-border my-1"></div>
                <div className="px-4 py-1 opacity-50 font-semibold text-[10px] tracking-wider uppercase">View</div>
                <button className="w-full text-left px-4 py-1 hover:bg-[#0058d0] hover:text-white flex justify-between items-center group" onClick={toggleIcons}>
                  <span>{showIcons ? 'Hide Desktop Icons' : 'Show Desktop Icons'}</span>
                  {showIcons ? <EyeOff size={12} className="opacity-60 group-hover:opacity-100" /> : <Eye size={12} className="opacity-60 group-hover:opacity-100" />}
                </button>
                <button className="w-full text-left px-4 py-1 hover:bg-[#0058d0] hover:text-white flex justify-between items-center group" onClick={toggleDock}>
                  <span>{showDock ? 'Hide Dock' : 'Show Dock'}</span>
                  {showDock ? <EyeOff size={12} className="opacity-60 group-hover:opacity-100" /> : <Eye size={12} className="opacity-60 group-hover:opacity-100" />}
                </button>
                <div className="px-4 py-1 opacity-50 font-semibold text-[10px] tracking-wider uppercase flex items-center gap-1.5">
                  <LayoutGrid size={10} /> Desktop Widgets
                </div>
                {WIDGET_CATALOG.map((w) => {
                  const enabled = activeWidgets.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      className="w-full text-left px-4 py-1 hover:bg-[#0058d0] hover:text-white flex justify-between items-center"
                      onClick={() => toggleWidget(w.id)}
                    >
                      <span>{w.label}</span>
                      {enabled && <Check size={12} className="text-emerald-400" />}
                    </button>
                  );
                })}
                <div className="h-px bg-os-border my-1"></div>
                <div className="px-4 py-1 opacity-50 font-semibold text-[10px] tracking-wider uppercase">Wallpaper</div>
                <button onClick={() => window.dispatchEvent(new Event('next-wallpaper'))} className="w-full text-left px-4 py-1 hover:bg-[#0058d0] hover:text-white flex justify-between items-center">
                  <span>Next Background</span><span className="opacity-60 text-[10px] truncate max-w-24 text-right">{WALLPAPERS[(desktopWpIdx + 1) % WALLPAPERS.length].name}</span>
                </button>
                <button
                  onClick={() => {
                    launchApp('settings');
                    setTimeout(() => window.dispatchEvent(new CustomEvent('settings-tab', { detail: 'wallpaper' })), 50);
                  }}
                  className="w-full text-left px-4 py-1 hover:bg-[#0058d0] hover:text-white"
                >
                  Change Wallpaper...
                </button>
                <div className="h-px bg-os-border my-1"></div>
                <button className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white" onClick={() => launchApp('terminal')}>Open Terminal</button>
                <button className="w-full text-left px-4 py-1.5 hover:bg-[#0058d0] hover:text-white" onClick={() => window.location.reload()}>Refresh Workspace</button>
              </>
            )}
          </div>
        )}
      </div>

      {/* SLEEP */}
      {isAsleep && (
        <div
          className="fixed inset-0 z-[99999] bg-black cursor-default"
          onMouseMove={() => setIsAsleep(false)}
          onClick={() => setIsAsleep(false)}
          onTouchStart={() => setIsAsleep(false)}
        />
      )}

      {/* SHUTTING DOWN */}
      {isShuttingDown && (
        <div className="fixed inset-0 z-[99999] bg-black flex flex-col items-center justify-center transition-opacity duration-500">
          <Loader2 className="animate-spin text-zinc-500 mb-6" size={40} />
          <p className="text-zinc-400 font-medium tracking-widest uppercase text-xs animate-pulse">Shutting Down...</p>
        </div>
      )}

      {/* POWER OFF */}
      {isPoweredOff && (
        <div className="fixed inset-0 z-[99999] bg-black flex items-center justify-center transition-opacity duration-1000">
          <button onClick={handlePowerOn} className="text-white/25 hover:text-white/90 transition-all flex flex-col items-center gap-4">
            <Power size={48} />
            <span className="text-xs font-medium tracking-widest uppercase animate-pulse">Power On</span>
          </button>
        </div>
      )}

      {/* BOOT SCREEN */}
      {bootStage === 'loading' && (
        <div className="fixed inset-0 z-[99999] bg-black flex flex-col items-center justify-center">
          <Command size={56} className="text-zinc-100 mb-12 drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]" strokeWidth={1.5} />
          <div className="w-48 h-1 bg-zinc-800 rounded-full overflow-hidden">
            <div className="h-full bg-zinc-200 transition-all duration-150 ease-out" style={{ width: `${progress}%` }}></div>
          </div>
        </div>
      )}

      {/* LOCK SCREEN + INACTIVITY SCREENSAVER */}
      <div
        className={`fixed inset-0 z-[99998] flex flex-col items-center transition-all duration-1000 ease-in-out ${
          bootStage === 'login' ? 'opacity-100 pointer-events-auto scale-100' : 'opacity-0 pointer-events-none scale-105'
        }`}
        onClick={() => {
          if (isScreensaverActive) {
            setIsScreensaverActive(false);
            return;
          }
          if (bootStage === 'login' && !showPasswordPrompt && !isAsleep && !isShuttingDown && !isPoweredOff) {
            setShowPasswordPrompt(true);
          }
        }}
      >
        <WallpaperLayer activeIdx={lockWpIdx} />

        {/* Ambient Screensaver */}
        <div
          className={`absolute inset-0 z-30 flex flex-col items-center justify-center transition-opacity duration-1000 pointer-events-none ${
            isScreensaverActive ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 20% 25%, rgba(16,185,129,0.28), transparent 45%), radial-gradient(circle at 80% 30%, rgba(56,189,248,0.28), transparent 48%), radial-gradient(circle at 50% 80%, rgba(168,85,247,0.3), transparent 52%), #05070e',
          }}
        >
          <div className="text-center px-6">
            <div className="text-sm sm:text-base font-medium tracking-[0.25em] uppercase text-white/60 mb-3">
              {longDateString}
            </div>
            <div className="text-[76px] sm:text-[118px] leading-none font-bold tracking-tighter text-white/95 drop-shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
              {timeString}
              <span className="text-2xl sm:text-3xl font-light text-white/50 ml-2">{secondsString}</span>
            </div>
            <div className="mt-8 text-xs text-white/50 tracking-widest uppercase animate-pulse">
              Ambient Screensaver • Move mouse or press any key to wake
            </div>
          </div>
        </div>

        <div className={`absolute inset-0 transition-all duration-700 ease-in-out z-10 ${showPasswordPrompt ? 'backdrop-blur-3xl bg-black/40' : 'backdrop-blur-none bg-black/15'}`}></div>

        <div className={`z-20 mt-16 sm:mt-24 flex flex-col items-center transition-all duration-700 ease-in-out ${showPasswordPrompt || isScreensaverActive ? 'scale-75 -translate-y-12 opacity-0' : 'scale-100 translate-y-0 opacity-100'}`}>
          <div className="text-lg sm:text-2xl text-white font-medium drop-shadow-md select-none">{dateString}</div>
          <div className="text-[70px] sm:text-[100px] leading-none font-bold text-white tracking-tighter drop-shadow-xl select-none mt-2">{timeString}</div>
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          className={`z-20 absolute top-1/2 -translate-y-1/2 flex flex-col items-center justify-center transition-all duration-500 ease-in-out transform ${
            showPasswordPrompt ? 'opacity-100 scale-100 visible' : 'opacity-0 scale-95 invisible'
          }`}
        >
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-tr from-zinc-700 to-zinc-500 flex items-center justify-center border-2 border-white/20 shadow-2xl mb-4 overflow-hidden">
            <span className="text-2xl sm:text-3xl text-white font-medium drop-shadow-md">P</span>
          </div>
          <h1 className="text-lg sm:text-xl font-semibold text-white drop-shadow-lg select-none mb-4">Pritam Poddar</h1>

          <form onSubmit={(e) => { e.preventDefault(); handleLogin(); }} className="relative flex items-center group">
            <input
              ref={passwordInputRef}
              type="password"
              placeholder="Press Enter to Unlock"
              className="w-52 h-8 rounded-full bg-white/15 border border-white/25 px-4 text-xs text-white placeholder:text-white/60 backdrop-blur-md outline-none focus:bg-white/25 focus:border-white/50 transition-all pr-8 tracking-wide text-center"
            />
            <button type="submit" disabled={isSubmittingLogin} className="absolute right-1 w-6 h-6 rounded-full bg-white/25 flex items-center justify-center hover:bg-white/40 transition-colors">
              {isSubmittingLogin ? <Loader2 size={12} className="text-white animate-spin" /> : <ArrowRight size={12} className="text-white" />}
            </button>
          </form>
          <div className="text-[10px] text-white/60 mt-2.5 font-medium text-center">Guest session — press Enter or click arrow</div>
        </div>

        <div className={`absolute bottom-8 right-8 sm:bottom-12 sm:right-12 z-20 flex flex-col sm:flex-row items-end sm:items-center gap-4 transition-all duration-500 ${showPasswordPrompt || isScreensaverActive ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'}`}>
          <div className="flex items-center gap-3 text-white/90 bg-black/25 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 shadow-lg">
            {isOnline ? <Wifi size={16} /> : <WifiOff size={16} className="opacity-50" />}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold">{batteryLevel}%</span>
              <BatteryMedium size={16} />
            </div>
          </div>

          <div className="flex items-center gap-2 bg-black/25 backdrop-blur-md p-1.5 rounded-full border border-white/10 shadow-lg">
            <button onClick={(e) => { e.stopPropagation(); setLockWpIdx((p) => (p + 1) % WALLPAPERS.length); }} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 text-white transition-colors" title="Change Lockscreen Wallpaper">
              <ImageIcon size={14} />
            </button>
            <button onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new Event('system-sleep')); }} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 text-white transition-colors" title="Sleep">
              <Moon size={14} />
            </button>
            <button onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new Event('system-restart')); }} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 text-white transition-colors" title="Restart">
              <RotateCcw size={14} />
            </button>
            <button onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new Event('system-shutdown')); }} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-red-500/80 text-white transition-colors" title="Shut Down">
              <Power size={14} />
            </button>
          </div>
        </div>

        {!showPasswordPrompt && !isScreensaverActive && (
          <div className="absolute bottom-12 z-20 text-[10px] sm:text-xs font-medium text-white/80 tracking-wide animate-pulse cursor-default select-none">
            Click or press any key to unlock
          </div>
        )}

        {showPasswordPrompt && (
          <div className="absolute bottom-12 z-20">
            <button
              onClick={(e) => { e.stopPropagation(); setShowPasswordPrompt(false); }}
              className="flex items-center justify-center w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md transition-colors border border-white/15 shadow-lg"
            >
              <X size={16} className="text-white" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
