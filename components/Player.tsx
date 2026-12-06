'use client';

import { useEffect, useRef, useState } from 'react';
import { parseStream, type Stream } from '@/lib/stream';
import { embedUrl } from '@/lib/youtube';

interface Props {
  link: string | null;
  title: string;
}

// Plays whatever link is set. Keyed on the link, so when the host swaps it every viewer's player
// switches over on the next poll.
export function Player({ link, title }: Props) {
  const stream = parseStream(link);
  if (!stream) return <Waiting />;
  switch (stream.kind) {
    case 'youtube':
      return <YouTubePlayer key={stream.id} id={stream.id} title={title} />;
    case 'youtube-channel':
      return <Frame key={stream.url} src={embedUrl({ kind: 'channel', id: stream.id })} title={title} />;
    case 'hls':
    case 'file':
      return <VideoPlayer key={stream.url} stream={stream} title={title} />;
    case 'twitch':
      return <TwitchPlayer key={stream.url} stream={stream} title={title} />;
    case 'embed':
      return <Frame key={stream.src} src={stream.src} title={title} />;
  }
}

function Waiting() {
  return (
    <div className="player-wait">
      <div className="player-wait-mark" aria-hidden="true" />
      <p className="player-wait-title">The launch will play here</p>
      <p className="player-wait-text">Stay on this page. The stream starts on its own when we go live.</p>
    </div>
  );
}

function Frame({ src, title }: { src: string; title: string }) {
  return (
    <iframe
      src={src}
      title={title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  );
}

function TwitchPlayer({ stream, title }: { stream: Extract<Stream, { kind: 'twitch' }>; title: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    // Twitch only plays inside a page whose host is named in `parent`.
    const params = new URLSearchParams({ parent: window.location.hostname, autoplay: 'true' });
    if (stream.video) params.set('video', stream.video);
    else if (stream.channel) params.set('channel', stream.channel);
    setSrc(`https://player.twitch.tv/?${params}`);
  }, [stream]);
  return src ? <Frame src={src} title={title} /> : null;
}

// ---- Direct video (.m3u8 live streams and video files) ---------------------------------------

function VideoPlayer({ stream, title }: { stream: Extract<Stream, { kind: 'hls' | 'file' }>; title: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    let destroy: (() => void) | undefined;
    let cancelled = false;

    // Browsers only start a video by themselves when it is muted, so it starts muted with an
    // obvious "Tap for sound" button.
    const start = () => {
      el.muted = true;
      el.play().catch(() => undefined);
    };

    if (stream.kind === 'file' || el.canPlayType('application/vnd.apple.mpegurl')) {
      el.src = stream.url;
      start();
    } else {
      import('hls.js').then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) {
          setFailed(true);
          return;
        }
        const hls = new Hls({ lowLatencyMode: true, backBufferLength: 30 });
        hls.loadSource(stream.url);
        hls.attachMedia(el);
        hls.on(Hls.Events.MANIFEST_PARSED, start);
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          // A live stream that has not started yet answers 404; keep retrying quietly.
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) window.setTimeout(() => hls.loadSource(stream.url), 4000);
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
          else setFailed(true);
        });
        destroy = () => hls.destroy();
      });
    }
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [stream]);

  function unmute() {
    const el = video.current;
    if (!el) return;
    el.muted = false;
    el.volume = 1;
    el.play().catch(() => undefined);
    setMuted(false);
  }

  return (
    <>
      <video
        ref={video}
        className="player-video"
        title={title}
        controls
        playsInline
        autoPlay
        muted
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
      />
      {muted && !failed && (
        <button type="button" className="unmute" onClick={unmute}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" />
          </svg>
          Tap for sound
        </button>
      )}
      {failed && (
        <div className="player-wait">
          <p className="player-wait-title">This browser cannot play the stream</p>
          <p className="player-wait-text">Try Chrome, Edge, Safari or Firefox.</p>
        </div>
      )}
    </>
  );
}

// ---- YouTube ----------------------------------------------------------------------------------

interface YTPlayer {
  destroy(): void;
  playVideo(): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(volume: number): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getVideoData?(): { isLive?: boolean };
}
interface YTNamespace {
  Player: new (el: HTMLElement, options: Record<string, unknown>) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });
  return apiPromise;
}

/** How often a player that has not started playing is rebuilt, to pick up a stream that went live. */
const RETRY_MS = 30_000;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;
/** How often a playing live stream is checked for falling behind. */
const LIVE_CHECK_MS = 4_000;
/** How many seconds behind live the player may slip before it jumps back. */
const MAX_DRIFT_S = 7;
/** After a jump, how long to wait for the player to settle before measuring again. */
const SETTLE_S = 6;

