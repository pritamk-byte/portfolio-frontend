'use client';
import { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search, ShoppingBag, Sparkles, Gamepad2, Code2, CheckCircle2,
  Trash2, ExternalLink, Star, Layers, Wrench, Check
} from 'lucide-react';
import { APP_REGISTRY, type AppDefinition } from '@/lib/appRegistry';
import { useOS } from '@/context/OSContext';

type StoreTab = 'discover' | 'games' | 'productivity' | 'developer' | 'utilities' | 'installed';

export default function AppStore() {
  const { installedAppIds, isAppInstalled, installApp, uninstallApp, installManyApps } = useOS();
  const [activeTab, setActiveTab] = useState<StoreTab>('discover');
  const [query, setQuery] = useState('');
  const [installingIds, setInstallingIds] = useState<string[]>([]);
  const [selectedApp, setSelectedApp] = useState<AppDefinition | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((t) => clearTimeout(t));
  }, []);

  const optionalApps = useMemo(() => APP_REGISTRY.filter((a) => !a.isCore), []);
  const allStoreApps = useMemo(() => APP_REGISTRY.filter((a) => a.id !== 'appstore' && a.id !== 'launchpad'), []);

  const triggerInstall = (id: string) => {
    if (installingIds.includes(id)) return;
    setInstallingIds((prev) => [...prev, id]);
    const t = setTimeout(() => {
      installApp(id);
      setInstallingIds((prev) => prev.filter((x) => x !== id));
    }, 450);
    timersRef.current.push(t);
  };

  const handleInstallAll = () => {
    const uninstalled = optionalApps.filter((a) => !isAppInstalled(a.id)).map((a) => a.id);
    if (uninstalled.length === 0) return;
    setInstallingIds(uninstalled);
    const t = setTimeout(() => {
      installManyApps(uninstalled);
      setInstallingIds([]);
    }, 550);
    timersRef.current.push(t);
  };

  const launch = (id: string) => {
    window.dispatchEvent(new CustomEvent('launch-app', { detail: id }));
  };

  const filteredApps = useMemo(() => {
    if (query.trim()) {
      const q = query.toLowerCase();
      return allStoreApps.filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          a.title.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q)
      );
    }

    switch (activeTab) {
      case 'games':
        return allStoreApps.filter((a) => a.category === 'Games');
      case 'productivity':
        return allStoreApps.filter((a) => ['Productivity', 'Creative', 'Media'].includes(a.category));
      case 'developer':
        return allStoreApps.filter((a) => a.category === 'Developer');
      case 'utilities':
        return allStoreApps.filter((a) => a.category === 'Utilities');
      case 'installed':
        return allStoreApps.filter((a) => isAppInstalled(a.id));
      default:
        return optionalApps;
    }
  }, [activeTab, allStoreApps, optionalApps, query, isAppInstalled]);

  const uninstalledCount = optionalApps.filter((a) => !installedAppIds.includes(a.id)).length;
  const installedCount = allStoreApps.filter((a) => isAppInstalled(a.id)).length;

  const sidebarItems: {
    id: StoreTab;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    badge?: number;
  }[] = [
    { id: 'discover', label: 'Discover', icon: Sparkles },
    { id: 'games', label: 'Arcade & Games', icon: Gamepad2 },
    { id: 'productivity', label: 'Productivity', icon: Layers },
    { id: 'developer', label: 'Developer Tools', icon: Code2 },
    { id: 'utilities', label: 'Utilities', icon: Wrench },
    { id: 'installed', label: 'Installed', icon: CheckCircle2, badge: installedCount },
  ];

  const renderActionButtons = (app: AppDefinition, showFullUninstallText = false) => {
    const installed = isAppInstalled(app.id);
    const installing = installingIds.includes(app.id);

    if (installing) {
      return (
        <div className="h-7 px-3 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-400 text-[11px] font-semibold flex items-center gap-1.5 shrink-0">
          <span className="w-3 h-3 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
          <span>Installing</span>
        </div>
      );
    }

    if (installed) {
      return (
        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => (app.externalUrl ? window.open(app.externalUrl, '_blank') : launch(app.id))}
            className="h-7 px-3.5 rounded-full bg-os-surface hover:bg-[#0058d0] text-blue-400 hover:text-white border border-os-border text-[11px] font-bold tracking-wide uppercase transition-colors"
          >
            Open
          </button>
          {!app.isCore && (
            <button
              onClick={() => uninstallApp(app.id)}
              title="Uninstall App"
              className={`h-7 rounded-full bg-red-500/10 hover:bg-red-500 hover:text-white text-red-400 border border-red-500/20 transition-colors flex items-center justify-center gap-1 text-[11px] font-medium ${
                showFullUninstallText ? 'px-3' : 'w-7'
              }`}
            >
              <Trash2 size={12} />
              {showFullUninstallText && <span>Uninstall</span>}
            </button>
          )}
        </div>
      );
    }

    return (
      <button
        onClick={(e) => {
          e.stopPropagation();
          triggerInstall(app.id);
        }}
        className="h-7 px-4 rounded-full bg-[#0058d0] hover:bg-blue-500 text-white text-[11px] font-bold tracking-wide uppercase transition-colors shrink-0"
      >
        Get
      </button>
    );
  };

  const renderAppRow = (app: AppDefinition) => {
    const Icon = app.icon;
    const installed = isAppInstalled(app.id);
    return (
      <div
        key={app.id}
        onClick={() => setSelectedApp(app)}
        className="group flex items-center gap-3.5 p-3 rounded-xl bg-os-panel/75 hover:bg-os-surface border border-os-border/80 transition-colors cursor-pointer"
      >
        <div
          className={`w-12 h-12 rounded-xl bg-gradient-to-br ${app.bgGradient} flex items-center justify-center shadow-sm border border-white/15 shrink-0`}
        >
          <Icon size={22} className="text-white" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[13px] font-semibold truncate">{app.label}</h3>
            {app.externalUrl && <ExternalLink size={11} className="text-os-muted shrink-0" />}
            {installed && !app.isCore && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" title="Installed" />
            )}
          </div>
          <p className="text-[11px] text-os-muted truncate mt-0.5">{app.description}</p>
          <div className="text-[10px] text-os-muted/80 flex items-center gap-2 mt-1">
            <span>{app.category}</span>
            <span>•</span>
            <span>{app.sizeLabel}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-0.5">
              <Star size={9} className="text-amber-400 fill-amber-400" /> {app.rating}
            </span>
          </div>
        </div>

        {renderActionButtons(app, false)}
      </div>
    );
  };

  const discoverSections = useMemo(() => {
    const games = optionalApps.filter((a) => a.category === 'Games');
    const productivity = optionalApps.filter((a) => ['Productivity', 'Creative', 'Utilities'].includes(a.category));
    const developer = optionalApps.filter((a) => a.category === 'Developer');
    return [
      { title: 'Arcade & Strategy Games', subtitle: '5 lightweight games with persistent local high scores', apps: games },
      { title: 'Developer Tools', subtitle: 'Utilities for formatting, regex, diffs, and API requests', apps: developer },
      { title: 'Productivity & Daily Utilities', subtitle: 'Focus timers, notes, typing speed test, security & storage tools', apps: productivity },
    ].filter((s) => s.apps.length > 0);
  }, [optionalApps]);

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-os-window text-os-text select-none overflow-hidden">
      <aside className="w-full md:w-52 bg-os-panel border-b md:border-b-0 md:border-r border-os-border p-3 flex flex-col gap-3 shrink-0">
        <div className="flex items-center gap-2.5 px-1.5 pt-0.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-sm">
            <ShoppingBag size={14} className="text-white" />
          </div>
          <div>
            <div className="text-xs font-bold leading-tight">App Store</div>
            <div className="text-[10px] text-os-muted">Pritam_OS</div>
          </div>
        </div>

        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-os-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedApp(null);
            }}
            placeholder="Search"
            className="w-full bg-os-surface border border-os-border rounded-lg py-1.5 pl-8 pr-2.5 text-xs text-os-text placeholder:text-os-muted outline-none focus:border-blue-500/60"
          />
        </div>

        <nav className="flex md:flex-col gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !query;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setQuery('');
                  setSelectedApp(null);
                  setActiveTab(item.id);
                }}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors ${
                  active ? 'bg-[#0058d0] text-white' : 'text-os-text/80 hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon size={14} className={active ? 'text-white' : 'text-blue-400'} />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? 'bg-white/20 text-white' : 'bg-os-surface text-os-muted'}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden md:flex mt-auto items-center justify-between px-2.5 py-2 rounded-lg bg-os-surface/50 border border-os-border text-[10px] text-os-muted">
          <span>Installed Apps</span>
          <span className="font-semibold text-os-text">{installedCount} / {allStoreApps.length}</span>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 mac-scrollbar">
        {selectedApp ? (
          <div className="max-w-2xl mx-auto animate-[fadeIn_0.15s_ease-out]">
            <button onClick={() => setSelectedApp(null)} className="text-xs text-blue-400 hover:underline mb-4 flex items-center gap-1">
              ← Back
            </button>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-5 rounded-2xl bg-os-panel border border-os-border mb-4">
              <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${selectedApp.bgGradient} flex items-center justify-center shadow-lg border border-white/15 shrink-0`}>
                <selectedApp.icon size={36} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h2 className="text-lg font-bold">{selectedApp.title}</h2>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-os-surface border border-os-border text-os-muted">
                    {selectedApp.isCore ? 'Core System' : 'Optional'}
                  </span>
                </div>
                <p className="text-xs text-os-muted mb-3.5 leading-relaxed">{selectedApp.description}</p>
                {renderActionButtons(selectedApp, true)}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2.5 mb-4">
              <div className="p-3 rounded-xl bg-os-panel border border-os-border">
                <div className="text-[10px] uppercase text-os-muted">Rating</div>
                <div className="text-sm font-bold flex items-center gap-1 mt-0.5">
                  {selectedApp.rating} <Star size={12} className="text-amber-400 fill-amber-400" />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-os-panel border border-os-border">
                <div className="text-[10px] uppercase text-os-muted">Category</div>
                <div className="text-sm font-bold mt-0.5 truncate">{selectedApp.category}</div>
              </div>
              <div className="p-3 rounded-xl bg-os-panel border border-os-border">
                <div className="text-[10px] uppercase text-os-muted">Version</div>
                <div className="text-sm font-bold mt-0.5">v{selectedApp.version}</div>
              </div>
              <div className="p-3 rounded-xl bg-os-panel border border-os-border">
                <div className="text-[10px] uppercase text-os-muted">Size</div>
                <div className="text-sm font-bold mt-0.5">{selectedApp.sizeLabel}</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-os-panel border border-os-border text-xs text-os-muted leading-relaxed">
              <div className="text-os-text font-semibold mb-1">Availability</div>
              {selectedApp.isCore
                ? 'Built-in core Pritam_OS application. Required by the desktop environment and always installed.'
                : 'Optional application. Installing adds it to your Desktop, Dock, Launchpad, and Spotlight Search. Right-click its Desktop or Dock icon anytime for Open, Get Info, or Uninstall.'}
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-6">
            {activeTab === 'discover' && !query ? (
              <>
                <div className="rounded-2xl bg-gradient-to-r from-blue-600/20 via-indigo-600/15 to-os-panel border border-os-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400 mb-1">
                      Pritam_OS App Catalog
                    </div>
                    <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                      Curated Apps, Developer Tools &amp; Games
                    </h1>
                    <p className="text-xs text-os-muted mt-1">
                      {optionalApps.length} optional modules available • Synced across Desktop, Dock, Launchpad &amp; Spotlight
                    </p>
                  </div>
                  {uninstalledCount > 0 ? (
                    <button
                      onClick={handleInstallAll}
                      className="shrink-0 h-9 px-4 rounded-xl bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold transition-colors flex items-center gap-2 self-start sm:self-center"
                    >
                      Install All ({uninstalledCount})
                    </button>
                  ) : (
                    <div className="shrink-0 h-8 px-3 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-medium flex items-center gap-1.5 self-start sm:self-center">
                      <Check size={13} /> All Installed
                    </div>
                  )}
                </div>

                {discoverSections.map((section) => (
                  <section key={section.title} className="space-y-2.5">
                    <div className="flex items-baseline justify-between border-b border-os-border/60 pb-1.5">
                      <div>
                        <h2 className="text-sm font-bold">{section.title}</h2>
                        <p className="text-[11px] text-os-muted">{section.subtitle}</p>
                      </div>
                      <span className="text-[11px] text-os-muted">{section.apps.length}</span>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                      {section.apps.map(renderAppRow)}
                    </div>
                  </section>
                ))}
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between border-b border-os-border/60 pb-2">
                  <h2 className="text-base font-bold">
                    {query
                      ? `Results for "${query}"`
                      : sidebarItems.find((s) => s.id === activeTab)?.label}
                  </h2>
                  <span className="text-xs text-os-muted">{filteredApps.length} apps</span>
                </div>

                {filteredApps.length === 0 ? (
                  <div className="py-16 text-center text-os-muted text-xs">No matching applications found.</div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    {filteredApps.map(renderAppRow)}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
