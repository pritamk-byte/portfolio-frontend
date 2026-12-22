'use client';
import { useState, useRef } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Music2,
  Radio, HardDrive, Search, Loader2, Disc3
} from 'lucide-react';
import { useMusic } from '@/context/MusicContext';

const formatTime = (seconds: number) => {
  if (!seconds || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

const QUICK_GENRES = ['lofi coding', 'synthwave', 'ar rahman', 'daft punk', 'chillhop'];

export default function VibePlayer() {
  const {
    localTracks,
    streamTracks,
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
  } = useMusic();

  const progressBarRef = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<'local' | 'stream'>(
    currentTrack.sourceType === 'stream' ? 'stream' : 'local'
  );
  const [searchInput, setSearchInput] = useState('');

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !duration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const percentage = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seekTo(percentage * duration);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setSection('stream');
    searchStream(searchInput.trim());
  };

  const list = section === 'local' ? localTracks : streamTracks;

  return (
    <div className="w-full h-full flex flex-col md:flex-row bg-[#121212] text-white font-sans select-none overflow-hidden">
      {/* Sidebar */}
      <div className="w-full md:w-72 bg-[#0a0a0a] border-b md:border-b-0 md:border-r border-white/10 flex flex-col shrink-0 max-h-64 md:max-h-none">
        <div className="p-4 pb-3 border-b border-white/5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Music2 size={20} className="text-rose-500" />
              VibeTunes
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-300">
              {currentTrack.sourceType === 'stream' ? 'Online Stream' : 'Local MP3'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-white/5 p-1 rounded-xl">
            <button
              onClick={() => setSection('local')}
              className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                section === 'local' ? 'bg-rose-600 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <HardDrive size={12} /> Local ({localTracks.length})
            </button>
            <button
              onClick={() => setSection('stream')}
              className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                section === 'stream' ? 'bg-rose-600 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Radio size={12} /> Stream
            </button>
          </div>

          {section === 'stream' && (
            <div className="space-y-2">
              <form onSubmit={handleSearchSubmit} className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search iTunes Stream..."
                  className="w-full bg-white/10 border border-white/10 rounded-lg py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-rose-500"
                />
              </form>
              <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {QUICK_GENRES.map((g) => (
                  <button
                    key={g}
                    onClick={() => searchStream(g)}
                    className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/15 text-[10px] text-zinc-300 shrink-0"
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Track List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 mac-scrollbar">
          {section === 'stream' && streamLoading ? (
            <div className="py-10 flex flex-col items-center justify-center text-xs text-zinc-400 gap-2">
              <Loader2 size={18} className="animate-spin text-rose-500" />
              Fetching playable previews...
            </div>
          ) : section === 'stream' && streamError && list.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400 px-3">{streamError}</div>
          ) : (
            list.map((track) => {
              const active = currentTrack.id === track.id;
              return (
                <div
                  key={track.id}
                  onClick={() => playTrack(track)}
                  className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition-colors ${
                    active ? 'bg-white/10 border border-rose-500/30' : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <img src={track.cover} alt={track.title} className="w-10 h-10 rounded-lg shadow object-cover shrink-0 bg-zinc-800" />
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className={`text-xs truncate font-semibold ${active ? 'text-rose-400' : 'text-zinc-200'}`}>
                      {track.title}
                    </span>
                    <span className="text-[11px] text-zinc-500 truncate">{track.artist}</span>
                  </div>
                  {active && isPlaying && <Disc3 size={14} className="text-rose-400 animate-spin shrink-0" />}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main Stage */}
      <div className="flex-1 flex flex-col relative bg-gradient-to-b from-[#291d22] via-[#18181b] to-[#111113] overflow-hidden">
        <div className="flex-1 flex flex-col items-center justify-center p-6 min-h-0">
          <div className="relative group w-full max-w-[180px] sm:max-w-[230px] aspect-square mb-5 shrink-0">
            <div
              className={`absolute inset-0 bg-rose-500/25 blur-3xl rounded-full transition-opacity duration-700 ${
                isPlaying ? 'opacity-100' : 'opacity-30'
              }`}
            />
            <img
              src={currentTrack.cover}
              alt="Album Cover"
              className={`relative z-10 w-full h-full object-cover bg-black rounded-2xl shadow-2xl border border-white/15 transition-transform duration-500 ${
                isPlaying ? 'scale-100' : 'scale-95'
              }`}
            />
          </div>

          <div className="text-center px-4 w-full max-w-md shrink-0">
            <h1 className="text-lg sm:text-2xl font-bold mb-1 truncate">{currentTrack.title}</h1>
            <p className="text-zinc-400 text-xs sm:text-sm truncate">
              {currentTrack.artist} {currentTrack.album ? `• ${currentTrack.album}` : ''}
            </p>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="p-5 bg-black/45 backdrop-blur-xl border-t border-white/10 shrink-0">
          <div className="mb-4">
            <div
              ref={progressBarRef}
              onClick={handleSeek}
              className="h-2 bg-white/10 rounded-full overflow-hidden cursor-pointer group relative"
            >
              <div
                className="h-full bg-rose-500 transition-all duration-100 ease-linear group-hover:bg-rose-400"
                style={{ width: `${duration > 0 ? (progress / duration) * 100 : 0}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-medium text-zinc-500 mt-1.5">
              <span>{formatTime(progress)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="flex justify-center items-center gap-6 sm:gap-8">
            <button
              onClick={toggleShuffle}
              className={`transition-colors ${shuffle ? 'text-rose-400' : 'text-zinc-500 hover:text-white'}`}
              title="Toggle Shuffle"
            >
              <Shuffle size={18} />
            </button>
            <button onClick={prevTrack} className="text-zinc-300 hover:text-white transition-colors active:scale-95">
              <SkipBack size={25} fill="currentColor" />
            </button>
            <button
              onClick={togglePlay}
              className="w-13 h-13 flex items-center justify-center bg-white text-black rounded-full hover:scale-105 active:scale-95 transition-all shadow-lg shrink-0"
            >
              {isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="ml-0.5" />}
            </button>
            <button onClick={nextTrack} className="text-zinc-300 hover:text-white transition-colors active:scale-95">
              <SkipForward size={25} fill="currentColor" />
            </button>
            <button
              onClick={cycleRepeat}
              className={`relative transition-colors ${repeat !== 'off' ? 'text-rose-400' : 'text-zinc-500 hover:text-white'}`}
              title={`Repeat: ${repeat}`}
            >
              <Repeat size={18} />
              {repeat === 'one' && <span className="absolute -top-1.5 -right-2 text-[9px] font-bold">1</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
