// The live state every viewer shares: which link plays, and whether the host has fired the launch.
//
// On Vercel it lives in Upstash Redis (Vercel → Storage → Upstash Redis → connect to this project;
// that adds KV_REST_API_URL and KV_REST_API_TOKEN). Under `next dev` with no Redis it is kept in
// memory, which is enough to try everything on one computer.

import { createHash, timingSafeEqual } from 'crypto';

export interface LaunchState {
  /** Link the player shows. Falls back to STREAM_URL / YOUTUBE_URL when the host has not set one. */
  stream: string | null;
  /** Optional YouTube link whose live chat and figures are shown when the video plays from elsewhere. */
  chat: string | null;
  /** Changes every time the host fires the launch; viewers play the celebration once per id. */
  launchId: string | null;
  launchedAt: number | null;
  /** The live chat: open to everyone, paused (messages stay, no new ones), or stopped (closed). */
  chatMode: ChatMode;
  /** When the chat mode last changed. */
  chatModeAt: number | null;
}

export type ChatMode = 'open' | 'paused' | 'stopped';

const KEY = 'weddingvale:brand-launch:state';
const EMPTY: LaunchState = { stream: null, chat: null, launchId: null, launchedAt: null, chatMode: 'open', chatModeAt: null };

export function redisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

/** True where changes reach every viewer: Redis is set up, or this is a local dev server. */
export function storeReady(): boolean {
  return Boolean(redisConfig()) || process.env.NODE_ENV !== 'production';
}

export async function redis(command: string[]): Promise<unknown> {
  const config = redisConfig();
  if (!config) throw new Error('Redis is not configured');
  const res = await fetch(config.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.token}` },
    body: JSON.stringify(command),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Redis answered ${res.status}`);
  return ((await res.json()) as { result?: unknown }).result;
}

/** Several commands in one round trip; returns each command's result in order. */
export async function redisPipeline(commands: string[][]): Promise<unknown[]> {
  const config = redisConfig();
  if (!config) throw new Error('Redis is not configured');
  const res = await fetch(`${config.url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.token}` },
    body: JSON.stringify(commands),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Redis answered ${res.status}`);
  return ((await res.json()) as { result?: unknown; error?: string }[]).map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}

const memory = globalThis as unknown as { __launchState?: LaunchState; __launchCache?: { at: number; state: LaunchState } };

export async function readState(): Promise<LaunchState> {
  if (!redisConfig()) return memory.__launchState ?? EMPTY;
  // Each server instance reuses an answer for a second, so a crowd of page loads costs few reads.
  const cached = memory.__launchCache;
  if (cached && Date.now() - cached.at < 1000) return cached.state;
  try {
    const raw = await redis(['GET', KEY]);
    const state = typeof raw === 'string' ? { ...EMPTY, ...(JSON.parse(raw) as Partial<LaunchState>) } : EMPTY;
    memory.__launchCache = { at: Date.now(), state };
    return state;
  } catch (error) {
    console.warn('[store] read failed:', error instanceof Error ? error.message : error);
    return cached?.state ?? EMPTY;
  }
}

export async function writeState(patch: Partial<LaunchState>): Promise<LaunchState> {
  if (redisConfig()) memory.__launchCache = undefined;
  const next = { ...(await readState()), ...patch };
  if (redisConfig()) {
    await redis(['SET', KEY, JSON.stringify(next)]);
    memory.__launchCache = { at: Date.now(), state: next };
  } else {
    memory.__launchState = next;
  }
  return next;
}

/** The link that plays: the host's choice, else the one in the project settings. */
export function effectiveStream(state: LaunchState): string | null {
  return state.stream || process.env.STREAM_URL || process.env.YOUTUBE_URL || null;
}

export function isHost(key: string | null | undefined): boolean {
  const expected = process.env.HOST_KEY;
  if (!expected || !key) return false;
  const a = createHash('sha256').update(key).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

/** What viewers receive: no secrets, plus the server clock so each viewer can tell how long ago
 * the launch fired whatever their own clock says. */
export interface PublicState {
  stream: string | null;
  chat: string | null;
  launchId: string | null;
  launchedAt: number | null;
  chatMode: ChatMode;
  chatModeAt: number | null;
  now: number;
}

export function toPublic(state: LaunchState): PublicState {
  return {
    stream: effectiveStream(state),
    chat: state.chat,
    launchId: state.launchId,
    launchedAt: state.launchedAt,
    chatMode: state.chatMode,
    chatModeAt: state.chatModeAt,
    now: Date.now(),
  };
}
