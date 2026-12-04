// Turns whatever link the host pastes into something the player can show.
// YouTube links use YouTube's player; an .m3u8 link (Cloudflare Stream, Mux, api.video, a
// restream service…) plays directly in the page; anything else with its own embed page is framed.

import { parseYouTube } from './youtube';

export type Stream =
  | { kind: 'youtube'; id: string; url: string }
  | { kind: 'youtube-channel'; id: string; url: string }
  | { kind: 'hls'; url: string }
  | { kind: 'file'; url: string }
  | { kind: 'twitch'; channel: string | null; video: string | null; url: string }
  | { kind: 'embed'; src: string; url: string; label: string };

export function parseStream(input: string | null | undefined): Stream | null {
  const raw = (input ?? '').trim();
  if (!raw || raw.length > 1000) return null;

  const yt = parseYouTube(raw);
  if (yt) return yt.kind === 'video' ? { kind: 'youtube', id: yt.id, url: raw } : { kind: 'youtube-channel', id: yt.id, url: raw };

  let url: URL;
  try {
    url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const href = url.toString();
  const host = url.hostname.replace(/^www\.|^m\./, '');
  const path = url.pathname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);

  if (path.endsWith('.m3u8') || url.searchParams.get('format') === 'm3u8') return { kind: 'hls', url: href };
  if (/\.(mp4|webm|mov|m4v|ogv)$/.test(path)) return { kind: 'file', url: href };

  if (host === 'vimeo.com' && parts[0] === 'event' && parts[1]) {
    return { kind: 'embed', src: `https://vimeo.com/event/${parts[1]}/embed?autoplay=1`, url: href, label: 'Vimeo' };
  }
  if (host === 'vimeo.com' && /^\d+$/.test(parts[0] ?? '')) {
    return { kind: 'embed', src: `https://player.vimeo.com/video/${parts[0]}?autoplay=1`, url: href, label: 'Vimeo' };
  }
  if (host === 'twitch.tv' || host === 'player.twitch.tv') {
    if (host === 'player.twitch.tv') {
      return { kind: 'twitch', channel: url.searchParams.get('channel'), video: url.searchParams.get('video'), url: href };
    }
    if (parts[0] === 'videos' && parts[1]) return { kind: 'twitch', channel: null, video: parts[1], url: href };
    if (parts[0]) return { kind: 'twitch', channel: parts[0], video: null, url: href };
  }
  if (host === 'kick.com' && parts[0]) {
    return { kind: 'embed', src: `https://player.kick.com/${parts[0]}`, url: href, label: 'Kick' };
  }
  if ((host.endsWith('facebook.com') && !path.startsWith('/plugins/')) || host === 'fb.watch') {
    const params = new URLSearchParams({ href, show_text: 'false', autoplay: 'true' });
    return { kind: 'embed', src: `https://www.facebook.com/plugins/video.php?${params}`, url: href, label: 'Facebook' };
  }

  // Already an embed page (Cloudflare Stream /iframe, Restream player, StreamYard On-Air, Vimeo
  // player, Facebook plugin…): frame it as it is.
  return { kind: 'embed', src: href, url: href, label: host };
}

/** The YouTube video whose chat and figures the page shows, if there is one. */
export function youtubeVideoId(...links: (string | null | undefined)[]): string | null {
  for (const link of links) {
    const yt = parseYouTube(link);
    if (yt?.kind === 'video') return yt.id;
  }
  return null;
}
