'use client';
import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { notifyOS } from '@/lib/portfolioData';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  cover: string;
  src: string;
  sourceType: 'local' | 'stream';
  durationLabel?: string;
}

export const LOCAL_PLAYLIST: MusicTrack[] = [
  {
    id: 'local-1',
    title: 'Deep Focus (Code Mode)',
    artist: 'Pritam_OS',
    album: 'Local Library',
    cover: 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?q=80&w=500&auto=format&fit=crop',
    src: '/audio/track1.mp3',
    sourceType: 'local',
  },
  {
    id: 'local-2',
    title: 'RCB Stadium Anthem',
    artist: 'Chinnaswamy Vibes',
    album: 'Local Library',
    cover: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?q=80&w=500&auto=format&fit=crop',
    src: '/audio/track2.mp3',
    sourceType: 'local',
  },
  {
    id: 'local-3',
    title: 'Midnight Deployment',
    artist: 'The Backends',
    album: 'Local Library',
    cover: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?q=80&w=500&auto=format&fit=crop',
    src: '/audio/track3.mp3',
    sourceType: 'local',
  },
];

interface MusicContextValue {
  localTracks: MusicTrack[];
  streamTracks: MusicTrack[];
  streamQuery: string;
  streamLoading: boolean;
  streamError: string | null;
  searchStream: (query: string) => Promise<void>;

  currentTrack: MusicTrack;
  isPlaying: boolean;
  progress: number;
  duration: number;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';

  playTrack: (track: MusicTrack) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

export function MusicProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);

  const [streamTracks, setStreamTracks] = useState<MusicTrack[]>([]);
  const [streamQuery, setStreamQuery] = useState('lofi coding beats');
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);

  const [currentTrack, setCurrentTrack] = useState<MusicTrack>(LOCAL_PLAYLIST[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>('off');

  // Keep volume synced with OS volume
  useEffect(() => {
    const syncVol = () => {
      if (audioRef.current) {
        const saved = localStorage.getItem('pritam_os_volume');
        audioRef.current.volume = saved !== null ? Math.max(0, Math.min(1, parseInt(saved) / 100)) : 0.25;
      }
    };
    syncVol();
    const handleVolEvt = (e: Event) => {
      const vol = (e as CustomEvent<number>).detail;
      if (audioRef.current && typeof vol === 'number') {
        audioRef.current.volume = Math.max(0, Math.min(1, vol / 100));
      }
    };
    window.addEventListener('volume-change', handleVolEvt);
    return () => window.removeEventListener('volume-change', handleVolEvt);
  }, []);

  const searchStream = useCallback(async (query: string) => {
    const trimmed = query.trim() || 'lofi chill';
    setStreamQuery(trimmed);
    setStreamLoading(true);
    setStreamError(null);

    try {
      let data: { tracks?: MusicTrack[]; error?: string } | null = null;
      const res = await fetch(`/api/music?q=${encodeURIComponent(trimmed)}`);
      if (res.ok) {
        data = await res.json();
      }

      if (!data?.tracks || data.tracks.length === 0) {
        // Direct client-side iTunes fallback
        const itunesRes = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(trimmed)}&media=music&entity=song&limit=15`
        );
        if (itunesRes.ok) {
          const itunesJson = await itunesRes.json();
          const mapped: MusicTrack[] = (itunesJson.results || [])
            .filter((r: any) => Boolean(r.previewUrl))
            .map((r: any) => ({
              id: `itunes-${r.trackId}`,
              title: r.trackName || 'Unknown Track',
              artist: r.artistName || 'Unknown Artist',
              album: r.collectionName || 'iTunes Preview',
              cover: (r.artworkUrl100 || '').replace('100x100bb', '400x400bb'),
              src: r.previewUrl,
              sourceType: 'stream' as const,
            }));
          setStreamTracks(mapped);
          if (mapped.length === 0) setStreamError('No playable stream tracks found for that search.');
          return;
        }
      }

      if (data?.tracks && data.tracks.length > 0) {
        setStreamTracks(data.tracks);
      } else {
        setStreamError(data?.error || 'Could not load online streams.');
      }
    } catch {
      setStreamError('Unable to reach Online Stream service. Local library remains available.');
    } finally {
      setStreamLoading(false);
    }
  }, []);

  // Preload initial curated online streams silently
  useEffect(() => {
    searchStream('lofi coding beats');
  }, [searchStream]);

  const activeQueue = currentTrack.sourceType === 'stream' && streamTracks.length > 0
    ? streamTracks
    : LOCAL_PLAYLIST;

  const playTrack = useCallback((track: MusicTrack) => {
    setCurrentTrack(track);
    setProgress(0);
    setIsPlaying(true);
    setTimeout(() => {
      audioRef.current?.play().catch(() => {});
    }, 30);
  }, []);

  const togglePlay = useCallback(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  }, [isPlaying]);

  const nextTrack = useCallback(() => {
    if (repeat === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    const queue = activeQueue.length > 0 ? activeQueue : LOCAL_PLAYLIST;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (shuffle && queue.length > 1) {
      let nextIdx = Math.floor(Math.random() * queue.length);
      if (nextIdx === idx) nextIdx = (idx + 1) % queue.length;
      playTrack(queue[nextIdx]);
      return;
    }
    const nextIdx = idx === -1 ? 0 : (idx + 1) % queue.length;
    if (idx === queue.length - 1 && repeat === 'off') {
      setIsPlaying(false);
      setProgress(0);
      return;
    }
    playTrack(queue[nextIdx]);
  }, [activeQueue, currentTrack.id, playTrack, repeat, shuffle]);

  const prevTrack = useCallback(() => {
    const queue = activeQueue.length > 0 ? activeQueue : LOCAL_PLAYLIST;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
    playTrack(queue[prevIdx]);
  }, [activeQueue, currentTrack.id, playTrack]);

  const seekTo = useCallback((seconds: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = seconds;
    setProgress(seconds);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      notifyOS('VibeTunes', next ? 'Shuffle enabled' : 'Shuffle disabled', 'info');
      return next;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => {
      const order: ('off' | 'all' | 'one')[] = ['off', 'all', 'one'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      notifyOS('VibeTunes', `Repeat: ${next.toUpperCase()}`, 'info');
      return next;
    });
  }, []);

  // Stop music on lock / shutdown
  useEffect(() => {
    const handleLock = () => {
      if (audioRef.current) audioRef.current.pause();
      setIsPlaying(false);
    };
    window.addEventListener('system-lock-triggered', handleLock);
    return () => window.removeEventListener('system-lock-triggered', handleLock);
  }, []);

  return (
    <MusicContext.Provider
      value={{
        localTracks: LOCAL_PLAYLIST,
        streamTracks,
        streamQuery,
        streamLoading,
        streamError,
        searchStream,
        currentTrack,
        isPlaying,
        progress,
        duration,
        shuffle,
        repeat,
        playTrack,
        togglePlay,
        nextTrack,
        prevTrack,
        seekTo,
        toggleShuffle,
        cycleRepeat,
      }}
    >
      <audio
        ref={audioRef}
        src={currentTrack.src}
        onTimeUpdate={() => audioRef.current && setProgress(audioRef.current.currentTime)}
        onLoadedMetadata={() => audioRef.current && setDuration(audioRef.current.duration)}
        onEnded={nextTrack}
      />
      {children}
    </MusicContext.Provider>
  );
}

export function useMusic() {
  const ctx = useContext(MusicContext);
  if (!ctx) throw new Error('useMusic must be used inside MusicProvider');
  return ctx;
}
