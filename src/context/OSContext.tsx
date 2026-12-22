'use client';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  APP_REGISTRY,
  INSTALLED_APPS_KEY,
  getDefaultInstalledIds,
  getAppById,
  type AppDefinition,
} from '@/lib/appRegistry';
import { WALLPAPERS, notifyOS } from '@/lib/portfolioData';

export type ThemeMode = 'Dark' | 'Light' | 'Midnight';
export type HotCornerAction = 'none' | 'mission-control' | 'launchpad' | 'lock' | 'screensaver' | 'desktop';

export interface HotCornersConfig {
  topLeft: HotCornerAction;
  topRight: HotCornerAction;
  bottomLeft: HotCornerAction;
  bottomRight: HotCornerAction;
}

export interface OsNotificationItem {
  id: number;
  title: string;
  message: string;
  variant: 'info' | 'success' | 'warning';
  timestamp: number;
}

export interface QuickLookItem {
  title: string;
  subtitle: string;
  kind: 'code' | 'pdf' | 'project' | 'app';
  content?: string;
  url?: string;
  appId?: string;
}

interface OSContextValue {
  installedAppIds: string[];
  installedApps: AppDefinition[];
  isAppInstalled: (id: string) => boolean;
  installApp: (id: string) => void;
  uninstallApp: (id: string) => void;
  installManyApps: (ids: string[]) => void;

  activeApp: string | null;
  setActiveApp: React.Dispatch<React.SetStateAction<string | null>>;
  openApps: string[];
  setOpenApps: React.Dispatch<React.SetStateAction<string[]>>;
  minimizedApps: string[];
  setMinimizedApps: React.Dispatch<React.SetStateAction<string[]>>;
  windowOrder: string[];
  setWindowOrder: React.Dispatch<React.SetStateAction<string[]>>;

  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  desktopWpIdx: number;
  setDesktopWpIdx: (idx: number) => void;
  lockWpIdx: number;
  setLockWpIdx: (idx: number) => void;
  brightness: number;
  setBrightness: (val: number) => void;
  volume: number;
  setVolume: (val: number) => void;
  nightShift: boolean;
  setNightShift: (val: boolean) => void;
  focusDnd: boolean;
  setFocusDnd: (val: boolean) => void;
  stageManager: boolean;
  setStageManager: (val: boolean) => void;
  lockIdleSeconds: number;
  setLockIdleSeconds: (sec: number) => void;
  hotCorners: HotCornersConfig;
  setHotCorners: (cfg: HotCornersConfig) => void;

  missionControlOpen: boolean;
  setMissionControlOpen: React.Dispatch<React.SetStateAction<boolean>>;
  notificationCenterOpen: boolean;
  setNotificationCenterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  aboutMacOpen: boolean;
  setAboutMacOpen: React.Dispatch<React.SetStateAction<boolean>>;
  forceQuitOpen: boolean;
  setForceQuitOpen: React.Dispatch<React.SetStateAction<boolean>>;
  shortcutsOpen: boolean;
  setShortcutsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  airDropOpen: boolean;
  setAirDropOpen: React.Dispatch<React.SetStateAction<boolean>>;
  quickLookItem: QuickLookItem | null;
  setQuickLookItem: React.Dispatch<React.SetStateAction<QuickLookItem | null>>;
  screenshotTriggerSeq: number;
  triggerScreenshot: () => void;

  notificationHistory: OsNotificationItem[];
  clearNotificationHistory: () => void;
}

const DEFAULT_HOT_CORNERS: HotCornersConfig = {
  topLeft: 'mission-control',
  topRight: 'none',
  bottomLeft: 'launchpad',
  bottomRight: 'screensaver',
};

const OSContext = createContext<OSContextValue | null>(null);

