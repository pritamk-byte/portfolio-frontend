'use client';
import { useState, useEffect, useRef } from 'react';
import {
  FileCode2, Database, Code, ChevronRight, ChevronDown,
  LayoutPanelLeft, X, GitBranch, RefreshCw, XCircle, AlertTriangle,
  TerminalSquare, Play, Search, Menu, FileJson, FileText, Terminal, Copy, Check
} from 'lucide-react';
import {
  VIRTUAL_FILES, PORTFOLIO_PROFILE, PORTFOLIO_PROJECTS, PORTFOLIO_SKILLS,
  safeEvaluateJS, notifyOS
} from '@/lib/portfolioData';

const getFileMeta = (id: string) => {
  switch (id) {
    case 'about-js': return { icon: FileCode2, color: 'text-yellow-400' };
    case 'projects-json': return { icon: FileJson, color: 'text-amber-300' };
    case 'skills-md': return { icon: FileText, color: 'text-sky-400' };
    case 'contact-sh': return { icon: Terminal, color: 'text-emerald-400' };
    case 'java': return { icon: Code, color: 'text-red-400' };
    case 'sql': return { icon: Database, color: 'text-zinc-300' };
    default: return { icon: FileCode2, color: 'text-blue-400' };
  }
};

const groupedFolders = Array.from(new Set(VIRTUAL_FILES.map((f) => f.folder))).map((folder, idx) => ({
  folder,
  isOpen: idx < 2,
  files: VIRTUAL_FILES.filter((f) => f.folder === folder).map((f) => ({
    ...f,
    ...getFileMeta(f.id),
  })),
}));

const allFiles = groupedFolders.flatMap((g) => g.files);

