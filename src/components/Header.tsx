'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Wifi, WifiOff, BatteryMedium, Command, Search, RotateCcw,
  SlidersHorizontal, Bluetooth, Monitor, Volume2, Sun, Moon,
  Image as ImageIcon, Languages, Lock, Power, Settings, LayoutGrid,
  Sparkles, Play, Pause, SkipBack, SkipForward, Music2, Bell, BellOff,
  Layers, Camera, Keyboard, AlertTriangle, Eye
} from 'lucide-react';
import { WALLPAPERS, notifyOS } from '@/lib/portfolioData';
import { getAppById } from '@/lib/appRegistry';
import { useOS } from '@/context/OSContext';
import { useMusic } from '@/context/MusicContext';

type MenuActionItem = {
  label: string;
  shortcut?: string;
  dividerAfter?: boolean;
  action: () => void;
};

const EXPIRATION_TIME_MS = 60 * 60 * 1000;

export default function Header() {
  const {
    activeApp,
    themeMode,
    setThemeMode,
    desktopWpIdx,
    setDesktopWpIdx,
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
    setMissionControlOpen,
    setNotificationCenterOpen,
    setAboutMacOpen,
    setForceQuitOpen,
    setShortcutsOpen,
    setAirDropOpen,
    triggerScreenshot,
    notificationHistory,
  } = useOS();

  const { currentTrack, isPlaying, progress, duration, togglePlay, nextTrack, prevTrack, seekTo } = useMusic();

  const [currentDateObj, setCurrentDateObj] = useState(new Date());
  const [time, setTime] = useState<string>('');
  const [dateStr, setDateStr] = useState<string>('');
  const [mounted, setMounted] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [batteryLevel, setBatteryLevel] = useState(100);
  const [batteryCharging, setBatteryCharging] = useState(true);
  const [wifiOn, setWifiOn] = useState(true);
  const [btOn, setBtOn] = useState(true);
  const [lang, setLang] = useState('EN');
  const [xrayMode, setXrayMode] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    const checkAuthStatus = () => {
      const lastActive = localStorage.getItem('pritam_os_last_active');
      setIsUnlocked(Boolean(lastActive && Date.now() - parseInt(lastActive) < EXPIRATION_TIME_MS));
    };
    checkAuthStatus();
    const handleUnlock = () => setIsUnlocked(true);
    const handleLock = () => {
      setIsUnlocked(false);
      setOpenMenu(null);
    };
    window.addEventListener('system-unlock', handleUnlock);
    window.addEventListener('system-lock-triggered', handleLock);
    return () => {
      window.removeEventListener('system-unlock', handleUnlock);
      window.removeEventListener('system-lock-triggered', handleLock);
    };
  }, []);

  useEffect(() => {
    setMounted(true);
    const updateTime = () => {
      const now = new Date();
      setCurrentDateObj(now);
      setTime(now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }));
      setDateStr(now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        setBatteryLevel(Math.round(battery.level * 100));
        setBatteryCharging(battery.charging);
        battery.addEventListener('levelchange', () => setBatteryLevel(Math.round(battery.level * 100)));
        battery.addEventListener('chargingchange', () => setBatteryCharging(battery.charging));
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    let overlay = document.getElementById('brightness-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'brightness-overlay';
      overlay.style.position = 'fixed';
      overlay.style.inset = '0';
      overlay.style.zIndex = '99997';
      overlay.style.pointerEvents = 'none';
      overlay.style.backgroundColor = 'black';
      overlay.style.transition = 'opacity 0.1s ease-out';
      document.body.appendChild(overlay);
    }
    overlay.style.opacity = `${(100 - brightness) / 100}`;
  }, [brightness]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openMenu) setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const launchApp = (appId: string) => {
    window.dispatchEvent(new CustomEvent('launch-app', { detail: appId }));
    setOpenMenu(null);
  };

  const dispatchWindowAction = (action: string) => {
    window.dispatchEvent(new CustomEvent('window-action', { detail: action }));
    setOpenMenu(null);
  };

  const openFinderAt = (folder: string) => {
    window.dispatchEvent(new CustomEvent('launch-app', { detail: 'finder' }));
    setTimeout(() => window.dispatchEvent(new CustomEvent('finder-navigate', { detail: folder })), 50);
    setOpenMenu(null);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      notifyOS('Display', 'Fullscreen permission unavailable', 'warning');
    }
    setOpenMenu(null);
  };

  const toggleXray = () => {
    const next = !xrayMode;
    setXrayMode(next);
    document.documentElement.classList.toggle('xray-mode', next);
    notifyOS('Developer X-Ray', next ? 'DOM outline overlay enabled' : 'DOM outline overlay disabled', 'info');
    setOpenMenu(null);
  };

  const activeAppInfo = activeApp ? getAppById(activeApp) : null;
  const activeAppName = activeAppInfo?.label || (activeApp?.startsWith('folder-') ? 'Folder' : 'Finder');

  const systemMenus: Record<string, MenuActionItem[]> = {
    File: [
      { label: 'New Finder Window', shortcut: '⌘N', action: () => launchApp('finder') },
      {
        label: 'New Desktop Folder',
        shortcut: '⇧⌘N',
        dividerAfter: true,
        action: () => {
          window.dispatchEvent(new Event('create-folder'));
          notifyOS('Desktop', 'Created Untitled Folder on Desktop', 'success');
        },
      },
      { label: 'App Store...', action: () => launchApp('appstore') },
      { label: 'Open Spotlight...', shortcut: '⌘K', dividerAfter: true, action: () => window.dispatchEvent(new Event('open-spotlight')) },
      { label: 'Close Active Window', shortcut: '⌘W', action: () => dispatchWindowAction('close-active') },
    ],
    Edit: [
      { label: 'Undo', shortcut: '⌘Z', action: () => document.execCommand('undo') },
      { label: 'Redo', shortcut: '⇧⌘Z', dividerAfter: true, action: () => document.execCommand('redo') },
      {
        label: 'Copy Portfolio URL',
        shortcut: '⌘C',
        action: async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            notifyOS('Clipboard', 'Portfolio URL copied', 'success');
          } catch { /* ignore */ }
        },
      },
      { label: 'Open Notes', action: () => launchApp('notes') },
    ],
    View: [
      { label: 'Mission Control', shortcut: '⌃↑', action: () => setMissionControlOpen(true) },
      { label: stageManager ? 'Disable Stage Manager' : 'Enable Stage Manager', action: () => setStageManager(!stageManager) },
      { label: 'Toggle Desktop Icons', action: () => window.dispatchEvent(new Event('toggle-icons')) },
      { label: 'Toggle Dock Visibility', dividerAfter: true, action: () => window.dispatchEvent(new Event('request-toggle-dock')) },
      { label: 'Toggle X-Ray Inspector', action: toggleXray },
      { label: 'Next Wallpaper', action: () => window.dispatchEvent(new Event('next-wallpaper')) },
      { label: 'Toggle Full Screen', shortcut: '⌃⌘F', action: toggleFullscreen },
    ],
    Go: [
      { label: 'App Store', action: () => launchApp('appstore') },
      { label: 'Launchpad', action: () => window.dispatchEvent(new Event('open-launchpad')) },
      { label: 'Desktop', action: () => openFinderAt('Desktop') },
      { label: 'Applications', action: () => openFinderAt('Applications') },
      { label: 'Projects', dividerAfter: true, action: () => openFinderAt('Projects') },
      { label: 'VS Code (Monaco)', action: () => launchApp('vscode') },
      { label: 'Terminal', action: () => launchApp('terminal') },
    ],
    Window: [
      { label: 'Minimize', shortcut: '⌘M', action: () => dispatchWindowAction('minimize-active') },
      { label: 'Zoom / Maximize', action: () => dispatchWindowAction('zoom-active') },
      { label: 'Tile Window Left', action: () => dispatchWindowAction('tile-left') },
      { label: 'Tile Window Right', dividerAfter: true, action: () => dispatchWindowAction('tile-right') },
      { label: 'Restore All Minimized', action: () => dispatchWindowAction('bring-all-front') },
    ],
    Help: [
      { label: 'Keyboard Shortcuts...', shortcut: '?', action: () => setShortcutsOpen(true) },
      { label: 'Pritam_OS Commands Guide', action: () => launchApp('guide') },
      { label: 'System Profile & Architecture', action: () => launchApp('profile') },
      { label: 'Search Spotlight...', shortcut: '⌘K', action: () => window.dispatchEvent(new Event('open-spotlight')) },
    ],
  };

  const handleMenuHover = (menuName: string) => {
    if (openMenu && !['music', 'control', 'wifi', 'battery'].includes(openMenu)) {
      setOpenMenu(menuName);
    }
  };

  const cycleTheme = () => {
    const modes: ('Dark' | 'Light' | 'Midnight')[] = ['Dark', 'Light', 'Midnight'];
    const nextMode = modes[(modes.indexOf(themeMode) + 1) % modes.length];
    setThemeMode(nextMode);
    notifyOS('Appearance', `Switched to ${nextMode} theme`, 'info');
  };

  const cycleLang = () => {
    const langs = ['EN', 'ES', 'FR'];
    const nextLang = langs[(langs.indexOf(lang) + 1) % langs.length];
    setLang(nextLang);
    notifyOS('Region & Language', `Locale set to ${nextLang}`, 'info');
  };

  if (!isUnlocked) return null;

  const isLight = themeMode === 'Light';

  return (
    <header
      ref={menuRef}
      className={`fixed top-0 left-0 w-full h-7 px-3 sm:px-4 flex justify-between items-center z-[120] backdrop-blur-2xl border-b border-os-border text-[11px] font-sans tracking-wide select-none shadow-md transition-colors duration-300 ${
        isLight ? 'bg-white/75 text-zinc-900' : 'bg-os-panel/70 text-os-text'
      }`}
    >
      {/* Left: Apple Menu + Dynamic Active App + App Menus */}
      <div className="flex items-center gap-1 md:gap-2">
        <div className="relative" onMouseEnter={() => handleMenuHover('apple')}>
          <button
            onClick={() => setOpenMenu(openMenu === 'apple' ? null : 'apple')}
            aria-label="System Menu"
            className={`flex items-center justify-center cursor-default h-6 rounded px-2 transition-colors interactive ${
              openMenu === 'apple'
                ? isLight ? 'bg-black/10 text-black' : 'bg-white/15 text-white'
                : isLight ? 'hover:bg-black/5' : 'hover:text-white hover:bg-white/5'
            }`}
          >
            <Command size={12} className="text-emerald-500" strokeWidth={2.2} />
          </button>

          {openMenu === 'apple' && (
            <div className="absolute top-7 left-0 w-56 glass-panel border border-os-border rounded-xl shadow-2xl py-1.5 z-[130] font-normal text-os-text">
              <button onClick={() => { setAboutMacOpen(true); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white text-left">
                <Sparkles size={13} className="opacity-70" />
                <span>About Pritam_OS</span>
              </button>
              <button onClick={() => launchApp('settings')} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white text-left">
                <Settings size={13} className="opacity-70" />
                <span>System Settings...</span>
              </button>
              <button onClick={() => launchApp('appstore')} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white text-left">
                <LayoutGrid size={13} className="opacity-70" />
                <span>App Store...</span>
              </button>
              <div className="h-px bg-os-border my-1"></div>
              <button onClick={() => { setForceQuitOpen(true); setOpenMenu(null); }} className="flex items-center justify-between w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white text-left">
                <span className="flex items-center gap-2.5"><AlertTriangle size={13} className="opacity-70" /> Force Quit...</span>
                <span className="text-[10px] opacity-60 font-mono">⇧⌘⎋</span>
              </button>
              <div className="h-px bg-os-border my-1"></div>
              <button onClick={() => { window.dispatchEvent(new Event('system-lock')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white text-left">
                <Lock size={13} className="opacity-70" />
                <span>Lock Screen</span>
              </button>
              <button onClick={() => { window.dispatchEvent(new Event('system-sleep')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white text-left">
                <Moon size={13} className="opacity-70" />
                <span>Sleep</span>
              </button>
              <button onClick={() => { window.dispatchEvent(new Event('system-restart')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white text-left">
                <RotateCcw size={13} className="opacity-70" />
                <span>Restart...</span>
              </button>
              <button onClick={() => { window.dispatchEvent(new Event('system-shutdown')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white text-left">
                <Power size={13} className="opacity-70" />
                <span>Shut Down...</span>
              </button>
            </div>
          )}
        </div>

        {/* Dynamic Active App Name */}
        <button
          onClick={() => launchApp(activeApp || 'profile')}
          className="font-bold cursor-default px-2 py-0.5 rounded hover:bg-white/10 transition-colors truncate max-w-[130px]"
          title="Active Application"
        >
          {activeAppName}
        </button>

        <nav className="hidden md:flex items-center">
          {Object.keys(systemMenus).map((menuName) => (
            <div key={menuName} className="relative" onMouseEnter={() => handleMenuHover(menuName)}>
              <button
                onClick={() => setOpenMenu(openMenu === menuName ? null : menuName)}
                className={`cursor-default px-2.5 py-0.5 rounded transition-colors h-6 flex items-center ${
                  openMenu === menuName
                    ? isLight ? 'bg-black/10 text-black' : 'bg-white/15 text-white'
                    : isLight ? 'hover:bg-black/5' : 'hover:text-white hover:bg-white/5'
                }`}
              >
                {menuName}
              </button>

              {openMenu === menuName && (
                <div className="absolute top-7 left-0 w-56 glass-panel border border-os-border rounded-xl shadow-2xl py-1.5 z-[130] font-normal text-os-text">
                  {systemMenus[menuName].map((item, idx) => (
                    <div key={idx}>
                      <button
                        onClick={() => {
                          item.action();
                          setOpenMenu(null);
                        }}
                        className="flex items-center justify-between w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white transition-colors text-left cursor-default"
                      >
                        <span>{item.label}</span>
                        {item.shortcut && <span className="text-[10px] opacity-60 font-mono">{item.shortcut}</span>}
                      </button>
                      {item.dividerAfter && <div className="h-px bg-os-border my-1"></div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </div>

      {/* Right: Music Mini-Controls + Status Tray + Control Center + Notification Center */}
      <div className="flex items-center gap-1 md:gap-2">
        {/* Menu Bar Music Mini-Controls */}
        <div className="relative hidden sm:block">
          <div className="flex items-center gap-1 bg-white/8 border border-os-border rounded-full pl-2 pr-1 py-0.5">
            <button
              onClick={() => setOpenMenu(openMenu === 'music' ? null : 'music')}
              className="flex items-center gap-1.5 max-w-[130px] hover:opacity-80"
              title="Now Playing Mini-Controls"
            >
              <Music2 size={11} className={isPlaying ? 'text-rose-400 animate-pulse shrink-0' : 'text-os-muted shrink-0'} />
              <span className="truncate text-[10px] font-medium">{currentTrack.title}</span>
            </button>
            <button onClick={togglePlay} className="p-0.5 rounded-full hover:bg-white/15" title={isPlaying ? 'Pause' : 'Play'}>
              {isPlaying ? <Pause size={10} /> : <Play size={10} />}
            </button>
            <button onClick={nextTrack} className="p-0.5 rounded-full hover:bg-white/15" title="Next Track">
              <SkipForward size={10} />
            </button>
          </div>

          {openMenu === 'music' && (
            <div className="absolute top-7 right-0 w-72 glass-panel border border-os-border rounded-2xl shadow-2xl p-3.5 z-[130] text-os-text">
              <div className="flex items-center gap-3 mb-3">
                <img src={currentTrack.cover} alt={currentTrack.title} className="w-12 h-12 rounded-xl object-cover shadow shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{currentTrack.title}</div>
                  <div className="text-[11px] text-os-muted truncate">{currentTrack.artist}</div>
                  <div className="text-[9px] text-rose-400 uppercase mt-0.5">
                    {currentTrack.sourceType === 'stream' ? 'Online Stream' : 'Local Library'}
                  </div>
                </div>
              </div>

              <div
                onClick={(e) => {
                  if (!duration) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  seekTo(((e.clientX - rect.left) / rect.width) * duration);
                }}
                className="h-1.5 bg-white/15 rounded-full overflow-hidden cursor-pointer mb-3"
              >
                <div className="h-full bg-rose-500" style={{ width: `${duration > 0 ? (progress / duration) * 100 : 0}%` }} />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button onClick={prevTrack} className="p-1.5 rounded-full hover:bg-white/10"><SkipBack size={14} /></button>
                  <button onClick={togglePlay} className="p-2 rounded-full bg-rose-600 text-white hover:bg-rose-500">
                    {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button onClick={nextTrack} className="p-1.5 rounded-full hover:bg-white/10"><SkipForward size={14} /></button>
                </div>
                <button
                  onClick={() => launchApp('player')}
                  className="text-[11px] text-rose-400 hover:underline font-medium"
                >
                  Open VibeTunes
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Mission Control & Screenshot Quick Icons */}
        <button
          onClick={() => setMissionControlOpen(true)}
          className="hidden lg:flex items-center px-1.5 h-6 rounded hover:bg-white/10 transition-colors"
          title="Mission Control (Ctrl + Up)"
        >
          <Layers size={12} />
        </button>
        <button
          onClick={triggerScreenshot}
          className="hidden lg:flex items-center px-1.5 h-6 rounded hover:bg-white/10 transition-colors"
          title="Take Screenshot (Ctrl + Shift + 5)"
        >
          <Camera size={12} />
        </button>

        {/* Battery & Wi-Fi */}
        <div className="hidden md:flex items-center gap-1">
          <div className="relative">
            <button
              onClick={() => setOpenMenu(openMenu === 'battery' ? null : 'battery')}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white/10 transition-colors cursor-default"
            >
              <BatteryMedium size={14} className={batteryLevel > 20 ? 'text-emerald-400' : 'text-red-400'} />
              <span className="text-[10px] opacity-80">{batteryLevel}%</span>
            </button>
            {openMenu === 'battery' && (
              <div className="absolute top-7 right-0 w-52 glass-panel border border-os-border rounded-xl shadow-2xl p-3 z-[130] text-os-text">
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span>Battery</span>
                  <span className="text-emerald-400">{batteryLevel}%</span>
                </div>
                <div className="text-[11px] opacity-70">
                  Power Source: {batteryCharging ? 'Power Adapter' : 'Battery'}
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => setOpenMenu(openMenu === 'wifi' ? null : 'wifi')}
              className="flex items-center px-1.5 py-0.5 rounded hover:bg-white/10 transition-colors cursor-default"
            >
              {wifiOn ? <Wifi size={12} /> : <WifiOff size={12} className="opacity-40" />}
            </button>
            {openMenu === 'wifi' && (
              <div className="absolute top-7 right-0 w-52 glass-panel border border-os-border rounded-xl shadow-2xl p-3 z-[130] text-os-text">
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span>Wi-Fi</span>
                  <button
                    onClick={() => setWifiOn(!wifiOn)}
                    className={`px-2 py-0.5 rounded-full text-[10px] ${wifiOn ? 'bg-blue-500 text-white' : 'bg-zinc-600 text-zinc-200'}`}
                  >
                    {wifiOn ? 'On' : 'Off'}
                  </button>
                </div>
                <div className="text-[11px] opacity-70">
                  {wifiOn ? 'Connected to Pritam_Fiber_5G' : 'Wi-Fi disconnected'}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => window.dispatchEvent(new Event('open-spotlight'))}
            className="flex items-center gap-1 bg-white/10 border border-os-border rounded px-1.5 py-0.5 cursor-pointer hover:bg-white/20 transition-colors"
            title="Spotlight Search (Cmd/Ctrl + K)"
          >
            <Search size={11} />
            <span className="text-[9px] font-mono opacity-75">⌘K</span>
          </button>
        </div>

        {/* Control Center */}
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'control' ? null : 'control')}
            aria-label="Control Center"
            className={`flex items-center justify-center cursor-default h-6 rounded px-2 transition-colors ${
              openMenu === 'control'
                ? isLight ? 'bg-black/10' : 'bg-white/15 text-white'
                : isLight ? 'hover:bg-black/5' : 'opacity-85 hover:opacity-100 hover:bg-white/5'
            }`}
          >
            <SlidersHorizontal size={12} strokeWidth={2.5} />
          </button>

          {openMenu === 'control' && (
            <div className="absolute top-7 right-0 w-[300px] sm:w-[320px] glass-panel border border-os-border rounded-2xl shadow-2xl z-[130] p-4 font-normal text-os-text cursor-default space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-os-surface/70 border border-os-border rounded-xl p-2.5 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => setWifiOn(!wifiOn)}>
                    <div className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${wifiOn ? 'bg-blue-500 text-white' : 'bg-zinc-700 text-zinc-400'}`}>
                      <Wifi size={13} />
                    </div>
                    <div>
                      <div className="text-xs font-semibold">Wi-Fi</div>
                      <div className="text-[10px] opacity-60">{wifiOn ? 'Fiber_5G' : 'Off'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => setBtOn(!btOn)}>
                    <div className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${btOn ? 'bg-blue-500 text-white' : 'bg-zinc-700 text-zinc-400'}`}>
                      <Bluetooth size={13} />
                    </div>
                    <div>
                      <div className="text-xs font-semibold">Bluetooth</div>
                      <div className="text-[10px] opacity-60">{btOn ? 'On' : 'Off'}</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => { setOpenMenu(null); setAirDropOpen(true); }}
                    className="bg-os-surface/70 border border-os-border rounded-xl flex flex-col justify-center items-center p-2 hover:bg-white/10"
                  >
                    <Monitor size={14} className="mb-1 text-blue-400" />
                    <span className="text-[10px] font-medium">AirDrop</span>
                  </button>
                  <button
                    onClick={() => setFocusDnd(!focusDnd)}
                    className={`border rounded-xl flex flex-col justify-center items-center p-2 ${focusDnd ? 'bg-indigo-600/30 border-indigo-400/50 text-indigo-300' : 'bg-os-surface/70 border-os-border hover:bg-white/10'}`}
                  >
                    {focusDnd ? <BellOff size={14} className="mb-1" /> : <Bell size={14} className="mb-1" />}
                    <span className="text-[10px] font-medium">Focus</span>
                  </button>
                  <button
                    onClick={() => setStageManager(!stageManager)}
                    className={`border rounded-xl flex flex-col justify-center items-center p-2 ${stageManager ? 'bg-emerald-600/30 border-emerald-400/50 text-emerald-300' : 'bg-os-surface/70 border-os-border hover:bg-white/10'}`}
                  >
                    <Layers size={14} className="mb-1" />
                    <span className="text-[10px] font-medium">Stage</span>
                  </button>
                  <button
                    onClick={() => setNightShift(!nightShift)}
                    className={`border rounded-xl flex flex-col justify-center items-center p-2 ${nightShift ? 'bg-amber-600/30 border-amber-400/50 text-amber-300' : 'bg-os-surface/70 border-os-border hover:bg-white/10'}`}
                  >
                    <Eye size={14} className="mb-1" />
                    <span className="text-[10px] font-medium">Night Shift</span>
                  </button>
                </div>
              </div>

              {/* Brightness */}
              <div className="bg-os-surface/70 border border-os-border rounded-xl p-2.5">
                <div className="flex justify-between items-center mb-1.5 text-xs">
                  <span className="font-semibold">Display</span>
                  <span className="text-[10px] opacity-60">{brightness}%</span>
                </div>
                <div className="relative flex items-center bg-black/40 rounded-full h-6 border border-os-border overflow-hidden">
                  <div className="absolute left-2 text-zinc-400 z-10 pointer-events-none"><Sun size={11} /></div>
                  <div className="absolute top-0 left-0 h-full bg-white/90 transition-all duration-75" style={{ width: `${brightness}%` }}></div>
                  <input type="range" min="25" max="100" value={brightness} onChange={(e) => setBrightness(parseInt(e.target.value))} className="w-full h-full opacity-0 cursor-pointer z-20" />
                </div>
              </div>

              {/* Sound */}
              <div className="bg-os-surface/70 border border-os-border rounded-xl p-2.5">
                <div className="flex justify-between items-center mb-1.5 text-xs">
                  <span className="font-semibold">Sound</span>
                  <span className="text-[10px] opacity-60">{volume}%</span>
                </div>
                <div className="relative flex items-center bg-black/40 rounded-full h-6 border border-os-border overflow-hidden">
                  <div className="absolute left-2 text-zinc-400 z-10 pointer-events-none"><Volume2 size={11} /></div>
                  <div className="absolute top-0 left-0 h-full bg-white/90 transition-all duration-75" style={{ width: `${volume}%` }}></div>
                  <input type="range" min="0" max="100" value={volume} onChange={(e) => setVolume(parseInt(e.target.value))} className="w-full h-full opacity-0 cursor-pointer z-20" />
                </div>
              </div>

              {/* Theme + Language + Shortcuts */}
              <div className="grid grid-cols-3 gap-2">
                <button onClick={cycleTheme} className="flex flex-col items-center justify-center gap-1 p-2 bg-white/5 hover:bg-white/10 border border-os-border rounded-xl">
                  {themeMode === 'Light' ? <Sun size={13} className="text-amber-400" /> : <Moon size={13} className="text-indigo-400" />}
                  <span className="text-[10px]">{themeMode}</span>
                </button>
                <button onClick={cycleLang} className="flex flex-col items-center justify-center gap-1 p-2 bg-white/5 hover:bg-white/10 border border-os-border rounded-xl">
                  <Languages size={13} className="text-emerald-400" />
                  <span className="text-[10px]">{lang}</span>
                </button>
                <button onClick={() => { setOpenMenu(null); setShortcutsOpen(true); }} className="flex flex-col items-center justify-center gap-1 p-2 bg-white/5 hover:bg-white/10 border border-os-border rounded-xl">
                  <Keyboard size={13} className="text-sky-400" />
                  <span className="text-[10px]">Shortcuts</span>
                </button>
              </div>

              {/* Inline Wallpaper Switcher */}
              <div className="bg-os-surface/70 border border-os-border rounded-xl p-2.5">
                <div className="flex justify-between items-center mb-2 text-[11px]">
                  <span className="font-semibold flex items-center gap-1.5"><ImageIcon size={12} className="text-blue-400" /> Wallpaper</span>
                  <span className="text-[10px] text-os-muted truncate max-w-[140px]">{WALLPAPERS[desktopWpIdx]?.name}</span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {WALLPAPERS.slice(0, 6).map((wp, idx) => (
                    <button
                      key={wp.id}
                      onClick={() => setDesktopWpIdx(idx)}
                      title={wp.name}
                      className={`h-7 rounded-md overflow-hidden border transition-all ${desktopWpIdx === idx ? 'border-blue-400 ring-2 ring-blue-500/40 scale-105' : 'border-white/15 opacity-75 hover:opacity-100'}`}
                    >
                      {wp.type === 'css' ? (
                        <div className="w-full h-full" style={{ background: wp.gradient }} />
                      ) : (
                        <div className="w-full h-full bg-cover bg-center" style={{ backgroundImage: `url('${wp.url}')` }} />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Notification Center & Date/Time Trigger */}
        <button
          onClick={() => {
            setOpenMenu(null);
            setNotificationCenterOpen((p) => !p);
          }}
          className="flex items-center gap-1.5 cursor-default h-6 px-2 rounded hover:bg-white/10 transition-colors"
          title="Open Notification Center & Today Widgets"
        >
          {focusDnd ? <BellOff size={11} className="text-indigo-400" /> : notificationHistory.length > 0 ? <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> : null}
          <span className="hidden sm:inline">{mounted ? dateStr : ''}</span>
          <span>{mounted ? time : '...'}</span>
        </button>
      </div>
    </header>
  );
}
