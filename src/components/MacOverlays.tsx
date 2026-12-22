'use client';
import { useState, useEffect, useCallback } from 'react';
import {
  X, Command, Cpu, HardDrive, Sparkles, Wifi, Share2, Check,
  BellOff, Bell, Trash2, Camera, Download, Keyboard, Play, Pause,
  SkipForward, Layers, AlertTriangle
} from 'lucide-react';
import { useOS, type HotCornerAction } from '@/context/OSContext';
import { useMusic } from '@/context/MusicContext';
import { getAppById } from '@/lib/appRegistry';
import { PORTFOLIO_PROFILE, PORTFOLIO_PROJECTS, notifyOS } from '@/lib/portfolioData';

export default function MacOverlays({ isUnlocked }: { isUnlocked: boolean }) {
  const {
    openApps,
    minimizedApps,
    activeApp,
    setActiveApp,
    setMinimizedApps,
    setWindowOrder,
    setOpenApps,
    nightShift,
    focusDnd,
    setFocusDnd,
    hotCorners,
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
    notificationHistory,
    clearNotificationHistory,
    installedApps,
  } = useOS();

  const { currentTrack, isPlaying, togglePlay, nextTrack } = useMusic();

  // Alt+Tab App Switcher state
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherIdx, setSwitcherIdx] = useState(0);

  // AirDrop copied state
  const [airDropCopied, setAirDropCopied] = useState(false);

  // Screenshot floating preview state
  const [shotPreviewUrl, setShotPreviewUrl] = useState<string | null>(null);
  const [shotFlash, setShotFlash] = useState(false);

  // Hot Corner cooldown
  const [lastCornerTime, setLastCornerTime] = useState(0);

  const focusWindow = useCallback(
    (id: string) => {
      setActiveApp(id);
      setMinimizedApps((prev) => prev.filter((a) => a !== id));
      setWindowOrder((prev) => [...prev.filter((a) => a !== id), id]);
    },
    [setActiveApp, setMinimizedApps, setWindowOrder]
  );

  const closeWindow = useCallback(
    (id: string) => {
      setOpenApps((prev) => prev.filter((a) => a !== id));
      setWindowOrder((prev) => prev.filter((a) => a !== id));
      setMinimizedApps((prev) => prev.filter((a) => a !== id));
      setActiveApp((prev) => (prev === id ? null : prev));
    },
    [setActiveApp, setMinimizedApps, setOpenApps, setWindowOrder]
  );

  // Screenshot capture generator
  useEffect(() => {
    if (screenshotTriggerSeq === 0 || !isUnlocked) return;
    setShotFlash(true);
    setTimeout(() => setShotFlash(false), 180);

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.5, '#1e1b4b');
      grad.addColorStop(1, '#090d16');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      // Menu bar
      ctx.fillStyle = 'rgba(17,17,19,0.85)';
      ctx.fillRect(0, 0, 1280, 36);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 16px sans-serif';
      const activeLabel = activeApp ? getAppById(activeApp)?.label || 'Finder' : 'Finder';
      ctx.fillText(`⌘  ${activeLabel} — Pritam_OS Sequoia`, 20, 24);
      ctx.fillStyle = '#e4e4e7';
      ctx.fillText(new Date().toLocaleTimeString(), 1140, 24);

      // Active windows summary card
      ctx.fillStyle = 'rgba(24,24,27,0.88)';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(140, 100, 1000, 520, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff5f57'; ctx.beginPath(); ctx.arc(174, 130, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#febc2e'; ctx.beginPath(); ctx.arc(198, 130, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#28c840'; ctx.beginPath(); ctx.arc(222, 130, 8, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#f4f4f5';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(`Pritam_OS Screen Capture — ${activeLabel}`, 180, 195);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '18px sans-serif';
      ctx.fillText(`Open Windows (${openApps.length}): ${openApps.map((id) => getAppById(id)?.label || id).join(', ') || 'Desktop'}`, 180, 235);
      ctx.fillText(`Portfolio: ${PORTFOLIO_PROFILE.name} | ${PORTFOLIO_PROFILE.role}`, 180, 275);
      ctx.fillText(`Captured: ${new Date().toLocaleString()}`, 180, 315);

      const url = canvas.toDataURL('image/png');
      setShotPreviewUrl(url);
    }
  }, [screenshotTriggerSeq, isUnlocked, activeApp, openApps]);

  // Global macOS shortcuts: Mission Control (Ctrl+ArrowUp), Force Quit (Ctrl+Shift+Escape), Screenshot (Ctrl+Shift+5), Alt+Tab Switcher
  useEffect(() => {
    if (!isUnlocked) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'ArrowUp') {
        e.preventDefault();
        setMissionControlOpen((p) => !p);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === '5') {
        e.preventDefault();
        window.dispatchEvent(new Event('trigger-screenshot'));
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        setForceQuitOpen((p) => !p);
      } else if (e.altKey && e.key === 'Tab' && openApps.length > 0) {
        e.preventDefault();
        setSwitcherOpen(true);
        setSwitcherIdx((prev) => (prev + 1) % openApps.length);
      } else if (e.key === 'Escape') {
        setMissionControlOpen(false);
        setNotificationCenterOpen(false);
        setAboutMacOpen(false);
        setForceQuitOpen(false);
        setShortcutsOpen(false);
        setAirDropOpen(false);
        setQuickLookItem(null);
        setSwitcherOpen(false);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && switcherOpen) {
        setSwitcherOpen(false);
        const target = openApps[switcherIdx];
        if (target) focusWindow(target);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    isUnlocked,
    openApps,
    switcherOpen,
    switcherIdx,
    focusWindow,
    setMissionControlOpen,
    setNotificationCenterOpen,
    setAboutMacOpen,
    setForceQuitOpen,
    setShortcutsOpen,
    setAirDropOpen,
    setQuickLookItem,
  ]);

  // Hot Corners detector
  useEffect(() => {
    if (!isUnlocked) return;
    const triggerCorner = (action: HotCornerAction) => {
      if (action === 'none') return;
      const now = Date.now();
      if (now - lastCornerTime < 1500) return;
      setLastCornerTime(now);
      if (action === 'mission-control') setMissionControlOpen(true);
      else if (action === 'launchpad') window.dispatchEvent(new Event('open-launchpad'));
      else if (action === 'lock') window.dispatchEvent(new Event('system-lock'));
      else if (action === 'screensaver') window.dispatchEvent(new Event('system-sleep'));
      else if (action === 'desktop') setMinimizedApps([...openApps]);
    };

    const onMouseMove = (e: MouseEvent) => {
      const margin = 6;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (e.clientX <= margin && e.clientY <= margin) triggerCorner(hotCorners.topLeft);
      else if (e.clientX >= w - margin && e.clientY <= margin) triggerCorner(hotCorners.topRight);
      else if (e.clientX <= margin && e.clientY >= h - margin) triggerCorner(hotCorners.bottomLeft);
      else if (e.clientX >= w - margin && e.clientY >= h - margin) triggerCorner(hotCorners.bottomRight);
    };

    window.addEventListener('mousemove', onMouseMove);
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, [isUnlocked, hotCorners, lastCornerTime, openApps, setMinimizedApps, setMissionControlOpen]);

  if (!isUnlocked) return null;

  return (
    <>
      {/* Night Shift Warm Amber Filter */}
      {nightShift && (
        <div
          className="fixed inset-0 z-[99996] pointer-events-none transition-opacity duration-500"
          style={{ backgroundColor: 'rgba(255, 147, 41, 0.14)', mixBlendMode: 'multiply' }}
        />
      )}

      {/* Screenshot Shutter Flash */}
      {shotFlash && <div className="fixed inset-0 z-[99998] bg-white/80 pointer-events-none" />}

      {/* Screenshot Floating Bottom-Right Preview */}
      {shotPreviewUrl && (
        <div className="fixed bottom-24 right-5 z-[9995] w-64 glass-panel rounded-2xl p-3 shadow-2xl border border-white/20 animate-[fadeIn_0.2s_ease-out]">
          <div className="flex items-center justify-between text-[11px] font-semibold mb-2">
            <span className="flex items-center gap-1.5"><Camera size={12} className="text-sky-400" /> Screenshot Saved</span>
            <button onClick={() => setShotPreviewUrl(null)} className="text-os-muted hover:text-os-text"><X size={13} /></button>
          </div>
          <img src={shotPreviewUrl} alt="Screenshot preview" className="w-full rounded-lg border border-white/10 mb-2" />
          <div className="flex gap-2">
            <a
              href={shotPreviewUrl}
              download={`pritam-os-${Date.now()}.png`}
              onClick={() => notifyOS('Screenshot', 'PNG downloaded', 'success')}
              className="flex-1 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
            >
              <Download size={12} /> Save PNG
            </a>
            <button onClick={() => setShotPreviewUrl(null)} className="px-3 py-1.5 rounded-lg bg-white/10 text-[11px]">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Alt+Tab Application Switcher HUD */}
      {switcherOpen && openApps.length > 0 && (
        <div className="fixed inset-0 z-[9997] flex items-center justify-center pointer-events-none">
          <div className="glass-panel rounded-3xl px-5 py-4 flex items-center gap-3 shadow-2xl border border-white/20">
            {openApps.map((id, idx) => {
              const app = getAppById(id);
              if (!app) return null;
              const Icon = app.icon;
              const selected = idx === switcherIdx;
              return (
                <div
                  key={id}
                  className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl transition-all ${
                    selected ? 'bg-white/20 ring-2 ring-blue-400 scale-105' : 'opacity-70'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${app.bgGradient} flex items-center justify-center shadow`}>
                    <Icon size={24} className="text-white" />
                  </div>
                  <span className="text-[11px] font-medium max-w-[72px] truncate">{app.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mission Control / Exposé Overlay */}
      {missionControlOpen && (
        <div
          className="fixed inset-0 z-[9994] bg-black/70 backdrop-blur-2xl flex flex-col p-6 pt-12 animate-[fadeIn_0.15s_ease-out]"
          onClick={() => setMissionControlOpen(false)}
        >
          <div className="flex items-center justify-between max-w-5xl w-full mx-auto mb-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 text-white">
              <Layers size={18} className="text-sky-400" />
              <h2 className="text-base font-bold">Mission Control</h2>
              <span className="text-xs text-white/50">({openApps.length} active windows)</span>
            </div>
            <button onClick={() => setMissionControlOpen(false)} className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs text-white">
              Done (Esc)
            </button>
          </div>

          <div className="max-w-5xl w-full mx-auto flex-1 overflow-y-auto mac-scrollbar" onClick={(e) => e.stopPropagation()}>
            {openApps.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-white/60 text-sm gap-3">
                <p>No open windows on Desktop 1.</p>
                <button
                  onClick={() => { setMissionControlOpen(false); window.dispatchEvent(new CustomEvent('launch-app', { detail: 'appstore' })); }}
                  className="px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold"
                >
                  Open App Store
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {openApps.map((id) => {
                  const app = getAppById(id);
                  const Icon = app?.icon || Layers;
                  const isMin = minimizedApps.includes(id);
                  return (
                    <div
                      key={id}
                      onClick={() => {
                        focusWindow(id);
                        setMissionControlOpen(false);
                      }}
                      className={`group relative rounded-2xl bg-os-window/90 border p-4 cursor-pointer transition-all hover:scale-[1.02] ${
                        activeApp === id && !isMin ? 'border-blue-400 ring-2 ring-blue-500/30' : 'border-white/15 hover:border-white/35'
                      }`}
                    >
                      <button
                        onClick={(e) => { e.stopPropagation(); closeWindow(id); }}
                        className="absolute top-3 right-3 w-6 h-6 rounded-full bg-white/10 hover:bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X size={12} />
                      </button>
                      <div className="flex items-center gap-3 mb-3">
                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${app?.bgGradient || 'from-zinc-600 to-zinc-800'} flex items-center justify-center`}>
                          <Icon size={20} className="text-white" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold">{app?.label || id}</div>
                          <div className="text-[11px] text-os-muted">{isMin ? 'Minimized' : activeApp === id ? 'Focused' : 'Background'}</div>
                        </div>
                      </div>
                      <div className="h-24 rounded-xl bg-os-panel/80 border border-os-border flex items-center justify-center text-[11px] text-os-muted">
                        Click to bring {app?.label || id} to front
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Notification Center & Today Widgets Slide-Over Drawer */}
      {notificationCenterOpen && (
        <div className="fixed inset-0 z-[9993]" onClick={() => setNotificationCenterOpen(false)}>
          <aside
            onClick={(e) => e.stopPropagation()}
            className="fixed top-8 right-2 bottom-20 w-80 sm:w-88 glass-panel rounded-2xl border border-os-border shadow-2xl p-4 flex flex-col gap-3 overflow-y-auto mac-scrollbar animate-[fadeIn_0.18s_ease-out]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-os-muted">Notification Center</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setFocusDnd(!focusDnd)}
                  className={`px-2 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 ${
                    focusDnd ? 'bg-indigo-600 text-white' : 'bg-white/10 text-os-muted'
                  }`}
                >
                  {focusDnd ? <BellOff size={11} /> : <Bell size={11} />}
                  {focusDnd ? 'DND On' : 'Focus'}
                </button>
                <button onClick={() => setNotificationCenterOpen(false)} className="p-1 rounded-full hover:bg-white/10"><X size={13} /></button>
              </div>
            </div>

            {/* Today Widgets */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-os-surface/60 border border-os-border">
                <div className="text-[10px] text-os-muted uppercase">System</div>
                <div className="text-lg font-bold text-emerald-400 mt-0.5">{installedApps.length} Apps</div>
                <div className="text-[10px] text-os-muted">{openApps.length} running</div>
              </div>
              <div className="p-3 rounded-xl bg-os-surface/60 border border-os-border">
                <div className="text-[10px] text-os-muted uppercase">Projects</div>
                <div className="text-lg font-bold text-sky-400 mt-0.5">{PORTFOLIO_PROJECTS.length} Live</div>
                <div className="text-[10px] text-os-muted">99.9% Uptime</div>
              </div>
            </div>

            {/* Music Mini Widget */}
            <div className="p-3 rounded-xl bg-os-surface/60 border border-os-border flex items-center gap-2.5">
              <img src={currentTrack.cover} alt={currentTrack.title} className="w-10 h-10 rounded-lg object-cover shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{currentTrack.title}</div>
                <div className="text-[10px] text-os-muted truncate">{currentTrack.artist}</div>
              </div>
              <button onClick={togglePlay} className="p-1.5 rounded-full bg-white/10 hover:bg-white/20">
                {isPlaying ? <Pause size={12} /> : <Play size={12} />}
              </button>
              <button onClick={nextTrack} className="p-1.5 rounded-full bg-white/10 hover:bg-white/20">
                <SkipForward size={12} />
              </button>
            </div>

            {/* Recent Notifications */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-semibold text-os-muted">Recent Alerts</span>
              {notificationHistory.length > 0 && (
                <button onClick={clearNotificationHistory} className="text-[10px] text-rose-400 hover:underline flex items-center gap-1">
                  <Trash2 size={10} /> Clear All
                </button>
              )}
            </div>
            <div className="space-y-2 flex-1">
              {notificationHistory.length === 0 ? (
                <div className="text-center py-8 text-xs text-os-muted">No new notifications</div>
              ) : (
                notificationHistory.map((n) => (
                  <div key={n.id} className="p-2.5 rounded-xl bg-os-surface/50 border border-os-border text-xs">
                    <div className="flex justify-between items-center font-semibold">
                      <span>{n.title}</span>
                      <span className="text-[9px] text-os-muted">{new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="text-[11px] text-os-muted mt-0.5">{n.message}</div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* About This Mac Modal */}
      {aboutMacOpen && (
        <div className="fixed inset-0 z-[9996] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setAboutMacOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm glass-panel rounded-3xl border border-white/20 shadow-2xl p-6 text-center animate-[fadeIn_0.18s_ease-out]">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-600 flex items-center justify-center shadow-xl mb-4">
              <Command size={32} className="text-white" />
            </div>
            <h2 className="text-lg font-bold">PritamBook Pro</h2>
            <p className="text-xs text-os-muted mb-4">Pritam_OS Sequoia 15.2 (Build 2.6)</p>

            <div className="space-y-2 text-xs text-left bg-os-surface/50 border border-os-border rounded-2xl p-3.5 mb-4">
              <div className="flex justify-between"><span className="text-os-muted flex items-center gap-1.5"><Cpu size={12} /> Chip</span><span className="font-medium">Java / Spring + Next.js 16</span></div>
              <div className="flex justify-between"><span className="text-os-muted flex items-center gap-1.5"><Sparkles size={12} /> Memory</span><span className="font-medium">32 GB Unified</span></div>
              <div className="flex justify-between"><span className="text-os-muted flex items-center gap-1.5"><HardDrive size={12} /> Apps Installed</span><span className="font-medium">{installedApps.length} Modules</span></div>
              <div className="flex justify-between"><span className="text-os-muted">Engineer</span><span className="font-medium">{PORTFOLIO_PROFILE.name}</span></div>
            </div>

            <div className="flex gap-2 justify-center">
              <button
                onClick={() => { setAboutMacOpen(false); window.dispatchEvent(new CustomEvent('launch-app', { detail: 'profile' })); }}
                className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                System Profile
              </button>
              <button onClick={() => setAboutMacOpen(false)} className="px-4 py-1.5 rounded-full bg-white/10 text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Force Quit Applications Modal */}
      {forceQuitOpen && (
        <div className="fixed inset-0 z-[9996] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setForceQuitOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md glass-panel rounded-2xl border border-white/20 shadow-2xl p-5 animate-[fadeIn_0.15s_ease-out]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-bold">
                <AlertTriangle size={16} className="text-amber-400" /> Force Quit Applications
              </div>
              <button onClick={() => setForceQuitOpen(false)}><X size={15} /></button>
            </div>
            <div className="bg-os-panel border border-os-border rounded-xl max-h-60 overflow-y-auto divide-y divide-os-border mb-4 mac-scrollbar">
              {openApps.length === 0 ? (
                <div className="p-6 text-center text-xs text-os-muted">No running applications.</div>
              ) : (
                openApps.map((id) => {
                  const app = getAppById(id);
                  const Icon = app?.icon || Layers;
                  return (
                    <div key={id} className="flex items-center justify-between px-3 py-2.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <Icon size={15} className={app?.color || 'text-zinc-300'} />
                        <span className="font-medium">{app?.label || id}</span>
                      </div>
                      <button
                        onClick={() => closeWindow(id)}
                        className="px-2.5 py-1 rounded-md bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white text-[11px] font-semibold transition-colors"
                      >
                        Force Quit
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex justify-end">
              <button onClick={() => setForceQuitOpen(false)} className="px-4 py-1.5 rounded-lg bg-white/10 text-xs">Done</button>
            </div>
          </div>
        </div>
      )}

      {/* AirDrop Radar Modal */}
      {airDropOpen && (
        <div className="fixed inset-0 z-[9996] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setAirDropOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xs glass-panel rounded-3xl border border-white/20 shadow-2xl p-6 text-center animate-[fadeIn_0.18s_ease-out]">
            <div className="relative w-24 h-24 mx-auto mb-4 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-sky-400/30 animate-ping" />
              <span className="absolute inset-3 rounded-full border border-sky-400/50" />
              <div className="w-12 h-12 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center">
                <Wifi size={22} />
              </div>
            </div>
            <h3 className="text-sm font-bold mb-1">AirDrop Portfolio</h3>
            <p className="text-[11px] text-os-muted mb-4">Share Pritam Poddar&apos;s interactive OS workspace link.</p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href);
                  setAirDropCopied(true);
                  notifyOS('AirDrop', 'Portfolio link copied to clipboard', 'success');
                  setTimeout(() => setAirDropCopied(false), 1800);
                } catch { /* ignore */ }
              }}
              className="w-full py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              {airDropCopied ? <Check size={14} /> : <Share2 size={14} />}
              {airDropCopied ? 'Link Copied!' : 'Copy Share Link'}
            </button>
          </div>
        </div>
      )}

      {/* Finder / Desktop Quick Look Modal */}
      {quickLookItem && (
        <div className="fixed inset-0 z-[9996] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setQuickLookItem(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl glass-panel rounded-2xl border border-white/20 shadow-2xl overflow-hidden animate-[fadeIn_0.15s_ease-out]">
            <div className="h-10 px-4 bg-os-panel border-b border-os-border flex items-center justify-between">
              <div className="text-xs font-semibold truncate">{quickLookItem.title} — Quick Look</div>
              <div className="flex items-center gap-2">
                {quickLookItem.appId && (
                  <button
                    onClick={() => {
                      const id = quickLookItem.appId!;
                      setQuickLookItem(null);
                      window.dispatchEvent(new CustomEvent('launch-app', { detail: id }));
                    }}
                    className="px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold"
                  >
                    Open App
                  </button>
                )}
                <button onClick={() => setQuickLookItem(null)}><X size={14} /></button>
              </div>
            </div>
            <div className="p-5 max-h-[65vh] overflow-y-auto mac-scrollbar">
              <div className="text-xs text-os-muted mb-3">{quickLookItem.subtitle}</div>
              {quickLookItem.kind === 'pdf' && quickLookItem.url ? (
                <iframe src={quickLookItem.url} className="w-full h-96 rounded-xl border border-os-border bg-zinc-900" title="Quick Look PDF" />
              ) : (
                <pre className="p-4 rounded-xl bg-os-panel border border-os-border font-mono text-xs whitespace-pre-wrap leading-relaxed">
                  {quickLookItem.content || 'Press Open App to launch this module.'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Cheat Sheet */}
      {shortcutsOpen && (
        <div className="fixed inset-0 z-[9996] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShortcutsOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md glass-panel rounded-2xl border border-white/20 shadow-2xl p-5 animate-[fadeIn_0.15s_ease-out]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-sm font-bold"><Keyboard size={16} className="text-sky-400" /> Pritam_OS Shortcuts</div>
              <button onClick={() => setShortcutsOpen(false)}><X size={15} /></button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                ['⌘ / Ctrl + K', 'Open Spotlight Search'],
                ['Ctrl + ↑', 'Open Mission Control'],
                ['Alt + Tab', 'Cycle Open Applications'],
                ['Ctrl + Shift + 5', 'Capture Screen Snapshot'],
                ['Ctrl + Shift + Esc', 'Force Quit Applications'],
                ['Space (on Icon)', 'Quick Look Preview'],
                ['Double-Click Icon', 'Open Desktop App'],
              ].map(([keys, desc]) => (
                <div key={keys} className="flex items-center justify-between py-1.5 border-b border-os-border/60">
                  <span className="text-os-muted">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-os-surface border border-os-border font-mono text-[11px]">{keys}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
