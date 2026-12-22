'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Pipette, ArrowLeftRight, ShieldCheck, QrCode, HardDrive,
  Copy, Check, RefreshCw, Download, Trash2
} from 'lucide-react';
import { notifyOS } from '@/lib/portfolioData';

// 1. COLOR & CONTRAST STUDIO
function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (isNaN(num)) return { r: 0, g: 0, b: 0 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function luminance(r: number, g: number, b: number) {
  const a = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

export function ColorStudioApp() {
  const [fg, setFg] = useState('#34d399');
  const [bg, setBg] = useState('#0f172a');
  const [copied, setCopied] = useState('');

  const fgRgb = hexToRgb(fg);
  const bgRgb = hexToRgb(bg);
  const l1 = luminance(fgRgb.r, fgRgb.g, fgRgb.b);
  const l2 = luminance(bgRgb.r, bgRgb.g, bgRgb.b);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

  const copyVal = (val: string) => {
    navigator.clipboard.writeText(val);
    setCopied(val);
    setTimeout(() => setCopied(''), 1200);
  };

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-5 gap-4 overflow-y-auto mac-scrollbar">
      <div className="flex items-center gap-2 text-xs font-bold">
        <Pipette size={16} className="text-fuchsia-400" /> Color &amp; WCAG Contrast Studio
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase text-os-muted">Foreground</div>
            <div className="font-mono text-sm font-bold">{fg.toUpperCase()}</div>
            <div className="text-[11px] text-os-muted">rgb({fgRgb.r}, {fgRgb.g}, {fgRgb.b})</div>
          </div>
          <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="w-10 h-10 rounded cursor-pointer bg-transparent" />
        </div>
        <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase text-os-muted">Background</div>
            <div className="font-mono text-sm font-bold">{bg.toUpperCase()}</div>
            <div className="text-[11px] text-os-muted">rgb({bgRgb.r}, {bgRgb.g}, {bgRgb.b})</div>
          </div>
          <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="w-10 h-10 rounded cursor-pointer bg-transparent" />
        </div>
      </div>

      <div className="rounded-2xl p-6 border border-os-border text-center transition-colors" style={{ backgroundColor: bg, color: fg }}>
        <div className="text-xl font-bold mb-1">Pritam_OS Glassmorphism Preview</div>
        <div className="text-xs opacity-90">Contrast Ratio: {ratio.toFixed(2)}:1 — {ratio >= 7 ? 'WCAG AAA Pass' : ratio >= 4.5 ? 'WCAG AA Pass' : 'Low Contrast'}</div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[fg, bg, `rgb(${fgRgb.r}, ${fgRgb.g}, ${fgRgb.b})`].map((val) => (
          <button key={val} onClick={() => copyVal(val)} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-mono flex items-center gap-1.5">
            {copied === val ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />} {val}
          </button>
        ))}
      </div>
    </div>
  );
}

