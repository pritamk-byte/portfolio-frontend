'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Activity, Cpu, HardDrive, Network, LayoutGrid, TerminalSquare, Compass,
  Music2, Calculator, Mail, SquarePen, Globe, FileText, Users, Gamepad2,
  Crosshair, Palette, Code2, Camera, CloudSun, Settings, Layers, XCircle
} from 'lucide-react';
import { PORTFOLIO_SKILLS, PORTFOLIO_PROJECTS } from '@/lib/portfolioData';
import { getAppById } from '@/lib/appRegistry';

const APP_REGISTRY: Record<string, { name: string; cpu: number; ram: number; icon: any; color: string }> = {
  finder: { name: 'Finder', cpu: 1.2, ram: 85, icon: LayoutGrid, color: 'text-blue-400' },
  profile: { name: 'System Profile', cpu: 0.8, ram: 45, icon: Users, color: 'text-zinc-100' },
  settings: { name: 'System Settings', cpu: 1.1, ram: 62, icon: Settings, color: 'text-zinc-300' },
  vscode: { name: 'VS Code', cpu: 8.5, ram: 350, icon: Code2, color: 'text-blue-500' },
  calc: { name: 'Calculator', cpu: 0.5, ram: 25, icon: Calculator, color: 'text-orange-400' },
  terminal: { name: 'Terminal', cpu: 2.1, ram: 65, icon: TerminalSquare, color: 'text-emerald-400' },
  esp: { name: 'ESP Platform', cpu: 4.0, ram: 180, icon: Globe, color: 'text-blue-400' },
  alumni: { name: 'ConnectAlumni', cpu: 4.5, ram: 190, icon: Users, color: 'text-orange-400' },
  resume: { name: 'Document Viewer', cpu: 1.0, ram: 70, icon: FileText, color: 'text-yellow-400' },
  contact: { name: 'Mail Client', cpu: 2.5, ram: 110, icon: Mail, color: 'text-purple-400' },
  snake: { name: 'Data Worm', cpu: 6.0, ram: 120, icon: Gamepad2, color: 'text-emerald-400' },
  minesweeper: { name: 'Cyber Sweeper', cpu: 3.5, ram: 80, icon: Crosshair, color: 'text-red-400' },
  paint: { name: 'Studio', cpu: 5.5, ram: 210, icon: Palette, color: 'text-pink-400' },
  notes: { name: 'Notes', cpu: 1.5, ram: 60, icon: SquarePen, color: 'text-amber-400' },
  network: { name: 'Network', cpu: 2.0, ram: 95, icon: Network, color: 'text-indigo-400' },
  guide: { name: 'Text Editor', cpu: 0.8, ram: 40, icon: FileText, color: 'text-zinc-300' },
  player: { name: 'VibeTunes', cpu: 3.0, ram: 150, icon: Music2, color: 'text-rose-500' },
  activity: { name: 'Activity Monitor', cpu: 4.2, ram: 90, icon: Activity, color: 'text-emerald-400' },
  browser: { name: 'WebSphere', cpu: 12.0, ram: 480, icon: Compass, color: 'text-blue-400' },
  lens: { name: 'Lens', cpu: 15.0, ram: 310, icon: Camera, color: 'text-zinc-100' },
  weather: { name: 'Forecast', cpu: 2.0, ram: 75, icon: CloudSun, color: 'text-blue-400' },
};

const generateData = (length: number, min: number, max: number) =>
  Array.from({ length }, () => Math.floor(Math.random() * (max - min + 1) + min));

type Process = { id: string; name: string; cpu: number; ram: number; netKb: number; icon: any; color: string };

