'use client';

import { useEffect, useRef, useState } from 'react';
import type { LiveStats } from '@/lib/stats';
import { nudgeLikes } from '@/lib/simulate';
import { ShareButton } from './ShareButton';
import { useAudience, useTween } from './useAudience';

const POLL_MS = 15_000;

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en-US');

/**
 * The live figures (watching now, likes) from YouTube every 15 seconds, or from the local-testing
 * audience. Numbers count toward each new value instead of jumping.
 */
export function useLiveFigures(videoId: string | null, initial: LiveStats | null, simulate: boolean) {
  const [stats, setStats] = useState(initial);
  const audience = useAudience(simulate);

  // A different video (the host changed the link): start again from its own figures.
  useEffect(() => setStats(initial), [videoId, initial]);

  useEffect(() => {
    if (simulate || !videoId || !initial) return;
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/stats?v=${videoId}`);
        if (!res.ok) return;
        const data = (await res.json()) as { stats: LiveStats | null };
        if (data.stats) setStats(data.stats);
      } catch {
        /* keep the last figures */
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [videoId, initial, simulate]);

  const view = audience
    ? { status: 'live' as const, watching: audience.watching, likes: audience.likes }
    : stats
      ? { status: stats.status, watching: stats.watching, likes: stats.likes }
      : null;

  // Real figures arrive every 15 s, so they count over most of that gap; simulated ones every second.
  const watching = useTween(view?.watching, simulate ? 900 : 12_000);
  const likes = useTween(view?.likes, simulate ? 900 : 12_000);
  return { watching, likes, isLive: view?.status === 'live' };
}

interface Props {
  videoId: string | null;
  likes: number | null;
  simulate: boolean;
  /** Shown at the left of the row (the LIVE / watching tag on phones and tablets). */
  lead?: React.ReactNode;
}

// Under the player: like and share.
export function LiveInfo({ videoId, likes, simulate, lead }: Props) {
  const [liked, setLiked] = useState<'up' | 'down' | null>(null);

  function toggleLike(kind: 'up' | 'down') {
    const next = liked === kind ? null : kind;
    if (liked === 'up') nudgeLikes(-1);
    if (next === 'up') nudgeLikes(1);
    setLiked(next);
  }

  return (
    <div className="details">
      <div className="owner-row">
        {lead}
        <div className="actions">
          <LikePill
            likes={likes}
            liked={liked}
            simulate={simulate}
            videoId={videoId}
            onLike={() => toggleLike('up')}
            onDislike={() => toggleLike('down')}
          />
          <ShareButton />
        </div>
      </div>
    </div>
  );
}

// A LIVE tag with the number of people watching. The number counts up one at a time, and an
// arrow flashes beside it while it rises.
export function WatchingTag({ watching, live }: { watching: number; live: boolean }) {
  const previous = useRef(watching);
  const [rising, setRising] = useState(false);

  useEffect(() => {
    if (watching > previous.current) {
      setRising(true);
      const timer = window.setTimeout(() => setRising(false), 900);
      previous.current = watching;
      return () => window.clearTimeout(timer);
    }
    previous.current = watching;
  }, [watching]);

  return (
    <span className="watching" aria-label={`${full.format(watching)} watching now`}>
      {live && (
        <span className="watching-live">
          <span className="watching-dot" aria-hidden="true" />
          Live
        </span>
      )}
      <span className="watching-count" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path fill="currentColor" d="M12 5C6.5 5 2.7 9.4 1.5 12c1.2 2.6 5 7 10.5 7s9.3-4.4 10.5-7C21.3 9.4 17.5 5 12 5zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />
        </svg>
        <span className="watching-num">{full.format(watching)}</span>
        watching
        <svg className={`watching-up${rising ? ' is-on' : ''}`} viewBox="0 0 24 24" width="12" height="12">
          <path fill="currentColor" d="M12 4 4 14h5v6h6v-6h5z" />
        </svg>
      </span>
    </span>
  );
}

interface LikeProps {
  likes: number | null;
  liked: 'up' | 'down' | null;
  simulate: boolean;
  videoId: string | null;
  onLike: () => void;
  onDislike: () => void;
}

// YouTube's joined like | dislike pill. With real data a like has to be given on YouTube itself
// (the public API cannot record one from this page), so there the pill links to the video.
function LikePill({ likes, liked, simulate, videoId, onLike, onDislike }: LikeProps) {
  const thumb = (filled: boolean, flip: boolean) => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill="currentColor" transform={flip ? 'rotate(180 12 12)' : undefined} d={filled ? 'M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z' : 'M9 21h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.58 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2zM9 9l4.34-4.34L12 10h9v2l-3 7H9V9zM1 9h4v12H1z'} />
    </svg>
  );
  const up = thumb(liked === 'up', false);
  const down = thumb(liked === 'down', true);
  const count = likes != null ? compact.format(likes) : 'Like';

  if (!simulate) {
    if (!videoId) return null;
    return (
      <a className="like-pill" href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer" aria-label="Like this video on YouTube">
        <span className="like-half">
          {up}
          {count}
        </span>
        <span className="like-half dislike">{down}</span>
      </a>
    );
  }

  return (
    <div className="like-pill" role="group" aria-label="Like or dislike">
      <button type="button" className="like-half" aria-pressed={liked === 'up'} onClick={onLike} aria-label={`Like (${likes ?? 0} likes)`}>
        {up}
        {count}
      </button>
      <button type="button" className="like-half dislike" aria-pressed={liked === 'down'} onClick={onDislike} aria-label="Dislike">
        {down}
      </button>
    </div>
  );
}