// 2. UNIT & NUMBER BASE CONVERTER
export function ConverterApp() {
  const [tab, setTab] = useState<'units' | 'base'>('units');
  const [value, setValue] = useState('10');
  const [unitType, setUnitType] = useState<'km-mi' | 'c-f' | 'kg-lb' | 'gb-mb'>('km-mi');
  const [decInput, setDecInput] = useState('255');

  const num = parseFloat(value) || 0;
  const converted =
    unitType === 'km-mi' ? `${(num * 0.621371).toFixed(3)} mi` :
    unitType === 'c-f' ? `${((num * 9) / 5 + 32).toFixed(2)} °F` :
    unitType === 'kg-lb' ? `${(num * 2.20462).toFixed(3)} lb` :
    `${(num * 1024).toFixed(0)} MB`;

  const dec = Math.max(0, parseInt(decInput) || 0);

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-5 gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold">
          <ArrowLeftRight size={16} className="text-emerald-400" /> Unit &amp; Base Converter
        </div>
        <div className="flex bg-os-surface/70 border border-os-border rounded-lg p-0.5 text-xs">
          <button onClick={() => setTab('units')} className={`px-3 py-1 rounded-md ${tab === 'units' ? 'bg-emerald-600 text-white font-semibold' : 'text-os-muted'}`}>Units</button>
          <button onClick={() => setTab('base')} className={`px-3 py-1 rounded-md ${tab === 'base' ? 'bg-emerald-600 text-white font-semibold' : 'text-os-muted'}`}>BIN / HEX</button>
        </div>
      </div>

      {tab === 'units' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([['km-mi', 'km → mi'], ['c-f', '°C → °F'], ['kg-lb', 'kg → lb'], ['gb-mb', 'GB → MB']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setUnitType(id)} className={`py-2 rounded-xl border text-xs font-semibold ${unitType === id ? 'bg-emerald-600 text-white border-emerald-400' : 'bg-os-surface/50 border-os-border text-os-muted'}`}>
                {label}
              </button>
            ))}
          </div>
          <input type="number" value={value} onChange={(e) => setValue(e.target.value)} className="w-full bg-os-panel border border-os-border rounded-xl px-4 py-3 text-lg font-mono outline-none" />
          <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-2xl font-mono font-bold text-emerald-400 text-center">
            {converted}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <label className="text-xs text-os-muted block">Decimal Input</label>
          <input type="number" value={decInput} onChange={(e) => setDecInput(e.target.value)} className="w-full bg-os-panel border border-os-border rounded-xl px-4 py-2.5 font-mono text-base outline-none" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs">
            <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border"><div className="text-os-muted text-[10px]">HEX</div><div className="text-sm font-bold mt-1">0x{dec.toString(16).toUpperCase()}</div></div>
            <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border"><div className="text-os-muted text-[10px]">OCTAL</div><div className="text-sm font-bold mt-1">0o{dec.toString(8)}</div></div>
            <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border"><div className="text-os-muted text-[10px]">BINARY</div><div className="text-sm font-bold mt-1 break-all">{dec.toString(2)}</div></div>
          </div>
        </div>
      )}
    </div>
  );
}

// 3. PASSWORD, UUID & SHA-256 HASH GENERATOR
export function SecurityToolsApp() {
  const [length, setLength] = useState(18);
  const [password, setPassword] = useState('');
  const [uuid, setUuid] = useState('');
  const [hashInput, setHashInput] = useState('Pritam_OS');
  const [sha256, setSha256] = useState('');

  const genPass = (len = length) => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-+=';
    const arr = new Uint32Array(len);
    crypto.getRandomValues(arr);
    setPassword(Array.from(arr, (x) => chars[x % chars.length]).join(''));
  };

  const genUuid = () => setUuid(crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

  useEffect(() => {
    genPass(18);
    genUuid();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const compute = async () => {
      try {
        const enc = new TextEncoder().encode(hashInput);
        const buf = await crypto.subtle.digest('SHA-256', enc);
        setSha256(Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join(''));
      } catch {
        setSha256('WebCrypto unavailable');
      }
    };
    compute();
  }, [hashInput]);

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-5 gap-4 overflow-y-auto mac-scrollbar">
      <div className="flex items-center gap-2 text-xs font-bold">
        <ShieldCheck size={16} className="text-green-400" /> Vault, UUID &amp; SHA-256 Tools
      </div>

      <div className="p-4 rounded-xl bg-os-surface/50 border border-os-border space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold">Strong Password ({length} chars)</span>
          <input type="range" min={8} max={36} value={length} onChange={(e) => { const v = parseInt(e.target.value); setLength(v); genPass(v); }} />
        </div>
        <div className="flex gap-2">
          <input readOnly value={password} className="flex-1 bg-os-panel border border-os-border rounded-lg px-3 py-2 font-mono text-xs" />
          <button onClick={() => genPass()} className="px-3 py-2 rounded-lg bg-green-600 text-white text-xs font-semibold"><RefreshCw size={13} /></button>
          <button onClick={() => { navigator.clipboard.writeText(password); notifyOS('Vault', 'Password copied', 'success'); }} className="px-3 py-2 rounded-lg bg-white/10 text-xs"><Copy size={13} /></button>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-os-surface/50 border border-os-border space-y-2">
        <div className="text-xs font-semibold">UUID v4 Generator</div>
        <div className="flex gap-2">
          <input readOnly value={uuid} className="flex-1 bg-os-panel border border-os-border rounded-lg px-3 py-2 font-mono text-xs" />
          <button onClick={genUuid} className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">New UUID</button>
          <button onClick={() => navigator.clipboard.writeText(uuid)} className="px-3 py-2 rounded-lg bg-white/10 text-xs"><Copy size={13} /></button>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-os-surface/50 border border-os-border space-y-2">
        <div className="text-xs font-semibold">SHA-256 Digest</div>
        <input value={hashInput} onChange={(e) => setHashInput(e.target.value)} className="w-full bg-os-panel border border-os-border rounded-lg px-3 py-2 text-xs outline-none" />
        <div className="bg-os-panel border border-os-border rounded-lg p-2.5 font-mono text-[11px] break-all text-emerald-400">{sha256}</div>
      </div>
    </div>
  );
}

