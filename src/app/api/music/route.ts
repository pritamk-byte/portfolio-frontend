import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q')?.trim() || 'lofi coding beats';

  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=15`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) {
      return NextResponse.json({ tracks: [], error: `Upstream HTTP ${res.status}` }, { status: 502 });
    }
    const data = await res.json();
    const tracks = (data.results || [])
      .filter((r: any) => Boolean(r.previewUrl))
      .map((r: any) => ({
        id: `itunes-${r.trackId}`,
        title: r.trackName || 'Unknown Track',
        artist: r.artistName || 'Unknown Artist',
        album: r.collectionName || 'Online Stream',
        cover: (r.artworkUrl100 || '').replace('100x100bb', '400x400bb'),
        src: r.previewUrl,
        sourceType: 'stream',
      }));

    return NextResponse.json({ tracks });
  } catch (err) {
    return NextResponse.json(
      { tracks: [], error: err instanceof Error ? err.message : 'Stream fetch failed' },
      { status: 502 }
    );
  }
}
