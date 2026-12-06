'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveStats } from '@/lib/stats';
import type { PublicState } from '@/lib/store';
import { youtubeVideoId } from '@/lib/stream';
import { Celebration } from './Celebration';
import { HostPanel } from './HostPanel';
import { LiveChat } from './LiveChat';
import { LiveInfo, useLiveFigures, WatchingTag } from './LiveInfo';
import { MarkTaleBadge, MARKTALE_URL } from './MarkTaleBadge';
import { Player } from './Player';

const POLL_MS = 3000;
/** Someone who opens the page this soon after the launch still gets the celebration. */
const REPLAY_WINDOW_MS = 2 * 60_000;
const HOST_KEY_STORAGE = 'weddingvale-host-key';
const SEEN_STORAGE = 'weddingvale-launch-seen';

interface Props {
  initial: PublicState;
  /** A link from `/?v=`, shown on this screen only. */
  override: string | null;
  initialStats: LiveStats | null;
  title: string;
  /** The WeddingVale website the header button opens. */
  siteUrl: string;
  simulate: boolean;
}

export function LaunchApp({ initial, override, initialStats, title, siteUrl, simulate }: Props) {
  const [state, setState] = useState(initial);
  const [celebrating, setCelebrating] = useState(false);
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [shared, setShared] = useState(true);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const gemClicks = useRef<number[]>([]);

  const link = override ?? state.stream;
  const videoId = youtubeVideoId(state.chat, link);
  const initialVideoId = youtubeVideoId(initial.chat, override ?? initial.stream);
  const [panel, setPanel] = useState<'chat' | 'about'>('chat');
  const figures = useLiveFigures(videoId, videoId === initialVideoId ? initialStats : null, simulate);
  const tag = figures.watching != null ? <WatchingTag watching={figures.watching} live={figures.isLive} /> : null;

  // Everyone polls the shared state, so a new link or the launch reaches every open page.
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch('/api/state');
        if (res.ok && alive) setState((await res.json()) as PublicState);
      } catch {
        /* keep the last state */
      }
    };
    const timer = window.setInterval(poll, POLL_MS);
    const onVisible = () => !document.hidden && poll();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Play the celebration once per launch, and only while it is recent.
  useEffect(() => {
    if (!state.launchId || state.launchedAt == null) return;
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(SEEN_STORAGE);
    } catch {
      /* storage blocked */
    }
    if (seen === state.launchId) return;
    try {
      localStorage.setItem(SEEN_STORAGE, state.launchId);
    } catch {
      /* storage blocked */
    }
    if (state.now - state.launchedAt < REPLAY_WINDOW_MS) setCelebrating(true);
  }, [state.launchId, state.launchedAt, state.now]);

  const verifyHost = useCallback(async (key: string, open: boolean) => {
    try {
      const res = await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-host-key': key },
        body: JSON.stringify({ action: 'check' }),
      });
      if (!res.ok) {
        localStorage.removeItem(HOST_KEY_STORAGE);
        if (open) window.alert(res.status === 503 ? 'HOST_KEY is not set in the project settings yet.' : 'That host key is not right.');
        return;
      }
      const data = (await res.json()) as { shared: boolean; previewKey?: string | null };
      localStorage.setItem(HOST_KEY_STORAGE, key);
      setHostKey(key);
      setShared(data.shared);
      setPreviewKey(data.previewKey ?? null);
      if (open) setPanelOpen(true);
    } catch {
      /* offline: try again next visit */
    }
  }, []);

  // Host mode: open the site once with ?host=<HOST_KEY>; this browser remembers it.
  useEffect(() => {
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get('host');
    if (fromUrl) {
      url.searchParams.delete('host');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      verifyHost(fromUrl, true);
      return;
    }
    const stored = localStorage.getItem(HOST_KEY_STORAGE);
    if (stored) verifyHost(stored, false);
  }, [verifyHost]);

  // The hidden trigger: the small gold diamond in the footer. For the host it opens the controls.
  // Anyone else clicking it sees nothing, unless they click it five times quickly, which asks for
  // the host key (so the host can sign in from a browser that has not been set up).
  function onGem() {
    if (hostKey) {
      setPanelOpen((open) => !open);
      return;
    }
    const now = Date.now();
    gemClicks.current = [...gemClicks.current.filter((t) => now - t < 3000), now];
    if (gemClicks.current.length >= 5) {
      gemClicks.current = [];
      const key = window.prompt('Host key');
      if (key) verifyHost(key.trim(), true);
    }
  }

  const endCelebration = useCallback(() => setCelebrating(false), []);
  const launched = state.launchedAt != null;
  const launchDate = state.launchedAt ? new Date(state.launchedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

  return (
    <div className="app">
      <Backdrop />

      <header className="top">
        <a href="/" className="top-brand" aria-label="WeddingVale brand launch">
          <span className="badge" aria-hidden="true">
            <span className="badge-icon" />
          </span>
          <span className="top-word" aria-hidden="true">
            Wedding<em>Vale</em>
          </span>
        </a>
        <span className={`status${launched ? ' is-launched' : ''}`}>
          <span className="status-dot" aria-hidden="true" />
          {launched ? 'Launched' : 'Grand launch · Live'}
        </span>
        <a className="site-link" href={siteUrl} target="_blank" rel="noopener">
          <span className="site-link-text">
            Go to <strong>{siteHost(siteUrl)}</strong>
          </span>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path fill="currentColor" d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
          </svg>
        </a>
      </header>

      <main className={`watch show-${panel}`}>
        <section className="hero">
          <p className="hero-eyebrow">{launched ? `Officially launched · ${launchDate}` : 'The grand launch'}</p>
          <h1 className="hero-title">{title}</h1>
          <p className="hero-tag">Your Dream Wedding, Beautifully Planned.</p>
          <p className="hero-unit">A unit of Ensembel Events</p>
        </section>

        <div className="stage">
          <div className="stage-frame">
            <div className="player">
              <Player link={link} title={title} />
            </div>
          </div>
        </div>

        <aside className="side" id="panel-chat">
          {tag && <div className="side-tag">{tag}</div>}
          <div className={`chat${tag ? ' has-tag' : ''}`} aria-label="Live chat">
            <LiveChat simulate={simulate} hostKey={hostKey} mode={state.chatMode ?? 'open'} modeAt={state.chatModeAt ?? null} />
          </div>
          <MarkTaleBadge />
        </aside>

        <div className="info">
          <LiveInfo videoId={videoId} likes={figures.likes} simulate={simulate} lead={tag && <div className="info-tag">{tag}</div>} />
        </div>

        {/* Phones and tablets: choose the chat or About instead of scrolling past one to reach the other */}
        <div className="panel-tabs" role="tablist" aria-label="Show">
          <button type="button" role="tab" aria-selected={panel === 'chat'} aria-controls="panel-chat" className={panel === 'chat' ? 'is-active' : ''} onClick={() => setPanel('chat')}>
            <span className="live-dot" aria-hidden="true" />
            Live chat
          </button>
          <button type="button" role="tab" aria-selected={panel === 'about'} aria-controls="panel-about" className={panel === 'about' ? 'is-active' : ''} onClick={() => setPanel('about')}>
            About WeddingVale
          </button>
        </div>

        <About />
      </main>

      <footer className="foot">
        <div className="foot-inner">
          <span className="foot-brand">
            <span className="foot-icon" aria-hidden="true" />© {new Date().getFullYear()} WeddingVale
          </span>
          {/* The hidden launch trigger. It looks like a separator. */}
          <button type="button" className="foot-gem" onClick={onGem} aria-hidden="true" tabIndex={-1} />
          <a className="foot-credit" href={MARKTALE_URL} target="_blank" rel="noopener">
            Brand created by <strong>MarkTale World</strong>
          </a>
        </div>
      </footer>

      {hostKey && panelOpen && (
        <HostPanel
          hostKey={hostKey}
          state={state}
          shared={shared}
          simulate={simulate}
          previewKey={previewKey}
          onState={setState}
          onLaunched={(next) => {
            setState(next);
            try {
              localStorage.setItem(SEEN_STORAGE, next.launchId ?? '');
            } catch {
              /* storage blocked */
            }
            setPanelOpen(false);
            setCelebrating(true);
          }}
          onRehearse={() => {
            setPanelOpen(false);
            setCelebrating(true);
          }}
          onClose={() => setPanelOpen(false)}
          onSignOut={() => {
            localStorage.removeItem(HOST_KEY_STORAGE);
            setHostKey(null);
            setPanelOpen(false);
          }}
        />
      )}

      {celebrating && <Celebration launchedAt={state.launchedAt} onDone={endCelebration} />}
    </div>
  );
}

function siteHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'weddingvale.in';
  }
}

// What WeddingVale is, under the player. Every claim here matches the WeddingVale website.
function About() {
  return (
    <section className="about" id="panel-about" aria-labelledby="about-title">
      <h2 id="about-title" className="about-title">
        About WeddingVale
      </h2>
      <div className="about-body">
        <p>
          WeddingVale plans complete Indian weddings, from the roka to the reception. One caring team handles the venue, décor and fresh
          florals, invitations, food and live counters, photography and films, the sangeet, bridal makeup and the baraat, so every ritual
          runs on time and your family can simply enjoy the week.
        </p>
        <p>
          Every wedding starts with one honest budget, shared before any work begins, with no hidden cost later. Whether it is an intimate
          celebration at home or a destination wedding at a palace, a beach or in the hills, WeddingVale books and manages every vendor and
          looks after your guests from the airport to the last farewell.
        </p>
      </div>
    </section>
  );
}

// The page's ground: deep wine light, slow drifting gold and rose glows, rose petals falling
// across the page, and a garland of roses along the bottom.
function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="glow glow-a" />
      <div className="glow glow-b" />
      <div className="glow glow-c" />
      <Petals />
      <Garland />
    </div>
  );
}

const PETAL_COLORS: [string, string][] = [
  ['#f6c9d2', '#c96b82'],
  ['#fbe3e6', '#e39aab'],
  ['#e8869c', '#9c2f4b'],
  ['#f7d9a8', '#c9a04f'],
  ['#fff1ee', '#f2b8c4'],
];

