import Hero from '@/components/Hero';
import HUD from '@/components/HUD';
import CustomCursor from '@/components/CustomCursor';
import Spotlight from '@/components/Spotlight';
import Header from '@/components/Header';
import { OSProvider } from '@/context/OSContext';
import { MusicProvider } from '@/context/MusicContext';

export default function Home() {
  return (
    <OSProvider>
      <MusicProvider>
        <main className="min-h-screen bg-[#000000] overflow-hidden selection:bg-emerald-500/30 relative text-zinc-100">
          {/* 1. The Custom macOS Cursor */}
          <CustomCursor />

          {/* 2. The Interactive macOS Top Menu Bar */}
          <Header />

          {/* 3. The Desktop Wallpaper, Lock Screen, Screensaver & Desktop Icons */}
          <Hero />

          {/* 4. The Window Manager, Dock & macOS Overlays */}
          <HUD />

          {/* 5. The Cmd+K Spotlight Search */}
          <Spotlight />
        </main>
      </MusicProvider>
    </OSProvider>
  );
}
