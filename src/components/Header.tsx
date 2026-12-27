'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Wifi, WifiOff, BatteryMedium, Command, Search, RotateCcw,
  CloudSun, SlidersHorizontal, Bluetooth, Monitor, Volume2, Sun, Moon,
  Image as ImageIcon, Languages, CloudRain, Cloud, CloudLightning, Snowflake,
  Lock, Power, Settings, LayoutGrid, Sparkles, Play, Pause, SkipBack, SkipForward,
  Music2, Camera, VolumeX
} from 'lucide-react';
import { notifyOS } from '@/lib/portfolioData';
import { useOS } from '@/context/OSContext';
import { useMusic } from '@/context/MusicContext';
import { useSfxMuted } from '@/lib/soundEffects';

type MenuActionItem = {
  label: string;
  shortcut?: string;
  dividerAfter?: boolean;
  action: () => void;
};

const getWeatherTheme = (iconCode: string) => {
  const code = iconCode.slice(0, 2);
  switch (code) {
    case '01': return { Icon: Sun, color: "text-amber-400", calBg: "bg-amber-900/10", calBorder: "border-amber-500/20", todayBg: "bg-amber-500 text-white shadow-amber-500/20" };
    case '02': return { Icon: CloudSun, color: "text-yellow-400", calBg: "bg-blue-900/10", calBorder: "border-blue-500/20", todayBg: "bg-blue-500 text-white shadow-blue-500/20" };
    case '03':
    case '04': return { Icon: Cloud, color: "text-zinc-300", calBg: "bg-zinc-800/30", calBorder: "border-zinc-600/30", todayBg: "bg-zinc-500 text-white shadow-zinc-500/20" };
    case '09':
    case '10': return { Icon: CloudRain, color: "text-blue-400", calBg: "bg-indigo-900/10", calBorder: "border-indigo-500/20", todayBg: "bg-indigo-500 text-white shadow-indigo-500/20" };
    case '11': return { Icon: CloudLightning, color: "text-purple-400", calBg: "bg-purple-900/10", calBorder: "border-purple-500/20", todayBg: "bg-purple-500 text-white shadow-purple-500/20" };
    case '13': return { Icon: Snowflake, color: "text-cyan-200", calBg: "bg-cyan-900/10", calBorder: "border-cyan-500/20", todayBg: "bg-cyan-500 text-white shadow-cyan-500/20" };
    default: return { Icon: CloudSun, color: "text-zinc-300", calBg: "bg-transparent", calBorder: "border-transparent", todayBg: "bg-[#0058d0] text-white shadow-md" };
  }
};

const EXPIRATION_TIME_MS = 60 * 60 * 1000;

