'use client';
import { useState, useEffect } from 'react';
import {
  Palette, Image as ImageIcon, Layout, Monitor, Info, Sun, Moon, Sparkles,
  Check, Volume2, RotateCcw, Eye, EyeOff, Lock, MousePointerClick
} from 'lucide-react';
import { WALLPAPERS, notifyOS } from '@/lib/portfolioData';
import { useOS, type HotCornerAction } from '@/context/OSContext';

type SettingsTab = 'appearance' | 'wallpaper' | 'dock' | 'displays' | 'lockscreen' | 'about';

export default function SystemSettings() {
  const {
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
    stageManager,
    setStageManager,
    lockIdleSeconds,
    setLockIdleSeconds,
    hotCorners,
    setHotCorners,
  } = useOS();

  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [wpTarget, setWpTarget] = useState<'desktop' | 'lock'>('desktop');
  const [dockSize, setDockSize] = useState(50);
  const [dockMag, setDockMag] = useState(true);
  const [showDock, setShowDock] = useState(true);
  const [showIcons, setShowIcons] = useState(true);
  const [soundsEnabled, setSoundsEnabled] = useState(true);

  useEffect(() => {
    const dSize = localStorage.getItem('pritam_os_dock_size');
    if (dSize !== null) setDockSize(parseInt(dSize) || 50);
    const dMag = localStorage.getItem('pritam_os_dock_mag');
    if (dMag !== null) setDockMag(dMag !== 'false');
    const sDock = localStorage.getItem('pritam_os_show_dock');
    if (sDock !== null) setShowDock(sDock !== 'false');
    const sIcons = localStorage.getItem('pritam_os_show_icons');
    if (sIcons !== null) setShowIcons(sIcons !== 'false');
    const sSounds = localStorage.getItem('pritam_os_sounds');
    if (sSounds !== null) setSoundsEnabled(sSounds !== 'false');

    const handleTabSwitch = (e: Event) => {
      const tab = (e as CustomEvent<SettingsTab>).detail;
      if (tab) setActiveTab(tab);
    };
    window.addEventListener('settings-tab', handleTabSwitch);
    return () => window.removeEventListener('settings-tab', handleTabSwitch);
  }, []);

  const applyTheme = (mode: 'Dark' | 'Light' | 'Midnight') => {
    setThemeMode(mode);
    notifyOS('Appearance', `Theme changed to ${mode}`, 'success');
  };

  const selectWallpaper = (idx: number) => {
    if (wpTarget === 'desktop') {
      setDesktopWpIdx(idx);
      notifyOS('Wallpaper', `Desktop set to ${WALLPAPERS[idx].name}`, 'success');
    } else {
      setLockWpIdx(idx);
      notifyOS('Wallpaper', `Lock Screen set to ${WALLPAPERS[idx].name}`, 'success');
    }
  };

  const updateDockSize = (val: number) => {
    setDockSize(val);
    localStorage.setItem('pritam_os_dock_size', val.toString());
    window.dispatchEvent(new CustomEvent('dock-settings-change', { detail: { size: val, magnification: dockMag } }));
  };

  const toggleDockMag = () => {
    const next = !dockMag;
    setDockMag(next);
    localStorage.setItem('pritam_os_dock_mag', String(next));
    window.dispatchEvent(new CustomEvent('dock-settings-change', { detail: { size: dockSize, magnification: next } }));
  };

  const toggleShowDock = () => {
    const next = !showDock;
    setShowDock(next);
    localStorage.setItem('pritam_os_show_dock', String(next));
    window.dispatchEvent(new CustomEvent('toggle-dock', { detail: next }));
  };

  const toggleShowIcons = () => {
    const next = !showIcons;
    setShowIcons(next);
    localStorage.setItem('pritam_os_show_icons', String(next));
    window.dispatchEvent(new CustomEvent('set-icons-visible', { detail: next }));
  };

  const toggleSounds = () => {
    const next = !soundsEnabled;
    setSoundsEnabled(next);
    localStorage.setItem('pritam_os_sounds', String(next));
  };

  const resetPreferences = () => {
    applyTheme('Dark');
    setDesktopWpIdx(0);
    setLockWpIdx(1);
    updateDockSize(50);
    setDockMag(true);
    localStorage.setItem('pritam_os_dock_mag', 'true');
    setShowDock(true);
    localStorage.setItem('pritam_os_show_dock', 'true');
    window.dispatchEvent(new CustomEvent('toggle-dock', { detail: true }));
    setShowIcons(true);
    localStorage.setItem('pritam_os_show_icons', 'true');
    window.dispatchEvent(new CustomEvent('set-icons-visible', { detail: true }));
    setVolume(25);
    setBrightness(100);
    setNightShift(false);
    setStageManager(false);
    setLockIdleSeconds(15);
    notifyOS('System Settings', 'All preferences restored to defaults.', 'info');
  };

  const navItems: { id: SettingsTab; label: string; icon: typeof Palette; badgeColor: string }[] = [
    { id: 'appearance', label: 'Appearance', icon: Palette, badgeColor: 'bg-blue-500' },
    { id: 'wallpaper', label: 'Wallpaper', icon: ImageIcon, badgeColor: 'bg-cyan-500' },
    { id: 'dock', label: 'Desktop & Dock', icon: Layout, badgeColor: 'bg-indigo-500' },
    { id: 'displays', label: 'Displays & Sound', icon: Monitor, badgeColor: 'bg-amber-500' },
    { id: 'lockscreen', label: 'Lock & Corners', icon: Lock, badgeColor: 'bg-emerald-500' },
    { id: 'about', label: 'About', icon: Info, badgeColor: 'bg-zinc-500' },
  ];

  const ToggleSwitch = ({ checked, onChange }: { checked: boolean; onChange: () => void }) => (
    <button
      type="button"
      onClick={onChange}
      className={`w-11 h-6 rounded-full relative transition-colors duration-200 shrink-0 ${checked ? 'bg-[#34c759]' : 'bg-zinc-600'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
  );

  const cornerOptions: { value: HotCornerAction; label: string }[] = [
    { value: 'none', label: 'Off' },
    { value: 'mission-control', label: 'Mission Control' },
    { value: 'launchpad', label: 'Launchpad' },
    { value: 'screensaver', label: 'Start Screensaver' },
    { value: 'lock', label: 'Lock Screen' },
    { value: 'desktop', label: 'Show Desktop' },
  ];

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-os-window text-os-text font-sans text-[13px] overflow-hidden select-none">
      <div className="w-full md:w-56 bg-os-panel border-b md:border-b-0 md:border-r border-os-border flex md:flex-col p-2.5 gap-1.5 overflow-x-auto shrink-0 [scrollbar-width:none]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors shrink-0 text-left ${
                active ? 'bg-[#0058d0] text-white font-medium' : 'hover:bg-white/10 opacity-85 hover:opacity-100'
              }`}
            >
              <span className={`w-6 h-6 rounded-md flex items-center justify-center text-white ${item.badgeColor}`}>
                <Icon size={13} />
              </span>
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto mac-scrollbar p-5 sm:p-8">
        {activeTab === 'appearance' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-semibold mb-1">Appearance</h2>
              <p className="text-xs opacity-60">Choose a visual theme for windows, menus, and system apps.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {([
                { id: 'Dark', desc: 'Sleek macOS dark glass', icon: Moon, preview: 'bg-zinc-900 border-zinc-700', bar: 'bg-zinc-800' },
                { id: 'Light', desc: 'Crisp daylight frosted UI', icon: Sun, preview: 'bg-zinc-100 border-zinc-300 text-zinc-900', bar: 'bg-white' },
                { id: 'Midnight', desc: 'Deep slate oceanic dark', icon: Sparkles, preview: 'bg-slate-950 border-slate-800', bar: 'bg-slate-900' },
              ] as const).map((mode) => {
                const Icon = mode.icon;
                const selected = themeMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    onClick={() => applyTheme(mode.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selected ? 'border-blue-500 ring-2 ring-blue-500/30 bg-blue-500/10' : 'border-os-border hover:border-blue-400/50 bg-os-panel'
                    }`}
                  >
                    <div className={`h-20 rounded-lg border p-2 mb-3 flex flex-col justify-between ${mode.preview}`}>
                      <div className="flex gap-1">
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                        <span className="w-2 h-2 rounded-full bg-yellow-500" />
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      </div>
                      <div className={`h-5 rounded ${mode.bar} opacity-90`} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-medium">
                        <Icon size={14} className={selected ? 'text-blue-400' : 'opacity-70'} />
                        <span>{mode.id}</span>
                      </div>
                      {selected && <Check size={15} className="text-blue-400" />}
                    </div>
                    <p className="text-[11px] opacity-60 mt-1">{mode.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'wallpaper' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold mb-1">Wallpaper</h2>
                <p className="text-xs opacity-60">Switch between dynamic macOS gradients and scenic backdrops.</p>
              </div>
              <div className="flex bg-os-panel border border-os-border rounded-lg p-1 self-start">
                <button onClick={() => setWpTarget('desktop')} className={`px-3 py-1 rounded-md text-xs font-medium ${wpTarget === 'desktop' ? 'bg-[#0058d0] text-white' : 'opacity-70'}`}>Desktop</button>
                <button onClick={() => setWpTarget('lock')} className={`px-3 py-1 rounded-md text-xs font-medium ${wpTarget === 'lock' ? 'bg-[#0058d0] text-white' : 'opacity-70'}`}>Lock Screen</button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {WALLPAPERS.map((wp, idx) => {
                const isSelected = wpTarget === 'desktop' ? desktopWpIdx === idx : lockWpIdx === idx;
                return (
                  <button
                    key={wp.id}
                    onClick={() => selectWallpaper(idx)}
                    className={`group relative rounded-xl overflow-hidden border text-left transition-all ${
                      isSelected ? 'border-blue-500 ring-2 ring-blue-500/40' : 'border-os-border hover:border-white/30'
                    }`}
                  >
                    <div
                      className="h-24 w-full bg-cover bg-center transition-transform duration-300 group-hover:scale-105"
                      style={wp.type === 'css' ? { background: wp.gradient } : { backgroundImage: `url('${wp.url}')` }}
                    />
                    <div className="p-2 bg-os-panel flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{wp.name}</div>
                        <div className="text-[10px] opacity-50">{wp.category}</div>
                      </div>
                      {isSelected && <Check size={14} className="text-blue-400 shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'dock' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-semibold mb-1">Desktop &amp; Dock</h2>
              <p className="text-xs opacity-60">Customize Dock sizing, magnification, Stage Manager, and desktop icons.</p>
            </div>
            <div className="bg-os-panel border border-os-border rounded-xl divide-y divide-os-border">
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Dock Icon Size</span>
                  <span className="text-xs font-mono opacity-70">{dockSize}px</span>
                </div>
                <input type="range" min={38} max={68} value={dockSize} onChange={(e) => updateDockSize(parseInt(e.target.value))} className="w-full accent-blue-500 cursor-pointer" />
              </div>
              <div className="p-4 flex items-center justify-between gap-4">
                <div><div className="font-medium">Dock Magnification</div><div className="text-xs opacity-60">Enlarge icons smoothly on hover.</div></div>
                <ToggleSwitch checked={dockMag} onChange={toggleDockMag} />
              </div>
              <div className="p-4 flex items-center justify-between gap-4">
                <div><div className="font-medium">Stage Manager</div><div className="text-xs opacity-60">Dock inactive windows as quick-switch tiles on the left edge.</div></div>
                <ToggleSwitch checked={stageManager} onChange={() => setStageManager(!stageManager)} />
              </div>
              <div className="p-4 flex items-center justify-between gap-4">
                <div><div className="font-medium">Show Dock</div><div className="text-xs opacity-60">Keep the bottom launcher visible.</div></div>
                <ToggleSwitch checked={showDock} onChange={toggleShowDock} />
              </div>
              <div className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  {showIcons ? <Eye size={16} className="text-blue-400" /> : <EyeOff size={16} className="opacity-50" />}
                  <div><div className="font-medium">Show Desktop Icons</div><div className="text-xs opacity-60">Display app shortcuts and folders on desktop.</div></div>
                </div>
                <ToggleSwitch checked={showIcons} onChange={toggleShowIcons} />
              </div>
              <div className="p-4 flex items-center justify-between gap-4">
                <div><div className="font-medium">System UI Sounds</div><div className="text-xs opacity-60">Acoustic feedback on window events.</div></div>
                <ToggleSwitch checked={soundsEnabled} onChange={toggleSounds} />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'displays' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-semibold mb-1">Displays &amp; Sound</h2>
              <p className="text-xs opacity-60">Adjust screen brightness, Night Shift, and master volume.</p>
            </div>
            <div className="bg-os-panel border border-os-border rounded-xl divide-y divide-os-border">
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium flex items-center gap-2"><Sun size={15} className="text-amber-400" /> Display Brightness</span>
                  <span className="text-xs font-mono opacity-70">{brightness}%</span>
                </div>
                <input type="range" min={25} max={100} value={brightness} onChange={(e) => setBrightness(parseInt(e.target.value))} className="w-full accent-blue-500 cursor-pointer" />
              </div>
              <div className="p-4 flex items-center justify-between gap-4">
                <div><div className="font-medium">Night Shift</div><div className="text-xs opacity-60">Shifts display colors toward warmer tones.</div></div>
                <ToggleSwitch checked={nightShift} onChange={() => setNightShift(!nightShift)} />
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium flex items-center gap-2"><Volume2 size={15} className="text-emerald-400" /> System Output Volume</span>
                  <span className="text-xs font-mono opacity-70">{volume}%</span>
                </div>
                <input type="range" min={0} max={100} value={volume} onChange={(e) => setVolume(parseInt(e.target.value))} className="w-full accent-blue-500 cursor-pointer" />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'lockscreen' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-semibold mb-1">Lock Screen &amp; Hot Corners</h2>
              <p className="text-xs opacity-60">Configure Lock Screen screensaver timeout and pointer hot corners.</p>
            </div>
            <div className="bg-os-panel border border-os-border rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-medium">Lock Screen Screensaver Inactivity Timer</span>
                <span className="text-xs font-mono text-emerald-400">{lockIdleSeconds}s</span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={lockIdleSeconds}
                onChange={(e) => setLockIdleSeconds(parseInt(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <p className="text-[11px] opacity-60">Launches ambient clock screensaver after inactivity on Lock Screen.</p>
            </div>

            <div className="bg-os-panel border border-os-border rounded-xl p-4 space-y-3">
              <div className="font-medium flex items-center gap-2"><MousePointerClick size={15} className="text-sky-400" /> Hot Corners</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {([
                  ['topLeft', 'Top Left'],
                  ['topRight', 'Top Right'],
                  ['bottomLeft', 'Bottom Left'],
                  ['bottomRight', 'Bottom Right'],
                ] as const).map(([key, label]) => (
                  <div key={key} className="space-y-1">
                    <label className="opacity-70">{label}</label>
                    <select
                      value={hotCorners[key]}
                      onChange={(e) => setHotCorners({ ...hotCorners, [key]: e.target.value as HotCornerAction })}
                      className="w-full bg-os-surface border border-os-border rounded-lg px-2.5 py-1.5 outline-none"
                    >
                      {cornerOptions.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'about' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="bg-os-panel border border-os-border rounded-2xl p-6 flex items-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-blue-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg">OS</div>
              <div>
                <h2 className="text-xl font-semibold">Pritam_OS Sequoia</h2>
                <p className="text-xs opacity-60 mt-0.5">Version 2.6 • Next.js 16 + React 19 + Monaco + Spring Boot</p>
                <p className="text-xs text-emerald-400 mt-1">All subsystems operational</p>
              </div>
            </div>
            <div className="bg-os-panel border border-os-border rounded-xl divide-y divide-os-border text-xs">
              <div className="px-4 py-3 flex justify-between"><span className="opacity-60">Architect</span><span className="font-medium">Pritam Poddar</span></div>
              <div className="px-4 py-3 flex justify-between"><span className="opacity-60">App Registry</span><span className="font-medium">Dynamic localStorage Persistence</span></div>
              <div className="px-4 py-3 flex justify-between"><span className="opacity-60">Code Runtime</span><span className="font-medium">Monaco Editor + Piston v2 API</span></div>
            </div>
            <button
              onClick={resetPreferences}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 border border-red-500/30 text-xs font-medium transition-colors"
            >
              <RotateCcw size={14} /> Reset OS Preferences to Default
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
