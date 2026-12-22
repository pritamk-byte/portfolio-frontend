'use client';
import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import {
  FileCode2, Database, Code, ChevronRight, ChevronDown,
  LayoutPanelLeft, X, GitBranch, RefreshCw, XCircle, AlertTriangle,
  TerminalSquare, Play, Search, Menu, FileJson, FileText, Terminal, Copy, Check, Loader2, RotateCcw
} from 'lucide-react';
import {
  VIRTUAL_FILES, PORTFOLIO_PROFILE, PORTFOLIO_PROJECTS, PORTFOLIO_SKILLS,
  safeEvaluateJS, notifyOS
} from '@/lib/portfolioData';
import { useOS } from '@/context/OSContext';

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#1e1e1e] text-xs text-zinc-400 gap-2">
      <Loader2 size={15} className="animate-spin text-blue-400" /> Loading Monaco Editor...
    </div>
  ),
});

interface EditorFile {
  id: string;
  folder: string;
  name: string;
  lang: string;
  monacoLang: string;
  pistonLang?: string;
  pistonVersion?: string;
  content: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  color: string;
}

const PISTON_STARTERS: EditorFile[] = [
  {
    id: 'starter-java',
    folder: 'playground',
    name: 'Main.java',
    lang: 'Java',
    monacoLang: 'java',
    pistonLang: 'java',
    pistonVersion: '15.0.2',
    icon: Code,
    color: 'text-red-400',
    content: `public class Main {
    public static void main(String[] args) {
        String engineer = "Pritam Poddar";
        String[] stack = {"Java", "Spring Boot", "PostgreSQL", "Next.js"};
        System.out.println("Hello from " + engineer + "'s Java Runtime!");
        for (int i = 0; i < stack.length; i++) {
            System.out.println("  [" + (i + 1) + "] " + stack[i]);
        }
    }
}`,
  },
  {
    id: 'starter-python',
    folder: 'playground',
    name: 'main.py',
    lang: 'Python',
    monacoLang: 'python',
    pistonLang: 'python',
    pistonVersion: '3.10.0',
    icon: FileCode2,
    color: 'text-sky-400',
    content: `def fibonacci(n: int) -> list[int]:
    seq = [0, 1]
    for _ in range(2, n):
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

if __name__ == "__main__":
    print("Pritam_OS Python 3 Runner")
    print("Fibonacci(10):", fibonacci(10))`,
  },
  {
    id: 'starter-c',
    folder: 'playground',
    name: 'main.c',
    lang: 'C',
    monacoLang: 'c',
    pistonLang: 'c',
    pistonVersion: '10.2.0',
    icon: FileCode2,
    color: 'text-blue-400',
    content: `#include <stdio.h>

int main(void) {
    const char *os = "Pritam_OS Sequoia";
    int sum = 0;
    for (int i = 1; i <= 10; i++) sum += i;
    printf("%s | C Runtime OK | sum(1..10) = %d\\n", os, sum);
    return 0;
}`,
  },
  {
    id: 'starter-cpp',
    folder: 'playground',
    name: 'main.cpp',
    lang: 'C++',
    monacoLang: 'cpp',
    pistonLang: 'c++',
    pistonVersion: '10.2.0',
    icon: FileCode2,
    color: 'text-indigo-400',
    content: `#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> nums = {42, 7, 19, 3, 99};
    std::sort(nums.begin(), nums.end());
    std::cout << "Sorted C++ Vector: ";
    for (int n : nums) std::cout << n << " ";
    std::cout << std::endl;
    return 0;
}`,
  },
];

const getFileMeta = (id: string, lang: string) => {
  const monacoMap: Record<string, string> = {
    JavaScript: 'javascript',
    JSON: 'json',
    Markdown: 'markdown',
    Shell: 'shell',
    Java: 'java',
    SQL: 'sql',
    TypeScript: 'typescript',
  };
  const pistonMap: Record<string, { lang: string; ver: string } | undefined> = {
    JavaScript: { lang: 'javascript', ver: '18.15.0' },
    Shell: { lang: 'bash', ver: '5.2.0' },
  };
  const iconMap: Record<string, { icon: EditorFile['icon']; color: string }> = {
    'about-js': { icon: FileCode2, color: 'text-yellow-400' },
    'projects-json': { icon: FileJson, color: 'text-amber-300' },
    'skills-md': { icon: FileText, color: 'text-sky-400' },
    'contact-sh': { icon: Terminal, color: 'text-emerald-400' },
    java: { icon: Code, color: 'text-red-400' },
    sql: { icon: Database, color: 'text-zinc-300' },
  };
  const meta = iconMap[id] || { icon: FileCode2, color: 'text-blue-400' };
  return {
    ...meta,
    monacoLang: monacoMap[lang] || 'plaintext',
    pistonLang: pistonMap[lang]?.lang,
    pistonVersion: pistonMap[lang]?.ver,
  };
};