export default function Header() {
  const { triggerScreenshot } = useOS();
  const { currentTrack, isPlaying, progress, duration, togglePlay, nextTrack, prevTrack, seekTo } = useMusic();
  const [sfxMuted, toggleSfxMuted] = useSfxMuted();

  const [currentDateObj, setCurrentDateObj] = useState(new Date());
  const [time, setTime] = useState<string>('');
  const [dateStr, setDateStr] = useState<string>('');
  const [mounted, setMounted] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [weather, setWeather] = useState({ temp: 28, condition: 'Partly Cloudy', icon: '02d' });
  const [batteryLevel, setBatteryLevel] = useState(100);
  const [batteryCharging, setBatteryCharging] = useState(true);

  const [brightness, setBrightness] = useState(100);
  const [wifiOn, setWifiOn] = useState(true);
  const [btOn, setBtOn] = useState(true);
  const [volume, setVolume] = useState(25);
  const [airDropText, setAirDropText] = useState('AirDrop');
  const [themeMode, setThemeMode] = useState<'Dark' | 'Light' | 'Midnight'>('Dark');
  const [lang, setLang] = useState('EN');
  const [xrayMode, setXrayMode] = useState(false);

  const [isUnlocked, setIsUnlocked] = useState(false);
  const themeInitializedRef = useRef(false);
  const openMenuRef = useRef<string | null>(null);
  openMenuRef.current = openMenu;

  useEffect(() => {
    const checkAuthStatus = () => {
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
      (navigator as unknown as { getBattery: () => Promise<{ level: number; charging: boolean; addEventListener: (e: string, cb: () => void) => void }> })
        .getBattery()
        .then((battery) => {
          setBatteryLevel(Math.round(battery.level * 100));
          setBatteryCharging(battery.charging);
          battery.addEventListener('levelchange', () => setBatteryLevel(Math.round(battery.level * 100)));
          battery.addEventListener('chargingchange', () => setBatteryCharging(battery.charging));
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const fetchHeaderWeather = async (lat: number, lon: number) => {
      try {
        const API_KEY = process.env.NEXT_PUBLIC_WEATHER_API_KEY;
        if (!API_KEY) return;
        const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);
        const data = await res.json();
        if (data?.main) {
          setWeather({
            temp: Math.round(data.main.temp),
            condition: data.weather[0].main,
            icon: data.weather[0].icon
          });
        }
      } catch { /* fallback */ }
    };

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => fetchHeaderWeather(pos.coords.latitude, pos.coords.longitude),
        () => {},
        { timeout: 5000 }
      );
    }
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem('pritam_os_theme');
    if (savedTheme === 'Light' || savedTheme === 'Midnight' || savedTheme === 'Dark') {
      setThemeMode(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme.toLowerCase());
    } else {
      setThemeMode('Dark');
      localStorage.setItem('pritam_os_theme', 'Dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    }
    themeInitializedRef.current = true;

    const handleThemeSync = (e: Event) => {
      const next = (e as CustomEvent<'Dark' | 'Light' | 'Midnight'>).detail;
      if (next) setThemeMode(next);
    };
    const handleBrightnessSync = (e: Event) => {
      const next = (e as CustomEvent<number>).detail;
      if (typeof next === 'number') setBrightness(next);
    };
    const handleVolumeSync = (e: Event) => {
      const next = (e as CustomEvent<number>).detail;
      if (typeof next === 'number') setVolume(next);
    };

    window.addEventListener('theme-change', handleThemeSync);
    window.addEventListener('brightness-change', handleBrightnessSync);
    window.addEventListener('volume-change', handleVolumeSync);
    return () => {
      window.removeEventListener('theme-change', handleThemeSync);
      window.removeEventListener('brightness-change', handleBrightnessSync);
      window.removeEventListener('volume-change', handleVolumeSync);
    };
  }, []);

  useEffect(() => {
    const savedVol = localStorage.getItem('pritam_os_volume');
    if (savedVol) setVolume(parseInt(savedVol));
    else localStorage.setItem('pritam_os_volume', '25');
  }, []);

  useEffect(() => {
    if (!themeInitializedRef.current) return;
    document.documentElement.setAttribute('data-theme', themeMode.toLowerCase());
    localStorage.setItem('pritam_os_theme', themeMode);
  }, [themeMode]);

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
      if (event.key === 'Escape' && openMenuRef.current) setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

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
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        notifyOS('Display', 'Entered Full Screen mode', 'info');
      } else {
        await document.exitFullscreen();
        notifyOS('Display', 'Exited Full Screen mode', 'info');
      }
    } catch {
      notifyOS('Display', 'Fullscreen permission unavailable in this view', 'warning');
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
      { label: 'Open Spotlight...', shortcut: '⌘K', action: () => window.dispatchEvent(new Event('open-spotlight')) },
      {
        label: 'Save Workspace State',
        shortcut: '⌘S',
        dividerAfter: true,
        action: () => notifyOS('Workspace Saved', 'Preferences, notes, and window state synced locally.', 'success'),
      },
      { label: 'Close Active Window', shortcut: '⌘W', action: () => dispatchWindowAction('close-active') },
    ],
    Edit: [
      {
        label: 'Undo',
        shortcut: '⌘Z',
        action: () => {
          document.execCommand('undo');
          notifyOS('Edit', 'Undo dispatched to active editor', 'info');
        },
      },
      {
        label: 'Redo',
        shortcut: '⇧⌘Z',
        dividerAfter: true,
        action: () => {
          document.execCommand('redo');
          notifyOS('Edit', 'Redo dispatched to active editor', 'info');
        },
      },
      {
        label: 'Copy Portfolio URL',
        shortcut: '⌘C',
        action: async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            notifyOS('Clipboard', 'Portfolio URL copied to clipboard', 'success');
          } catch {
            notifyOS('Clipboard', 'Unable to access clipboard', 'warning');
          }
        },
      },
      { label: 'Open Notes Scratchpad', action: () => launchApp('notes') },
    ],
    View: [
      { label: 'Toggle Desktop Icons', action: () => { window.dispatchEvent(new Event('toggle-icons')); notifyOS('Desktop', 'Toggled Desktop icons visibility', 'info'); } },
      { label: 'Toggle Dock Visibility', dividerAfter: true, action: () => window.dispatchEvent(new Event('request-toggle-dock')) },
      { label: 'Take Screen Snapshot', shortcut: '⇧⌘5', action: () => triggerScreenshot() },
      { label: 'Toggle X-Ray Inspector', action: toggleXray },
      { label: 'Next Wallpaper', action: () => window.dispatchEvent(new Event('next-wallpaper')) },
      { label: 'Toggle Full Screen', shortcut: '⌃⌘F', action: toggleFullscreen },
    ],
    Go: [
      { label: 'App Store', action: () => launchApp('appstore') },
      { label: 'Applications (Launchpad)', action: () => window.dispatchEvent(new Event('open-launchpad')) },
      { label: 'Desktop', action: () => openFinderAt('Desktop') },
      { label: 'Projects', action: () => openFinderAt('Projects') },
      { label: 'Documents', action: () => openFinderAt('Documents') },
      { label: 'Downloads', dividerAfter: true, action: () => openFinderAt('Downloads') },
      { label: 'Terminal', action: () => launchApp('terminal') },
      { label: 'VS Code', action: () => launchApp('vscode') },
    ],
    Window: [
      { label: 'Minimize', shortcut: '⌘M', action: () => dispatchWindowAction('minimize-active') },
      { label: 'Zoom / Maximize', action: () => dispatchWindowAction('zoom-active') },
      { label: 'Tile Window Left', action: () => dispatchWindowAction('tile-left') },
      { label: 'Tile Window Right', dividerAfter: true, action: () => dispatchWindowAction('tile-right') },
      { label: 'Restore All Minimized', action: () => dispatchWindowAction('bring-all-front') },
    ],
    Help: [
      { label: 'Pritam_OS Commands Guide', action: () => launchApp('guide') },
      { label: 'System Profile & Architecture', action: () => launchApp('profile') },
      { label: 'Search Spotlight...', shortcut: '⌘K', action: () => window.dispatchEvent(new Event('open-spotlight')) },
    ],
  };

  const handleAirDrop = async () => {
    const shareData = {
      title: 'Pritam Poddar - Software Engineer',
      text: 'Check out this interactive macOS-inspired portfolio!',
      url: window.location.href
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(window.location.href);
        setAirDropText('Copied!');
        notifyOS('AirDrop', 'Portfolio link copied to clipboard', 'success');
        setTimeout(() => setAirDropText('AirDrop'), 2000);
      }
    } catch { /* cancelled */ }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseInt(e.target.value);
    setVolume(newVol);
    localStorage.setItem('pritam_os_volume', newVol.toString());
    window.dispatchEvent(new CustomEvent('volume-change', { detail: newVol }));
  };

  const handleBrightnessChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value);
    setBrightness(val);
    window.dispatchEvent(new CustomEvent('brightness-change', { detail: val }));
  };

  const handleMenuHover = (menuName: string) => {
    if (openMenu && !['clock', 'control', 'wifi', 'battery', 'music'].includes(openMenu)) {
      setOpenMenu(menuName);
    }
  };

  const cycleTheme = () => {
    const modes: ('Dark' | 'Light' | 'Midnight')[] = ['Dark', 'Light', 'Midnight'];
    const nextMode = modes[(modes.indexOf(themeMode) + 1) % modes.length];
    setThemeMode(nextMode);
    window.dispatchEvent(new CustomEvent('theme-change', { detail: nextMode }));
    notifyOS('Appearance', `Switched to ${nextMode} theme`, 'info');
  };

  const cycleLang = () => {
    const langs = ['EN', 'ES', 'FR'];
    const nextLang = langs[(langs.indexOf(lang) + 1) % langs.length];
    setLang(nextLang);
    notifyOS('Region & Language', `Calendar locale set to ${nextLang}`, 'info');
  };

  if (!isUnlocked) return null;

  const year = currentDateObj.getFullYear();
  const month = currentDateObj.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const currentDay = currentDateObj.getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const blanks = Array.from({ length: firstDayOfMonth }, (_, i) => i);
  const weekDays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const currentTheme = getWeatherTheme(weather.icon);
  const WeatherIcon = currentTheme.Icon;
  const isLight = themeMode === 'Light';

  return (
    <header
      ref={menuRef}
      className={`fixed top-0 left-0 w-full h-7 px-3 sm:px-4 flex justify-between items-center z-[120] backdrop-blur-xl border-b border-os-border text-[11px] font-sans tracking-wide select-none shadow-md transition-colors duration-300 ${
        isLight ? 'bg-white/75 text-zinc-900' : 'bg-os-panel/70 text-os-text'
      }`}
    >
      <div className="flex items-center gap-1 md:gap-3">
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
            <div className="absolute top-7 left-0 w-56 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-xl shadow-2xl py-1.5 z-[130] font-normal text-os-text">
              <button onClick={() => launchApp('profile')} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white transition-colors text-left interactive">
                <Sparkles size={13} className="opacity-70" />
                <span>About Pritam_OS</span>
              </button>
              <button onClick={() => launchApp('settings')} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white transition-colors text-left interactive">
                <Settings size={13} className="opacity-70" />
                <span>System Settings...</span>
              </button>
              <button onClick={() => { window.dispatchEvent(new Event('open-launchpad')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white transition-colors text-left interactive">
                <LayoutGrid size={13} className="opacity-70" />
                <span>Launchpad</span>
              </button>
              <div className="h-px bg-os-border my-1"></div>
              <button onClick={() => { window.dispatchEvent(new Event('system-lock')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white transition-colors text-left interactive">
                <Lock size={13} className="opacity-70" />
                <span>Lock Screen</span>
              </button>
              <button onClick={() => { window.dispatchEvent(new Event('system-sleep')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white transition-colors text-left interactive">
                <Moon size={13} className="opacity-70" />
                <span>Sleep</span>
              </button>
              <button onClick={() => { window.dispatchEvent(new Event('system-restart')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white transition-colors text-left">
                <RotateCcw size={13} className="opacity-70" />
                <span>Restart...</span>
              </button>
              <button onClick={() => { window.dispatchEvent(new Event('system-shutdown')); setOpenMenu(null); }} className="flex items-center gap-2.5 w-full px-4 py-1.5 hover:bg-[#0058d0] hover:text-white transition-colors text-left">
                <Power size={13} className="opacity-70" />
                <span>Shut Down...</span>
              </button>
            </div>
          )}
        </div>

        <button onClick={() => launchApp('profile')} className="font-bold cursor-default px-1.5 py-0.5 rounded hover:bg-white/10 hidden md:block transition-colors">
          Pritam_OS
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
                <div className="absolute top-7 left-0 w-56 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-xl shadow-2xl py-1.5 z-[130] font-normal text-os-text">
                  {systemMenus[menuName].map((item, idx) => (
                    <div key={idx}>
                      <button
                        onClick={() => { item.action(); setOpenMenu(null); }}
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

      <div className="flex items-center gap-1.5 md:gap-2.5">
        {/* Menu Bar Music Mini-Controls */}
        <div className="relative hidden sm:block">
          <div className="flex items-center gap-1 bg-white/10 border border-os-border rounded px-1.5 py-0.5">
            <button onClick={() => setOpenMenu(openMenu === 'music' ? null : 'music')} className="flex items-center gap-1 max-w-[120px] hover:opacity-80" title="Now Playing Mini-Controls">
              <Music2 size={11} className={isPlaying ? 'text-rose-400 animate-pulse shrink-0' : 'opacity-70 shrink-0'} />
              <span className="truncate text-[10px]">{currentTrack.title}</span>
            </button>
            <button onClick={togglePlay} className="p-0.5 rounded hover:bg-white/15" title={isPlaying ? 'Pause' : 'Play'}>
              {isPlaying ? <Pause size={10} /> : <Play size={10} />}
            </button>
            <button onClick={nextTrack} className="p-0.5 rounded hover:bg-white/15" title="Next Track">
              <SkipForward size={10} />
            </button>
          </div>

          {openMenu === 'music' && (
            <div className="absolute top-7 right-0 w-72 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-2xl shadow-2xl p-3.5 z-[130] text-os-text">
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
                <button onClick={() => launchApp('player')} className="text-[11px] text-rose-400 hover:underline font-medium">
                  Open VibeTunes
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Global Mute / Unmute SFX Toggle */}
        <button
          type="button"
          onClick={toggleSfxMuted}
          className={`flex items-center gap-1 px-1.5 h-6 rounded hover:bg-white/10 transition-colors ${
            sfxMuted ? 'text-rose-400' : 'opacity-90'
          }`}
          title={sfxMuted ? 'Unmute OS & Game Sound Effects' : 'Mute OS & Game Sound Effects'}
          aria-label={sfxMuted ? 'Unmute sound effects' : 'Mute sound effects'}
        >
          {sfxMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
        </button>

        {/* Screen Snapshot Quick Button */}
        <button
          onClick={triggerScreenshot}
          className="hidden md:flex items-center px-1.5 h-6 rounded hover:bg-white/10 transition-colors"
          title="Take Screen Snapshot (Ctrl + Shift + 5)"
        >
          <Camera size={12} />
        </button>

        <div className="hidden md:flex items-center gap-2">
          <div className="relative">
            <button onClick={() => setOpenMenu(openMenu === 'battery' ? null : 'battery')} className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white/10 transition-colors cursor-default" title={`Battery: ${batteryLevel}%`}>
              <BatteryMedium size={14} className={batteryLevel > 20 ? 'text-emerald-400' : 'text-red-400'} />
              <span className="text-[10px] opacity-80">{batteryLevel}%</span>
            </button>
            {openMenu === 'battery' && (
              <div className="absolute top-7 right-0 w-52 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-xl shadow-2xl p-3 z-[130] text-os-text">
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span>Battery</span>
                  <span className="text-emerald-400">{batteryLevel}%</span>
                </div>
                <div className="text-[11px] opacity-70">Power Source: {batteryCharging ? 'Power Adapter (Optimal)' : 'Battery'}</div>
              </div>
            )}
          </div>

          <div className="relative">
            <button onClick={() => setOpenMenu(openMenu === 'wifi' ? null : 'wifi')} className="flex items-center px-1.5 py-0.5 rounded hover:bg-white/10 transition-colors cursor-default" title="Network Status">
              {wifiOn ? <Wifi size={12} /> : <WifiOff size={12} className="opacity-40" />}
            </button>
            {openMenu === 'wifi' && (
              <div className="absolute top-7 right-0 w-52 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-xl shadow-2xl p-3 z-[130] text-os-text">
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span>Wi-Fi</span>
                  <button onClick={() => setWifiOn(!wifiOn)} className={`px-2 py-0.5 rounded-full text-[10px] ${wifiOn ? 'bg-blue-500 text-white' : 'bg-zinc-600 text-zinc-200'}`}>
                    {wifiOn ? 'On' : 'Off'}
                  </button>
                </div>
                <div className="text-[11px] opacity-70">{wifiOn ? 'Connected to Pritam_Fiber_5G' : 'Wi-Fi disconnected'}</div>
              </div>
            )}
          </div>

          <button
            onClick={() => window.dispatchEvent(new Event('open-spotlight'))}
            className="flex items-center gap-1.5 bg-white/10 border border-os-border rounded px-1.5 py-0.5 cursor-pointer hover:bg-white/20 transition-colors group interactive"
            title="Spotlight Search (Cmd/Ctrl + K)"
          >
            <Search size={12} strokeWidth={2.5} className="opacity-70 group-hover:opacity-100 transition-opacity" />
            <span className="text-[9px] font-mono opacity-70 group-hover:opacity-100">⌘K</span>
          </button>
        </div>

        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'control' ? null : 'control')}
            aria-label="Control Center"
            className={`flex items-center justify-center cursor-default h-6 rounded px-2 transition-colors interactive ${
              openMenu === 'control'
                ? isLight ? 'bg-black/10' : 'bg-white/15 text-white'
                : isLight ? 'hover:bg-black/5' : 'opacity-80 hover:opacity-100 hover:bg-white/5'
            }`}
          >
            <SlidersHorizontal size={12} strokeWidth={2.5} />
          </button>

          {openMenu === 'control' && (
            <div className="absolute top-7 right-0 w-[280px] sm:w-[300px] bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-[130] p-4 font-normal text-os-text cursor-default">
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="bg-os-surface/70 border border-os-border rounded-xl p-3 flex flex-col gap-3">
                  <div className="flex items-center gap-3 cursor-pointer" onClick={() => setWifiOn(!wifiOn)}>
                    <div className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-colors ${wifiOn ? 'bg-blue-500 text-white' : 'bg-zinc-700 text-zinc-400'}`}>
                      <Wifi size={14} />
                    </div>
                    <div>
                      <div className="text-xs font-semibold">Wi-Fi</div>
                      <div className="text-[10px] opacity-60">{wifiOn ? 'HomeNetwork' : 'Off'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 cursor-pointer" onClick={() => setBtOn(!btOn)}>
                    <div className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-colors ${btOn ? 'bg-blue-500 text-white' : 'bg-zinc-700 text-zinc-400'}`}>
                      <Bluetooth size={14} />
                    </div>
                    <div>
                      <div className="text-xs font-semibold">Bluetooth</div>
                      <div className="text-[10px] opacity-60">{btOn ? 'On' : 'Off'}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button onClick={handleAirDrop} className="flex-1 bg-os-surface/70 border border-os-border rounded-xl flex flex-col justify-center items-center opacity-85 hover:opacity-100 transition-all cursor-pointer interactive active:scale-95 p-2">
                    <Monitor size={15} className="mb-1 text-blue-400" />
                    <span className="text-[10px] font-medium">{airDropText}</span>
                  </button>
                  <button onClick={() => launchApp('settings')} className="bg-os-surface/70 border border-os-border rounded-xl flex items-center justify-center gap-1.5 py-2 px-2 opacity-85 hover:opacity-100 transition-all cursor-pointer text-[10px] font-medium">
                    <Settings size={13} className="text-zinc-400" />
                    <span>Settings</span>
                  </button>
                </div>
              </div>

              <div className="bg-os-surface/70 border border-os-border rounded-xl p-3 mb-3 flex flex-col">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold ml-1">Display</span>
                  <span className="text-[10px] opacity-60">{brightness}%</span>
                </div>
                <div className="relative flex items-center bg-black/40 rounded-full h-7 border border-os-border overflow-hidden">
                  <div className="absolute left-2 text-zinc-400 z-10 pointer-events-none"><Sun size={12} /></div>
                  <div className="absolute top-0 left-0 h-full bg-white/90 transition-all duration-75" style={{ width: `${brightness}%` }}></div>
                  <input type="range" min="25" max="100" value={brightness} onChange={handleBrightnessChange} className="w-full h-full opacity-0 cursor-pointer z-20" />
                </div>
              </div>

              <div className="bg-os-surface/70 border border-os-border rounded-xl p-3 mb-3 flex flex-col">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold ml-1">Sound</span>
                  <span className="text-[10px] opacity-60">{volume}%</span>
                </div>
                <div className="relative flex items-center bg-black/40 rounded-full h-7 border border-os-border overflow-hidden">
                  <div className="absolute left-2 text-zinc-400 z-10 pointer-events-none">
                    <Volume2 size={12} className={volume === 0 ? "opacity-30" : ""} />
                  </div>
                  <div className="absolute top-0 left-0 h-full bg-white/90 transition-all duration-75" style={{ width: `${volume}%` }}></div>
                  <input type="range" min="0" max="100" value={volume} onChange={handleVolumeChange} className="w-full h-full opacity-0 cursor-pointer z-20" />
                </div>
              </div>

              <div className="bg-os-surface/70 border border-os-border rounded-xl p-3 flex flex-col">
                <span className="text-xs font-semibold mb-2 ml-1">Personalization</span>
                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => { window.dispatchEvent(new Event('next-wallpaper')); setOpenMenu(null); }} className="flex flex-col items-center justify-center gap-1.5 p-2 bg-white/5 hover:bg-white/10 border border-os-border rounded-lg transition-colors group">
                    <ImageIcon size={14} className="text-blue-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[9px]">Wallpaper</span>
                  </button>
                  <button onClick={cycleTheme} className="flex flex-col items-center justify-center gap-1.5 p-2 bg-white/5 hover:bg-white/10 border border-os-border rounded-lg transition-colors group">
                    {themeMode === 'Light' ? <Sun size={14} className="text-amber-400 group-hover:scale-110 transition-transform" /> : <Moon size={14} className="text-indigo-400 group-hover:scale-110 transition-transform" />}
                    <span className="text-[9px]">{themeMode}</span>
                  </button>
                  <button onClick={cycleLang} className="flex flex-col items-center justify-center gap-1.5 p-2 bg-white/5 hover:bg-white/10 border border-os-border rounded-lg transition-colors group">
                    <Languages size={14} className="text-emerald-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[9px]">{lang}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'clock' ? null : 'clock')}
            className={`flex items-center gap-2 cursor-default h-6 px-2.5 rounded transition-colors ${
              openMenu === 'clock'
                ? isLight ? 'bg-black/10' : 'bg-white/15 text-white'
                : isLight ? 'hover:bg-black/5' : 'hover:text-white hover:bg-white/5'
            }`}
          >
            <span>{mounted ? dateStr : 'Updating...'}</span>
            <span>{mounted ? time : ''}</span>
          </button>

          {openMenu === 'clock' && (
            <div className="absolute top-7 right-0 w-[280px] sm:w-72 bg-os-window/95 backdrop-blur-3xl border border-os-border rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-[130] p-4 font-normal text-os-text cursor-default overflow-hidden">
              <div className={`absolute inset-0 ${currentTheme.calBg} pointer-events-none transition-colors duration-700 ease-in-out`} />
              <div className="relative z-10">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <div className="text-3xl font-light mb-1">{mounted ? time : '--:--'}</div>
                    <div className="text-xs opacity-60">{mounted ? currentDateObj.toLocaleDateString(lang === 'EN' ? 'en-US' : lang === 'ES' ? 'es-ES' : 'fr-FR', { weekday: 'long', month: 'long', day: 'numeric' }) : ''}</div>
                  </div>
                  <div className="flex flex-col items-end">
                    <div className="flex items-center gap-2 text-xl font-medium">
                      {weather.temp}°C
                      <WeatherIcon size={24} className={`${currentTheme.color} drop-shadow-md`} />
                    </div>
                    <div className="text-[10px] opacity-60 mt-1">{weather.condition}</div>
                  </div>
                </div>
                <div className="h-px bg-os-border mb-4"></div>
                <div className={`px-2 py-3 rounded-xl border ${currentTheme.calBorder} transition-colors duration-700 bg-black/15`}>
                  <div className="text-sm font-medium mb-3 ml-1">
                    {currentDateObj.toLocaleDateString(lang === 'EN' ? 'en-US' : lang === 'ES' ? 'es-ES' : 'fr-FR', { month: 'long', year: 'numeric' })}
                  </div>
                  <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[10px] font-medium opacity-50">
                    {weekDays.map(day => <div key={day}>{day}</div>)}
                  </div>
                  <div className="grid grid-cols-7 gap-y-1 gap-x-1 text-center text-xs">
                    {blanks.map(blank => <div key={`blank-${blank}`} className="h-7"></div>)}
                    {days.map(day => {
                      const isToday = day === currentDay;
                      return (
                        <div key={day} className={`flex items-center justify-center h-7 rounded-full transition-colors cursor-default ${isToday ? currentTheme.todayBg + ' font-medium' : 'hover:bg-white/10'}`}>
                          {day}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