export function OSProvider({ children }: { children: React.ReactNode }) {
  const [installedAppIds, setInstalledAppIds] = useState<string[]>(getDefaultInstalledIds);
  const [activeApp, setActiveApp] = useState<string | null>(null);
  const [openApps, setOpenApps] = useState<string[]>([]);
  const [minimizedApps, setMinimizedApps] = useState<string[]>([]);
  const [windowOrder, setWindowOrder] = useState<string[]>([]);

  const [themeMode, setThemeModeState] = useState<ThemeMode>('Dark');
  const [desktopWpIdx, setDesktopWpIdxState] = useState(0);
  const [lockWpIdx, setLockWpIdxState] = useState(1);
  const [brightness, setBrightnessState] = useState(100);
  const [volume, setVolumeState] = useState(25);
  const [nightShift, setNightShiftState] = useState(false);
  const [focusDnd, setFocusDndState] = useState(false);
  const [stageManager, setStageManagerState] = useState(false);
  const [lockIdleSeconds, setLockIdleSecondsState] = useState(15);
  const [hotCorners, setHotCornersState] = useState<HotCornersConfig>(DEFAULT_HOT_CORNERS);

  const [missionControlOpen, setMissionControlOpen] = useState(false);
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);
  const [aboutMacOpen, setAboutMacOpen] = useState(false);
  const [forceQuitOpen, setForceQuitOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [airDropOpen, setAirDropOpen] = useState(false);
  const [quickLookItem, setQuickLookItem] = useState<QuickLookItem | null>(null);
  const [screenshotTriggerSeq, setScreenshotTriggerSeq] = useState(0);
  const [notificationHistory, setNotificationHistory] = useState<OsNotificationItem[]>([]);

  // Hydrate persisted OS preferences
  useEffect(() => {
    try {
      const savedInstalled = localStorage.getItem(INSTALLED_APPS_KEY);
      if (savedInstalled) {
        const parsed = JSON.parse(savedInstalled);
        if (Array.isArray(parsed)) {
          const coreIds = APP_REGISTRY.filter((a) => a.isCore).map((a) => a.id);
          const merged = Array.from(new Set([...coreIds, ...parsed]));
          setInstalledAppIds(merged);
        }
      } else {
        localStorage.setItem(INSTALLED_APPS_KEY, JSON.stringify(getDefaultInstalledIds()));
      }
    } catch {
      setInstalledAppIds(getDefaultInstalledIds());
    }

    const savedTheme = localStorage.getItem('pritam_os_theme');
    if (savedTheme === 'Dark' || savedTheme === 'Light' || savedTheme === 'Midnight') {
      setThemeModeState(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme.toLowerCase());
    }

    const dwp = localStorage.getItem('pritam_os_desktop_wp');
    if (dwp !== null && !isNaN(parseInt(dwp))) setDesktopWpIdxState(parseInt(dwp) % WALLPAPERS.length);

    const lwp = localStorage.getItem('pritam_os_lockscreen_wp');
    if (lwp !== null && !isNaN(parseInt(lwp))) setLockWpIdxState(parseInt(lwp) % WALLPAPERS.length);

    const vol = localStorage.getItem('pritam_os_volume');
    if (vol !== null && !isNaN(parseInt(vol))) setVolumeState(parseInt(vol));

    const ns = localStorage.getItem('pritam_os_nightshift');
    if (ns === 'true') setNightShiftState(true);

    const dnd = localStorage.getItem('pritam_os_dnd');
    if (dnd === 'true') setFocusDndState(true);

    const sm = localStorage.getItem('pritam_os_stage_manager');
    if (sm === 'true') setStageManagerState(true);

    const idle = localStorage.getItem('pritam_os_lock_idle');
    if (idle !== null && !isNaN(parseInt(idle))) setLockIdleSecondsState(parseInt(idle));

    try {
      const hc = localStorage.getItem('pritam_os_hot_corners');
      if (hc) setHotCornersState({ ...DEFAULT_HOT_CORNERS, ...JSON.parse(hc) });
    } catch {
      // ignore
    }
  }, []);

  // Keep notification history synced with os-notify
  useEffect(() => {
    const onNotify = (e: Event) => {
      const detail = (e as CustomEvent<Omit<OsNotificationItem, 'timestamp'>>).detail;
      if (!detail) return;
      setNotificationHistory((prev) => [{ ...detail, timestamp: Date.now() }, ...prev].slice(0, 30));
    };
    window.addEventListener('os-notify', onNotify);
    return () => window.removeEventListener('os-notify', onNotify);
  }, []);

  // Sync external theme / wallpaper / brightness / volume events
  useEffect(() => {
    const onTheme = (e: Event) => {
      const next = (e as CustomEvent<ThemeMode>).detail;
      if (next) {
        setThemeModeState(next);
        document.documentElement.setAttribute('data-theme', next.toLowerCase());
        localStorage.setItem('pritam_os_theme', next);
      }
    };
    const onBrightness = (e: Event) => {
      const val = (e as CustomEvent<number>).detail;
      if (typeof val === 'number') setBrightnessState(val);
    };
    const onVolume = (e: Event) => {
      const val = (e as CustomEvent<number>).detail;
      if (typeof val === 'number') setVolumeState(val);
    };
    const onSetWp = (e: Event) => {
      const idx = (e as CustomEvent<number>).detail;
      if (typeof idx === 'number') setDesktopWpIdxState(idx % WALLPAPERS.length);
    };
    const onWpUpdated = (e: Event) => {
      const idx = (e as CustomEvent<number>).detail;
      if (typeof idx === 'number') setDesktopWpIdxState(idx % WALLPAPERS.length);
    };
    const onSetLockWp = (e: Event) => {
      const idx = (e as CustomEvent<number>).detail;
      if (typeof idx === 'number') setLockWpIdxState(idx % WALLPAPERS.length);
    };

    window.addEventListener('theme-change', onTheme);
    window.addEventListener('brightness-change', onBrightness);
    window.addEventListener('volume-change', onVolume);
    window.addEventListener('set-wallpaper', onSetWp);
    window.addEventListener('wallpaper-updated', onWpUpdated);
    window.addEventListener('set-lockscreen-wallpaper', onSetLockWp);

    return () => {
      window.removeEventListener('theme-change', onTheme);
      window.removeEventListener('brightness-change', onBrightness);
      window.removeEventListener('volume-change', onVolume);
      window.removeEventListener('set-wallpaper', onSetWp);
      window.removeEventListener('wallpaper-updated', onWpUpdated);
      window.removeEventListener('set-lockscreen-wallpaper', onSetLockWp);
    };
  }, []);

  const isAppInstalled = useCallback(
    (id: string) => {
      const app = getAppById(id);
      if (app?.isCore) return true;
      return installedAppIds.includes(id);
    },
    [installedAppIds]
  );

  const installApp = useCallback((id: string) => {
    const app = getAppById(id);
    if (!app) return;
    setInstalledAppIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      localStorage.setItem(INSTALLED_APPS_KEY, JSON.stringify(next));
      return next;
    });
    notifyOS('App Store', `${app.label} has been installed.`, 'success');
  }, []);

  const installManyApps = useCallback((ids: string[]) => {
    setInstalledAppIds((prev) => {
      const next = Array.from(new Set([...prev, ...ids]));
      localStorage.setItem(INSTALLED_APPS_KEY, JSON.stringify(next));
      return next;
    });
    notifyOS('App Store', `Installed ${ids.length} applications.`, 'success');
  }, []);

  const uninstallApp = useCallback((id: string) => {
    const app = getAppById(id);
    if (!app || app.isCore) return;
    setInstalledAppIds((prev) => {
      const next = prev.filter((item) => item !== id);
      localStorage.setItem(INSTALLED_APPS_KEY, JSON.stringify(next));
      return next;
    });
    setOpenApps((prev) => prev.filter((a) => a !== id));
    setWindowOrder((prev) => prev.filter((a) => a !== id));
    setMinimizedApps((prev) => prev.filter((a) => a !== id));
    setActiveApp((prev) => (prev === id ? null : prev));
    notifyOS('App Store', `${app.label} was uninstalled.`, 'info');
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem('pritam_os_theme', mode);
    document.documentElement.setAttribute('data-theme', mode.toLowerCase());
    window.dispatchEvent(new CustomEvent('theme-change', { detail: mode }));
  }, []);

  const setDesktopWpIdx = useCallback((idx: number) => {
    const normalized = ((idx % WALLPAPERS.length) + WALLPAPERS.length) % WALLPAPERS.length;
    setDesktopWpIdxState(normalized);
    localStorage.setItem('pritam_os_desktop_wp', normalized.toString());
    window.dispatchEvent(new CustomEvent('set-wallpaper', { detail: normalized }));
    window.dispatchEvent(new CustomEvent('wallpaper-updated', { detail: normalized }));
  }, []);

  const setLockWpIdx = useCallback((idx: number) => {
    const normalized = ((idx % WALLPAPERS.length) + WALLPAPERS.length) % WALLPAPERS.length;
    setLockWpIdxState(normalized);
    localStorage.setItem('pritam_os_lockscreen_wp', normalized.toString());
    window.dispatchEvent(new CustomEvent('set-lockscreen-wallpaper', { detail: normalized }));
  }, []);

  const setBrightness = useCallback((val: number) => {
    setBrightnessState(val);
    window.dispatchEvent(new CustomEvent('brightness-change', { detail: val }));
  }, []);

  const setVolume = useCallback((val: number) => {
    setVolumeState(val);
    localStorage.setItem('pritam_os_volume', val.toString());
    window.dispatchEvent(new CustomEvent('volume-change', { detail: val }));
  }, []);

  const setNightShift = useCallback((val: boolean) => {
    setNightShiftState(val);
    localStorage.setItem('pritam_os_nightshift', String(val));
  }, []);

  const setFocusDnd = useCallback((val: boolean) => {
    setFocusDndState(val);
    localStorage.setItem('pritam_os_dnd', String(val));
  }, []);

  const setStageManager = useCallback((val: boolean) => {
    setStageManagerState(val);
    localStorage.setItem('pritam_os_stage_manager', String(val));
  }, []);

  const setLockIdleSeconds = useCallback((sec: number) => {
    setLockIdleSecondsState(sec);
    localStorage.setItem('pritam_os_lock_idle', String(sec));
  }, []);

  const setHotCorners = useCallback((cfg: HotCornersConfig) => {
    setHotCornersState(cfg);
    localStorage.setItem('pritam_os_hot_corners', JSON.stringify(cfg));
  }, []);

  const triggerScreenshot = useCallback(() => {
    setScreenshotTriggerSeq((s) => s + 1);
  }, []);

  const clearNotificationHistory = useCallback(() => {
    setNotificationHistory([]);
  }, []);

  const installedApps = APP_REGISTRY.filter((a) => a.isCore || installedAppIds.includes(a.id));

  return (
    <OSContext.Provider
      value={{
        installedAppIds,
        installedApps,
        isAppInstalled,
        installApp,
        uninstallApp,
        installManyApps,
        activeApp,
        setActiveApp,
        openApps,
        setOpenApps,
        minimizedApps,
        setMinimizedApps,
        windowOrder,
        setWindowOrder,
        themeMode,
        setThemeMode,
        desktopWpIdx,
        setDesktopWpIdx,
        lockWpIdx,
        setLockWpIdx,
        brightness,
        setBrightness,
        volume,
        setVolume,
        nightShift,
        setNightShift,
        focusDnd,
        setFocusDnd,
        stageManager,
        setStageManager,
        lockIdleSeconds,
        setLockIdleSeconds,
        hotCorners,
        setHotCorners,
        missionControlOpen,
        setMissionControlOpen,
        notificationCenterOpen,
        setNotificationCenterOpen,
        aboutMacOpen,
        setAboutMacOpen,
        forceQuitOpen,
        setForceQuitOpen,
        shortcutsOpen,
        setShortcutsOpen,
        airDropOpen,
        setAirDropOpen,
        quickLookItem,
        setQuickLookItem,
        screenshotTriggerSeq,
        triggerScreenshot,
        notificationHistory,
        clearNotificationHistory,
      }}
    >
      {children}
    </OSContext.Provider>
  );
}

export function useOS() {
  const ctx = useContext(OSContext);
  if (!ctx) {
    throw new Error('useOS must be used inside OSProvider');
  }
  return ctx;
}