export default function ActivityMonitor({
  openApps = [],
  onQuitApp,
}: {
  openApps?: string[];
  onQuitApp?: (id: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'cpu' | 'memory' | 'network' | 'stack'>('cpu');
  const [history, setHistory] = useState<number[]>(generateData(40, 8, 22));
  const [currentLoad, setCurrentLoad] = useState(14);
  const [processes, setProcesses] = useState<Process[]>([]);

  const openAppsRef = useRef(openApps);

  useEffect(() => {
    const apps = [...openApps];
    if (!apps.includes('activity')) apps.push('activity');
    openAppsRef.current = apps;
  }, [openApps]);

  useEffect(() => {
    const tick = () => {
      let totalCpu = 0;
      const currentProcesses: Process[] = [];

      const osCpu = 3 + Math.random() * 2;
      const osRam = 412 + Math.random() * 10;
      totalCpu += osCpu;
      currentProcesses.push({
        id: 'os',
        name: 'Window Server',
        cpu: osCpu,
        ram: osRam,
        netKb: 4.2 + Math.random() * 3,
        icon: Cpu,
        color: 'text-zinc-400',
      });

      openAppsRef.current.forEach((appId) => {
        const reg = getAppById(appId);
        const appData = APP_REGISTRY[appId] || {
          name: reg?.label || appId,
          cpu: 2.2,
          ram: 68,
          icon: reg?.icon || Activity,
          color: reg?.color || 'text-zinc-400',
        };
        const jitterCpu = appData.cpu * (0.8 + Math.random() * 0.4);
        const jitterRam = appData.ram * (0.95 + Math.random() * 0.1);
        totalCpu += jitterCpu;
        currentProcesses.push({
          id: appId,
          name: appData.name,
          cpu: jitterCpu,
          ram: jitterRam,
          netKb: appId === 'browser' || appId === 'weather' ? 28 + Math.random() * 30 : Math.random() * 6,
          icon: appData.icon,
          color: appData.color,
        });
      });

      currentProcesses.sort((a, b) => b.cpu - a.cpu);
      setProcesses(currentProcesses);

      const isSpike = Math.random() > 0.9;
      if (isSpike) totalCpu += Math.random() * 10;
      const next = Math.min(100, Math.max(1, Math.round(totalCpu)));
      setCurrentLoad(next);
      setHistory((curr) => [...curr.slice(1), next]);
    };

    tick();
    const interval = setInterval(tick, 1400);
    return () => clearInterval(interval);
  }, []);

  const totalRamUsedMB = Math.round(processes.reduce((sum, p) => sum + p.ram, 0));
  const totalRamMB = 16384;
  const totalNetKb = processes.reduce((sum, p) => sum + p.netKb, 0);
  const graphPoints = history.map((val, i) => `${(i / 39) * 100},${100 - val}`).join(' ');

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text font-sans select-none">
      {/* Toolbar */}
      <div className="flex items-center gap-2 p-2.5 sm:p-3 bg-os-panel border-b border-os-border shrink-0 overflow-x-auto [scrollbar-width:none]">
        <button
          onClick={() => setActiveTab('cpu')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
            activeTab === 'cpu' ? 'bg-[#0058d0] text-white' : 'hover:bg-white/10 opacity-75'
          }`}
        >
          <Cpu size={14} /> CPU
        </button>
        <button
          onClick={() => setActiveTab('memory')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
            activeTab === 'memory' ? 'bg-[#0058d0] text-white' : 'hover:bg-white/10 opacity-75'
          }`}
        >
          <HardDrive size={14} /> Memory
        </button>
        <button
          onClick={() => setActiveTab('network')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
            activeTab === 'network' ? 'bg-[#0058d0] text-white' : 'hover:bg-white/10 opacity-75'
          }`}
        >
          <Network size={14} /> Network
        </button>
        <button
          onClick={() => setActiveTab('stack')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
            activeTab === 'stack' ? 'bg-emerald-600 text-white' : 'hover:bg-white/10 opacity-75'
          }`}
        >
          <Layers size={14} /> Tech Stack Telemetry
        </button>
      </div>

      {/* Main Content */}
      {activeTab === 'stack' ? (
        <div className="flex-1 overflow-y-auto mac-scrollbar p-4 sm:p-6 space-y-6">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider opacity-60 mb-3">
              Core Engineering Proficiency (System Benchmarks)
            </h3>
            <div className="bg-os-panel border border-os-border rounded-xl p-4 space-y-3.5">
              {PORTFOLIO_SKILLS.map((skill) => (
                <div key={skill.name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium">{skill.name}</span>
                    <span className="font-mono opacity-75">{skill.category} • {skill.level}%</span>
                  </div>
                  <div className="h-2 bg-black/40 rounded-full overflow-hidden border border-white/5">
                    <div
                      className={`h-full ${skill.color} rounded-full transition-all duration-700`}
                      style={{ width: `${skill.level}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider opacity-60 mb-3">
              Production Deployments Health
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PORTFOLIO_PROJECTS.map((proj) => (
                <div key={proj.id} className="bg-os-panel border border-os-border rounded-xl p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold truncate">{proj.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono shrink-0">
                      {proj.status}
                    </span>
                  </div>
                  <p className="text-[11px] opacity-65 line-clamp-2 mb-2">{proj.architecture}</p>
                  <div className="flex flex-wrap gap-1">
                    {proj.tech.slice(0, 4).map((t) => (
                      <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 border border-os-border">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-auto mac-scrollbar bg-os-window">
          <div className="min-w-[320px] sm:min-w-full">
            <table className="w-full text-left text-[11px] sm:text-xs">
              <thead className="sticky top-0 bg-os-panel border-b border-os-border shadow-sm z-10">
                <tr>
                  <th className="font-semibold py-2 px-3 sm:px-4">Process Name</th>
                  <th className="font-semibold py-2 px-3 sm:px-4">
                    {activeTab === 'memory' ? 'Memory' : activeTab === 'network' ? 'Throughput' : '% CPU'}
                  </th>
                  <th className="font-semibold py-2 px-3 sm:px-4">
                    {activeTab === 'memory' ? '% Share' : 'Memory'}
                  </th>
                  <th className="font-semibold py-2 px-3 sm:px-4 hidden sm:table-cell">Threads</th>
                  <th className="font-semibold py-2 px-3 sm:px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-os-border">
                {processes.map((proc) => (
                  <tr key={proc.id} className="hover:bg-white/5 transition-colors">
                    <td className="py-2.5 px-3 sm:px-4 flex items-center gap-2 truncate">
                      <proc.icon size={14} className={`${proc.color} shrink-0`} />
                      <span className="truncate">{proc.name}</span>
                    </td>
                    <td className="py-2.5 px-3 sm:px-4 font-mono">
                      {activeTab === 'memory'
                        ? `${Math.round(proc.ram)} MB`
                        : activeTab === 'network'
                          ? `${proc.netKb.toFixed(1)} KB/s`
                          : `${proc.cpu.toFixed(1)}%`}
                    </td>
                    <td className="py-2.5 px-3 sm:px-4 whitespace-nowrap font-mono">
                      {activeTab === 'memory'
                        ? `${((proc.ram / totalRamUsedMB) * 100).toFixed(1)}%`
                        : `${Math.round(proc.ram)} MB`}
                    </td>
                    <td className="py-2.5 px-3 sm:px-4 hidden sm:table-cell font-mono">
                      {Math.max(1, Math.floor(proc.ram / 40))}
                    </td>
                    <td className="py-2.5 px-3 sm:px-4 text-right">
                      {proc.id !== 'os' && proc.id !== 'activity' && onQuitApp ? (
                        <button
                          onClick={() => onQuitApp(proc.id)}
                          className="text-red-400/75 hover:text-red-400 inline-flex items-center gap-1 text-[11px]"
                          title={`Force Quit ${proc.name}`}
                        >
                          <XCircle size={13} /> <span className="hidden sm:inline">Quit</span>
                        </button>
                      ) : (
                        <span className="text-[10px] opacity-40">System</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bottom Real-Time Telemetry Panel */}
      <div className="h-40 sm:h-44 bg-os-panel border-t border-os-border p-3 sm:p-4 flex flex-row gap-4 sm:gap-6 shrink-0">
        <div className="w-28 sm:w-1/3 flex flex-col justify-center shrink-0">
          <div className="text-[10px] sm:text-xs opacity-60 uppercase tracking-wider font-semibold mb-1">
            {activeTab === 'memory' ? 'Memory Used' : activeTab === 'network' ? 'Network I/O' : 'System Load'}
          </div>
          <div className="text-2xl sm:text-3xl font-light mb-1.5">
            {activeTab === 'memory'
              ? `${(totalRamUsedMB / 1024).toFixed(1)} GB`
              : activeTab === 'network'
                ? `${totalNetKb.toFixed(1)} KB/s`
                : `${currentLoad}%`}
          </div>
          <div className="flex flex-col sm:flex-row gap-1 sm:gap-3 text-[10px] sm:text-xs font-medium">
            {activeTab === 'memory' ? (
              <span className="text-emerald-400">Physical: {(totalRamMB / 1024).toFixed(0)} GB</span>
            ) : activeTab === 'network' ? (
              <span className="text-blue-400">Active Nodes: {processes.length}</span>
            ) : (
              <>
                <span className="text-blue-400">User: {Math.floor(currentLoad * 0.7)}%</span>
                <span className="text-rose-400">Sys: {Math.floor(currentLoad * 0.3)}%</span>
              </>
            )}
          </div>
        </div>

        <div className="flex-1 relative border border-os-border rounded bg-black/40 overflow-hidden">
          <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 100">
            <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(128,128,128,0.2)" strokeWidth="0.5" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(128,128,128,0.2)" strokeWidth="0.5" />
            <line x1="0" y1="75" x2="100" y2="75" stroke="rgba(128,128,128,0.2)" strokeWidth="0.5" />

            <linearGradient id="graphGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgb(59, 130, 246)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="rgb(59, 130, 246)" stopOpacity="0" />
            </linearGradient>
            <polygon points={`0,100 ${graphPoints} 100,100`} fill="url(#graphGradient)" />
            <polyline points={graphPoints} fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
