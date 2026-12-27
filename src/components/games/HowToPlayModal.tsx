'use client';
import { useEffect } from 'react';
import { HelpCircle, X } from 'lucide-react';

export interface HowToPlaySection {
  heading: string;
  items: string[];
}

export function HowToPlayButton({
  onClick,
  label = 'How to Play',
  compact = false,
}: {
  onClick: () => void;
  label?: string;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={label}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 text-zinc-100 transition-colors shrink-0 ${
        compact ? 'w-7 h-7' : 'px-2.5 py-1 text-[11px] font-medium'
      }`}
    >
      <HelpCircle size={13} className="text-sky-400" />
      {!compact && <span>{label}</span>}
    </button>
  );
}

export default function HowToPlayModal({
  isOpen,
  onClose,
  title,
  subtitle,
  sections,
  tip,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  sections: HowToPlaySection[];
  tip?: string;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9998] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[82vh] bg-[#16181e] text-zinc-100 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-[fadeIn_0.15s_ease-out]"
      >
        <div className="px-4 py-3 border-b border-white/10 bg-[#1d2028] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <HelpCircle size={16} className="text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">{title}</h3>
              {subtitle && <p className="text-[11px] text-zinc-400 truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-300 transition-colors"
            aria-label="Close instructions"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3.5 text-xs mac-scrollbar">
          {sections.map((sec) => (
            <div key={sec.heading} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">{sec.heading}</div>
              <ul className="space-y-1.5 text-zinc-300 leading-relaxed">
                {sec.items.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-emerald-400 mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {tip && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-200 leading-relaxed">
              <strong className="text-emerald-400">Pro Tip:</strong> {tip}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-white/10 bg-[#1d2028] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