// 4. QR & VISUAL MATRIX STUDIO
export function QrStudioApp() {
  const [text, setText] = useState('https://github.com/pritamk-byte');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 21;
    const scale = 10;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size * scale, size * scale);
    ctx.fillStyle = '#09090b';

    const drawFinder = (ox: number, oy: number) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const border = x === 0 || x === 6 || y === 0 || y === 6;
          const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          if (border || inner) ctx.fillRect((ox + x) * scale, (oy + y) * scale, scale, scale);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inFinder = (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
        if (inFinder) continue;
        const bit = ((hash ^ (x * 31 + y * 17)) >>> ((x + y) % 16)) & 1;
        if (bit) ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }, [text]);

  const download = () => {
    const url = canvasRef.current?.toDataURL('image/png');
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pritam-os-badge.png';
    a.click();
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-os-window text-os-text p-5 gap-4">
      <div className="flex items-center gap-2 text-xs font-bold self-start">
        <QrCode size={16} className="text-zinc-200" /> QR &amp; Share Badge Studio
      </div>
      <input value={text} onChange={(e) => setText(e.target.value)} className="w-full max-w-md bg-os-panel border border-os-border rounded-xl px-3 py-2 text-xs outline-none" placeholder="Enter URL or text..." />
      <div className="p-4 bg-white rounded-2xl shadow-xl">
        <canvas ref={canvasRef} width={210} height={210} className="block" />
      </div>
      <button onClick={download} className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5">
        <Download size={13} /> Download PNG Badge
      </button>
    </div>
  );
}

// 5. DISK UTILITY (LOCALSTORAGE INSPECTOR)
export function DiskUtilityApp() {
  const [entries, setEntries] = useState<{ key: string; bytes: number }[]>([]);

  const scan = () => {
    const list: { key: string; bytes: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) || '';
      list.push({ key: k, bytes: (k.length + v.length) * 2 });
    }
    list.sort((a, b) => b.bytes - a.bytes);
    setEntries(list);
  };

  useEffect(() => { scan(); }, []);

  const totalBytes = entries.reduce((acc, e) => acc + e.bytes, 0);

  const exportBackup = () => {
    const dump: Record<string, string | null> = {};
    entries.forEach((e) => { dump[e.key] = localStorage.getItem(e.key); });
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pritam-os-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    notifyOS('Disk Utility', 'Exported OS workspace backup', 'success');
  };

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text p-5 gap-4 overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold">
          <HardDrive size={16} className="text-cyan-400" /> Pritam_OS Disk Utility
        </div>
        <div className="flex gap-2">
          <button onClick={scan} className="px-3 py-1 rounded-lg bg-white/10 text-xs flex items-center gap-1"><RefreshCw size={12} /> Refresh</button>
          <button onClick={exportBackup} className="px-3 py-1 rounded-lg bg-cyan-600 text-white text-xs font-semibold flex items-center gap-1"><Download size={12} /> Backup JSON</button>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-os-surface/50 border border-os-border text-xs flex justify-between">
        <span>Total Local Storage Used</span>
        <span className="font-mono font-bold text-cyan-400">{(totalBytes / 1024).toFixed(2)} KB ({entries.length} keys)</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1.5 mac-scrollbar">
        {entries.map((e) => (
          <div key={e.key} className="flex items-center justify-between px-3 py-2 rounded-lg bg-os-panel border border-os-border text-xs font-mono">
            <span className="truncate mr-3">{e.key}</span>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-os-muted">{(e.bytes / 1024).toFixed(2)} KB</span>
              <button
                onClick={() => { localStorage.removeItem(e.key); scan(); }}
                className="text-os-muted hover:text-rose-400"
                title="Delete key"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
