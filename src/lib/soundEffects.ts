'use client';
import { useState, useEffect, useCallback } from 'react';

export type SfxKind =
  | 'click'
  | 'hover'
  | 'move'
  | 'drop'
  | 'lineClear'
  | 'shoot'
  | 'hit'
  | 'boost'
  | 'tick'
  | 'error'
  | 'win'
  | 'lose';

const MUTE_KEY = 'pritam_os_sfx_muted';

let sfxAudioCtx: AudioContext | null = null;
let lastSfxStamp: Record<string, number> = {};

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sfxAudioCtx || sfxAudioCtx.state === 'closed') {
      sfxAudioCtx = new AudioCtx();
    }
    if (sfxAudioCtx.state === 'suspended') {
      sfxAudioCtx.resume().catch(() => {});
    }
    return sfxAudioCtx;
  } catch {
    return null;
  }
}

export function isSfxMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
    window.dispatchEvent(new CustomEvent('sfx-mute-change', { detail: muted }));
  } catch {
    /* ignore */
  }
}

export function toggleSfxMuted(): boolean {
  const next = !isSfxMuted();
  setSfxMuted(next);
  return next;
}

export function useSfxMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(isSfxMuted());
    const onCustom = (e: Event) => {
      const val = (e as CustomEvent<boolean>).detail;
      if (typeof val === 'boolean') setMuted(val);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === MUTE_KEY) setMuted(e.newValue === 'true');
    };
    window.addEventListener('sfx-mute-change', onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('sfx-mute-change', onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const toggle = useCallback(() => {
    const next = toggleSfxMuted();
    setMuted(next);
    if (!next) playSfx('click');
  }, []);

  return [muted, toggle];
}

function getGainScale(): number {
  if (typeof window === 'undefined') return 0.25;
  try {
    const savedVol = localStorage.getItem('pritam_os_volume');
    const pct = savedVol !== null ? parseInt(savedVol, 10) : 25;
    if (Number.isNaN(pct)) return 0.25;
    return Math.max(0.05, Math.min(1, pct / 100));
  } catch {
    return 0.25;
  }
}

function tone(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    duration: number;
    type?: OscillatorType;
    gain: number;
    delay?: number;
  }
) {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, start);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), start + opts.duration);
  }
  gainNode.gain.setValueAtTime(0.0001, start);
  gainNode.gain.linearRampToValueAtTime(Math.max(0.001, opts.gain), start + 0.008);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);
  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + opts.duration + 0.02);
}

export function playSfx(kind: SfxKind) {
  if (typeof window === 'undefined' || isSfxMuted()) return;

  // Throttle identical high-frequency SFX (hover, shoot, tick, hit)
  const now = performance.now();
  const minGap = kind === 'tick' || kind === 'hover' ? 35 : kind === 'shoot' || kind === 'hit' ? 55 : 20;
  if (now - (lastSfxStamp[kind] || 0) < minGap) return;
  lastSfxStamp[kind] = now;

  const ctx = getAudioCtx();
  if (!ctx) return;
  const vol = getGainScale();

  try {
    switch (kind) {
      case 'click':
        tone(ctx, { freq: 520, endFreq: 280, duration: 0.045, type: 'triangle', gain: 0.09 * vol });
        break;
      case 'hover':
        tone(ctx, { freq: 760, endFreq: 680, duration: 0.025, type: 'sine', gain: 0.03 * vol });
        break;
      case 'move':
        tone(ctx, { freq: 380, endFreq: 490, duration: 0.055, type: 'triangle', gain: 0.1 * vol });
        break;
      case 'drop':
        tone(ctx, { freq: 190, endFreq: 90, duration: 0.075, type: 'sine', gain: 0.14 * vol });
        break;
      case 'lineClear':
        tone(ctx, { freq: 523.25, duration: 0.09, type: 'triangle', gain: 0.12 * vol, delay: 0 });
        tone(ctx, { freq: 659.25, duration: 0.09, type: 'triangle', gain: 0.12 * vol, delay: 0.05 });
        tone(ctx, { freq: 783.99, duration: 0.14, type: 'triangle', gain: 0.13 * vol, delay: 0.1 });
        break;
      case 'shoot':
        tone(ctx, { freq: 880, endFreq: 260, duration: 0.065, type: 'sawtooth', gain: 0.07 * vol });
        break;
      case 'hit':
        tone(ctx, { freq: 165, endFreq: 55, duration: 0.09, type: 'square', gain: 0.1 * vol });
        break;
      case 'boost':
        tone(ctx, { freq: 240, endFreq: 720, duration: 0.16, type: 'sawtooth', gain: 0.08 * vol });
        break;
      case 'tick':
        tone(ctx, { freq: 920, endFreq: 860, duration: 0.022, type: 'sine', gain: 0.05 * vol });
        break;
      case 'error':
        tone(ctx, { freq: 210, endFreq: 140, duration: 0.09, type: 'sawtooth', gain: 0.09 * vol, delay: 0 });
        tone(ctx, { freq: 165, endFreq: 115, duration: 0.1, type: 'sawtooth', gain: 0.08 * vol, delay: 0.07 });
        break;
      case 'win':
        tone(ctx, { freq: 523.25, duration: 0.1, type: 'triangle', gain: 0.14 * vol, delay: 0 });
        tone(ctx, { freq: 659.25, duration: 0.1, type: 'triangle', gain: 0.14 * vol, delay: 0.08 });
        tone(ctx, { freq: 783.99, duration: 0.1, type: 'triangle', gain: 0.14 * vol, delay: 0.16 });
        tone(ctx, { freq: 1046.5, duration: 0.22, type: 'triangle', gain: 0.16 * vol, delay: 0.24 });
        break;
      case 'lose':
        tone(ctx, { freq: 330, endFreq: 240, duration: 0.15, type: 'triangle', gain: 0.12 * vol, delay: 0 });
        tone(ctx, { freq: 230, endFreq: 150, duration: 0.22, type: 'triangle', gain: 0.12 * vol, delay: 0.13 });
        break;
    }
  } catch {
    /* ignore audio errors */
  }
}
