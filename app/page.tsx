import { getLiveStats } from '@/lib/stats';
import { readState, toPublic } from '@/lib/store';
import { youtubeVideoId } from '@/lib/stream';
import { LaunchApp } from '@/components/LaunchApp';

// Read the shared state on every request, so a new link or the launch shows on a fresh load too.
export const dynamic = 'force-dynamic';

export default async function LaunchPage({ searchParams }: { searchParams: { v?: string; preview?: string } }) {
  const state = toPublic(await readState());
  // `/?v=<any link>` tries a link on your own screen without changing it for anyone else.
  const override = searchParams.v?.trim() || null;

  const title = process.env.LAUNCH_TITLE || 'WeddingVale brand launch';
  const siteUrl = process.env.SITE_URL || 'https://weddingvale.in';
  const videoId = youtubeVideoId(state.chat, override ?? state.stream);
  const stats = videoId ? await getLiveStats(videoId) : null;

  // Testing only: a generated audience in the chat and comments. On under `npm run dev`; on a
  // deployed site only for the private preview link /?preview=<PREVIEW_KEY>.
  // Set SIMULATE_AUDIENCE=0 to switch it off everywhere.
  const previewKey = process.env.PREVIEW_KEY;
  const isPreview = Boolean(previewKey) && searchParams.preview === previewKey;
  const simulate = process.env.SIMULATE_AUDIENCE !== '0' && (process.env.NODE_ENV === 'development' || isPreview);

  return <LaunchApp initial={state} override={override} initialStats={stats} title={title} siteUrl={siteUrl} simulate={simulate} />;
}
