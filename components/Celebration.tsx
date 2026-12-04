'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Confetti } from '@/lib/confetti';

const LENGTH_MS = 16_000;

// WeddingVale colours: gold, rose, blush, cream and wine.
const BALLOON_COLORS = [
  ['#f3d790', '#c8973f'],
  ['#f2a7b8', '#c96b82'],
  ['#fbf1d9', '#d8c49a'],
  ['#e2b866', '#9c6f22'],
  ['#8e3a52', '#3e1520'],
  ['#ffffff', '#f6e1de'],
];

interface Balloon {
  x: number;
  size: number;
  delay: number;
  duration: number;
  sway: number;
  colors: string[];
}

function makeBalloons(count: number): Balloon[] {
  return Array.from({ length: count }, (_, i) => ({
    // Spread evenly across the width with a little jitter, so they never bunch in one place.
    x: ((i + 0.5) / count) * 100 + (Math.random() - 0.5) * (70 / count),
    size: 54 + Math.random() * 42,
    delay: 1.6 + Math.random() * 3.6,
    duration: 8 + Math.random() * 4,
    sway: 2 + Math.random() * 1.6,
    colors: BALLOON_COLORS[i % BALLOON_COLORS.length],
  }));
}

/**
 * The launch moment: a ribbon is cut, the WV monogram rises into view, the name lands, poppers
 * fire rose petals and confetti from both corners, fireworks go up and balloons float off the top.
 */
export function Celebration({ launchedAt, onDone }: { launchedAt: number | null; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [canClose, setCanClose] = useState(false);
  const balloons = useMemo(() => makeBalloons(typeof window !== 'undefined' && window.innerWidth < 700 ? 10 : 18), []);
  const date = new Date(launchedAt ?? Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    let engine: Confetti | null = null;

    if (!reduce && canvas.current) {
      engine = new Confetti(canvas.current);
      engine.start();
      const e = engine;
      at(1250, () => {
        e.popper('left');
        e.popper('right');
      });
      at(1500, () => e.rainFor(9));
      [1700, 2300, 2900, 3600, 4400, 5200, 6100, 7000, 8100, 9300, 10600].forEach((ms, i) =>
        at(ms, () => {
          e.firework();
          if (i % 3 === 1) e.firework();
        }),
      );
      at(4300, () => {
        e.popper('left', 110);
        e.popper('right', 110);
      });
      at(8200, () => {
        e.popper('left', 90);
        e.popper('right', 90);
      });
    }

    at(3000, () => setCanClose(true));
    at(reduce ? 7000 : LENGTH_MS - 900, () => setLeaving(true));
    at(reduce ? 7800 : LENGTH_MS, onDone);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDone();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      engine?.stop();
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone]);

  return (
    <div className={`cele${leaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="false" aria-label="WeddingVale is officially launched">
      <div className="cele-veil" />
      <div className="cele-rays" aria-hidden="true" />

      {/* Ribbon: two halves and a bow, cut at about one second */}
      <div className="cele-ribbon" aria-hidden="true">
        <p className="cele-ribbon-caption">WeddingVale · Grand launch</p>
        <div className="ribbon-half ribbon-left" />
        <div className="ribbon-half ribbon-right" />
        <svg className="ribbon-bow" viewBox="0 0 160 120">
          <defs>
            <linearGradient id="bowFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e5455f" />
              <stop offset="0.55" stopColor="#b3162f" />
              <stop offset="1" stopColor="#7d0c1f" />
            </linearGradient>
          </defs>
          <path d="M80 56 C55 20, 14 18, 16 48 C18 74, 56 70, 80 60Z" fill="url(#bowFill)" stroke="#e9c77f" strokeWidth="2" />
          <path d="M80 56 C105 20, 146 18, 144 48 C142 74, 104 70, 80 60Z" fill="url(#bowFill)" stroke="#e9c77f" strokeWidth="2" />
          <path d="M74 62 L52 112 L64 106 L70 116 L82 64Z" fill="url(#bowFill)" stroke="#e9c77f" strokeWidth="2" />
          <path d="M86 62 L108 112 L96 106 L90 116 L78 64Z" fill="url(#bowFill)" stroke="#e9c77f" strokeWidth="2" />
          <rect x="70" y="46" width="20" height="22" rx="6" fill="#d9ad57" stroke="#f6e3b0" strokeWidth="2" />
        </svg>
        <span className="ribbon-snip" />
      </div>

      <div className="cele-balloons" aria-hidden="true">
        {balloons.map((b, i) => (
          <div
            key={i}
            className="balloon"
            style={
              {
                '--x': `${b.x}%`,
                '--size': `${b.size}px`,
                '--delay': `${b.delay}s`,
                '--dur': `${b.duration}s`,
                '--sway': `${b.sway}s`,
                '--c1': b.colors[0],
                '--c2': b.colors[1],
              } as React.CSSProperties
            }
          >
            <div className="balloon-sway">
              <div className="balloon-body" />
              <svg className="balloon-string" viewBox="0 0 20 120" preserveAspectRatio="none">
                <path d="M10 0 C2 20, 18 40, 10 60 S2 100, 10 120" fill="none" stroke="rgba(246,231,193,0.55)" strokeWidth="1.2" />
              </svg>
            </div>
          </div>
        ))}
      </div>

      <div className="cele-stage">
        <div className="cele-icon" aria-hidden="true" />
        <p className="cele-word" role="img" aria-label="WeddingVale">
          Wedding<em>Vale</em>
        </p>
        <p className="cele-tag">Your Dream Wedding, Beautifully Planned.</p>
        <span className="cele-rule" aria-hidden="true" />
        <p className="cele-title">Officially launched</p>
        <p className="cele-date">{date}</p>
      </div>

      <div className="popper popper-left" aria-hidden="true" />
      <div className="popper popper-right" aria-hidden="true" />

      <canvas ref={canvas} className="cele-canvas" aria-hidden="true" />

      {canClose && (
        <button type="button" className="cele-close" onClick={onDone} aria-label="Close celebration">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z" />
          </svg>
        </button>
      )}
    </div>
  );
}
