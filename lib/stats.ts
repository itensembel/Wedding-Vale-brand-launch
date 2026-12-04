// Live figures for the stream, read from the YouTube Data API v3 (videos.list + channels.list,
// 1 quota unit each). Cached for 15 seconds on the server so every viewer shares one request.

export type StreamStatus = 'upcoming' | 'live' | 'ended' | 'video';

export interface LiveStats {
  title: string;
  channelId: string;
  channelTitle: string;
  channelThumb: string | null;
  subscribers: number | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  watching: number | null;
  status: StreamStatus;
  startedAt: string | null;
  scheduledAt: string | null;
  /** Present while the stream's chat is open (upcoming or live). */
  liveChatId: string | null;
}

export const API = 'https://www.googleapis.com/youtube/v3';

const toNumber = (value: unknown): number | null => {
  const n = typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
};

export function hasStatsKey(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY);
}

export async function getLiveStats(videoId: string): Promise<LiveStats | null> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;

  try {
    const videoParams = new URLSearchParams({ part: 'snippet,statistics,liveStreamingDetails', id: videoId, key });
    const videoRes = await fetch(`${API}/videos?${videoParams}`, { next: { revalidate: 15 } });
    if (!videoRes.ok) {
      console.warn(`[stats] videos.list answered ${videoRes.status}`);
      return null;
    }
    const video = (await videoRes.json()).items?.[0];
    if (!video) return null;

    const live = video.liveStreamingDetails ?? {};
    const broadcast: string = video.snippet?.liveBroadcastContent ?? 'none';
    const status: StreamStatus =
      broadcast === 'live' ? 'live' : broadcast === 'upcoming' ? 'upcoming' : live.actualStartTime ? 'ended' : 'video';

    const channelId: string = video.snippet?.channelId ?? '';
    let channelThumb: string | null = null;
    let subscribers: number | null = null;
    if (channelId) {
      const channelParams = new URLSearchParams({ part: 'snippet,statistics', id: channelId, key });
      const channelRes = await fetch(`${API}/channels?${channelParams}`, { next: { revalidate: 600 } });
      if (channelRes.ok) {
        const channel = (await channelRes.json()).items?.[0];
        channelThumb = channel?.snippet?.thumbnails?.default?.url ?? null;
        subscribers = channel?.statistics?.hiddenSubscriberCount ? null : toNumber(channel?.statistics?.subscriberCount);
      }
    }

    return {
      title: video.snippet?.title ?? '',
      channelId,
      channelTitle: video.snippet?.channelTitle ?? '',
      channelThumb,
      subscribers,
      views: toNumber(video.statistics?.viewCount),
      likes: toNumber(video.statistics?.likeCount),
      comments: toNumber(video.statistics?.commentCount),
      watching: status === 'live' ? toNumber(live.concurrentViewers) : null,
      status,
      startedAt: live.actualStartTime ?? null,
      scheduledAt: live.scheduledStartTime ?? null,
      liveChatId: live.activeLiveChatId ?? null,
    };
  } catch (error) {
    console.warn('[stats] could not reach YouTube:', error instanceof Error ? error.message : error);
    return null;
  }
}
