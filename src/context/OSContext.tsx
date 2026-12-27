'use client';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  APP_REGISTRY,
  INSTALLED_APPS_KEY,
  getDefaultInstalledIds,
  getAppById,
  type AppDefinition,
} from '@/lib/appRegistry';
import { notifyOS } from '@/lib/portfolioData';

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

  lockIdleSeconds: number;
  setLockIdleSeconds: (sec: number) => void;

  screenshotTriggerSeq: number;
  triggerScreenshot: () => void;
}

const OSContext = createContext<OSContextValue | null>(null);

export function OSProvider({ children }: { children: React.ReactNode }) {
  const [installedAppIds, setInstalledAppIds] = useState<string[]>(getDefaultInstalledIds);
  const [activeApp, setActiveApp] = useState<string | null>(null);
  const [openApps, setOpenApps] = useState<string[]>([]);
  const [minimizedApps, setMinimizedApps] = useState<string[]>([]);
  const [windowOrder, setWindowOrder] = useState<string[]>([]);
  const [lockIdleSeconds, setLockIdleSecondsState] = useState(15);
  const [screenshotTriggerSeq, setScreenshotTriggerSeq] = useState(0);

  useEffect(() => {
    try {
      const savedInstalled = localStorage.getItem(INSTALLED_APPS_KEY);
      if (savedInstalled) {
        const parsed = JSON.parse(savedInstalled);
        if (Array.isArray(parsed)) {
          const coreIds = APP_REGISTRY.filter((a) => a.isCore).map((a) => a.id);
          const migrated = parsed
            .map((id: string) => (id === 'code-typing' ? 'typing-trainer' : id))
            .filter((id: string) => id !== 'json-tool' && id !== 'markdown-studio');
          const ensuredDefaults = ['typing-trainer', 'gamehub', 'gallery'];
          setInstalledAppIds(Array.from(new Set([...coreIds, ...ensuredDefaults, ...migrated])));
        }
      } else {
        localStorage.setItem(INSTALLED_APPS_KEY, JSON.stringify(getDefaultInstalledIds()));
      }
    } catch {
      setInstalledAppIds(getDefaultInstalledIds());
    }

    const idle = localStorage.getItem('pritam_os_lock_idle');
    if (idle !== null && !isNaN(parseInt(idle))) {
      setLockIdleSecondsState(parseInt(idle));
    }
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

  const setLockIdleSeconds = useCallback((sec: number) => {
    setLockIdleSecondsState(sec);
    localStorage.setItem('pritam_os_lock_idle', String(sec));
  }, []);

  const triggerScreenshot = useCallback(() => {
    setScreenshotTriggerSeq((s) => s + 1);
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
        lockIdleSeconds,
        setLockIdleSeconds,
        screenshotTriggerSeq,
        triggerScreenshot,
      }}
    >
      {children}
    </OSContext.Provider>
  );
}

export function useOS() {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used inside OSProvider');
  return ctx;
}
