// Turns whatever YouTube link is pasted into the settings into an embeddable player address.

export type YouTubeSource = { kind: 'video'; id: string } | { kind: 'channel'; id: string };

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;

export function parseYouTube(input: string | null | undefined): YouTubeSource | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  if (VIDEO_ID.test(raw)) return { kind: 'video', id: raw };
  if (CHANNEL_ID.test(raw)) return { kind: 'channel', id: raw };

  let url: URL;
  try {
    url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' && parts[0] && VIDEO_ID.test(parts[0])) return { kind: 'video', id: parts[0] };
  if (!host.endsWith('youtube.com') && !host.endsWith('youtube-nocookie.com')) return null;

  const v = url.searchParams.get('v');
  if (v && VIDEO_ID.test(v)) return { kind: 'video', id: v };

  // /live/ID, /embed/ID, /shorts/ID, /v/ID
  if (['live', 'embed', 'shorts', 'v'].includes(parts[0] ?? '') && parts[1] && VIDEO_ID.test(parts[1])) {
    return { kind: 'video', id: parts[1] };
  }
  // /embed/live_stream?channel=UC…
  const channelParam = url.searchParams.get('channel');
  if (channelParam && CHANNEL_ID.test(channelParam)) return { kind: 'channel', id: channelParam };
  // /channel/UC…(/live)
  if (parts[0] === 'channel' && parts[1] && CHANNEL_ID.test(parts[1])) return { kind: 'channel', id: parts[1] };

  return null;
}

export function embedUrl(source: YouTubeSource): string {
  const params = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1' });
  if (source.kind === 'channel') {
    params.set('channel', source.id);
    return `https://www.youtube.com/embed/live_stream?${params.toString()}`;
  }
  return `https://www.youtube-nocookie.com/embed/${source.id}?${params.toString()}`;
}

export function watchUrl(source: YouTubeSource): string {
  return source.kind === 'channel' ? `https://www.youtube.com/channel/${source.id}/live` : `https://www.youtube.com/watch?v=${source.id}`;
}

// Only the configured video is served by the API routes in production, so the API key cannot be
// spent on other videos. Any video id is allowed in development so `?v=` can be tried locally.
export function isServedVideo(id: string): boolean {
  for (const link of [process.env.STREAM_URL, process.env.YOUTUBE_URL]) {
    const configured = parseYouTube(link);
    if (configured?.kind === 'video' && configured.id === id) return true;
  }
  return process.env.NODE_ENV === 'development' && VIDEO_ID.test(id);
}
