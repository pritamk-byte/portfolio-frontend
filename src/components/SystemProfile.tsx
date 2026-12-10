'use client';
import { useState } from 'react';
import { Search, User, Monitor, Code2, Database, Cpu, Zap, Fingerprint, TerminalSquare, Check, Layers } from 'lucide-react';

export default function SystemProfile() {
  const [activeTab, setActiveTab] = useState<'general' | 'developer' | 'vibe'>('general');
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFlow, setStateFlow] = useState(true);
  const [overthinking, setOverthinking] = useState(false);

  const SettingIcon = ({ icon: Icon, colorClass }: { icon: any; colorClass: string }) => (
    <div className={`w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 text-white shadow-sm ${colorClass}`}>
      <Icon size={14} strokeWidth={2.5} />
    </div>
  );

  const Toggle = ({ active, onClick }: { active: boolean; onClick: () => void }) => (
    <button
      type="button"
      onClick={onClick}
      className={`w-11 h-6 rounded-full shrink-0 relative transition-colors duration-300 ${active ? 'bg-[#34c759]' : 'bg-[#39393d]'}`}
    >
      <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-300 ${active ? 'translate-x-[22px]' : 'translate-x-0.5'}`}></div>
    </button>
  );

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    const q = val.toLowerCase();
    if (!q) return;
    if ('java python c postgresql sql react node javascript'.includes(q)) setActiveTab('developer');
    else if ('vibe flow overthinking operating'.includes(q)) setActiveTab('vibe');
    else if ('general identity pritam philosophy'.includes(q)) setActiveTab('general');
  };

  return (
    <div className="absolute inset-0 w-full h-full bg-os-window text-os-text font-sans flex flex-col md:flex-row text-[13px] overflow-hidden select-none">
      {/* LEFT PANE */}
      <div className="w-full md:w-60 bg-os-panel backdrop-blur-2xl border-b md:border-b-0 md:border-r border-os-border flex flex-col shrink-0 z-10">
        <div className="hidden md:block px-4 py-4">
          <div className="bg-os-surface/70 border border-os-border rounded-md flex items-center px-2 py-1.5 shadow-inner">
            <Search size={14} className="mr-2 opacity-60 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search Profile"
              className="bg-transparent border-none outline-none w-full text-[13px] text-os-text placeholder:text-os-muted min-w-0"
            />
          </div>
        </div>

        <div className="flex-1 flex flex-row md:flex-col overflow-x-auto md:overflow-y-auto px-3 py-3 md:px-2 md:py-0 gap-2 md:gap-0 mac-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:[scrollbar-width:auto]">
          <div className="hidden md:flex items-center gap-3 px-2 py-3 mb-2 rounded-xl hover:bg-white/[0.05] transition-colors cursor-default">
            <div className="w-10 h-10 rounded-full bg-gradient-to-b from-zinc-600 to-zinc-800 flex items-center justify-center shadow-inner shrink-0">
              <User size={20} className="text-white drop-shadow-md" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] font-medium truncate">Pritam Poddar</span>
              <span className="text-[11px] opacity-60 truncate">System Admin</span>
            </div>
          </div>

          <div className="hidden md:block h-px bg-os-border mx-2 mb-2"></div>

          <div className="flex flex-row md:flex-col gap-2 md:gap-0.5">
            <button
              onClick={() => setActiveTab('general')}
              className={`flex items-center shrink-0 gap-2 md:gap-3 px-3 md:px-2 py-1.5 rounded-full md:rounded-lg transition-colors text-left ${
                activeTab === 'general' ? 'bg-[#0058d0] text-white' : 'bg-white/[0.05] md:bg-transparent hover:bg-white/[0.1]'
              }`}
            >
              <SettingIcon icon={Fingerprint} colorClass="bg-zinc-500" />
              <span className="text-[12px] md:text-[13px] font-medium md:font-normal">General Identity</span>
            </button>

            <button
              onClick={() => setActiveTab('developer')}
              className={`flex items-center shrink-0 gap-2 md:gap-3 px-3 md:px-2 py-1.5 rounded-full md:rounded-lg transition-colors text-left ${
                activeTab === 'developer' ? 'bg-[#0058d0] text-white' : 'bg-white/[0.05] md:bg-transparent hover:bg-white/[0.1]'
              }`}
            >
              <SettingIcon icon={Code2} colorClass="bg-[#0058d0]" />
              <span className="text-[12px] md:text-[13px] font-medium md:font-normal">Developer Arsenal</span>
            </button>

            <button
              onClick={() => setActiveTab('vibe')}
              className={`flex items-center shrink-0 gap-2 md:gap-3 px-3 md:px-2 py-1.5 rounded-full md:rounded-lg transition-colors text-left ${
                activeTab === 'vibe' ? 'bg-[#0058d0] text-white' : 'bg-white/[0.05] md:bg-transparent hover:bg-white/[0.1]'
              }`}
            >
              <SettingIcon icon={Zap} colorClass="bg-orange-500" />
              <span className="text-[12px] md:text-[13px] font-medium md:font-normal">Operating Mode</span>
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT PANE */}
      <div className="flex-1 overflow-y-auto mac-scrollbar bg-os-window">
        {activeTab === 'general' && (
          <div className="max-w-2xl mx-auto py-6 md:py-10 px-4 sm:px-8 lg:px-12">
            <h2 className="text-xl md:text-2xl font-semibold mb-4 md:mb-6">General Identity</h2>

            <div className="bg-os-panel rounded-xl overflow-hidden border border-os-border mb-6 md:mb-8 shadow-sm">
              <div className="p-4 md:p-5 flex items-center gap-4 md:gap-5 bg-os-surface/50">
                <div className="w-12 h-12 md:w-16 md:h-16 shrink-0 rounded-full bg-zinc-800 flex items-center justify-center border border-os-border shadow-inner">
                  <User size={24} className="text-zinc-300 md:w-8 md:h-8" />
                </div>
                <div className="min-w-0">
                  <div className="text-base md:text-lg font-medium mb-0.5 truncate">Follows Logic.</div>
                  <div className="text-[12px] md:text-[13px] opacity-65 truncate">Software Engineer & Backend Architect</div>
                </div>
              </div>

              <div className="p-4 md:p-5 text-[12px] md:text-[13px] leading-relaxed border-t border-os-border">
                I build digital solutions where code strictly dictates the form. My approach favors logical clarity over unnecessary complexity.<br /><br />
                I am a developer who genuinely enjoys translating complex computational problems into practical, grounded solutions. I let the code speak for itself.
              </div>
            </div>

            <h3 className="text-[10px] md:text-[11px] font-medium opacity-55 uppercase tracking-wider mb-2 ml-2 md:ml-3">Core Philosophy</h3>
            <div className="bg-os-panel rounded-xl overflow-hidden border border-os-border flex flex-col divide-y divide-os-border shadow-sm">
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={Cpu} colorClass="bg-purple-500" />
                  <span className="text-[12px] md:text-[13px] truncate">Full-Stack Core Focus</span>
                </div>
                <Check size={16} className="text-[#34c759] mr-1 shrink-0" strokeWidth={3} />
              </div>
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={Monitor} colorClass="bg-zinc-500" />
                  <span className="text-[12px] md:text-[13px] truncate">Minimalist UI Aesthetic</span>
                </div>
                <Check size={16} className="text-[#34c759] mr-1 shrink-0" strokeWidth={3} />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'developer' && (
          <div className="max-w-2xl mx-auto py-6 md:py-10 px-4 sm:px-8 lg:px-12">
            <h2 className="text-xl md:text-2xl font-semibold mb-4 md:mb-6">Developer Arsenal</h2>

            <h3 className="text-[10px] md:text-[11px] font-medium opacity-55 uppercase tracking-wider mb-2 ml-2 md:ml-3">Core Engines</h3>
            <div className="bg-os-panel rounded-xl overflow-hidden border border-os-border mb-6 md:mb-8 flex flex-col divide-y divide-os-border shadow-sm">
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={TerminalSquare} colorClass="bg-red-500" />
                  <span className="text-[12px] md:text-[13px] truncate">Java / Spring Boot</span>
                </div>
                <span className="opacity-55 text-[10px] md:text-xs shrink-0 mr-1">Stable Build</span>
              </div>
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={TerminalSquare} colorClass="bg-yellow-500" />
                  <span className="text-[12px] md:text-[13px] truncate">Python / Pandas</span>
                </div>
                <span className="opacity-55 text-[10px] md:text-xs shrink-0 mr-1">Stable Build</span>
              </div>
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={TerminalSquare} colorClass="bg-indigo-500" />
                  <span className="text-[12px] md:text-[13px] truncate">C</span>
                </div>
                <span className="opacity-55 text-[10px] md:text-xs shrink-0 mr-1">Stable Build</span>
              </div>
            </div>

            <h3 className="text-[10px] md:text-[11px] font-medium opacity-55 uppercase tracking-wider mb-2 ml-2 md:ml-3">Database & Storage</h3>
            <div className="bg-os-panel rounded-xl overflow-hidden border border-os-border mb-6 md:mb-8 shadow-sm">
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={Database} colorClass="bg-blue-500" />
                  <span className="text-[12px] md:text-[13px] truncate">PostgreSQL / SQL</span>
                </div>
                <span className="opacity-55 text-[10px] md:text-xs shrink-0 mr-1">Active Connect</span>
              </div>
            </div>

            <h3 className="text-[10px] md:text-[11px] font-medium opacity-55 uppercase tracking-wider mb-2 ml-2 md:ml-3">Modern Frameworks & Web</h3>
            <div className="bg-os-panel rounded-xl overflow-hidden border border-os-border flex flex-col divide-y divide-os-border shadow-sm">
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={Layers} colorClass="bg-[#00c7b7]" />
                  <span className="text-[12px] md:text-[13px] truncate">React.js / Next.js</span>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={Layers} colorClass="bg-[#34c759]" />
                  <span className="text-[12px] md:text-[13px] truncate">Node.js</span>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 md:p-3.5">
                <div className="flex items-center gap-3 md:gap-3.5 min-w-0">
                  <SettingIcon icon={Code2} colorClass="bg-zinc-600" />
                  <span className="text-[12px] md:text-[13px] truncate">TypeScript / JavaScript / Tailwind</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'vibe' && (
          <div className="max-w-2xl mx-auto py-6 md:py-10 px-4 sm:px-8 lg:px-12">
            <h2 className="text-xl md:text-2xl font-semibold mb-4 md:mb-6">Operating Mode</h2>

            <div className="bg-os-panel rounded-xl overflow-hidden border border-os-border flex flex-col shadow-sm">
              <div className="p-6 md:p-8 border-b border-os-border flex flex-col items-center justify-center text-center gap-3 md:gap-4 bg-os-surface/40">
                <div className="w-16 h-16 md:w-20 md:h-20 shrink-0 rounded-full bg-orange-500/10 flex items-center justify-center border border-orange-500/20 shadow-inner">
                  <Zap size={28} className="text-orange-500 drop-shadow-lg md:w-8 md:h-8" />
                </div>
                <div>
                  <div className="text-base md:text-lg font-medium mb-0.5 md:mb-1">Vibe Coding Protocol</div>
                  <div className="text-[12px] md:text-[13px] text-[#34c759] font-medium">
                    Status: {stateFlow && !overthinking ? 'Active' : 'Custom Override'}
                  </div>
                </div>
              </div>

              <div className="flex flex-col divide-y divide-os-border">
                <div className="flex items-center justify-between p-3 md:p-4">
                  <span className="text-[13px] md:text-[14px]">State Flow</span>
                  <Toggle active={stateFlow} onClick={() => setStateFlow(!stateFlow)} />
                </div>

                <div className="flex items-center justify-between p-3 md:p-4">
                  <span className="text-[13px] md:text-[14px]">Overthinking</span>
                  <Toggle active={overthinking} onClick={() => setOverthinking(!overthinking)} />
                </div>
              </div>

              <div className="p-4 md:p-5 font-mono text-[11px] md:text-[12px] text-zinc-400 bg-[#151515] border-t border-os-border overflow-x-auto">
                <div className="text-zinc-600 mb-2">/* System Configuration Override */</div>
                <div className="mb-1 whitespace-nowrap">
                  <span className="text-[#ff7ab2]">const</span> output = <span className="text-[#34c759]">"{stateFlow && !overthinking ? 'IMMACULATE' : 'CALIBRATING'}"</span>;
                </div>
                <div className="whitespace-nowrap">
                  <span className="text-[#ff7ab2]">export default</span> function executeVibe();
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
