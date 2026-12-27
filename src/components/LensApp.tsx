'use client';
import { useState, useEffect, useRef } from 'react';
import { Camera, Image as ImageIcon, XCircle, X, Download, Trash2, FolderOpen } from 'lucide-react';
import { notifyOS } from '@/lib/portfolioData';
import { saveToMediaVault, getMediaVaultItems, deleteFromMediaVault, type MediaVaultItem } from '@/lib/mediaVault';

export default function LensApp() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("Camera access denied or unavailable.");
  const [snapshots, setSnapshots] = useState<MediaVaultItem[]>([]);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const syncSnapshots = () => {
    setSnapshots(getMediaVaultItems().filter((i) => i.source === 'lens'));
  };

  useEffect(() => {
    syncSnapshots();
    window.addEventListener('media-vault-updated', syncSnapshots);
    return () => window.removeEventListener('media-vault-updated', syncSnapshots);
  }, []);

  useEffect(() => {
    let isActive = true;
    let currentStream: MediaStream | null = null;

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (isActive) {
          setErrorMessage("Camera API is blocked. HTTPS is required.");
          setHasPermission(false);
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (!isActive) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        currentStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setHasPermission(true);
      } catch (err: any) {
        if (!isActive) return;
        if (err.name === 'NotAllowedError') setErrorMessage("Permission denied. Please allow camera access in browser settings.");
        else if (err.name === 'NotFoundError') setErrorMessage("No camera device found on this system.");
        else if (err.name === 'NotReadableError') setErrorMessage("Camera is already in use by another application.");
        setHasPermission(false);
      }
    };

    startCamera();

    return () => {
      isActive = false;
      if (currentStream) {
        currentStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!galleryOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setGalleryOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [galleryOpen]);

  const takeSnapshot = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        saveToMediaVault('lens', dataUrl);
        syncSnapshots();
        notifyOS('Lens', 'Snapshot saved to gallery', 'success');
      }
    }
  };

  const downloadSnap = (dataUrl: string, idx: number) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `lens-snap-${idx + 1}.jpg`;
    a.click();
  };

  return (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden relative select-none">
      <canvas ref={canvasRef} className="hidden" />

      {/* Camera Viewfinder */}
      <div className="flex-1 relative flex items-center justify-center bg-[#111] overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover transform -scale-x-100 transition-opacity duration-300 ${hasPermission ? 'opacity-100' : 'opacity-0 absolute'}`}
        />

        {hasPermission === null && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#111] z-10">
            <div className="animate-pulse text-zinc-500 font-mono text-[11px] sm:text-sm">Requesting Camera Access...</div>
          </div>
        )}

        {hasPermission === false && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111] z-10 text-zinc-500 text-center px-6">
            <XCircle size={40} className="mb-4 text-red-500/50 sm:w-12 sm:h-12" />
            <p className="text-xs sm:text-sm font-medium">{errorMessage}</p>
          </div>
        )}
      </div>

      {/* Controls Area */}
      <div className="h-20 sm:h-24 bg-zinc-900/90 backdrop-blur-xl border-t border-white/10 flex items-center justify-between px-4 sm:px-8 shrink-0 relative z-20">
        <button
          onClick={() => snapshots.length > 0 && setGalleryOpen(true)}
          disabled={snapshots.length === 0}
          className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg sm:rounded-xl border border-white/20 bg-zinc-800 overflow-hidden flex items-center justify-center relative group shrink-0 disabled:opacity-50"
          title={snapshots.length > 0 ? 'View Snapshot Gallery' : 'No snapshots yet'}
        >
          {snapshots.length > 0 ? (
            <>
              <img src={snapshots[0].dataUrl} alt="Recent snap" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <span className="text-[10px] font-bold">{snapshots.length}</span>
              </div>
            </>
          ) : (
            <ImageIcon size={20} className="text-zinc-600 sm:w-6 sm:h-6" />
          )}
        </button>

        <button
          onClick={takeSnapshot}
          disabled={!hasPermission}
          className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-full border-[3px] sm:border-4 border-white/80 p-1 hover:scale-105 active:scale-95 transition-transform disabled:opacity-50 disabled:hover:scale-100"
        >
          <div className="w-full h-full bg-white rounded-full"></div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('launch-app', { detail: 'gallery' }))}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium flex items-center gap-1.5"
            title="Open Snapshots Folder"
          >
            <FolderOpen size={14} className="text-sky-400" />
            <span className="hidden sm:inline">Gallery</span>
          </button>
        </div>
      </div>

      {/* Snapshot Gallery Modal */}
      {galleryOpen && (
        <div className="absolute inset-0 z-30 bg-black/90 backdrop-blur-xl flex flex-col p-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
            <span className="text-sm font-semibold">Captured Snapshots ({snapshots.length})</span>
            <button onClick={() => setGalleryOpen(false)} className="p-1.5 rounded-full bg-white/10 hover:bg-white/20">
              <X size={16} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-3 mac-scrollbar">
            {snapshots.map((snap, idx) => (
              <div key={snap.id} className="relative group rounded-xl overflow-hidden border border-white/10 bg-zinc-900 aspect-video">
                <img src={snap.dataUrl} alt={snap.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-3 transition-opacity">
                  <button onClick={() => downloadSnap(snap.dataUrl, idx)} className="p-2 rounded-full bg-white/20 hover:bg-white/30">
                    <Download size={15} />
                  </button>
                  <button
                    onClick={() => {
                      deleteFromMediaVault(snap.id);
                      const next = snapshots.filter((s) => s.id !== snap.id);
                      setSnapshots(next);
                      if (next.length === 0) setGalleryOpen(false);
                    }}
                    className="p-2 rounded-full bg-red-500/40 hover:bg-red-500/70"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
