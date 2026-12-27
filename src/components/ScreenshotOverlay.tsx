'use client';
import { useState, useEffect, useRef } from 'react';
import { Camera, Download, X } from 'lucide-react';
import { useOS } from '@/context/OSContext';
import { getAppById } from '@/lib/appRegistry';
import { PORTFOLIO_PROFILE, notifyOS } from '@/lib/portfolioData';
import { saveToMediaVault } from '@/lib/mediaVault';

export default function ScreenshotOverlay({ isUnlocked }: { isUnlocked: boolean }) {
  const { activeApp, openApps, screenshotTriggerSeq, triggerScreenshot } = useOS();
  const [shotPreviewUrl, setShotPreviewUrl] = useState<string | null>(null);
  const [shotFlash, setShotFlash] = useState(false);

  const lastHandledSeqRef = useRef(0);
  const activeAppRef = useRef(activeApp);
  const openAppsRef = useRef(openApps);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    activeAppRef.current = activeApp;
    openAppsRef.current = openApps;
  }, [activeApp, openApps]);

  useEffect(() => {
    if (!isUnlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === '5' || e.key === '%' || e.code === 'Digit5')) {
        e.preventDefault();
        triggerScreenshot();
      }
    };
    const onTrigger = () => triggerScreenshot();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('trigger-screenshot', onTrigger);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('trigger-screenshot', onTrigger);
    };
  }, [isUnlocked, triggerScreenshot]);

  useEffect(() => {
    if (!isUnlocked) {
      lastHandledSeqRef.current = screenshotTriggerSeq;
      setShotFlash(false);
      setShotPreviewUrl(null);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
      return;
    }

    if (screenshotTriggerSeq === 0 || screenshotTriggerSeq === lastHandledSeqRef.current) return;
    lastHandledSeqRef.current = screenshotTriggerSeq;

    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current);

    setShotFlash(true);
    flashTimerRef.current = setTimeout(() => setShotFlash(false), 160);

    const currActive = activeAppRef.current;
    const currOpen = openAppsRef.current;

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, '#0b1020');
      grad.addColorStop(0.5, '#111827');
      grad.addColorStop(1, '#090d16');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      ctx.fillStyle = 'rgba(17,17,19,0.92)';
      ctx.fillRect(0, 0, 1280, 36);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 16px sans-serif';
      const activeLabel = currActive ? getAppById(currActive)?.label || 'Pritam_OS' : 'Pritam_OS';
      ctx.fillText(`⌘  ${activeLabel}`, 20, 24);
      ctx.fillStyle = '#e4e4f7';
      ctx.fillText(new Date().toLocaleTimeString(), 1140, 24);

      ctx.fillStyle = '#161618';
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(140, 100, 1000, 520, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff5f57'; ctx.beginPath(); ctx.arc(174, 130, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#febc2e'; ctx.beginPath(); ctx.arc(198, 130, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#28c840'; ctx.beginPath(); ctx.arc(222, 130, 7, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#f4f4f5';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(`Pritam_OS Screen Snapshot — ${activeLabel}`, 180, 195);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '18px sans-serif';
      ctx.fillText(
        `Open Windows (${currOpen.length}): ${currOpen.map((id) => getAppById(id)?.label || id).join(', ') || 'Desktop'}`,
        180,
        240
      );
      ctx.fillText(`Engineer: ${PORTFOLIO_PROFILE.name} — ${PORTFOLIO_PROFILE.role}`, 180, 280);
      ctx.fillText(`Captured: ${new Date().toLocaleString()}`, 180, 320);

      const dataUrl = canvas.toDataURL('image/png');
      saveToMediaVault('screenshot', dataUrl);
      setShotPreviewUrl(dataUrl);
      previewTimerRef.current = setTimeout(() => setShotPreviewUrl(null), 6500);
    }
  }, [screenshotTriggerSeq, isUnlocked]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    };
  }, []);

  const dismissPreview = () => {
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    setShotPreviewUrl(null);
  };

  if (!isUnlocked) return null;

  return (
    <>
      {shotFlash && <div className="fixed inset-0 z-[99998] bg-white/75 pointer-events-none" />}

      {shotPreviewUrl && (
        <div className="fixed bottom-24 right-5 z-[9995] w-64 bg-os-window/95 backdrop-blur-2xl rounded-2xl p-3 shadow-2xl border border-os-border animate-[fadeIn_0.2s_ease-out]">
          <div className="flex items-center justify-between text-[11px] font-semibold text-os-text mb-2">
            <span className="flex items-center gap-1.5"><Camera size={12} className="text-sky-400" /> Screenshot Saved</span>
            <button onClick={dismissPreview} className="text-os-muted hover:text-os-text"><X size={13} /></button>
          </div>
          <img src={shotPreviewUrl} alt="Screenshot preview" className="w-full rounded-lg border border-os-border mb-2" />
          <div className="flex gap-2">
            <a
              href={shotPreviewUrl}
              download={`pritam-os-${Date.now()}.png`}
              onClick={() => notifyOS('Screenshot', 'PNG downloaded', 'success')}
              className="flex-1 py-1.5 rounded-lg bg-[#0058d0] hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
            >
              <Download size={12} /> Save
            </a>
            <button
              onClick={() => {
                dismissPreview();
                window.dispatchEvent(new CustomEvent('launch-app', { detail: 'gallery' }));
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-os-text text-[11px]"
            >
              Gallery
            </button>
          </div>
        </div>
      )}
    </>
  );
}