// A fixed pattern (not random), so the server and browser draw the same petals.
const PETALS = Array.from({ length: 22 }, (_, i) => {
  const n = (i * 37) % 23;
  return {
    x: ((i + 0.5) / 22) * 100 + ((n % 5) - 2) * 1.2,
    size: 10 + (n % 7) * 2,
    duration: 14 + (n % 9) * 1.6,
    delay: -((i * 2.3) % 20),
    drift: ((n % 7) - 3) * 4,
    spin: 180 + (n % 5) * 90,
    turn: 2.4 + (n % 4) * 0.7,
    opacity: 0.35 + (n % 5) * 0.1,
    colors: PETAL_COLORS[i % PETAL_COLORS.length],
  };
});

function Petals() {
  return (
    <div className="petals">
      {PETALS.map((p, i) => (
        <span
          key={i}
          className="petal"
          style={
            {
              '--x': `${p.x}%`,
              '--s': `${p.size}px`,
              '--d': `${p.duration}s`,
              '--delay': `${p.delay}s`,
              '--drift': `${p.drift}vw`,
              '--spin': `${p.spin}deg`,
              '--t': `${p.turn}s`,
              '--o': p.opacity,
              '--c1': p.colors[0],
              '--c2': p.colors[1],
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

// Roses as [x, size, colour] on a 1440-wide strip, with leaves between them.
const BLOOMS: [number, number, number][] = [
  [30, 46, 0], [110, 34, 1], [190, 52, 2], [270, 30, 3], [345, 44, 0], [430, 36, 1], [505, 50, 2], [590, 32, 4],
  [665, 46, 0], [745, 38, 3], [820, 54, 2], [905, 32, 1], [980, 46, 0], [1060, 36, 4], [1135, 50, 2], [1215, 32, 1],
  [1290, 46, 3], [1370, 40, 0], [1430, 30, 2],
];
const BLOOM_COLORS = [
  ['#f2b8c4', '#c96b82'],
  ['#fbe3e6', '#e39aab'],
  ['#e8869c', '#8e2a44'],
  ['#fff1ee', '#f0c7cf'],
  ['#f7d9a8', '#c9a04f'],
];

function Garland() {
  return (
    <svg className="garland" viewBox="0 0 1440 200" preserveAspectRatio="xMidYMax slice">
      <defs>
        {BLOOM_COLORS.map(([a, b], i) => (
          <radialGradient key={i} id={`bloom${i}`} cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </radialGradient>
        ))}
      </defs>
      {BLOOMS.map(([x, r, c], i) => (
        <g key={`leaf${i}`} fill="#5f7d4f" opacity="0.8">
          <ellipse cx={x - r * 0.9} cy={200 - r * 0.55} rx={r * 0.55} ry={r * 0.2} transform={`rotate(-25 ${x - r * 0.9} ${200 - r * 0.55})`} />
          <ellipse cx={x + r * 0.9} cy={200 - r * 0.45} rx={r * 0.5} ry={r * 0.18} transform={`rotate(25 ${x + r * 0.9} ${200 - r * 0.45})`} />
        </g>
      ))}
      {BLOOMS.map(([x, r, c], i) => {
        const cy = 200 - r * 0.62;
        return (
          <g key={x} className="bloom" style={{ animationDelay: `${-(i % 6)}s` }}>
            {/* Outer petals, then a smaller inner ring, then the tight centre: reads as a rose */}
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse key={deg} cx={x} cy={cy - r * 0.3} rx={r * 0.34} ry={r * 0.42} fill={`url(#bloom${c})`} transform={`rotate(${deg + i * 11} ${x} ${cy})`} />
            ))}
            {[36, 156, 276].map((deg) => (
              <ellipse key={deg} cx={x} cy={cy - r * 0.16} rx={r * 0.22} ry={r * 0.26} fill={`url(#bloom${c})`} stroke="rgba(62, 21, 32, 0.25)" strokeWidth="1" transform={`rotate(${deg + i * 11} ${x} ${cy})`} />
            ))}
            <circle cx={x} cy={cy} r={r * 0.13} fill="rgba(62, 21, 32, 0.35)" />
          </g>
        );
      })}
    </svg>
  );
}
