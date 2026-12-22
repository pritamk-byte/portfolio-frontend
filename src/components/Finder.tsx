'use client';
import { useState, useEffect, useMemo } from 'react';
import {
  Folder, FileText, Terminal, Globe, Users, HardDrive, ChevronLeft, ChevronRight,
  LayoutGrid, List, Search, Airplay, Cloud, UserCircle, Mail, Code2, SquarePen, Rocket, Eye
} from 'lucide-react';
import { notifyOS, PORTFOLIO_PROJECTS, VIRTUAL_FILES } from '@/lib/portfolioData';
import { useOS } from '@/context/OSContext';

export default function Finder() {
  const { installedApps, setQuickLookItem } = useOS();
  const [currentFolder, setCurrentFolder] = useState('Desktop');
  const [history, setHistory] = useState<string[]>(['Desktop']);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fileSystem: Record<string, any[]> = useMemo(() => ({
    Desktop: [
      { id: 'resume', name: 'Resume.pdf', type: 'file', icon: FileText, color: 'text-yellow-400' },
      { id: 'terminal', name: 'Terminal.app', type: 'file', icon: Terminal, color: 'text-emerald-400' },
      { id: 'vscode', name: 'VS_Code.app', type: 'file', icon: Code2, color: 'text-blue-500' },
      { id: 'notes', name: 'Notes.app', type: 'file', icon: SquarePen, color: 'text-amber-400' },
      { id: 'projects', name: 'Projects', type: 'folder', icon: Folder, color: 'text-blue-400' },
    ],
    Applications: installedApps
      .filter((a) => !a.isOverlay && a.id !== 'github')
      .map((a) => ({
        id: a.id,
        name: a.label,
        type: 'file',
        icon: a.icon,
        color: a.color,
        desc: a.description,
      })),
    Projects: [
      { id: 'alumni', name: 'ConnectAlumni.app', type: 'file', icon: Users, color: 'text-orange-400' },
      { id: 'esp', name: 'ESP_Core.app', type: 'file', icon: Globe, color: 'text-blue-400' },
      { id: 'Source Code', name: 'Source Code', type: 'folder', icon: Folder, color: 'text-blue-400' },
    ],
    'Source Code': [
      { id: 'vscode', name: 'Open in VS Code', type: 'file', icon: Code2, color: 'text-blue-400' },
      { id: 'github', name: 'GitHub_Repo.link', type: 'file', icon: FileText, color: 'text-zinc-200' },
    ],
    Documents: [
      { id: 'profile', name: 'System_Profile.app', type: 'file', icon: UserCircle, color: 'text-blue-400' },
      { id: 'contact', name: 'Secure_Mail.app', type: 'file', icon: Mail, color: 'text-purple-400' },
      { id: 'guide', name: 'commands.txt', type: 'file', icon: FileText, color: 'text-emerald-400' },
    ],
    Downloads: [
      { id: 'installer', name: 'PritamOS_v2.6.dmg', type: 'file', icon: HardDrive, color: 'text-zinc-400' }
    ]
  }), [installedApps]);

  useEffect(() => {
    const handleNav = (e: Event) => {
      const target = (e as CustomEvent<string>).detail;
      if (target && fileSystem[target]) {
        setCurrentFolder(target);
        setHistory((prev) => [...prev.slice(0, historyIndex + 1), target]);
        setHistoryIndex((idx) => idx + 1);
        setSearchQuery('');
      }
    };
    window.addEventListener('finder-navigate', handleNav);
    return () => window.removeEventListener('finder-navigate', handleNav);
  }, [historyIndex, fileSystem]);

  const navigateTo = (folder: string) => {
    if (!fileSystem[folder]) return;
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(folder);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setCurrentFolder(folder);
    setSelectedFile(null);
    setSearchQuery('');
  };

  const goBack = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setCurrentFolder(history[historyIndex - 1]);
      setSelectedFile(null);
    }
  };

  const goForward = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setCurrentFolder(history[historyIndex + 1]);
      setSelectedFile(null);
    }
  };

  const handleFileAction = (item: any) => {
    if (item.type === 'folder') {
      navigateTo(item.name);
      return;
    }
    if (item.id === 'github') {
      window.open('https://github.com/pritamk-byte', '_blank');
    } else if (item.id === 'installer') {
      notifyOS('Pritam_OS Disk Image', 'PritamOS v2.6 is already mounted and running!', 'success');
      window.dispatchEvent(new CustomEvent('launch-app', { detail: 'appstore' }));
    } else {
      window.dispatchEvent(new CustomEvent('launch-app', { detail: item.id }));
    }
  };

  const triggerQuickLook = (item: any) => {
    if (!item || item.type === 'folder') return;
    if (item.id === 'resume') {
      setQuickLookItem({ title: 'Resume.pdf', subtitle: 'Curriculum Vitae', kind: 'pdf', url: '/resume.pdf', appId: 'resume' });
      return;
    }
    const proj = PORTFOLIO_PROJECTS.find((p) => p.id === item.id);
    if (proj) {
      setQuickLookItem({
        title: proj.name,
        subtitle: proj.architecture,
        kind: 'project',
        content: `${proj.summary}\n\nTech: ${proj.tech.join(', ')}`,
        appId: item.id,
      });
      return;
    }
    setQuickLookItem({
      title: item.name,
      subtitle: 'Quick Look Preview',
      kind: 'code',
      content: item.desc || VIRTUAL_FILES[0]?.content || 'Pritam_OS Application',
      appId: item.id !== 'installer' ? item.id : undefined,
    });
  };

  const handleInteraction = (e: React.MouseEvent, item: any, isDoubleClick: boolean = false) => {
    e.stopPropagation();
    const isMobile = window.innerWidth < 768;
    if (isMobile || isDoubleClick) {
      handleFileAction(item);
    } else {
      setSelectedFile(item.name);
    }
  };

  const allSearchableFiles = Object.values(fileSystem).flat();
  const currentFiles = searchQuery.trim()
    ? allSearchableFiles.filter((f, idx, arr) =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        arr.findIndex((x) => x.name === f.name) === idx
      )
    : fileSystem[currentFolder] || [];

  const selectedObj = currentFiles.find((f) => f.name === selectedFile);

  return (
    <div
      className="flex w-full h-full bg-os-window text-os-text select-none font-sans"
      onClick={() => setSelectedFile(null)}
      onKeyDown={(e) => {
        if (e.key === ' ' && selectedObj) {
          e.preventDefault();
          triggerQuickLook(selectedObj);
        }
      }}
      tabIndex={0}
    >
      {/* SIDEBAR */}
      <div className="w-48 bg-os-panel backdrop-blur-xl border-r border-os-border flex-col shrink-0 hidden sm:flex">
        <div className="px-4 py-2 mt-2 text-[10px] font-bold opacity-50 tracking-wider uppercase">Favorites</div>
        <div className="flex flex-col px-2 gap-0.5 text-xs font-medium">
          <SidebarItem icon={Airplay} label="Desktop" active={currentFolder === 'Desktop' && !searchQuery} onClick={() => navigateTo('Desktop')} />
          <SidebarItem icon={Rocket} label="Applications" active={currentFolder === 'Applications' && !searchQuery} onClick={() => navigateTo('Applications')} />
          <SidebarItem icon={FileText} label="Documents" active={currentFolder === 'Documents' && !searchQuery} onClick={() => navigateTo('Documents')} />
          <SidebarItem icon={Cloud} label="Downloads" active={currentFolder === 'Downloads' && !searchQuery} onClick={() => navigateTo('Downloads')} />
        </div>

        <div className="px-4 py-2 mt-4 text-[10px] font-bold opacity-50 tracking-wider uppercase">iCloud</div>
        <div className="flex flex-col px-2 gap-0.5 text-xs font-medium">
          <SidebarItem icon={Folder} label="Projects" active={currentFolder === 'Projects' && !searchQuery} onClick={() => navigateTo('Projects')} />
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col min-w-0 bg-os-window">
        <div className="h-14 border-b border-os-border flex items-center justify-between px-4 bg-os-panel shrink-0 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex gap-1 shrink-0">
              <button onClick={goBack} disabled={historyIndex === 0} className={`p-1 rounded ${historyIndex === 0 ? 'opacity-30' : 'hover:bg-white/10'}`}>
                <ChevronLeft size={18} />
              </button>
              <button onClick={goForward} disabled={historyIndex === history.length - 1} className={`p-1 rounded ${historyIndex === history.length - 1 ? 'opacity-30' : 'hover:bg-white/10'}`}>
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="font-semibold text-sm tracking-wide truncate">
              {searchQuery ? `Search: "${searchQuery}"` : currentFolder}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedObj && selectedObj.type !== 'folder' && (
              <button
                onClick={(e) => { e.stopPropagation(); triggerQuickLook(selectedObj); }}
                className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 text-xs flex items-center gap-1"
                title="Quick Look (Space)"
              >
                <Eye size={13} /> <span className="hidden md:inline">Quick Look</span>
              </button>
            )}
            <div className="flex bg-os-surface rounded-md border border-os-border overflow-hidden">
              <button onClick={() => setViewMode('grid')} className={`p-1.5 ${viewMode === 'grid' ? 'bg-[#0058d0] text-white' : 'opacity-60 hover:opacity-100'}`}><LayoutGrid size={14} /></button>
              <button onClick={() => setViewMode('list')} className={`p-1.5 ${viewMode === 'list' ? 'bg-[#0058d0] text-white' : 'opacity-60 hover:opacity-100'}`}><List size={14} /></button>
            </div>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-2 opacity-50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
                className="bg-os-surface border border-os-border rounded-md h-7 pl-7 pr-3 text-xs outline-none focus:border-blue-500 w-28 sm:w-44"
              />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 mac-scrollbar">
          {viewMode === 'grid' ? (
            <div className="flex flex-wrap gap-3 items-start">
              {currentFiles.map((item) => {
                const Icon = item.icon;
                const isSelected = selectedFile === item.name;
                return (
                  <div
                    key={item.name}
                    onClick={(e) => handleInteraction(e, item, false)}
                    onDoubleClick={(e) => handleInteraction(e, item, true)}
                    className="flex flex-col items-center gap-1.5 w-24 p-2 rounded-lg cursor-default interactive"
                  >
                    <div className={`w-14 h-14 flex items-center justify-center rounded-xl transition-colors ${isSelected ? 'bg-white/15 ring-1 ring-white/25' : 'hover:bg-white/5'}`}>
                      <Icon size={34} className={item.color} strokeWidth={1.5} />
                    </div>
                    <span className={`text-[11px] text-center leading-tight px-1.5 py-0.5 rounded ${isSelected ? 'bg-blue-600 text-white' : 'text-os-text'}`}>
                      {item.name}
                    </span>
                  </div>
                );
              })}
              {currentFiles.length === 0 && <div className="opacity-50 text-sm w-full text-center mt-10">No matching files</div>}
            </div>
          ) : (
            <div className="flex flex-col">
              <div className="flex text-xs font-semibold opacity-50 border-b border-os-border pb-2 mb-2 px-2">
                <div className="flex-1">Name</div>
                <div className="w-32 hidden sm:block">Kind</div>
              </div>
              {currentFiles.map((item) => {
                const Icon = item.icon;
                const isSelected = selectedFile === item.name;
                return (
                  <div
                    key={item.name}
                    onClick={(e) => handleInteraction(e, item, false)}
                    onDoubleClick={(e) => handleInteraction(e, item, true)}
                    className={`flex items-center text-sm px-2 py-1.5 rounded-md cursor-default interactive ${isSelected ? 'bg-blue-600 text-white' : 'hover:bg-white/5'}`}
                  >
                    <Icon size={16} className={`mr-3 ${isSelected ? 'text-white' : item.color}`} />
                    <div className="flex-1 truncate">{item.name}</div>
                    <div className={`w-32 text-xs hidden sm:block ${isSelected ? 'text-blue-200' : 'opacity-50'}`}>
                      {item.type === 'folder' ? 'Folder' : 'Application'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SidebarItem({ icon: Icon, label, active, onClick }: { icon: any; label: string; active: boolean; onClick: () => void }) {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md cursor-default interactive ${active ? 'bg-[#0058d0] text-white font-semibold' : 'opacity-75 hover:bg-white/10 hover:opacity-100'}`}
    >
      <Icon size={14} />
      <span>{label}</span>
    </div>
  );
}
