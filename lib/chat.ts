// The site's own live chat: messages viewers type on this page, shared with everyone watching.
// Kept in the same Upstash Redis as the launch state (in memory under `next dev` without Redis).

import type { ChatMessage } from './simulate';
import { redisConfig, redisPipeline } from './store';

const LIST = 'weddingvale:brand-launch:chat';
const HIDDEN = 'weddingvale:brand-launch:chat-hidden';
const KEEP = 300;
const SEND_GAP_S = 3;

export const MAX_NAME = 32;
export const MAX_TEXT = 200;

const memory = globalThis as unknown as {
  __chat?: ChatMessage[];
  __chatHidden?: Set<string>;
  __chatSent?: Map<string, number>;
  __chatCache?: { at: number; messages: ChatMessage[] };
};

/** The latest messages, oldest first, without any the host removed. */
export async function listMessages(): Promise<ChatMessage[]> {
  if (!redisConfig()) {
    const hidden = memory.__chatHidden ?? new Set();
    return (memory.__chat ?? []).filter((m) => !hidden.has(m.id));
  }
  // Every server instance reuses an answer for under a second, so a crowd costs few reads.
  const cached = memory.__chatCache;
  if (cached && Date.now() - cached.at < 800) return cached.messages;
  try {
    const [raw, hidden] = (await redisPipeline([
      ['LRANGE', LIST, '0', String(KEEP - 1)],
      ['SMEMBERS', HIDDEN],
    ])) as [string[], string[]];
    const removed = new Set(hidden ?? []);
    const messages: ChatMessage[] = [];
    for (const item of raw ?? []) {
      try {
        const m = JSON.parse(item) as ChatMessage;
        if (!removed.has(m.id)) messages.push(m);
      } catch {
        /* skip a damaged entry */
      }
    }
    messages.reverse();
    memory.__chatCache = { at: Date.now(), messages };
    return messages;
  } catch (error) {
    console.warn('[chat] read failed:', error instanceof Error ? error.message : error);
    return cached?.messages ?? [];
  }
}

export async function addMessage(message: ChatMessage): Promise<void> {
  if (!redisConfig()) {
    memory.__chat = [...(memory.__chat ?? []), message].slice(-KEEP);
    return;
  }
  memory.__chatCache = undefined;
  await redisPipeline([
    ['LPUSH', LIST, JSON.stringify(message)],
    ['LTRIM', LIST, '0', String(KEEP - 1)],
  ]);
}

export async function hideMessage(id: string): Promise<void> {
  if (!redisConfig()) {
    (memory.__chatHidden ??= new Set()).add(id);
    return;
  }
  memory.__chatCache = undefined;
  await redisPipeline([
    ['SADD', HIDDEN, id],
    ['EXPIRE', HIDDEN, String(60 * 60 * 24 * 30)],
  ]);
}

/** One message every few seconds per visitor. True when this visitor may send now. */
export async function allowSend(visitor: string): Promise<boolean> {
  if (!redisConfig()) {
    const sent = (memory.__chatSent ??= new Map());
    const last = sent.get(visitor) ?? 0;
    if (Date.now() - last < SEND_GAP_S * 1000) return false;
    sent.set(visitor, Date.now());
    return true;
  }
  const [result] = await redisPipeline([['SET', `weddingvale:brand-launch:chat-rl:${visitor}`, '1', 'EX', String(SEND_GAP_S), 'NX']]);
  return result === 'OK';
}

/** Single line, no control characters, squeezed spaces. */
export function clean(text: unknown, max: number): string {
  if (typeof text !== 'string') return '';
  return text
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Links are the usual spam in an open chat, so viewers cannot post them. */
export function hasLink(text: string): boolean {
  return /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|net|org|io|xyz|ly|me|co|app|link|site|online|info)\b)/i.test(text);
}

/** Names that would look like the brand or its team. */
export function reservedName(name: string): boolean {
  const n = name.toLowerCase().replace(/[^a-z]/g, '');
  return /weddingvale|wedding vale|marktale|moderator|admin|official/.test(n);
}
