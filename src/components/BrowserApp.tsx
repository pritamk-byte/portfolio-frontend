'use client';
import { useState } from 'react';
import { Globe, ArrowLeft, ArrowRight, RotateCw, Home, Lock, ExternalLink } from 'lucide-react';

const GOOGLE_HOME = 'https://www.google.com/webhp?igu=1';

const BOOKMARKS = [
  { label: 'Google', url: GOOGLE_HOME },
  { label: 'ESP Core', url: 'https://esp-frontend-s719.vercel.app/' },
  { label: 'ConnectAlumni', url: 'https://alumni-network-frontend-sepia.vercel.app/' },
  { label: 'HealthCare UI', url: 'https://impritamk.github.io/HealthCare-Management-System/' },
  { label: 'Wikipedia', url: 'https://en.m.wikipedia.org/' },
];

export default function BrowserApp() {
  const [history, setHistory] = useState<string[]>([GOOGLE_HOME]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [urlInput, setUrlInput] = useState(GOOGLE_HOME);
  const [currentUrl, setCurrentUrl] = useState(GOOGLE_HOME);
  const [isLoading, setIsLoading] = useState(false);

  const navigate = (rawUrl: string) => {
    let finalUrl = rawUrl.trim();
    if (!finalUrl) return;
    if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      finalUrl = finalUrl.includes('.') ? 'https://' + finalUrl : `https://www.google.com/search?igu=1&q=${encodeURIComponent(finalUrl)}`;
    }
    if (finalUrl === 'https://google.com' || finalUrl === 'https://www.google.com') {
      finalUrl = GOOGLE_HOME;
    }

    const nextHistory = history.slice(0, historyIndex + 1);
    nextHistory.push(finalUrl);
    setHistory(nextHistory);
    setHistoryIndex(nextHistory.length - 1);
    setCurrentUrl(finalUrl);
    setUrlInput(finalUrl);
    setIsLoading(true);
  };

  const handleBack = () => {
    if (historyIndex > 0) {
      const idx = historyIndex - 1;
      setHistoryIndex(idx);
      setCurrentUrl(history[idx]);
      setUrlInput(history[idx]);
      setIsLoading(true);
    }
  };

  const handleForward = () => {
    if (historyIndex < history.length - 1) {
      const idx = historyIndex + 1;
      setHistoryIndex(idx);
      setCurrentUrl(history[idx]);
      setUrlInput(history[idx]);
      setIsLoading(true);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text font-sans">
      {/* Safari Toolbar */}
      <div className="h-12 bg-os-panel border-b border-os-border flex items-center px-2 sm:px-4 gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            onClick={handleBack}
            disabled={historyIndex === 0}
            className="p-1.5 rounded hover:bg-white/10 disabled:opacity-30 transition-colors"
            title="Back"
          >
            <ArrowLeft size={15} />
          </button>
          <button
            onClick={handleForward}
            disabled={historyIndex >= history.length - 1}
            className="p-1.5 rounded hover:bg-white/10 disabled:opacity-30 transition-colors"
            title="Forward"
          >
            <ArrowRight size={15} />
          </button>
          <button
            onClick={() => {
              setIsLoading(true);
              const temp = currentUrl;
              setCurrentUrl('');
              setTimeout(() => setCurrentUrl(temp), 40);
            }}
            className="p-1.5 rounded hover:bg-white/10 transition-colors hidden sm:block"
            title="Reload"
          >
            <RotateCw size={14} />
          </button>
          <button
            onClick={() => navigate(GOOGLE_HOME)}
            className="p-1.5 rounded hover:bg-white/10 transition-colors"
            title="Home"
          >
            <Home size={15} />
          </button>
        </div>

        {/* URL Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(urlInput);
          }}
          className="flex-1 max-w-2xl mx-auto relative min-w-0"
        >
          <div className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50">
            <Lock size={11} />
          </div>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            className="w-full bg-os-surface border border-os-border rounded-md py-1 pl-7 pr-3 text-xs text-center outline-none focus:border-blue-500 transition-all truncate"
          />
        </form>

        <a
          href={currentUrl}
          target="_blank"
          rel="noreferrer"
          className="p-1.5 rounded hover:bg-white/10 opacity-70 hover:opacity-100 transition-colors shrink-0"
          title="Open in External Browser Tab"
        >
          <ExternalLink size={14} />
        </a>
      </div>

      {/* Bookmarks Bar */}
      <div className="h-8 bg-os-panel/70 border-b border-os-border px-3 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] shrink-0">
        {BOOKMARKS.map((bm) => (
          <button
            key={bm.label}
            onClick={() => navigate(bm.url)}
            className={`px-2.5 py-0.5 rounded text-[11px] whitespace-nowrap transition-colors ${
              currentUrl === bm.url ? 'bg-[#0058d0] text-white' : 'opacity-75 hover:opacity-100 hover:bg-white/10'
            }`}
          >
            {bm.label}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="h-[2px] bg-transparent shrink-0">
          <div className="h-full bg-blue-500 animate-[loading_1s_ease-in-out_forwards]" onAnimationEnd={() => setIsLoading(false)}></div>
        </div>
      )}

      {/* Viewport */}
      <div className="flex-1 bg-white relative">
        {currentUrl ? (
          <iframe
            src={currentUrl}
            className="w-full h-full border-none"
            title="WebSphere Browser"
            onLoad={() => setIsLoading(false)}
            sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-zinc-400">
            <Globe size={48} className="opacity-20" />
          </div>
        )}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `@keyframes loading { 0% { width: 0%; } 50% { width: 70%; } 100% { width: 100%; } }` }} />
    </div>
  );
}