// --- ZERO-DEPENDENCY SYNTHETIC SYNTAX HIGHLIGHTER ---
const highlightCode = (code: string) => {
  let html = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  html = html.replace(/(&quot;.*?&quot;|'.*?'|`.*?`)/g, '<span style="color: #ce9178;">$1</span>');
  html = html.replace(
    /\b(import|from|export|default|function|const|let|var|return|if|else|for|while|class|public|private|final|package|int|String|List|UUID|VARCHAR|DATE|TIMESTAMP|PRIMARY KEY|REFERENCES|CHECK|CREATE TABLE|CREATE INDEX|ON|DEFAULT|NOT NULL|echo)\b/g,
    '<span style="color: #569cd6;">$1</span>'
  );
  html = html.replace(/(@[A-Za-z]+|&lt;[A-Z][A-Za-z]* \/&gt;|&lt;[A-Z][A-Za-z]*&gt;|&lt;\/[A-Z][A-Za-z]*&gt;)/g, '<span style="color: #4ec9b0;">$1</span>');
  html = html.replace(/(\/\/.*|--.*|#.*)/g, '<span style="color: #6a9955;">$1</span>');
  return html;
};

interface TermLine {
  type: 'input' | 'output' | 'success' | 'error' | 'info';
  text: string;
}

const COMMITS = [
  { hash: '9f4a2c1', msg: 'feat: interactive VS Code console + JS sandbox', time: '2h ago' },
  { hash: '7e3b10d', msg: 'fix: MRU window stacking & viewport bounds', time: '5h ago' },
  { hash: '4c8e91a', msg: 'feat: System Settings & dynamic wallpapers', time: '1d ago' },
];

export default function CodeViewer() {
  const [folders, setFolders] = useState(groupedFolders);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activityTab, setActivityTab] = useState<'explorer' | 'search' | 'git'>('explorer');
  const [searchQuery, setSearchQuery] = useState('');

  const [terminalOpen, setTerminalOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<'terminal' | 'output' | 'problems'>('terminal');

  const [openFiles, setOpenFiles] = useState([allFiles[0]]);
  const [activeFileId, setActiveFileId] = useState<string | null>(allFiles[0].id);
  const [activeLine, setActiveLine] = useState(1);
  const [copiedCode, setCopiedCode] = useState(false);

  // Integrated Terminal State
  const [termInput, setTermInput] = useState('');
  const [termHistory, setTermHistory] = useState<TermLine[]>([
    { type: 'info', text: 'Pritam_OS Integrated Terminal v2.5 — Type "help" or run "node 2 + 2".' },
  ]);
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [cmdHistIdx, setCmdHistIdx] = useState(-1);
  const [outputLogs, setOutputLogs] = useState<string[]>([
    '[VS Code] Portfolio workspace loaded (7 files indexed).',
    '[VS Code] Click ▶ Run to execute the active file.',
  ]);

  const termScrollRef = useRef<HTMLDivElement>(null);
  const termInputRef = useRef<HTMLInputElement>(null);

  const activeFile = allFiles.find((f) => f.id === activeFileId);

  useEffect(() => {
    if (window.innerWidth >= 768) {
      setSidebarOpen(true);
      setTerminalOpen(true);
    }
  }, []);

  useEffect(() => {
    if (termScrollRef.current) {
      termScrollRef.current.scrollTop = termScrollRef.current.scrollHeight;
    }
  }, [termHistory, outputLogs, bottomTab, terminalOpen]);

  const toggleFolder = (folderName: string) => {
    setFolders((prev) => prev.map((f) => (f.folder === folderName ? { ...f, isOpen: !f.isOpen } : f)));
  };

  const handleOpenFile = (file: (typeof allFiles)[number]) => {
    if (!openFiles.find((f) => f.id === file.id)) {
      setOpenFiles((prev) => [...prev, file]);
    }
    setActiveFileId(file.id);
    setActiveLine(1);
    if (window.innerWidth < 768) setSidebarOpen(false);
  };

  const handleCloseFile = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const newOpen = openFiles.filter((f) => f.id !== id);
    setOpenFiles(newOpen);
    if (activeFileId === id) {
      setActiveFileId(newOpen.length > 0 ? newOpen[newOpen.length - 1].id : null);
    }
  };

  const handleRunActiveFile = () => {
    if (!activeFile) return;
    setTerminalOpen(true);
    setBottomTab('terminal');

    const lines: TermLine[] = [{ type: 'input', text: `pritam@os:~/workspace$ run ${activeFile.name}` }];

    if (activeFile.name === 'about.js') {
      const res = safeEvaluateJS(activeFile.content);
      res.output.forEach((o) => lines.push({ type: 'success', text: o }));
      if (res.error) lines.push({ type: 'error', text: res.error });
    } else if (activeFile.name === 'projects.json') {
      PORTFOLIO_PROJECTS.forEach((p, i) => {
        lines.push({ type: 'success', text: `[${i + 1}] ${p.name} (${p.status}) — ${p.tech.join(', ')}` });
      });
    } else if (activeFile.name === 'skills.md') {
      PORTFOLIO_SKILLS.forEach((s) => {
        lines.push({ type: 'output', text: `• ${s.name.padEnd(28, ' ')} [${'#'.repeat(Math.round(s.level / 10))}${'-'.repeat(10 - Math.round(s.level / 10))}] ${s.level}%` });
      });
    } else if (activeFile.name === 'contact.sh') {
      lines.push({ type: 'success', text: `Email: ${PORTFOLIO_PROFILE.email}` });
      lines.push({ type: 'output', text: `GitHub: ${PORTFOLIO_PROFILE.github}` });
      lines.push({ type: 'output', text: `LinkedIn: ${PORTFOLIO_PROFILE.linkedin}` });
    } else if (activeFile.name.endsWith('.java')) {
      lines.push({ type: 'info', text: '[INFO] Compiling AlumniController.java...' });
      lines.push({ type: 'success', text: '[OK] Spring Boot REST Endpoint /api/v1/network/match active on :8080' });
    } else if (activeFile.name.endsWith('.sql')) {
      lines.push({ type: 'info', text: '[PSQL] Validating init_schema.sql...' });
      lines.push({ type: 'success', text: '[OK] Table land_records & index idx_mauza_plot verified.' });
    } else {
      lines.push({ type: 'success', text: `[Next.js] ${activeFile.name} compiled cleanly (0 errors).` });
    }

    setTermHistory((prev) => [...prev, ...lines]);
    setOutputLogs((prev) => [...prev, `[Run ${new Date().toLocaleTimeString()}] Executed ${activeFile.name} cleanly.`]);
  };

  const executeTerminalCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    setCmdHistory((prev) => [trimmed, ...prev].slice(0, 50));
    setCmdHistIdx(-1);

    const newLines: TermLine[] = [{ type: 'input', text: `pritam@os:~/workspace$ ${trimmed}` }];
    const [cmd, ...rest] = trimmed.split(/\s+/);
    const lowerCmd = cmd.toLowerCase();
    const arg = rest.join(' ');

    if (lowerCmd === 'clear' || lowerCmd === 'cls') {
      setTermHistory([{ type: 'info', text: 'Console cleared.' }]);
      return;
    } else if (lowerCmd === 'help') {
      newLines.push({ type: 'info', text: 'Available commands:' });
      newLines.push({ type: 'output', text: '  help             Show this command reference' });
      newLines.push({ type: 'output', text: '  ls               List workspace files' });
      newLines.push({ type: 'output', text: '  cat <file>       Print file contents (e.g. cat about.js)' });
      newLines.push({ type: 'output', text: '  open <file|app>  Open file in editor or launch OS app' });
      newLines.push({ type: 'output', text: '  whoami           Show developer profile' });
      newLines.push({ type: 'output', text: '  projects         List featured deployments' });
      newLines.push({ type: 'output', text: '  skills           List technical stack' });
      newLines.push({ type: 'output', text: '  contact          Show contact channels' });
      newLines.push({ type: 'output', text: '  node <expr>      Evaluate JavaScript (e.g. node 21 * 2)' });
      newLines.push({ type: 'output', text: '  echo <text>      Print text to console' });
      newLines.push({ type: 'output', text: '  date | pwd       Print current date or working directory' });
    } else if (lowerCmd === 'whoami') {
      newLines.push({ type: 'success', text: `${PORTFOLIO_PROFILE.name} — ${PORTFOLIO_PROFILE.role} (${PORTFOLIO_PROFILE.location})` });
    } else if (lowerCmd === 'pwd') {
      newLines.push({ type: 'output', text: '/home/pritam/workspace/portfolio' });
    } else if (lowerCmd === 'date') {
      newLines.push({ type: 'output', text: new Date().toString() });
    } else if (lowerCmd === 'echo') {
      newLines.push({ type: 'output', text: arg });
    } else if (lowerCmd === 'ls') {
      newLines.push({ type: 'output', text: allFiles.map((f) => f.name).join('   ') });
    } else if (lowerCmd === 'cat') {
      const target = allFiles.find((f) => f.name.toLowerCase() === arg.toLowerCase());
      if (target) {
        target.content.split('\n').forEach((line) => newLines.push({ type: 'output', text: line }));
      } else {
        newLines.push({ type: 'error', text: `cat: ${arg || '<missing>'}: No such file. Try: ${allFiles.map((f) => f.name).join(', ')}` });
      }
    } else if (lowerCmd === 'projects') {
      PORTFOLIO_PROJECTS.forEach((p, idx) => {
        newLines.push({ type: 'success', text: `${idx + 1}. ${p.name} [${p.status}]` });
        newLines.push({ type: 'output', text: `   ${p.summary}` });
        newLines.push({ type: 'info', text: `   Stack: ${p.tech.join(', ')} | ${p.url}` });
      });
    } else if (lowerCmd === 'skills') {
      PORTFOLIO_SKILLS.forEach((s) => {
        newLines.push({ type: 'output', text: `${s.category.padEnd(13, ' ')} | ${s.name} (${s.level}%)` });
      });
    } else if (lowerCmd === 'contact') {
      newLines.push({ type: 'success', text: `Email: ${PORTFOLIO_PROFILE.email}` });
      newLines.push({ type: 'output', text: `GitHub: ${PORTFOLIO_PROFILE.github}` });
      newLines.push({ type: 'output', text: `LinkedIn: ${PORTFOLIO_PROFILE.linkedin}` });
    } else if (lowerCmd === 'node' || lowerCmd === 'js') {
      if (!arg) {
        newLines.push({ type: 'error', text: 'Usage: node <expression>  (e.g. node portfolio.projects.length)' });
      } else {
        const res = safeEvaluateJS(arg);
        res.output.forEach((o) => newLines.push({ type: 'success', text: o }));
        if (res.error) newLines.push({ type: 'error', text: `Syntax/Runtime Error: ${res.error}` });
      }
    } else if (lowerCmd === 'open') {
      const fileMatch = allFiles.find((f) => f.name.toLowerCase() === arg.toLowerCase());
      if (fileMatch) {
        handleOpenFile(fileMatch);
        newLines.push({ type: 'success', text: `Opened ${fileMatch.name} in editor.` });
      } else if (arg) {
        window.dispatchEvent(new CustomEvent('launch-app', { detail: arg.toLowerCase() }));
        newLines.push({ type: 'success', text: `Dispatched OS launch request for '${arg}'.` });
      } else {
        newLines.push({ type: 'error', text: 'Usage: open <filename | appId>' });
      }
    } else {
      newLines.push({ type: 'error', text: `zsh: command not found: ${cmd}. Type "help" for available commands.` });
    }

    setTermHistory((prev) => [...prev, ...newLines]);
  };

  const handleTermKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length > 0) {
        const nextIdx = Math.min(cmdHistory.length - 1, cmdHistIdx + 1);
        setCmdHistIdx(nextIdx);
        setTermInput(cmdHistory[nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cmdHistIdx > 0) {
        const nextIdx = cmdHistIdx - 1;
        setCmdHistIdx(nextIdx);
        setTermInput(cmdHistory[nextIdx]);
      } else {
        setCmdHistIdx(-1);
        setTermInput('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const parts = termInput.split(/\s+/);
      if (parts.length === 2 && (parts[0] === 'cat' || parts[0] === 'open')) {
        const match = allFiles.find((f) => f.name.toLowerCase().startsWith(parts[1].toLowerCase()));
        if (match) setTermInput(`${parts[0]} ${match.name}`);
      }
    }
  };

  const copyActiveCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedCode(true);
      notifyOS('VS Code', `Copied ${activeFile.name} to clipboard`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const searchMatches = searchQuery.trim()
    ? allFiles.filter(
        (f) =>
          f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          f.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  return (
    <div className="w-full h-full flex flex-col bg-[#1e1e1e] text-[#cccccc] font-sans overflow-hidden select-none relative">
      {/* --- TOP ROW: Activity Bar + Explorer + Editor --- */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* 1. Activity Bar */}
        <div className="hidden md:flex w-12 bg-[#333333] flex-col items-center py-4 shrink-0 border-r border-[#252526] gap-5">
          <button
            onClick={() => {
              if (activityTab === 'explorer' && sidebarOpen) setSidebarOpen(false);
              else { setActivityTab('explorer'); setSidebarOpen(true); }
            }}
            title="Explorer"
            className={`transition-colors ${sidebarOpen && activityTab === 'explorer' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <LayoutPanelLeft size={22} />
          </button>
          <button
            onClick={() => {
              if (activityTab === 'search' && sidebarOpen) setSidebarOpen(false);
              else { setActivityTab('search'); setSidebarOpen(true); }
            }}
            title="Search Workspace"
            className={`transition-colors ${sidebarOpen && activityTab === 'search' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <Search size={21} />
          </button>
          <button
            onClick={() => {
              if (activityTab === 'git' && sidebarOpen) setSidebarOpen(false);
              else { setActivityTab('git'); setSidebarOpen(true); }
            }}
            title="Source Control"
            className={`transition-colors ${sidebarOpen && activityTab === 'git' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <GitBranch size={21} />
          </button>
          <button
            onClick={handleRunActiveFile}
            title="Run Active File"
            className="text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            <Play size={21} />
          </button>
        </div>

        {/* 2. Sidebar */}
        <div
          className={`absolute md:relative z-20 h-full w-64 md:w-60 bg-[#252526] shadow-2xl md:shadow-none flex flex-col shrink-0 transition-transform duration-300 ease-in-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full md:hidden'
          }`}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#2d2d2d]">
            <div className="text-[11px] font-semibold tracking-wider uppercase text-zinc-400">
              {activityTab === 'explorer' ? 'Explorer' : activityTab === 'search' ? 'Search' : 'Source Control'}
            </div>
            <button onClick={() => setSidebarOpen(false)} className="md:hidden text-zinc-400 hover:text-white p-1">
              <X size={16} />
            </button>
          </div>

          {activityTab === 'explorer' && (
            <>
              <div className="flex items-center text-xs font-bold px-2 py-1.5 bg-[#37373d]/50">
                <ChevronDown size={14} className="mr-1" /> PRITAM_PORTFOLIO
              </div>
              <div className="flex flex-col flex-1 overflow-y-auto [scrollbar-width:none] py-1">
                {folders.map((folder) => (
                  <div key={folder.folder}>
                    <div
                      onClick={() => toggleFolder(folder.folder)}
                      className="flex items-center px-3 py-1.5 text-[12px] cursor-pointer hover:bg-[#2a2d2e] text-zinc-300 font-medium"
                    >
                      {folder.isOpen ? <ChevronDown size={14} className="mr-1 shrink-0" /> : <ChevronRight size={14} className="mr-1 shrink-0" />}
                      <span className="truncate">{folder.folder}</span>
                    </div>
                    {folder.isOpen &&
                      folder.files.map((file) => (
                        <div
                          key={file.id}
                          onClick={() => handleOpenFile(file)}
                          className={`flex items-center pl-8 pr-3 py-1.5 text-[12px] cursor-pointer transition-colors ${
                            activeFileId === file.id ? 'bg-[#37373d] text-white' : 'hover:bg-[#2a2d2e] text-zinc-400'
                          }`}
                        >
                          <file.icon size={14} className={`${file.color} mr-2 shrink-0`} />
                          <span className="truncate">{file.name}</span>
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            </>
          )}

          {activityTab === 'search' && (
            <div className="p-3 flex flex-col flex-1 overflow-hidden">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across files..."
                className="w-full bg-[#3c3c3c] border border-[#4c4c4c] rounded px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-500 mb-3"
              />
              <div className="flex-1 overflow-y-auto space-y-1.5">
                {searchQuery.trim() === '' ? (
                  <p className="text-[11px] text-zinc-500">Type a keyword like "Spring", "PostgreSQL", or "React".</p>
                ) : searchMatches.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">No matches found.</p>
                ) : (
                  searchMatches.map((file) => (
                    <button
                      key={file.id}
                      onClick={() => handleOpenFile(file)}
                      className="w-full text-left p-2 rounded bg-[#2d2d30] hover:bg-[#37373d] transition-colors"
                    >
                      <div className="text-xs font-medium text-white flex items-center gap-1.5">
                        <file.icon size={13} className={file.color} /> {file.name}
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate mt-0.5">{file.folder}</div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {activityTab === 'git' && (
            <div className="p-3 flex flex-col flex-1 overflow-y-auto space-y-4">
              <div className="bg-[#1e1e1e] border border-[#333] rounded p-2.5 text-xs">
                <div className="text-emerald-400 font-semibold flex items-center gap-1.5">
                  <GitBranch size={13} /> Branch: main
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">Working tree clean • synced with origin</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold mb-2">Recent Commits</div>
                <div className="space-y-2">
                  {COMMITS.map((c) => (
                    <div key={c.hash} className="p-2 rounded bg-[#2d2d30] text-[11px]">
                      <div className="text-zinc-200 font-medium leading-snug">{c.msg}</div>
                      <div className="text-zinc-500 font-mono text-[10px] mt-1">{c.hash} • {c.time}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {sidebarOpen && (
          <div className="md:hidden absolute inset-0 bg-black/50 z-10" onClick={() => setSidebarOpen(false)}></div>
        )}

        {/* 3. Main Editor Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e] w-full">
          {/* Tabs */}
          <div className="flex items-center justify-between bg-[#252526] border-b border-[#2d2d2d] shrink-0">
            <div className="flex items-center overflow-x-auto [scrollbar-width:none] min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="md:hidden p-3 text-zinc-400 hover:text-white shrink-0 border-r border-[#2d2d2d]"
              >
                <Menu size={16} />
              </button>

              {openFiles.length > 0 ? (
                openFiles.map((file) => (
                  <div
                    key={file.id}
                    onClick={() => { setActiveFileId(file.id); setActiveLine(1); }}
                    className={`group flex items-center px-3 py-2 text-[12px] shrink-0 cursor-pointer border-t-2 border-r border-r-[#2d2d2d] ${
                      activeFileId === file.id
                        ? 'bg-[#1e1e1e] border-t-blue-500 text-white'
                        : 'bg-[#2d2d2d] border-t-transparent text-zinc-400 hover:bg-[#1e1e1e]/50'
                    }`}
                  >
                    <file.icon size={14} className={`${file.color} mr-2 shrink-0`} />
                    <span className="mr-3 truncate max-w-[110px] sm:max-w-[200px]">{file.name}</span>
                    <X
                      size={14}
                      onClick={(e) => handleCloseFile(e, file.id)}
                      className={`hover:bg-white/10 rounded-sm p-0.5 shrink-0 ${
                        activeFileId === file.id ? 'opacity-100' : 'opacity-60 group-hover:opacity-100'
                      }`}
                    />
                  </div>
                ))
              ) : (
                <div className="h-[38px]"></div>
              )}
            </div>

            {activeFile && (
              <div className="flex items-center gap-1 pr-2 shrink-0">
                <button
                  onClick={handleRunActiveFile}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 transition-colors"
                  title="Run File in Integrated Console"
                >
                  <Play size={11} /> <span className="hidden sm:inline">Run</span>
                </button>
                <button
                  onClick={copyActiveCode}
                  className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                  title="Copy File Content"
                >
                  {copiedCode ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                </button>
              </div>
            )}
          </div>

          {/* Code View */}
          <div className="flex-1 overflow-auto bg-[#1e1e1e] relative mac-scrollbar">
            {activeFile ? (
              <div className="flex p-4 font-mono text-[11px] sm:text-[13px] leading-relaxed select-text min-w-max">
                <div className="flex flex-col text-right pr-4 sm:pr-6 select-none border-r border-[#404040] text-[#858585]">
                  {activeFile.content.split('\n').map((_, i) => (
                    <span
                      key={i}
                      className={`min-w-[1.5rem] ${activeLine === i + 1 ? 'text-zinc-200 font-semibold' : ''}`}
                    >
                      {i + 1}
                    </span>
                  ))}
                </div>
                <div className="pl-4 sm:pl-6 whitespace-pre">
                  {activeFile.content.split('\n').map((line, i) => (
                    <div
                      key={i}
                      onClick={() => setActiveLine(i + 1)}
                      className={`min-w-full px-1 rounded ${activeLine === i + 1 ? 'bg-white/[0.04]' : ''}`}
                      dangerouslySetInnerHTML={{ __html: highlightCode(line) || '&#8203;' }}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-center text-zinc-500">
                <p>No active file. Open a file from the Explorer sidebar.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* --- INTEGRATED TERMINAL (BOTTOM PANEL) --- */}
      {terminalOpen && (
        <div className="h-44 sm:h-52 bg-[#1a1a1a] border-t border-[#404040] flex flex-col shrink-0">
          <div className="flex items-center justify-between px-4 pt-2 border-b border-[#2c2c2c] shrink-0">
            <div className="flex gap-5 text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold">
              <button
                onClick={() => setBottomTab('problems')}
                className={`pb-1.5 transition-colors ${bottomTab === 'problems' ? 'text-white border-b-2 border-blue-500' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                Problems (0)
              </button>
              <button
                onClick={() => setBottomTab('output')}
                className={`pb-1.5 transition-colors ${bottomTab === 'output' ? 'text-white border-b-2 border-blue-500' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                Output
              </button>
              <button
                onClick={() => { setBottomTab('terminal'); setTimeout(() => termInputRef.current?.focus(), 50); }}
                className={`pb-1.5 transition-colors ${bottomTab === 'terminal' ? 'text-white border-b-2 border-blue-500' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                Terminal
              </button>
            </div>
            <X size={14} className="text-zinc-400 hover:text-white cursor-pointer shrink-0 mb-1" onClick={() => setTerminalOpen(false)} />
          </div>

          <div
            ref={termScrollRef}
            onClick={() => { if (bottomTab === 'terminal') termInputRef.current?.focus(); }}
            className="flex-1 p-3 sm:px-4 font-mono text-[11px] sm:text-[12px] overflow-y-auto mac-scrollbar select-text"
          >
            {bottomTab === 'problems' && (
              <div className="text-emerald-400">No problems have been detected in the workspace.</div>
            )}

            {bottomTab === 'output' && (
              <div className="space-y-1 text-zinc-400">
                {outputLogs.map((log, idx) => (
                  <div key={idx}>{log}</div>
                ))}
              </div>
            )}

            {bottomTab === 'terminal' && (
              <div className="space-y-1">
                {termHistory.map((line, i) => (
                  <pre
                    key={i}
                    className={`whitespace-pre-wrap break-words font-inherit m-0 ${
                      line.type === 'input'
                        ? 'text-zinc-400'
                        : line.type === 'success'
                          ? 'text-emerald-400'
                          : line.type === 'error'
                            ? 'text-red-400'
                            : line.type === 'info'
                              ? 'text-sky-400'
                              : 'text-zinc-200'
                    }`}
                  >
                    {line.text}
                  </pre>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeTerminalCommand(termInput);
                    setTermInput('');
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <span className="text-emerald-400 shrink-0">pritam@os:~/workspace$</span>
                  <input
                    ref={termInputRef}
                    type="text"
                    value={termInput}
                    onChange={(e) => setTermInput(e.target.value)}
                    onKeyDown={handleTermKeyDown}
                    placeholder="Type 'help', 'ls', 'cat about.js', or 'node 2+2'..."
                    spellCheck={false}
                    autoComplete="off"
                    className="flex-1 bg-transparent border-none outline-none text-zinc-100 placeholder:text-zinc-600 min-w-0"
                  />
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- STATUS BAR --- */}
      <div className="h-6 bg-[#007acc] text-white flex items-center justify-between px-2 sm:px-3 text-[10px] sm:text-[11px] font-medium shrink-0 overflow-x-auto [scrollbar-width:none]">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button onClick={() => { setActivityTab('git'); setSidebarOpen(true); }} className="flex items-center gap-1 hover:bg-white/20 px-1.5 rounded">
            <GitBranch size={12} /> main*
          </button>
          <button onClick={() => notifyOS('VS Code', 'Workspace synchronized with portfolio repository', 'info')} className="items-center gap-1 hover:bg-white/20 px-1.5 rounded hidden sm:flex">
            <RefreshCw size={11} /> synced
          </button>
          <button
            onClick={() => { setTerminalOpen(true); setBottomTab('problems'); }}
            className="flex items-center gap-1 hover:bg-white/20 px-1.5 rounded"
          >
            <XCircle size={11} /> 0 <AlertTriangle size={11} /> 0
          </button>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <div className="px-1 hidden sm:block">Ln {activeLine}, Col 1</div>
          <div className="px-1 hidden sm:block">UTF-8</div>
          <div className="px-1">{activeFile ? activeFile.lang : 'Ready'}</div>
          <button
            onClick={() => setTerminalOpen((prev) => !prev)}
            className="flex items-center gap-1 hover:bg-white/20 px-1.5 rounded"
            title="Toggle Integrated Terminal"
          >
            <TerminalSquare size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
