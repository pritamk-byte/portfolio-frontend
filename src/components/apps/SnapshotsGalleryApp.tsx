'use client';
import { useState, useEffect } from 'react';
import { Images, Camera, Monitor, Download, Trash2, X, Eye } from 'lucide-react';
import {
  getMediaVaultItems,
  deleteFromMediaVault,
  clearMediaVault,
  type MediaVaultItem,
} from '@/lib/mediaVault';
import { notifyOS } from '@/lib/portfolioData';

export default function SnapshotsGalleryApp() {
  const [items, setItems] = useState<MediaVaultItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'lens' | 'screenshot'>('all');
  const [previewItem, setPreviewItem] = useState<MediaVaultItem | null>(null);

  const sync = () => setItems(getMediaVaultItems());

  useEffect(() => {
    sync();
    window.addEventListener('media-vault-updated', sync);
    return () => window.removeEventListener('media-vault-updated', sync);
  }, []);

  const visibleItems = filter === 'all' ? items : items.filter((it) => it.source === filter);

  const downloadItem = (item: MediaVaultItem) => {
    const a = document.createElement('a');
    a.href = item.dataUrl;
    a.download = `${item.source}-${item.createdAt}.${item.source === 'lens' ? 'jpg' : 'png'}`;
    a.click();
    notifyOS('Snapshots', 'Image downloaded', 'success');
  };

  const handleDelete = (id: string) => {
    const next = deleteFromMediaVault(id);
    setItems(next);
    if (previewItem?.id === id) setPreviewItem(null);
  };

  return (
    <div className="w-full h-full flex flex-col bg-os-window text-os-text select-none overflow-hidden relative">
      <div className="h-12 px-4 border-b border-os-border bg-os-panel flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Images size={16} className="text-sky-400" />
          <span>Snapshots &amp; Screenshots ({visibleItems.length})</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-os-surface border border-os-border rounded-lg p-0.5 text-[11px]">
            {([
              ['all', 'All'],
              ['lens', 'Lens Photos'],
              ['screenshot', 'Screenshots'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  filter === key ? 'bg-[#0058d0] text-white font-semibold' : 'text-os-muted hover:text-os-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearMediaVault();
                setItems([]);
                setPreviewItem(null);
                notifyOS('Snapshots', 'Gallery cleared', 'info');
              }}
              className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-[11px] font-medium"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 mac-scrollbar">
        {visibleItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-os-muted px-6">
            <Images size={44} className="opacity-25 mb-3" />
            <div className="text-sm font-semibold text-os-text mb-1">No captured images yet</div>
            <p className="text-xs max-w-sm leading-relaxed">
              Capture photos in <strong>Lens</strong> or take a desktop snapshot (<code className="px-1 py-0.5 rounded bg-os-surface">Ctrl+Shift+5</code>) to browse, download, or manage them here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                onClick={() => setPreviewItem(item)}
                className="group rounded-xl overflow-hidden bg-os-panel border border-os-border hover:border-blue-500/60 transition-all cursor-pointer flex flex-col"
              >
                <div className="relative aspect-video bg-black overflow-hidden">
                  <img src={item.dataUrl} alt={item.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setPreviewItem(item); }}
                      className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white"
                      title="Preview"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); downloadItem(item); }}
                      className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white"
                      title="Download"
                    >
                      <Download size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
                      className="p-2 rounded-full bg-red-500/60 hover:bg-red-500 text-white"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-medium">{item.title}</span>
                  <span className="shrink-0 text-os-muted">
                    {item.source === 'lens' ? <Camera size={12} /> : <Monitor size={12} />}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewItem && (
        <div
          className="absolute inset-0 z-30 bg-black/85 backdrop-blur-xl flex flex-col p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/10" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{previewItem.title}</div>
              <div className="text-[11px] text-zinc-400">{new Date(previewItem.createdAt).toLocaleString()}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadItem(previewItem)}
                className="px-3 py-1.5 rounded-lg bg-[#0058d0] hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Download size={13} /> Download
              </button>
              <button
                type="button"
                onClick={() => handleDelete(previewItem.id)}
                className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Trash2 size={13} /> Delete
              </button>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center p-4 min-h-0" onClick={(e) => e.stopPropagation()}>
            <img
              src={previewItem.dataUrl}
              alt={previewItem.title}
              className="max-w-full max-h-full rounded-xl border border-white/15 shadow-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
