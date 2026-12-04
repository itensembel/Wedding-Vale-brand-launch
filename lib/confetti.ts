// A small canvas particle engine for the launch celebration: popper confetti, falling confetti
// and fireworks, with rose petals mixed into the confetti. Units are pixels and seconds, so it runs the same on 60 Hz and 120 Hz screens.

const CONFETTI_COLORS = ['#e9c77f', '#d4a64f', '#f6e7c1', '#ffffff', '#c96b82', '#f2a7b8', '#b8862f'];
const PETAL_COLORS = ['#c96b82', '#e39aab', '#f2b8c4', '#9c2f4b', '#f6e1de'];
const SPARK_COLORS = [
  ['#fff4d6', '#f3d08a', '#d9a644'],
  ['#ffffff', '#fbe3e6', '#e39aab'],
  ['#fff8e8', '#ffd98a', '#ff9f5a'],
];

type Shape = 'rect' | 'strip' | 'circle' | 'petal';

interface Confetto {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  tilt: number;
  vt: number;
  wobble: number;
  size: number;
  color: string;
  back: string;
  shape: Shape;
  life: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  palette: string[];
}

/** The colour 28% darker, for the back face of a turning piece. */
function darker(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * 0.72);
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export class Confetti {
  private ctx: CanvasRenderingContext2D;
  private confetti: Confetto[] = [];
  private sparks: Spark[] = [];
  private rockets: Rocket[] = [];
  private raf = 0;
  private last = 0;
  private rain = 0;
  private w = 0;
  private h = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
  }

  resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  start() {
    window.addEventListener('resize', this.resize);
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.step(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
  }

  /** A party popper firing from a corner: a fast cone of confetti. */
  popper(side: 'left' | 'right', count = 150) {
    const x = side === 'left' ? this.w * 0.02 : this.w * 0.98;
    const y = this.h * 0.98;
    const base = side === 'left' ? -Math.PI / 3.1 : -Math.PI + Math.PI / 3.1;
    const power = Math.max(this.h, 700);
    for (let i = 0; i < count; i++) {
      const angle = base + rand(-0.32, 0.32);
      const speed = rand(0.75, 1.55) * power;
      this.addConfetto(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed);
    }
  }

  /** Confetti drifting down from the top edge for `seconds`. */
  rainFor(seconds: number) {
    this.rain = Math.max(this.rain, seconds);
  }

  firework(x = rand(0.18, 0.82) * this.w, targetY = rand(0.14, 0.42) * this.h) {
    this.rockets.push({ x, y: this.h + 10, vx: rand(-40, 40), vy: -Math.sqrt(2 * 520 * (this.h - targetY)) * 1.02, targetY, palette: pick(SPARK_COLORS) });
  }

  private addConfetto(x: number, y: number, vx: number, vy: number) {
    if (this.confetti.length > 1100) return;
    const shape: Shape = Math.random() < 0.3 ? 'petal' : pick<Shape>(['rect', 'rect', 'strip', 'circle']);
    const color = shape === 'petal' ? pick(PETAL_COLORS) : pick(CONFETTI_COLORS);
    this.confetti.push({
      x,
      y,
      vx,
      vy,
      rot: rand(0, Math.PI * 2),
      vr: rand(-8, 8),
      tilt: rand(0, Math.PI * 2),
      vt: rand(4, 11),
      wobble: rand(0, Math.PI * 2),
      size: shape === 'petal' ? rand(10, 15) : rand(6, 10),
      color,
      back: darker(color),
      shape,
      life: 0,
    });
  }

  private burst(r: Rocket) {
    const n = Math.round(rand(110, 150));
    const speed = rand(300, 440) * Math.min(1.2, Math.max(0.7, this.w / 1400));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
      const s = speed * rand(0.55, 1);
      const max = rand(1.3, 2.2);
      this.sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, color: pick(r.palette), size: rand(1.8, 3) });
    }
  }

  private step(dt: number) {
    if (this.rain > 0) {
      this.rain -= dt;
      const count = Math.random() < this.w / 900 ? 2 : 1;
      for (let i = 0; i < count; i++) this.addConfetto(rand(0, this.w), -20, rand(-30, 30), rand(40, 120));
    }

    for (const c of this.confetti) {
      c.life += dt;
      c.vx *= 1 - Math.min(1, 1.9 * dt);
      c.vy += 900 * dt;
      c.vy *= 1 - Math.min(1, 1.9 * dt);
      if (c.vy > 190) c.vy = 190;
      c.wobble += dt * 3;
      c.x += (c.vx + Math.sin(c.wobble) * 28) * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.tilt += c.vt * dt;
    }
    this.confetti = this.confetti.filter((c) => c.y < this.h + 40 && c.life < 14);

    for (const r of this.rockets) {
      r.vy += 520 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (this.sparks.length < 2000) {
        this.sparks.push({ x: r.x, y: r.y, vx: rand(-20, 20), vy: rand(10, 60), life: 0.45, max: 0.45, color: r.palette[0], size: 1.3 });
      }
    }
    const exploded = this.rockets.filter((r) => r.vy >= -40 || r.y <= r.targetY);
    exploded.forEach((r) => this.burst(r));
    this.rockets = this.rockets.filter((r) => !exploded.includes(r));

    for (const s of this.sparks) {
      s.life -= dt;
      s.vx *= 1 - Math.min(1, 1.5 * dt);
      s.vy *= 1 - Math.min(1, 1.5 * dt);
      s.vy += 140 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  private draw() {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);

    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      const a = Math.max(0, s.life / s.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.6 + a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of this.rockets) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff6df';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
    for (const c of this.confetti) {
      ctx.globalAlpha = c.life > 11 ? Math.max(0, (14 - c.life) / 3) : 1;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      // Turning over in the air: squash one axis with the tilt, and shade the back face.
      const flip = Math.cos(c.tilt);
      ctx.scale(1, Math.abs(flip) < 0.08 ? 0.08 : flip);
      ctx.fillStyle = flip < 0 ? c.back : c.color;
      const s = c.size;
      switch (c.shape) {
        case 'rect':
          ctx.fillRect(-s / 2, -s * 0.7, s, s * 1.4);
          break;
        case 'strip':
          ctx.fillRect(-s * 0.18, -s * 1.3, s * 0.36, s * 2.6);
          break;
        case 'circle':
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'petal':
          // A rose petal: rounded at the top, narrowing to a point at the base.
          ctx.beginPath();
          ctx.moveTo(0, s * 0.7);
          ctx.bezierCurveTo(s * 0.75, s * 0.2, s * 0.55, -s * 0.7, 0, -s * 0.55);
          ctx.bezierCurveTo(-s * 0.55, -s * 0.7, -s * 0.75, s * 0.2, 0, s * 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(62, 21, 32, 0.22)';
          ctx.beginPath();
          ctx.ellipse(0, s * 0.25, s * 0.12, s * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
