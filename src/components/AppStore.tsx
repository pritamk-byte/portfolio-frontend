'use client';
import { useState, useMemo } from 'react';
import {
  Search, ShoppingBag, Sparkles, Gamepad2, Wrench, Code2, CheckCircle2,
  Download, Trash2, ExternalLink, Star, Layers, ArrowRight
} from 'lucide-react';
import { APP_REGISTRY, type AppDefinition } from '@/lib/appRegistry';
import { useOS } from '@/context/OSContext';

type StoreTab = 'discover' | 'games' | 'productivity' | 'developer' | 'installed';

export default function AppStore() {
  const { installedAppIds, isAppInstalled, installApp, uninstallApp, installManyApps } = useOS();
  const [activeTab, setActiveTab] = useState<StoreTab>('discover');
  const [query, setQuery] = useState('');
  const [installingIds, setInstallingIds] = useState<string[]>([]);
  const [selectedApp, setSelectedApp] = useState<AppDefinition | null>(null);

  const optionalApps = useMemo(() => APP_REGISTRY.filter((a) => !a.isCore), []);
  const allStoreApps = useMemo(() => APP_REGISTRY.filter((a) => a.id !== 'appstore' && a.id !== 'launchpad'), []);

  const triggerInstall = (id: string) => {
    if (installingIds.includes(id)) return;
    setInstallingIds((prev) => [...prev, id]);
    setTimeout(() => {
      installApp(id);
      setInstallingIds((prev) => prev.filter((x) => x !== id));
    }, 650);
  };

  const handleInstallAllEssentials = () => {
    const uninstalled = optionalApps.filter((a) => !isAppInstalled(a.id)).map((a) => a.id);
    if (uninstalled.length === 0) return;
    setInstallingIds(uninstalled);
    setTimeout(() => {
      installManyApps(uninstalled);
      setInstallingIds([]);
    }, 700);
  };

  const launch = (id: string) => {
    window.dispatchEvent(new CustomEvent('launch-app', { detail: id }));
  };

  const filteredApps = useMemo(() => {
    let base = allStoreApps;
    if (activeTab === 'games') {
      base = allStoreApps.filter((a) => a.category === 'Games');
    } else if (activeTab === 'productivity') {
      base = allStoreApps.filter((a) => ['Productivity', 'Utilities', 'Creative', 'Media'].includes(a.category));
    } else if (activeTab === 'developer') {
      base = allStoreApps.filter((a) => a.category === 'Developer');
    } else if (activeTab === 'installed') {
      base = allStoreApps.filter((a) => isAppInstalled(a.id));
    } else {
      base = optionalApps;
    }

    if (query.trim()) {
      const q = query.toLowerCase();
      base = allStoreApps.filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          a.title.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q)
      );
    }
    return base;
  }, [activeTab, allStoreApps, optionalApps, query, isAppInstalled]);

  const uninstalledCount = optionalApps.filter((a) => !installedAppIds.includes(a.id)).length;

  const sidebarItems: { id: StoreTab; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
    { id: 'discover', label: 'Discover', icon: Sparkles },
    { id: 'games', label: 'Arcade & Games', icon: Gamepad2 },
    { id: 'productivity', label: 'Productivity', icon: Layers },
    { id: 'developer', label: 'Developer Tools', icon: Code2 },
    { id: 'installed', label: 'Installed', icon: CheckCircle2 },
  ];

  const renderActionButton = (app: AppDefinition, compact = false) => {
    const installed = isAppInstalled(app.id);
    const installing = installingIds.includes(app.id);

    if (installing) {
      return (
        <span className="px-3.5 py-1.5 rounded-full bg-blue-500/20 text-blue-400 text-xs font-semibold flex items-center gap-1.5 border border-blue-500/30">
          <span className="w-3 h-3 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
          Installing
        </span>
      );
    }

    if (installed) {
      return (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => (app.externalUrl ? window.open(app.externalUrl, '_blank') : launch(app.id))}
            className="px-3.5 py-1 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shadow-sm"
          >
            Open
          </button>
          {!app.isCore && (
            <button
              onClick={() => uninstallApp(app.id)}
              title="Uninstall App"
              className={`p-1.5 rounded-full bg-red-500/10 hover:bg-red-500/25 text-red-400 border border-red-500/20 transition-colors ${compact ? '' : 'px-2.5'}`}
            >
              <Trash2 size={13} />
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
        className="px-4 py-1 rounded-full bg-white/10 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 text-xs font-semibold transition-all flex items-center gap-1.5"
      >
        <Download size={12} />
        Get
      </button>
    );
  };

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-os-window text-os-text select-none overflow-hidden">
      {/* Sidebar */}
      <aside className="w-full md:w-56 bg-os-panel/90 border-b md:border-b-0 md:border-r border-os-border p-3 flex flex-col gap-3 shrink-0">
        <div className="flex items-center gap-2.5 px-2 pt-1">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow">
            <ShoppingBag size={15} className="text-white" />
          </div>
          <div>
            <div className="text-xs font-bold leading-tight">App Store</div>
            <div className="text-[10px] text-os-muted">Pritam_OS Catalog</div>
          </div>
        </div>

        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-os-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps & games"
            className="w-full bg-os-surface/70 border border-os-border rounded-lg py-1.5 pl-8 pr-2.5 text-xs text-os-text placeholder:text-os-muted outline-none focus:border-blue-500/60"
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
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium shrink-0 transition-colors ${
                  active ? 'bg-blue-600 text-white shadow' : 'text-os-text/80 hover:bg-white/5'
                }`}
              >
                <Icon size={14} className={active ? 'text-white' : 'text-blue-400'} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden md:block mt-auto p-3 rounded-xl bg-os-surface/60 border border-os-border">
          <div className="text-[11px] font-semibold mb-1">Local Persistence</div>
          <p className="text-[10px] text-os-muted leading-relaxed">
            Installed apps sync automatically across Desktop, Dock, Launchpad, and Spotlight.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 mac-scrollbar">
        {selectedApp ? (
          <div className="max-w-3xl mx-auto animate-[fadeIn_0.15s_ease-out]">
            <button
              onClick={() => setSelectedApp(null)}
              className="text-xs text-blue-400 hover:underline mb-4 flex items-center gap-1"
            >
              ← Back to Store
            </button>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-5 rounded-2xl bg-os-surface/50 border border-os-border mb-5">
              <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${selectedApp.bgGradient} flex items-center justify-center shadow-xl border border-white/20 shrink-0`}>
                <selectedApp.icon size={38} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h2 className="text-xl font-bold">{selectedApp.title}</h2>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-os-muted">
                    {selectedApp.category}
                  </span>
                </div>
                <p className="text-xs text-os-muted mb-3">{selectedApp.description}</p>
                {renderActionButton(selectedApp)}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="p-3 rounded-xl bg-os-surface/40 border border-os-border">
                <div className="text-[10px] uppercase text-os-muted">Rating</div>
                <div className="text-base font-bold flex items-center gap-1 mt-0.5">
                  {selectedApp.rating} <Star size={13} className="text-amber-400 fill-amber-400" />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-os-surface/40 border border-os-border">
                <div className="text-[10px] uppercase text-os-muted">Version</div>
                <div className="text-base font-bold mt-0.5">v{selectedApp.version}</div>
              </div>
              <div className="p-3 rounded-xl bg-os-surface/40 border border-os-border">
                <div className="text-[10px] uppercase text-os-muted">Size</div>
                <div className="text-base font-bold mt-0.5">{selectedApp.sizeLabel}</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-os-surface/30 border border-os-border text-xs text-os-muted leading-relaxed">
              <div className="text-os-text font-semibold mb-1.5">What&apos;s Included</div>
              <p>
                Built natively for Pritam_OS Sequoia with full window management, glassmorphic theming, and local state persistence.
                {selectedApp.isCore
                  ? ' This is a core system application and cannot be uninstalled.'
                  : ' You can install or uninstall this application anytime to customize your workspace.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Hero Banner on Discover */}
            {activeTab === 'discover' && !query && (
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600/30 via-indigo-600/20 to-emerald-500/20 border border-white/15 p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="max-w-xl">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300 bg-sky-500/15 px-2.5 py-0.5 rounded-full mb-2">
                      <Sparkles size={11} /> Featured Collection
                    </div>
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight mb-1.5">
                      Upgrade Your Pritam_OS Workspace
                    </h1>
                    <p className="text-xs text-os-muted leading-relaxed">
                      Install 5 arcade &amp; strategy games (Chess, 2048, Canvas Snake, Minesweeper, Code Sprint), a dedicated Typing Speed Check app, and 14 frequently used developer &amp; productivity utilities.
                    </p>
                  </div>
                  {uninstalledCount > 0 && (
                    <button
                      onClick={handleInstallAllEssentials}
                      className="shrink-0 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg transition-all flex items-center gap-2 self-start sm:self-center"
                    >
                      <Wrench size={14} />
                      Install All ({uninstalledCount})
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Section Header */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">
                  {query
                    ? `Search results for "${query}"`
                    : activeTab === 'discover'
                    ? 'Available Apps & Games'
                    : activeTab === 'games'
                    ? '5 Installable Games'
                    : activeTab === 'productivity'
                    ? 'Productivity, Utilities & Creative'
                    : activeTab === 'developer'
                    ? 'Developer Suite'
                    : `Installed (${filteredApps.length})`}
                </h2>
                <p className="text-[11px] text-os-muted">{filteredApps.length} applications</p>
              </div>
            </div>

            {/* App Grid */}
            {filteredApps.length === 0 ? (
              <div className="py-16 text-center text-os-muted text-xs">
                No matching applications found.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredApps.map((app) => {
                  const Icon = app.icon;
                  const installed = isAppInstalled(app.id);
                  return (
                    <div
                      key={app.id}
                      onClick={() => setSelectedApp(app)}
                      className="group p-3.5 rounded-2xl bg-os-surface/45 hover:bg-os-surface/80 border border-os-border transition-all cursor-pointer flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${app.bgGradient} flex items-center justify-center shadow-md border border-white/15 shrink-0 group-hover:scale-105 transition-transform`}>
                          <Icon size={22} className="text-white" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-semibold truncate">{app.label}</h3>
                            {app.externalUrl && <ExternalLink size={11} className="text-os-muted shrink-0" />}
                          </div>
                          <div className="text-[10px] text-os-muted flex items-center gap-2 mt-0.5">
                            <span>{app.category}</span>
                            <span>•</span>
                            <span>{app.sizeLabel}</span>
                          </div>
                          <p className="text-[11px] text-os-muted line-clamp-2 mt-1.5 leading-snug">
                            {app.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-os-border/60">
                        <div className="flex items-center gap-1 text-[10px] text-os-muted">
                          <Star size={11} className="text-amber-400 fill-amber-400" />
                          <span>{app.rating}</span>
                          {installed && (
                            <span className="ml-1.5 text-emerald-400 font-medium">• Installed</span>
                          )}
                        </div>
                        {renderActionButton(app, true)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
