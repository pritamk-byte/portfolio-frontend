'use client';
import { useState, useRef, useEffect } from 'react';
import { VIRTUAL_FILES, PORTFOLIO_PROFILE, PORTFOLIO_PROJECTS, PORTFOLIO_SKILLS, safeEvaluateJS } from '@/lib/portfolioData';
import { APP_REGISTRY } from '@/lib/appRegistry';

interface CommandHistory {
  type: 'input' | 'output' | 'error' | 'game' | 'success' | 'system' | 'orange';
  text: string;
}

type TerminalTheme = 'Homebrew' | 'Pro' | 'Dracula';

const TERMINAL_THEMES: Record<
  TerminalTheme,
  { bg: string; bar: string; prompt: string; text: string; accent: string; muted: string }
> = {
  Homebrew: {
    bg: 'bg-[#020804]',
    bar: 'bg-[#07150b] border-emerald-900/50',
    prompt: 'text-emerald-400',
    text: 'text-emerald-300',
    accent: 'text-lime-400',
    muted: 'text-emerald-700',
  },
  Pro: {
    bg: 'bg-[#08080a]',
    bar: 'bg-[#141418] border-white/10',
    prompt: 'text-emerald-400',
    text: 'text-zinc-200',
    accent: 'text-sky-400',
    muted: 'text-zinc-500',
  },
  Dracula: {
    bg: 'bg-[#1e1f29]',
    bar: 'bg-[#282a36] border-[#44475a]',
    prompt: 'text-[#50fa7b]',
    text: 'text-[#f8f8f2]',
    accent: 'text-[#bd93f9]',
    muted: 'text-[#6272a4]',
  },
};