const PORTFOLIO_EDITOR_FILES: EditorFile[] = VIRTUAL_FILES.map((f) => ({
  ...f,
  ...getFileMeta(f.id, f.lang),
}));

const INITIAL_FILES: EditorFile[] = [...PISTON_STARTERS, ...PORTFOLIO_EDITOR_FILES];

interface TermLine {
  type: 'input' | 'output' | 'success' | 'error' | 'info';
  text: string;
}

const COMMITS = [
  { hash: 'a82e9c4', msg: 'feat: Monaco Editor + Piston API execution', time: 'just now' },
  { hash: '9f4a2c1', msg: 'feat: interactive VS Code console + JS sandbox', time: '2h ago' },
  { hash: '7e3b10d', msg: 'fix: MRU window stacking & viewport bounds', time: '5h ago' },
];

export default function CodeViewer() {
  const { themeMode } = useOS();
  const [files, setFiles] = useState<EditorFile[]>(INITIAL_FILES);
  const [openFolderMap, setOpenFolderMap] = useState<Record<string, boolean>>({
    playground: true,
    portfolio: true,
    'src/api/controllers': false,
    'database/migrations': false,
    'src/components': false,
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activityTab, setActivityTab] = useState<'explorer' | 'search' | 'git'>('explorer');
  const [searchQuery, setSearchQuery] = useState('');

  const [terminalOpen, setTerminalOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<'terminal' | 'output' | 'stdin'>('terminal');
  const [stdinValue, setStdinValue] = useState('');

  const [openFileIds, setOpenFileIds] = useState<string[]>([
    'starter-java',
    'starter-python',
    'starter-c',
    'starter-cpp',
  ]);
  const [activeFileId, setActiveFileId] = useState<string | null>('starter-java');
  const [activeLine, setActiveLine] = useState(1);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const [termInput, setTermInput] = useState('');
  const [termHistory, setTermHistory] = useState<TermLine[]>([
    { type: 'info', text: 'Pritam_OS Monaco + Piston Runtime Ready — Click ▶ Run to execute Java, Python, C, C++, or JS.' },
  ]);
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [cmdHistIdx, setCmdHistIdx] = useState(-1);
  const [outputLogs, setOutputLogs] = useState<string[]>([
    '[VS Code] Monaco Editor initialized.',
    '[Piston] Connected to https://emkc.org/api/v2/piston/execute',
  ]);

  const termScrollRef = useRef<HTMLDivElement>(null);
  const termInputRef = useRef<HTMLInputElement>(null);

  const activeFile = files.find((f) => f.id === activeFileId) || null;
  const folders = Array.from(new Set(files.map((f) => f.folder)));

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

  const handleOpenFile = (fileId: string) => {
    setOpenFileIds((prev) => (prev.includes(fileId) ? prev : [...prev, fileId]));
    setActiveFileId(fileId);
    setActiveLine(1);
    if (window.innerWidth < 768) setSidebarOpen(false);
  };

  const handleCloseFile = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const next = openFileIds.filter((fid) => fid !== id);
    setOpenFileIds(next);
    if (activeFileId === id) {
      setActiveFileId(next.length > 0 ? next[next.length - 1] : null);
    }
  };

  const updateActiveContent = (val: string | undefined) => {
    if (!activeFileId || val === undefined) return;
    setFiles((prev) => prev.map((f) => (f.id === activeFileId ? { ...f, content: val } : f)));
  };

  const resetActiveFile = () => {
    if (!activeFile) return;
    const orig = INITIAL_FILES.find((f) => f.id === activeFile.id);
    if (!orig) return;
    setFiles((prev) => prev.map((f) => (f.id === activeFile.id ? { ...f, content: orig.content } : f)));
    notifyOS('VS Code', `Reset ${activeFile.name} to starter code`, 'info');
  };

  const handleRunActiveFile = async () => {
    if (!activeFile || isRunning) return;
    setTerminalOpen(true);
    setBottomTab('terminal');

    // Run via Piston API if it is a supported executable runtime
    if (activeFile.pistonLang && activeFile.pistonVersion) {
      setIsRunning(true);
      setTermHistory((prev) => [
        ...prev,
        { type: 'input', text: `pritam@os:~/workspace$ piston run ${activeFile.name} (${activeFile.pistonLang} ${activeFile.pistonVersion})` },
      ]);

      const payload = {
        language: activeFile.pistonLang,
        version: activeFile.pistonVersion,
        files: [{ name: activeFile.name, content: activeFile.content }],
        stdin: stdinValue,
      };

      const startMs = performance.now();
      try {
        let res: Response;
        try {
          res = await fetch('https://emkc.org/api/v2/piston/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        } catch {
          res = await fetch('/api/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        }

        const data = await res.json();
        const elapsed = Math.round(performance.now() - startMs);
        const lines: TermLine[] = [];

        if (!res.ok) {
          lines.push({
            type: 'error',
            text: data?.message || `Piston API error (${res.status}).`,
          });
          // Local JS fallback if Piston is unreachable for JS
          if (activeFile.pistonLang === 'javascript') {
            const localRes = safeEvaluateJS(activeFile.content);
            localRes.output.forEach((o) => lines.push({ type: 'success', text: `[Local Fallback] ${o}` }));
            if (localRes.error) lines.push({ type: 'error', text: localRes.error });
          }
        } else {
          if (data.compile?.stderr) {
            lines.push({ type: 'error', text: `[Compile Error]\n${data.compile.stderr.trimEnd()}` });
          }
          if (data.compile?.stdout) {
            lines.push({ type: 'info', text: data.compile.stdout.trimEnd() });
          }
          if (data.run?.stdout) {
            lines.push({ type: 'success', text: data.run.stdout.trimEnd() });
          }
          if (data.run?.stderr) {
            lines.push({ type: 'error', text: data.run.stderr.trimEnd() });
          }
          const exitCode = data.run?.code ?? data.compile?.code ?? 0;
          lines.push({
            type: exitCode === 0 ? 'info' : 'error',
            text: `Process exited with code ${exitCode} in ${elapsed}ms`,
          });
        }

        setTermHistory((prev) => [...prev, ...lines]);
        setOutputLogs((prev) => [...prev, `[Piston ${new Date().toLocaleTimeString()}] Ran ${activeFile.name} (${elapsed}ms)`]);
      } catch (err) {
        setTermHistory((prev) => [
          ...prev,
          { type: 'error', text: `Execution failed: ${err instanceof Error ? err.message : 'Network error reaching Piston API'}` },
        ]);
      } finally {
        setIsRunning(false);
      }
      return;
    }

    // Portfolio non-Piston files (JSON, Markdown, SQL, React controller preview)
    const lines: TermLine[] = [{ type: 'input', text: `pritam@os:~/workspace$ inspect ${activeFile.name}` }];
    if (activeFile.name === 'projects.json') {
      PORTFOLIO_PROJECTS.forEach((p, i) => {
        lines.push({ type: 'success', text: `[${i + 1}] ${p.name} (${p.status}) — ${p.tech.join(', ')}` });
      });
    } else if (activeFile.name === 'skills.md') {
      PORTFOLIO_SKILLS.forEach((s) => {
        lines.push({ type: 'output', text: `• ${s.name.padEnd(28, ' ')} [${'#'.repeat(Math.round(s.level / 10))}${'-'.repeat(10 - Math.round(s.level / 10))}] ${s.level}%` });
      });
    } else if (activeFile.name.endsWith('.java')) {
      lines.push({ type: 'info', text: '[INFO] Spring Boot Controller syntax verified.' });
      lines.push({ type: 'success', text: '[OK] Endpoint /api/v1/network/match ready.' });
    } else if (activeFile.name.endsWith('.sql')) {
      lines.push({ type: 'info', text: '[PSQL] Validating init_schema.sql...' });
      lines.push({ type: 'success', text: '[OK] Table land_records & index idx_mauza_plot verified.' });
    } else {
      lines.push({ type: 'success', text: `[Next.js] ${activeFile.name} compiled cleanly (0 errors).` });
    }
    setTermHistory((prev) => [...prev, ...lines]);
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
      newLines.push({ type: 'info', text: 'Commands: help | ls | cat <file> | open <file|app> | run | node <expr> | whoami | projects | skills | clear' });
    } else if (lowerCmd === 'run') {
      setTermHistory((prev) => [...prev, ...newLines]);
      handleRunActiveFile();
      return;
    } else if (lowerCmd === 'whoami') {
      newLines.push({ type: 'success', text: `${PORTFOLIO_PROFILE.name} — ${PORTFOLIO_PROFILE.role} (${PORTFOLIO_PROFILE.location})` });
    } else if (lowerCmd === 'ls') {
      newLines.push({ type: 'output', text: files.map((f) => f.name).join('   ') });
    } else if (lowerCmd === 'cat') {
      const target = files.find((f) => f.name.toLowerCase() === arg.toLowerCase());
      if (target) target.content.split('\n').forEach((line) => newLines.push({ type: 'output', text: line }));
      else newLines.push({ type: 'error', text: `cat: ${arg || '<missing>'}: No such file.` });
    } else if (lowerCmd === 'projects') {
      PORTFOLIO_PROJECTS.forEach((p, idx) => newLines.push({ type: 'success', text: `${idx + 1}. ${p.name} [${p.status}] — ${p.tech.join(', ')}` }));
    } else if (lowerCmd === 'skills') {
      PORTFOLIO_SKILLS.forEach((s) => newLines.push({ type: 'output', text: `${s.category.padEnd(13, ' ')} | ${s.name} (${s.level}%)` }));
    } else if (lowerCmd === 'node' || lowerCmd === 'js') {
      if (!arg) newLines.push({ type: 'error', text: 'Usage: node <expression>' });
      else {
        const res = safeEvaluateJS(arg);
        res.output.forEach((o) => newLines.push({ type: 'success', text: o }));
        if (res.error) newLines.push({ type: 'error', text: res.error });
      }
    } else if (lowerCmd === 'open') {
      const fileMatch = files.find((f) => f.name.toLowerCase() === arg.toLowerCase());
      if (fileMatch) {
        handleOpenFile(fileMatch.id);
        newLines.push({ type: 'success', text: `Opened ${fileMatch.name} in Monaco Editor.` });
      } else if (arg) {
        window.dispatchEvent(new CustomEvent('launch-app', { detail: arg.toLowerCase() }));
      }
    } else {
      newLines.push({ type: 'error', text: `zsh: command not found: ${cmd}. Type "help".` });
    }

    setTermHistory((prev) => [...prev, ...newLines]);
  };

  const handleTermKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
      e.preventDefault();
      const nextIdx = Math.min(cmdHistory.length - 1, cmdHistIdx + 1);
      setCmdHistIdx(nextIdx);
      setTermInput(cmdHistory[nextIdx]);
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
    }
  };

  const copyActiveCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedCode(true);
      notifyOS('VS Code', `Copied ${activeFile.name} to clipboard`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    } catch { /* ignore */ }
  };

  const searchMatches = searchQuery.trim()
    ? files.filter(
        (f) =>
          f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          f.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  return (
    <div className="w-full h-full flex flex-col bg-[#1e1e1e] text-[#cccccc] font-sans overflow-hidden select-none relative">
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* Activity Bar */}
        <div className="hidden md:flex w-12 bg-[#333333] flex-col items-center py-4 shrink-0 border-r border-[#252526] gap-5">
          <button
            onClick={() => {
              if (activityTab === 'explorer' && sidebarOpen) setSidebarOpen(false);
              else { setActivityTab('explorer'); setSidebarOpen(true); }
            }}
            title="Explorer"
            className={`transition-colors ${sidebarOpen && activityTab === 'explorer' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <LayoutPanelLeft size={21} />
          </button>
          <button
            onClick={() => {
              if (activityTab === 'search' && sidebarOpen) setSidebarOpen(false);
              else { setActivityTab('search'); setSidebarOpen(true); }
            }}
            title="Search Workspace"
            className={`transition-colors ${sidebarOpen && activityTab === 'search' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <Search size={20} />
          </button>
          <button
            onClick={() => {
              if (activityTab === 'git' && sidebarOpen) setSidebarOpen(false);
              else { setActivityTab('git'); setSidebarOpen(true); }
            }}
            title="Source Control"
            className={`transition-colors ${sidebarOpen && activityTab === 'git' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <GitBranch size={20} />
          </button>
          <button
            onClick={handleRunActiveFile}
            disabled={isRunning}
            title="Run Active File (Piston API)"
            className="text-emerald-400 hover:text-emerald-300 disabled:opacity-40 transition-colors"
          >
            {isRunning ? <Loader2 size={20} className="animate-spin" /> : <Play size={20} />}
          </button>
        </div>

        {/* Sidebar */}
        <div
          className={`absolute md:relative z-20 h-full w-64 md:w-56 bg-[#252526] shadow-2xl md:shadow-none flex flex-col shrink-0 transition-transform duration-300 ease-in-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full md:hidden'
          }`}
        >
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#2d2d2d]">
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
                <ChevronDown size={14} className="mr-1" /> PRITAM_WORKSPACE
              </div>
              <div className="flex flex-col flex-1 overflow-y-auto mac-scrollbar py-1">
                {folders.map((folder) => {
                  const isOpen = openFolderMap[folder] ?? false;
                  const folderFiles = files.filter((f) => f.folder === folder);
                  return (
                    <div key={folder}>
                      <div
                        onClick={() => setOpenFolderMap((p) => ({ ...p, [folder]: !isOpen }))}
                        className="flex items-center px-3 py-1.5 text-[12px] cursor-pointer hover:bg-[#2a2d2e] text-zinc-300 font-medium"
                      >
                        {isOpen ? <ChevronDown size={14} className="mr-1 shrink-0" /> : <ChevronRight size={14} className="mr-1 shrink-0" />}
                        <span className="truncate">{folder}</span>
                      </div>
                      {isOpen &&
                        folderFiles.map((file) => (
                          <div
                            key={file.id}
                            onClick={() => handleOpenFile(file.id)}
                            className={`flex items-center pl-8 pr-3 py-1.5 text-[12px] cursor-pointer transition-colors ${
                              activeFileId === file.id ? 'bg-[#37373d] text-white' : 'hover:bg-[#2a2d2e] text-zinc-400'
                            }`}
                          >
                            <file.icon size={14} className={`${file.color} mr-2 shrink-0`} />
                            <span className="truncate">{file.name}</span>
                          </div>
                        ))}
                    </div>
                  );
                })}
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
                {searchMatches.map((file) => (
                  <button
                    key={file.id}
                    onClick={() => handleOpenFile(file.id)}
                    className="w-full text-left p-2 rounded bg-[#2d2d30] hover:bg-[#37373d]"
                  >
                    <div className="text-xs font-medium text-white flex items-center gap-1.5">
                      <file.icon size={13} className={file.color} /> {file.name}
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate mt-0.5">{file.folder}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activityTab === 'git' && (
            <div className="p-3 flex flex-col flex-1 overflow-y-auto space-y-3">
              <div className="bg-[#1e1e1e] border border-[#333] rounded p-2.5 text-xs">
                <div className="text-emerald-400 font-semibold flex items-center gap-1.5">
                  <GitBranch size={13} /> Branch: main
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">Monaco + Piston API integrated</div>
              </div>
              {COMMITS.map((c) => (
                <div key={c.hash} className="p-2 rounded bg-[#2d2d30] text-[11px]">
                  <div className="text-zinc-200 font-medium">{c.msg}</div>
                  <div className="text-zinc-500 font-mono text-[10px] mt-1">{c.hash} • {c.time}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Main Editor Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e] w-full">
          {/* Tabs Bar */}
          <div className="flex items-center justify-between bg-[#252526] border-b border-[#2d2d2d] shrink-0">
            <div className="flex items-center overflow-x-auto [scrollbar-width:none] min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="md:hidden p-2.5 text-zinc-400 hover:text-white shrink-0 border-r border-[#2d2d2d]"
              >
                <Menu size={16} />
              </button>

              {openFileIds.map((fid) => {
                const file = files.find((f) => f.id === fid);
                if (!file) return null;
                return (
                  <div
                    key={file.id}
                    onClick={() => { setActiveFileId(file.id); setActiveLine(1); }}
                    className={`group flex items-center px-3 py-2 text-[12px] shrink-0 cursor-pointer border-t-2 border-r border-r-[#2d2d2d] ${
                      activeFileId === file.id
                        ? 'bg-[#1e1e1e] border-t-blue-500 text-white'
                        : 'bg-[#2d2d2d] border-t-transparent text-zinc-400 hover:bg-[#1e1e1e]/50'
                    }`}
                  >
                    <file.icon size={13} className={`${file.color} mr-2 shrink-0`} />
                    <span className="mr-2.5 truncate max-w-[140px]">{file.name}</span>
                    <X
                      size={13}
                      onClick={(e) => handleCloseFile(e, file.id)}
                      className="hover:bg-white/10 rounded-sm p-0.5 shrink-0 opacity-70 group-hover:opacity-100"
                    />
                  </div>
                );
              })}
            </div>

            {activeFile && (
              <div className="flex items-center gap-1 pr-2 shrink-0">
                <button
                  onClick={handleRunActiveFile}
                  disabled={isRunning}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-colors"
                  title="Execute via Piston API"
                >
                  {isRunning ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} />}
                  <span>{isRunning ? 'Running...' : 'Run'}</span>
                </button>
                <button
                  onClick={resetActiveFile}
                  className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                  title="Reset Starter Code"
                >
                  <RotateCcw size={13} />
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

          {/* Monaco Editor */}
          <div className="flex-1 min-h-0 relative bg-[#1e1e1e]">
            {activeFile ? (
              <MonacoEditor
                height="100%"
                language={activeFile.monacoLang}
                value={activeFile.content}
                theme={themeMode === 'Light' ? 'vs' : 'vs-dark'}
                onChange={updateActiveContent}
                onMount={(editor) => {
                  editor.onDidChangeCursorPosition((e) => setActiveLine(e.position.lineNumber));
                }}
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: 4,
                  padding: { top: 10 },
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-center text-zinc-500 text-xs">
                No active file. Open a file from the Explorer sidebar.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Integrated Terminal / Output / Stdin Panel */}
      {terminalOpen && (
        <div className="h-44 sm:h-52 bg-[#1a1a1a] border-t border-[#404040] flex flex-col shrink-0">
          <div className="flex items-center justify-between px-4 pt-2 border-b border-[#2c2c2c] shrink-0">
            <div className="flex gap-5 text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold">
              <button
                onClick={() => { setBottomTab('terminal'); setTimeout(() => termInputRef.current?.focus(), 50); }}
                className={`pb-1.5 transition-colors ${bottomTab === 'terminal' ? 'text-white border-b-2 border-blue-500' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                Terminal
              </button>
              <button
                onClick={() => setBottomTab('output')}
                className={`pb-1.5 transition-colors ${bottomTab === 'output' ? 'text-white border-b-2 border-blue-500' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                Output
              </button>
              <button
                onClick={() => setBottomTab('stdin')}
                className={`pb-1.5 transition-colors ${bottomTab === 'stdin' ? 'text-white border-b-2 border-blue-500' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                Stdin
              </button>
            </div>
            <X size={14} className="text-zinc-400 hover:text-white cursor-pointer shrink-0 mb-1" onClick={() => setTerminalOpen(false)} />
          </div>

          <div
            ref={termScrollRef}
            onClick={() => { if (bottomTab === 'terminal') termInputRef.current?.focus(); }}
            className="flex-1 p-3 sm:px-4 font-mono text-[11px] sm:text-[12px] overflow-y-auto mac-scrollbar select-text"
          >
            {bottomTab === 'output' && (
              <div className="space-y-1 text-zinc-400">
                {outputLogs.map((log, idx) => <div key={idx}>{log}</div>)}
              </div>
            )}

            {bottomTab === 'stdin' && (
              <div className="h-full flex flex-col gap-1.5">
                <div className="text-[11px] text-zinc-400">Standard Input (passed to Piston runtime on Run):</div>
                <textarea
                  value={stdinValue}
                  onChange={(e) => setStdinValue(e.target.value)}
                  placeholder="Enter stdin lines here..."
                  className="flex-1 bg-[#111] border border-[#333] rounded p-2 text-xs text-zinc-100 outline-none resize-none"
                />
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
                    placeholder="Type 'run', 'help', 'ls', or 'node 2+2'..."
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

      {/* Status Bar */}
      <div className="h-6 bg-[#007acc] text-white flex items-center justify-between px-2 sm:px-3 text-[10px] sm:text-[11px] font-medium shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => { setActivityTab('git'); setSidebarOpen(true); }} className="flex items-center gap-1 hover:bg-white/20 px-1.5 rounded">
            <GitBranch size={12} /> main*
          </button>
          <span className="hidden sm:flex items-center gap-1 opacity-90">
            <RefreshCw size={11} /> Piston v2 Ready
          </span>
          <span className="flex items-center gap-1 opacity-90">
            <XCircle size={11} /> 0 <AlertTriangle size={11} /> 0
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline">Ln {activeLine}, Col 1</span>
          <span className="hidden sm:inline">UTF-8</span>
          <span>{activeFile ? activeFile.lang : 'Ready'}</span>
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