// Keeps a live stream at the live point. YouTube never jumps forward by itself: every time it
// stalls on a slow moment the viewer falls a few seconds further back, and that adds up over a
// long stream. A live stream moves one second per real second, so the playhead minus the clock
// stays constant while the player keeps up. The highest value it has reached is "live"; once it
// is more than MAX_DRIFT_S below that, the player is sent forward. It is sent well past the live
// point on purpose: YouTube stops at the newest second it has, and wherever it lands is then
// taken as the new "live" (this also copes with the broadcast itself hiccupping).
// (getDuration() cannot be used for this: on an embedded live stream it stays at the value it
// had when the player loaded.) Checked every few seconds, right after a stall or a pause ends,
// and when the tab is shown again. A viewer who pauses is left alone until they press play.
function keepLive(p: YTPlayer): { stop: () => void; onState: (state: number) => void } {
  let lead = -Infinity;
  let settleUntil = 0;
  let recalibrate = false;
  let lastState = -1;

  const check = () => {
    let state: number, current: number, live: boolean | undefined;
    try {
      state = p.getPlayerState();
      current = p.getCurrentTime();
      live = p.getVideoData?.().isLive;
    } catch {
      return; // The player is being rebuilt or destroyed.
    }
    if (live !== true || (state !== PLAYING && state !== BUFFERING)) return;

    const now = performance.now() / 1000;
    if (now < settleUntil) return;
    const offset = current - now;
    if (state === PLAYING) {
      if (recalibrate) {
        lead = offset;
        recalibrate = false;
      } else {
        lead = Math.max(lead, offset);
      }
    }
    if (!Number.isFinite(lead)) return;

    const behind = lead - offset;
    if (behind > MAX_DRIFT_S) {
      p.seekTo(current + behind + 60, true);
      p.playVideo();
      settleUntil = now + SETTLE_S;
      recalibrate = true;
    }
  };

  const onState = (state: number) => {
    // Back from a stall or a pause: catch up straight away rather than at the next tick.
    if (state === PLAYING && (lastState === BUFFERING || lastState === PAUSED)) window.setTimeout(check, 500);
    lastState = state;
  };
  const onVisible = () => {
    if (!document.hidden) check();
  };

  const timer = window.setInterval(check, LIVE_CHECK_MS);
  document.addEventListener('visibilitychange', onVisible);
  return {
    onState,
    stop: () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    },
  };
}

// YouTube's player. It starts muted (browsers only start a video by themselves when it is muted)
// with a "Tap for sound" button. A player opened before the stream goes live stays stuck on the
// thumbnail even after it starts, so until it has actually played it is rebuilt every 30 seconds.
// Once playing, keepLive holds a live stream at the live point so viewers never drift behind.
// When the owner does not allow embedding, viewers see a "Live soon" screen instead of YouTube's
// grey error, and that is retried the same way.
function YouTubePlayer({ id, title }: { id: string; title: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let played = false;
    let live: ReturnType<typeof keepLive> | undefined;
    setPlaying(false);
    loadYouTubeApi().then((YT) => {
      if (cancelled || !holder.current) return;
      const target = document.createElement('div');
      holder.current.replaceChildren(target);
      player.current = new YT.Player(target, {
        videoId: id,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, mute: 1, rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onReady: (event: { target: YTPlayer }) => {
            setBlocked(false);
            event.target.mute();
            event.target.playVideo();
            live?.stop();
            live = keepLive(event.target);
          },
          onStateChange: (event: { data: number; target: YTPlayer }) => {
            live?.onState(event.data);
            if (event.data === PLAYING) {
              played = true;
              setPlaying(true);
              setMuted(event.target.isMuted());
            }
          },
          onError: (event: { data: number }) => {
            // 100 (not found / private), 101 and 150 (and 152/153 on newer players): cannot be shown here.
            if ([100, 101, 150, 152, 153].includes(event.data)) setBlocked(true);
          },
        },
      });
    });
    const retry = window.setInterval(() => {
      if (!played && !document.hidden) setAttempt((n) => n + 1);
    }, RETRY_MS);
    return () => {
      cancelled = true;
      window.clearInterval(retry);
      live?.stop();
      player.current?.destroy();
      player.current = null;
    };
  }, [id, attempt]);

  function unmute() {
    const p = player.current;
    if (!p) return;
    p.unMute();
    p.setVolume(100);
    p.playVideo();
    setMuted(false);
  }

  return (
    <>
      {/* The holder stays mounted while "Live soon" shows, so the retry can rebuild the player into it. */}
      <div ref={holder} className="player-yt" title={title} style={blocked ? { visibility: 'hidden' } : undefined} />
      {blocked && <LiveSoon />}
      {!blocked && playing && muted && (
        <button type="button" className="unmute" onClick={unmute}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" />
          </svg>
          Tap for sound
        </button>
      )}
    </>
  );
}

// Shown in place of the player when YouTube will not play the video inside the page: a calm
// "Live soon" screen. It links nowhere, so viewers stay on this page.
function LiveSoon() {
  return (
    <div className="live-soon" role="status">
      <span className="live-soon-ring" aria-hidden="true">
        <span className="live-soon-dot" />
      </span>
      <span className="live-soon-text">Live soon</span>
    </div>
  );
}