const STATIC_COMMANDS: Record<string, CommandHistory[]> = {
  'whoami': [{ type: 'output', text: `${PORTFOLIO_PROFILE.name} — ${PORTFOLIO_PROFILE.role} (${PORTFOLIO_PROFILE.location})` }],
  'cat about.txt': [{ type: 'output', text: 'I am a Software Engineer passionate about building scalable backends with Java, Spring Boot, PostgreSQL, and modern Next.js interfaces.' }],
  'contact': [
    { type: 'success', text: `Email:    ${PORTFOLIO_PROFILE.email}` },
    { type: 'output', text: `GitHub:   ${PORTFOLIO_PROFILE.github}` },
    { type: 'output', text: `LinkedIn: ${PORTFOLIO_PROFILE.linkedin}` },
    { type: 'output', text: `Location: ${PORTFOLIO_PROFILE.location}` },
  ],
  'github': [{ type: 'output', text: `GitHub: ${PORTFOLIO_PROFILE.github} (tip: run 'open github')` }],
  'linkedin': [{ type: 'output', text: `LinkedIn: ${PORTFOLIO_PROFILE.linkedin}` }],
  'resume': [{ type: 'output', text: 'Tip: Run "open resume" to launch Document Viewer.' }],
  'connectalumni': [
    { type: 'system', text: 'Pinging ConnectAlumni servers...' },
    { type: 'system', text: 'Verifying database integrity...' },
    { type: 'success', text: 'Status: Platform is Online and facilitating alumni networks.' }
  ],
  'uptime': [{ type: 'output', text: 'up 4 days, 13:37, 1 user, load average: 0.12, 0.08, 0.05' }],
  'uname -a': [{ type: 'output', text: 'Darwin Pritam-OS 24.2.0 Pritam_OS Kernel Version 2.5 x86_64/arm64' }],
  'hostname': [{ type: 'output', text: 'PRITAM-MACBOOK-PRO.LOCAL' }],
  'systeminfo': [
    { type: 'system', text: 'Loading System Information...' },
    { type: 'output', text: 'Host Name:                 PRITAM-OS' },
    { type: 'output', text: 'OS Name:                   Pritam_OS Sequoia (Next.js + Spring Boot)' },
    { type: 'output', text: 'Architecture:              Apple Silicon / WebAssembly Ready' },
    { type: 'output', text: 'System Boot Time:          4 days ago' },
    { type: 'output', text: 'Total Physical Memory:     32,768 MB' },
    { type: 'output', text: 'Available Physical Memory: 18,412 MB' }
  ],
  'neofetch': [
    { type: 'success', text: '        .:okOkdl.         visitor@pritam-os' },
    { type: 'success', text: '      .xMMMMMMMMMXl.      -----------------' },
    { type: 'success', text: '     dMMMMMMMMMMMMMMk     OS: Pritam_OS Sequoia 2.5' },
    { type: 'output', text: '    0MMMMMMMMMMMMMMMMd    Host: Interactive Web Portfolio' },
    { type: 'output', text: '    KMMMMMMMMMMMMMMMMx    Stack: Java, Spring Boot, PostgreSQL, Next.js' },
    { type: 'output', text: '    .NMMMMMMMMMMMMMMk     Shell: zsh 5.9 (Homebrew/Pro/Dracula)' },
    { type: 'output', text: '      ;OMMMMMMMMMMXl      Apps: VS Code, Terminal, Notes, Calc, Settings' },
  ],
  'pwd': [{ type: 'output', text: '/home/pritam/portfolio-os' }],
  'cd': [{ type: 'output', text: 'Directory changed to /home/pritam/portfolio-os' }],
  'tree': [
    { type: 'output', text: '.' },
    { type: 'output', text: '├── about.js' },
    { type: 'output', text: '├── projects.json' },
    { type: 'output', text: '├── skills.md' },
    { type: 'output', text: '├── contact.sh' },
    { type: 'output', text: '├── resume.pdf' },
    { type: 'output', text: '├── src/api/controllers/AlumniController.java' },
    { type: 'output', text: '├── database/migrations/init_schema.sql' },
    { type: 'output', text: '└── src/components/Hero.tsx' },
  ],
  'ping': [
    { type: 'output', text: 'Pinging 127.0.0.1 with 32 bytes of data:' },
    { type: 'output', text: 'Reply from 127.0.0.1: bytes=32 time<1ms TTL=64' },
    { type: 'output', text: 'Reply from 127.0.0.1: bytes=32 time<1ms TTL=64' },
    { type: 'output', text: 'Ping statistics: Sent = 2, Received = 2, Lost = 0 (0% loss)' }
  ],
  'netstat': [
    { type: 'output', text: 'Active Connections' },
    { type: 'output', text: '  Proto  Local Address          Foreign Address        State' },
    { type: 'output', text: '  TCP    127.0.0.1:8080         0.0.0.0:0              LISTENING' },
    { type: 'output', text: '  TCP    192.168.1.144:5432     aws.neon.tech:443      ESTABLISHED' },
  ],
  'git status': [{ type: 'success', text: 'On branch main. Your branch is up to date with origin/main. Nothing to commit.' }],
  'docker ps': [{ type: 'output', text: 'CONTAINER ID   IMAGE       STATUS       PORTS      NAMES\n9b23f1a2c3d4   postgres    Up 2 days    5432/tcp   pritam-db' }],
  'mvn clean install': [
    { type: 'system', text: '[INFO] Scanning for projects...' },
    { type: 'system', text: '[INFO] Building com.pritam:portfolio-api 0.0.1-SNAPSHOT' },
    { type: 'success', text: '[INFO] BUILD SUCCESS (0.001 s)' },
  ],
  'sudo su': [
    { type: 'system', text: 'Authenticating administrator privileges...' },
    { type: 'success', text: 'ROOT ACCESS GRANTED. Welcome back, Pritam.' },
  ],
  'fortune': [{ type: 'output', text: '"Any fool can write code that a computer can understand. Good programmers write code that humans can understand." - Martin Fowler' }],
  'matrix': [
    { type: 'success', text: '01010111 01100001 01101011 01100101' },
    { type: 'success', text: 'Wake up, visitor... Follow the white rabbit.' }
  ],
  'rcb': [
    { type: 'error', text: '██████╗   ██████╗  ██████╗ ' },
    { type: 'error', text: '██╔══██╗ ██╔════╝  ██╔══██╗' },
    { type: 'error', text: '██████╔╝ ██║       ██████╔╝' },
    { type: 'success', text: '>>> Ee Sala Cup Namdu! <<<' }
  ],
  'help': [
    { type: 'system', text: 'AVAILABLE COMMANDS:' },
    { type: 'system', text: '-------------------------------------------------------------' },
    { type: 'output', text: '  PORTFOLIO: whoami, skills, projects, contact, neofetch' },
    { type: 'output', text: '  FILES:     ls, cat <file>, tree, pwd, open <app>' },
    { type: 'output', text: '  RUNTIME:   node <js-expr>, echo <msg>, date, cal, clear' },
    { type: 'output', text: '  THEMES:    theme homebrew | theme pro | theme dracula' },
    { type: 'output', text: '  DEV & NET: git status, docker ps, mvn clean install, ping, netstat' },
    { type: 'orange', text: '  GAMES:     play breach | play decrypt | play bypass | play trace | play riddle' },
    { type: 'system', text: '-------------------------------------------------------------' },
    { type: 'system', text: '  Tip: Use ArrowUp / ArrowDown for command history, Tab to autocomplete.' },
  ],
  '42': [{ type: 'output', text: 'The Answer to the Ultimate Question of Life, the Universe, and Everything.' }],
};

