'use client';
import { useState, useMemo } from 'react';
import { Braces, Regex, GitCompare, Send, Copy, Check, Play } from 'lucide-react';

// 1. JSON & JWT STUDIO
export function JsonStudioApp() {
  const [mode, setMode] = useState<'json' | 'jwt'>('json');
  const [input, setInput] = useState('{"name":"Pritam Poddar","stack":["Java","Spring Boot","PostgreSQL","Next.js"],"status":"ONLINE"}');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [jwtToken, setJwtToken] = useState('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwcml0YW1rLWJ5dGUiLCJyb2xlIjoiU29mdHdhcmUgRW5naW5lZXIiLCJpYXQiOjE3MDAwMDAwMDB9.signature');

  const formatJson = (spaces: number) => {
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed, null, spaces));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid JSON');
    }
  };

  const decodedJwt = useMemo(() => {
    try {
      const parts = jwtToken.trim().split('.');
      if (parts.length < 2) return { error: 'JWT must have at least 2 dot-separated segments.' };
      const decode = (s: string) => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')));
      return { header: decode(parts[0]), payload: decode(parts[1]) };
    } catch {
      return { error: 'Unable to decode Base64Url segments.' };
    }
  }, [jwtToken]);

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-4 gap-3 overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Braces size={16} className="text-yellow-400" /> JSON &amp; JWT Studio
        </div>
        <div className="flex bg-os-surface/70 border border-os-border rounded-lg p-0.5 text-xs">
          <button onClick={() => setMode('json')} className={`px-3 py-1 rounded-md ${mode === 'json' ? 'bg-amber-600 text-white font-semibold' : 'text-os-muted'}`}>JSON Formatter</button>
          <button onClick={() => setMode('jwt')} className={`px-3 py-1 rounded-md ${mode === 'jwt' ? 'bg-amber-600 text-white font-semibold' : 'text-os-muted'}`}>JWT Decoder</button>
        </div>
      </div>

      {mode === 'json' ? (
        <>
          <div className="flex gap-2">
            <button onClick={() => formatJson(2)} className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Prettify (2 spaces)</button>
            <button onClick={() => formatJson(0)} className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-xs">Minify</button>
            {output && (
              <button
                onClick={() => { navigator.clipboard.writeText(output); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
                className="ml-auto px-3 py-1 rounded-lg bg-white/10 text-xs flex items-center gap-1"
              >
                {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />} Copy
              </button>
            )}
          </div>
          {error && <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2 font-mono">{error}</div>}
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 min-h-0">
            <textarea value={input} onChange={(e) => setInput(e.target.value)} className="bg-os-panel border border-os-border rounded-xl p-3 font-mono text-xs outline-none resize-none mac-scrollbar" placeholder="Paste raw JSON..." />
            <pre className="bg-os-panel border border-os-border rounded-xl p-3 font-mono text-xs overflow-auto mac-scrollbar text-emerald-300">{output || 'Click Prettify or Minify to inspect output'}</pre>
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col gap-3 min-h-0">
          <textarea value={jwtToken} onChange={(e) => setJwtToken(e.target.value)} rows={3} className="bg-os-panel border border-os-border rounded-xl p-3 font-mono text-xs outline-none resize-none" />
          {'error' in decodedJwt ? (
            <div className="text-xs text-rose-400">{decodedJwt.error}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-0">
              <pre className="bg-os-panel border border-os-border rounded-xl p-3 font-mono text-xs overflow-auto text-rose-300">{`// HEADER\n${JSON.stringify(decodedJwt.header, null, 2)}`}</pre>
              <pre className="bg-os-panel border border-os-border rounded-xl p-3 font-mono text-xs overflow-auto text-sky-300">{`// PAYLOAD\n${JSON.stringify(decodedJwt.payload, null, 2)}`}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// 2. REGEX LAB
export function RegexLabApp() {
  const [pattern, setPattern] = useState('\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b');
  const [flags, setFlags] = useState('g');
  const [text, setText] = useState('Contact Pritam at im.pritamk@gmail.com or admin@connectalumni.dev for API keys.');

  const result = useMemo(() => {
    try {
      const re = new RegExp(pattern, flags);
      const matches = Array.from(text.matchAll(flags.includes('g') ? re : new RegExp(pattern, flags + 'g')));
      return { matches: matches.map((m) => ({ match: m[0], index: m.index ?? 0 })), error: '' };
    } catch (e) {
      return { matches: [], error: e instanceof Error ? e.message : 'Invalid pattern' };
    }
  }, [pattern, flags, text]);

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-4 gap-3 overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Regex size={16} className="text-violet-400" /> Regex Lab
        </div>
        <div className="flex gap-1.5 text-[11px]">
          <button onClick={() => setPattern('\\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b')} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10">IPv4</button>
          <button onClick={() => setPattern('https?:\\/\\/[^\\s]+')} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10">URL</button>
          <button onClick={() => setPattern('#[0-9a-fA-F]{6}\\b')} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10">HEX</button>
        </div>
      </div>

      <div className="flex gap-2">
        <input value={pattern} onChange={(e) => setPattern(e.target.value)} className="flex-1 bg-os-panel border border-os-border rounded-lg px-3 py-2 font-mono text-xs outline-none focus:border-violet-500" placeholder="Regex pattern..." />
        <input value={flags} onChange={(e) => setFlags(e.target.value)} className="w-16 bg-os-panel border border-os-border rounded-lg px-2 py-2 font-mono text-xs text-center outline-none" placeholder="gmi" />
      </div>

      {result.error && <div className="text-xs text-rose-400 font-mono">{result.error}</div>}

      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} className="bg-os-panel border border-os-border rounded-xl p-3 font-mono text-xs outline-none resize-none" />

      <div className="flex-1 overflow-y-auto bg-os-surface/40 border border-os-border rounded-xl p-3 mac-scrollbar">
        <div className="text-[11px] font-semibold text-os-muted mb-2">Matches ({result.matches.length})</div>
        <div className="flex flex-wrap gap-1.5">
          {result.matches.map((m, i) => (
            <span key={i} className="px-2 py-1 rounded-md bg-violet-500/20 border border-violet-500/30 text-violet-300 font-mono text-xs">
              {m.match} <span className="opacity-50 text-[10px]">@{m.index}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// 3. CODE DIFF CHECKER
export function DiffCheckerApp() {
  const [left, setLeft] = useState('const role = "Developer";\nconst stack = ["Java", "React"];\nconst port = 8080;');
  const [right, setRight] = useState('const role = "Backend Architect";\nconst stack = ["Java", "Spring Boot", "Next.js"];\nconst port = 8080;');

  const diffRows = useMemo(() => {
    const lLines = left.split('\n');
    const rLines = right.split('\n');
    const max = Math.max(lLines.length, rLines.length);
    return Array.from({ length: max }, (_, i) => ({
      num: i + 1,
      a: lLines[i] ?? '',
      b: rLines[i] ?? '',
      changed: (lLines[i] ?? '') !== (rLines[i] ?? ''),
    }));
  }, [left, right]);

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-4 gap-3 overflow-hidden">
      <div className="flex items-center gap-2 text-xs font-bold">
        <GitCompare size={16} className="text-orange-400" /> Code Diff Checker
      </div>
      <div className="grid grid-cols-2 gap-3 h-36 shrink-0">
        <textarea value={left} onChange={(e) => setLeft(e.target.value)} className="bg-os-panel border border-os-border rounded-xl p-2.5 font-mono text-xs outline-none resize-none" placeholder="Original..." />
        <textarea value={right} onChange={(e) => setRight(e.target.value)} className="bg-os-panel border border-os-border rounded-xl p-2.5 font-mono text-xs outline-none resize-none" placeholder="Modified..." />
      </div>
      <div className="flex-1 overflow-y-auto bg-os-panel border border-os-border rounded-xl p-2 font-mono text-xs space-y-1 mac-scrollbar">
        {diffRows.map((row) => (
          <div key={row.num} className="grid grid-cols-2 gap-2">
            <div className={`px-2 py-0.5 rounded truncate ${row.changed ? 'bg-rose-500/20 text-rose-300' : 'text-os-muted'}`}>
              <span className="opacity-40 mr-2">{row.num}</span>{row.a}
            </div>
            <div className={`px-2 py-0.5 rounded truncate ${row.changed ? 'bg-emerald-500/20 text-emerald-300' : 'text-os-muted'}`}>
              <span className="opacity-40 mr-2">{row.num}</span>{row.b}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 4. REST API PLAYGROUND
export function ApiClientApp() {
  const [method, setMethod] = useState<'GET' | 'POST'>('GET');
  const [url, setUrl] = useState('https://api.github.com/users/pritamk-byte');
  const [body, setBody] = useState('{\n  "hello": "world"\n}');
  const [status, setStatus] = useState<string | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);

  const sendRequest = async () => {
    setLoading(true);
    const t0 = performance.now();
    try {
      const res = await fetch(url, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
        body: method === 'POST' ? body : undefined,
      });
      setLatency(Math.round(performance.now() - t0));
      setStatus(`${res.status} ${res.statusText}`);
      const text = await res.text();
      try {
        setResponse(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResponse(text);
      }
    } catch (e) {
      setStatus('Network / CORS Error');
      setResponse(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-4 gap-3 overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Send size={15} className="text-indigo-400" /> REST API Playground
        </div>
        <div className="flex gap-1.5 text-[11px]">
          <button onClick={() => setUrl('https://api.github.com/users/pritamk-byte')} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10">GitHub Profile</button>
          <button onClick={() => setUrl('https://itunes.apple.com/search?term=lofi&limit=3')} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10">iTunes API</button>
        </div>
      </div>

      <div className="flex gap-2">
        <select value={method} onChange={(e) => setMethod(e.target.value as 'GET' | 'POST')} className="bg-os-panel border border-os-border rounded-lg px-2.5 py-2 text-xs font-bold outline-none">
          <option value="GET">GET</option>
          <option value="POST">POST</option>
        </select>
        <input value={url} onChange={(e) => setUrl(e.target.value)} className="flex-1 bg-os-panel border border-os-border rounded-lg px-3 py-2 font-mono text-xs outline-none" />
        <button onClick={sendRequest} disabled={loading} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5">
          <Play size={12} /> {loading ? 'Sending...' : 'Send'}
        </button>
      </div>

      {method === 'POST' && (
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} className="bg-os-panel border border-os-border rounded-xl p-2.5 font-mono text-xs outline-none resize-none" />
      )}

      <div className="flex items-center justify-between text-[11px] text-os-muted">
        <span>Response {status && <strong className="text-emerald-400 ml-1">{status}</strong>}</span>
        {latency !== null && <span>{latency} ms</span>}
      </div>

      <pre className="flex-1 bg-os-panel border border-os-border rounded-xl p-3 font-mono text-xs overflow-auto mac-scrollbar text-sky-300">
        {response || 'Click Send to inspect live HTTP response...'}
      </pre>
    </div>
  );
}
