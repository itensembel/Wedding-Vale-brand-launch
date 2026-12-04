import { NextRequest, NextResponse } from 'next/server';
import { getLiveStats } from '@/lib/stats';
import { readState } from '@/lib/store';
import { youtubeVideoId } from '@/lib/stream';
import { isServedVideo } from '@/lib/youtube';

export const dynamic = 'force-dynamic';

// The page polls this every 15 seconds. Only the configured video (or the one the host set) is
// served in production, so the API key cannot be spent on other videos; Vercel's edge cache shares
// one answer between viewers.
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('v') ?? '';
  let allowed = isServedVideo(id);
  if (!allowed) {
    const state = await readState();
    allowed = id !== '' && (youtubeVideoId(state.chat) === id || youtubeVideoId(state.stream) === id);
  }
  if (!allowed) return NextResponse.json({ stats: null }, { status: 404 });

  const stats = await getLiveStats(id);
  return NextResponse.json({ stats }, { headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30' } });
}