const RIDDLES = [
  { q: "I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?", a: "ECHO" },
  { q: "I have keys but open no locks. I have space but no room. You can enter, but you can't go outside. What am I?", a: "KEYBOARD" },
  { q: "The more you code, the more of me there is. I hide in plain sight and break your logic. What am I?", a: "BUG" }
];

const COMMAND_LIST = [
  'help', 'whoami', 'skills', 'projects', 'contact', 'ls', 'cat', 'pwd', 'tree',
  'echo', 'date', 'cal', 'clear', 'node', 'open', 'theme', 'neofetch', 'uptime',
  'git status', 'docker ps', 'ping', 'netstat', 'play breach', 'play decrypt',
  'play bypass', 'play trace', 'play riddle', 'matrix', 'rcb', 'fortune', 'sudo su'
];

export default function InteractiveTerminal() {
  const [input, setInput] = useState('');
  const [theme, setTheme] = useState<TerminalTheme>('Pro');
  const [history, setHistory] = useState<CommandHistory[]>([]);
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [cmdHistIdx, setCmdHistIdx] = useState(-1);
  const [isTyping, setIsTyping] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [gameState, setGameState] = useState({
    active: false,
    gameType: '',
    targetValue: '',
    scrambledHint: '',
    attemptsLeft: 0,
  });

  useEffect(() => {
    const savedTheme = localStorage.getItem('pritam_os_terminal_theme') as TerminalTheme | null;
    if (savedTheme && TERMINAL_THEMES[savedTheme]) setTheme(savedTheme);

    const fetchHistory = async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2200);
      try {
        const response = await fetch('https://portfolio-backend-t2zv.onrender.com/api/terminal/history', {
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (response.ok) {
          const data = await response.json();
          const formattedHistory: CommandHistory[] = data.reverse().flatMap((log: { command: string; response: string }) => [
            { type: 'input', text: `visitor@pritam-os:~$ ${log.command}` },
            { type: 'output', text: log.response }
          ]);
          setHistory([
            { type: 'system', text: 'PRITAM-OS Terminal v2.5 initialized.' },
            { type: 'system', text: 'Type "help" to see available commands.' },
            ...formattedHistory,
            { type: 'success', text: '--- SESSION RESTORED ---' }
          ]);
          return;
        }
      } catch {
        // Silent fast fallback to local session
      } finally {
        clearTimeout(timeout);
      }
      setHistory([
        { type: 'system', text: 'PRITAM-OS Terminal v2.5 initialized.' },
        { type: 'system', text: 'Type "help" to explore portfolio data, run "node <expr>", or play games.' }
      ]);
    };
    fetchHistory();
  }, []);

  useEffect(() => {
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
    });
  }, [history.length, isTyping]);

  const changeTheme = (next: TerminalTheme) => {
    setTheme(next);
    localStorage.setItem('pritam_os_terminal_theme', next);
  };

  const streamLines = async (lines: CommandHistory[]) => {
    setIsTyping(true);
    for (const line of lines) {
      await new Promise((r) => setTimeout(r, 45));
      setHistory((prev) => [...prev, line]);
    }
    setIsTyping(false);
    setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleGameLogic = (command: string) => {
    const newAttempts = gameState.attemptsLeft - 1;

    if (gameState.gameType === 'breach') {
      const guess = parseInt(command);
      if (isNaN(guess)) {
        setHistory((prev) => [...prev, { type: 'error', text: 'INVALID INPUT: Please enter a numeric code.' }]);
        return;
      }
      const targetNumber = parseInt(gameState.targetValue);
      if (guess === targetNumber) {
        streamLines([{ type: 'success', text: 'FIREWALL DEFEATED. NODE UNLOCKED.' }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else if (newAttempts === 0) {
        streamLines([{ type: 'error', text: `CRITICAL FAILURE: Lockout triggered. Code was ${targetNumber}.` }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else {
        const hint = guess > targetNumber ? 'TOO HIGH' : 'TOO LOW';
        setHistory((prev) => [...prev, { type: 'game', text: `Code rejected. Hint: ${hint}. Attempts left: ${newAttempts}` }]);
        setGameState({ ...gameState, attemptsLeft: newAttempts });
      }
    }

    if (gameState.gameType === 'decrypt') {
      const guess = command.toUpperCase().trim();
      if (guess === gameState.targetValue) {
        streamLines([{ type: 'success', text: 'PAYLOAD DECRYPTED SUCCESSFULLY.' }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else if (newAttempts === 0) {
        streamLines([{ type: 'error', text: `DECRYPTION FAILED. Word was ${gameState.targetValue}.` }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else {
        setHistory((prev) => [...prev, { type: 'game', text: `[WARN] Hash mismatch (${gameState.scrambledHint}). Attempts left: ${newAttempts}` }]);
        setGameState({ ...gameState, attemptsLeft: newAttempts });
      }
    }

    if (gameState.gameType === 'bypass') {
      const guess = parseInt(command);
      if (guess.toString() === gameState.targetValue) {
        streamLines([{ type: 'success', text: 'BINARY LOCK BYPASSED.' }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else if (newAttempts === 0) {
        streamLines([{ type: 'error', text: `BYPASS FAILED. Value was ${gameState.targetValue}.` }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else {
        setHistory((prev) => [...prev, { type: 'game', text: `[ERROR] Incorrect decimal value. Attempts left: ${newAttempts}` }]);
        setGameState({ ...gameState, attemptsLeft: newAttempts });
      }
    }

    if (gameState.gameType === 'trace') {
      const guess = command.trim();
      if (guess.length !== 3 || isNaN(parseInt(guess))) {
        setHistory((prev) => [...prev, { type: 'error', text: 'INVALID INPUT: Enter exactly 3 digits.' }]);
        return;
      }
      const target = gameState.targetValue;
      if (guess === target) {
        streamLines([{ type: 'success', text: `ROGUE IP TRACED AND ISOLATED (${target}).` }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else if (newAttempts === 0) {
        streamLines([{ type: 'error', text: `TRACE LOST. Sequence was ${target}.` }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else {
        let bulls = 0;
        let cows = 0;
        const targetArr = target.split('');
        const guessArr = guess.split('');
        for (let i = 0; i < 3; i++) {
          if (guessArr[i] === targetArr[i]) {
            bulls++;
            targetArr[i] = 'X';
            guessArr[i] = 'Y';
          }
        }
        for (let i = 0; i < 3; i++) {
          const idx = targetArr.indexOf(guessArr[i]);
          if (idx > -1) {
            cows++;
            targetArr[idx] = 'X';
          }
        }
        setHistory((prev) => [...prev, { type: 'game', text: `[ANALYSIS] Exact: ${bulls} | Misplaced: ${cows}. Attempts left: ${newAttempts}` }]);
        setGameState({ ...gameState, attemptsLeft: newAttempts });
      }
    }

    if (gameState.gameType === 'riddle') {
      const guess = command.toUpperCase().trim();
      if (guess.includes(gameState.targetValue)) {
        streamLines([{ type: 'success', text: 'LOGIC VERIFIED. FIREWALL DISENGAGED.' }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else if (newAttempts === 0) {
        streamLines([{ type: 'error', text: `INCORRECT. Answer was ${gameState.targetValue}.` }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
      } else {
        setHistory((prev) => [...prev, { type: 'game', text: `[REJECTED] Think like a machine. Attempts left: ${newAttempts}` }]);
        setGameState({ ...gameState, attemptsLeft: newAttempts });
      }
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length > 0) {
        const nextIdx = Math.min(cmdHistory.length - 1, cmdHistIdx + 1);
        setCmdHistIdx(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cmdHistIdx > 0) {
        const nextIdx = cmdHistIdx - 1;
        setCmdHistIdx(nextIdx);
        setInput(cmdHistory[nextIdx]);
      } else {
        setCmdHistIdx(-1);
        setInput('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const val = input.trim();
      if (!val) return;
      const parts = val.split(/\s+/);
      if (parts.length === 1) {
        const match = COMMAND_LIST.find((c) => c.startsWith(val.toLowerCase()));
        if (match) setInput(match);
      } else if (parts[0].toLowerCase() === 'cat') {
        const fileMatch = VIRTUAL_FILES.find((f) => f.name.toLowerCase().startsWith(parts[1].toLowerCase()));
        if (fileMatch) setInput(`cat ${fileMatch.name}`);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTyping) return;

    const userCommand = input.trim();
    if (!userCommand) return;

    setCmdHistory((prev) => [userCommand, ...prev].slice(0, 60));
    setCmdHistIdx(-1);

    const lowerCommand = userCommand.toLowerCase();
    let promptPrefix = 'visitor@pritam-os:~$';
    if (gameState.active) {
      if (gameState.gameType === 'breach') promptPrefix = 'breach_override:~$';
      else if (gameState.gameType === 'decrypt') promptPrefix = 'decrypt_hash:~$';
      else if (gameState.gameType === 'bypass') promptPrefix = 'binary_bypass:~$';
      else if (gameState.gameType === 'trace') promptPrefix = 'network_trace:~$';
      else if (gameState.gameType === 'riddle') promptPrefix = 'sphinx_node:~$';
    }

    setHistory((prev) => [...prev, { type: 'input', text: `${promptPrefix} ${userCommand}` }]);
    setInput('');

    if (gameState.active) {
      if (lowerCommand === 'abort' || lowerCommand === 'exit') {
        setHistory((prev) => [...prev, { type: 'system', text: 'Game aborted. Returning to shell.' }]);
        setGameState({ active: false, gameType: '', targetValue: '', scrambledHint: '', attemptsLeft: 0 });
        return;
      }
      handleGameLogic(lowerCommand);
      return;
    }

    if (lowerCommand === 'clear' || lowerCommand === 'cls') {
      setHistory([{ type: 'system', text: 'Terminal cleared.' }]);
      return;
    }

    if (lowerCommand === 'ls' || lowerCommand === 'ls -la') {
      streamLines([
        { type: 'output', text: [...VIRTUAL_FILES.map((f) => f.name), 'about.txt', 'resume.pdf'].join('   ') }
      ]);
      return;
    }

    if (lowerCommand.startsWith('cat ')) {
      const targetName = userCommand.substring(4).trim();
      if (targetName.toLowerCase() === 'about.txt') {
        streamLines(STATIC_COMMANDS['cat about.txt']);
        return;
      }
      const vf = VIRTUAL_FILES.find((f) => f.name.toLowerCase() === targetName.toLowerCase());
      if (vf) {
        streamLines(vf.content.split('\n').map((line) => ({ type: 'output' as const, text: line })));
      } else {
        streamLines([{ type: 'error', text: `cat: ${targetName}: No such file in virtual workspace.` }]);
      }
      return;
    }

    if (lowerCommand === 'projects') {
      const lines: CommandHistory[] = [];
      PORTFOLIO_PROJECTS.forEach((p, idx) => {
        lines.push({ type: 'success', text: `[${idx + 1}] ${p.name} (${p.status})` });
        lines.push({ type: 'output', text: `    ${p.summary}` });
        lines.push({ type: 'system', text: `    Tech: ${p.tech.join(', ')} | ${p.url}` });
      });
      streamLines(lines);
      return;
    }

    if (lowerCommand === 'skills') {
      streamLines(
        PORTFOLIO_SKILLS.map((s) => ({
          type: 'output' as const,
          text: `${s.category.padEnd(13, ' ')} | ${s.name.padEnd(28, ' ')} ${s.level}%`
        }))
      );
      return;
    }

    if (lowerCommand.startsWith('echo ')) {
      streamLines([{ type: 'output', text: userCommand.substring(5) }]);
      return;
    }

    if (lowerCommand.startsWith('node ') || lowerCommand.startsWith('js ')) {
      const expr = userCommand.replace(/^(node|js)\s+/i, '');
      const res = safeEvaluateJS(expr);
      const outLines: CommandHistory[] = res.output.map((o) => ({ type: 'success', text: o }));
      if (res.error) outLines.push({ type: 'error', text: `Error: ${res.error}` });
      streamLines(outLines);
      return;
    }

    if (lowerCommand.startsWith('theme ')) {
      const target = lowerCommand.substring(6).trim();
      const map: Record<string, TerminalTheme> = { homebrew: 'Homebrew', pro: 'Pro', dracula: 'Dracula' };
      if (map[target]) {
        changeTheme(map[target]);
        streamLines([{ type: 'success', text: `Terminal theme switched to ${map[target]}.` }]);
      } else {
        streamLines([{ type: 'error', text: `Unknown theme '${target}'. Choose: homebrew, pro, dracula.` }]);
      }
      return;
    }

    if (lowerCommand.startsWith('open ')) {
      const target = lowerCommand.substring(5).trim();
      const appMap: Record<string, string> = {
        resume: 'resume', 'resume.pdf': 'resume',
        profile: 'profile', system_profile: 'profile',
        alumni: 'alumni', connectalumni: 'alumni',
        esp: 'esp', esp_platform: 'esp',
        mail: 'contact', contact: 'contact',
        vscode: 'vscode', code: 'vscode',
        notes: 'notes', calc: 'calc', calculator: 'calc',
        settings: 'settings', preferences: 'settings',
        activity: 'activity', finder: 'finder',
        browser: 'browser', paint: 'paint', studio: 'paint',
        weather: 'weather', lens: 'lens', player: 'player',
        snake: 'snake', minesweeper: 'minesweeper',
        launchpad: 'launchpad', github: 'github',
        appstore: 'appstore', store: 'appstore',
        chess: 'chess', '2048': 'game2048', game2048: 'game2048',
        typing: 'typing-trainer', 'typing-trainer': 'typing-trainer', 'typing-check': 'typing-check',
        gamehub: 'gamehub', multiplayer: 'gamehub', gallery: 'gallery', snapshots: 'gallery',
        calendar: 'calendar', clock: 'clock', regex: 'regex-tester', kanban: 'kanban',
      };

      const regMatch = APP_REGISTRY.find(
        (a) => a.id === target || a.label.toLowerCase() === target
      );
      const appId = appMap[target] || regMatch?.id;
      if (appId) {
        if (appId === 'github') {
          window.open('https://github.com/pritamk-byte', '_blank');
        } else {
          window.dispatchEvent(new CustomEvent('launch-app', { detail: appId }));
        }
        streamLines([{ type: 'success', text: `Executing system call: Launching ${target}...` }]);
      } else {
        streamLines([{ type: 'error', text: `Application '${target}' not found. Try 'open vscode', 'open notes', 'open settings', 'open calc'.` }]);
      }
      return;
    }

    if (lowerCommand === 'play breach') {
      const secretCode = Math.floor(Math.random() * 900) + 100;
      streamLines([
        { type: 'game', text: 'INITIATING NUMBER GUESSING MINIGAME...' },
        { type: 'game', text: 'Target is a 3-digit pin (100-999). Type "abort" to quit.' }
      ]);
      setGameState({ active: true, gameType: 'breach', targetValue: secretCode.toString(), scrambledHint: '', attemptsLeft: 7 });
      return;
    }
    if (lowerCommand === 'play decrypt') {
      const words = ['JAVA', 'PANDAS', 'ALUMNI', 'BACKEND', 'DATABASE'];
      const targetWord = words[Math.floor(Math.random() * words.length)];
      const scrambledWord = targetWord.split('').sort(() => 0.5 - Math.random()).join('');
      streamLines([
        { type: 'game', text: 'INITIATING WORD UNSCRAMBLE MINIGAME...' },
        { type: 'game', text: `Scrambled Word: [ ${scrambledWord} ]. Type the unscrambled word.` }
      ]);
      setGameState({ active: true, gameType: 'decrypt', targetValue: targetWord, scrambledHint: scrambledWord, attemptsLeft: 4 });
      return;
    }
    if (lowerCommand === 'play bypass') {
      const decimalValue = Math.floor(Math.random() * 27) + 5;
      const binaryValue = decimalValue.toString(2);
      streamLines([
        { type: 'game', text: 'INITIATING BINARY MATH MINIGAME...' },
        { type: 'game', text: `Translate binary sequence to decimal: [ ${binaryValue} ]` }
      ]);
      setGameState({ active: true, gameType: 'bypass', targetValue: decimalValue.toString(), scrambledHint: binaryValue, attemptsLeft: 3 });
      return;
    }
    if (lowerCommand === 'play trace') {
      const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => 0.5 - Math.random());
      const secretSequence = digits.slice(0, 3).join('');
      streamLines([
        { type: 'game', text: 'INITIATING MASTERMIND LOGIC MINIGAME...' },
        { type: 'game', text: 'Guess the 3-digit code (0-9, unique digits). You have 7 attempts.' }
      ]);
      setGameState({ active: true, gameType: 'trace', targetValue: secretSequence, scrambledHint: '', attemptsLeft: 7 });
      return;
    }
    if (lowerCommand === 'play riddle') {
      const randomRiddle = RIDDLES[Math.floor(Math.random() * RIDDLES.length)];
      streamLines([
        { type: 'game', text: 'INITIATING SPHINX MINIGAME.' },
        { type: 'game', text: `Riddle: "${randomRiddle.q}"` },
        { type: 'game', text: 'Input your answer. You have 3 attempts.' }
      ]);
      setGameState({ active: true, gameType: 'riddle', targetValue: randomRiddle.a, scrambledHint: '', attemptsLeft: 3 });
      return;
    }

    if (lowerCommand === 'date') {
      streamLines([{ type: 'output', text: new Date().toString() }]);
      return;
    }

    if (lowerCommand === 'cal') {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const calLines: CommandHistory[] = [
        { type: 'output', text: `      ${monthNames[month]} ${year}` },
        { type: 'output', text: 'Su Mo Tu We Th Fr Sa' }
      ];
      let currentLine = '   '.repeat(firstDay);
      for (let day = 1; day <= daysInMonth; day++) {
        currentLine += day.toString().padStart(2, ' ') + ' ';
        if (new Date(year, month, day).getDay() === 6 || day === daysInMonth) {
          calLines.push({ type: 'output', text: currentLine.trimEnd() });
          currentLine = '';
        }
      }
      streamLines(calLines);
      return;
    }

    if (STATIC_COMMANDS[lowerCommand]) {
      streamLines(STATIC_COMMANDS[lowerCommand]);
      return;
    }

    if (lowerCommand.startsWith('cowsay ')) {
      const msg = userCommand.substring(7);
      const border = '-'.repeat(msg.length + 4);
      streamLines([
        { type: 'output', text: ` ${border} ` },
        { type: 'output', text: `< ${msg} >` },
        { type: 'output', text: ` ${border} ` },
        { type: 'output', text: '        \\   ^__^' },
        { type: 'output', text: '         \\  (oo)\\_______' },
        { type: 'output', text: '            (__)\\       )\\/\\' },
        { type: 'output', text: '                ||----w |' },
        { type: 'output', text: '                ||     ||' }
      ]);
      return;
    }

    // Fallback to Java Backend with fast timeout
    setIsTyping(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch('https://portfolio-backend-t2zv.onrender.com/api/terminal/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: lowerCommand }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!response.ok) throw new Error('Server error');
      const data = await response.text();
      if (data.startsWith('Command not found:')) throw new Error('Not found');
      streamLines([{ type: 'output', text: data }]);
    } catch {
      clearTimeout(timeout);
      streamLines([
        { type: 'error', text: `zsh: command not found: ${lowerCommand}` },
        { type: 'system', text: 'Type "help" for available commands.' }
      ]);
    }
  };

  const t = TERMINAL_THEMES[theme];

  return (
    <div
      className={`absolute inset-0 w-full h-full ${t.bg} font-mono text-xs sm:text-sm flex flex-col transition-colors duration-200`}
      onClick={() => inputRef.current?.focus()}
    >
      {/* Terminal Theme Bar */}
      <div className={`h-9 px-4 border-b flex items-center justify-between shrink-0 text-[11px] ${t.bar}`}>
        <div className={`${t.muted} truncate`}>zsh — 80×24 • ~/portfolio-os</div>
        <div className="flex items-center gap-1.5">
          {(['Homebrew', 'Pro', 'Dracula'] as TerminalTheme[]).map((th) => (
            <button
              key={th}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                changeTheme(th);
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                theme === th ? 'bg-white/15 text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {th}
            </button>
          ))}
        </div>
      </div>

      <div ref={scrollContainerRef} className="flex-1 p-4 sm:p-6 overflow-y-auto flex flex-col gap-1.5 mac-scrollbar pb-10 select-text">
        {history.map((line, i) => (
          <pre
            key={i}
            className={`whitespace-pre-wrap break-words font-inherit m-0 leading-relaxed ${
              line.type === 'input'
                ? t.muted
                : line.type === 'output'
                  ? t.text
                  : line.type === 'system'
                    ? t.accent
                    : line.type === 'error'
                      ? 'text-red-400'
                      : line.type === 'game'
                        ? 'text-orange-400 font-semibold'
                        : line.type === 'success'
                          ? `${t.prompt} font-semibold`
                          : 'text-orange-400'
            }`}
          >
            {line.text}
          </pre>
        ))}

        {isTyping && (
          <div className={`flex items-center gap-2 ${t.muted} mt-1`}>
            <span className="w-2 h-4 bg-current animate-pulse"></span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-2 flex gap-2.5 items-center interactive">
          <span className={`shrink-0 ${gameState.active ? 'text-orange-400 font-bold' : t.prompt}`}>
            {gameState.active
              ? (gameState.gameType === 'breach' ? 'breach_override:~$' :
                 gameState.gameType === 'decrypt' ? 'decrypt_hash:~$' :
                 gameState.gameType === 'bypass' ? 'binary_bypass:~$' :
                 gameState.gameType === 'trace' ? 'network_trace:~$' :
                 'sphinx_node:~$')
              : 'visitor@pritam-os:~$'}
          </span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleInputKeyDown}
            disabled={isTyping}
            className={`flex-1 bg-transparent border-none outline-none ${t.text} caret-white w-full disabled:opacity-50`}
            autoComplete="off"
            spellCheck="false"
            autoFocus
          />
        </form>
      </div>
    </div>
  );
}
