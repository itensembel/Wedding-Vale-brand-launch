import { NextRequest, NextResponse } from 'next/server';
import { isHost, readState, storeReady, toPublic, writeState, type ChatMode } from '@/lib/store';
import { parseStream } from '@/lib/stream';
import { parseYouTube } from '@/lib/youtube';

export const dynamic = 'force-dynamic';

// Every viewer polls this every few seconds. Vercel's edge cache answers almost all of those
// requests, so the store is read about once every two seconds however many people watch.
export async function GET() {
  const state = await readState();
  return NextResponse.json(toPublic(state), {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=2, stale-while-revalidate=2' },
  });
}

type Action =
  | { action: 'check' }
  | { action: 'stream'; stream?: string; chat?: string }
  | { action: 'launch' }
  | { action: 'reset' }
  | { action: 'chat-mode'; mode?: string };

const CHAT_MODES: ChatMode[] = ['open', 'paused', 'stopped'];

export async function POST(request: NextRequest) {
  if (!process.env.HOST_KEY) return NextResponse.json({ error: 'Set HOST_KEY in the project settings first.' }, { status: 503 });
  if (!isHost(request.headers.get('x-host-key'))) return NextResponse.json({ error: 'Wrong host key.' }, { status: 401 });

  let body: Action;
  try {
    body = (await request.json()) as Action;
  } catch {
    return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  }

  if (body.action === 'check') {
    // The host already holds the stronger key, so the panel may show them the preview link to share.
    const previewKey = process.env.PREVIEW_KEY?.trim() || null;
    return NextResponse.json({ ok: true, shared: storeReady(), previewKey, state: toPublic(await readState()) });
  }

  if (!storeReady()) {
    return NextResponse.json(
      { error: 'Shared storage is not connected. In Vercel open Storage → Upstash Redis, connect it to this project, then redeploy.' },
      { status: 503 },
    );
  }

  try {
    if (body.action === 'stream') {
      const stream = (body.stream ?? '').trim();
      const chat = (body.chat ?? '').trim();
      if (stream && !parseStream(stream)) return NextResponse.json({ error: 'That video link was not recognised.' }, { status: 400 });
      if (chat && parseYouTube(chat)?.kind !== 'video') {
        return NextResponse.json({ error: 'The chat link must be the YouTube stream’s own link (youtube.com/live/… or watch?v=…).' }, { status: 400 });
      }
      const state = await writeState({ stream: stream || null, chat: chat || null });
      return NextResponse.json({ ok: true, state: toPublic(state) });
    }
    if (body.action === 'launch') {
      const state = await writeState({ launchId: crypto.randomUUID(), launchedAt: Date.now() });
      return NextResponse.json({ ok: true, state: toPublic(state) });
    }
    if (body.action === 'chat-mode') {
      const mode = body.mode as ChatMode;
      if (!CHAT_MODES.includes(mode)) return NextResponse.json({ error: 'Unknown chat setting.' }, { status: 400 });
      const state = await writeState({ chatMode: mode, chatModeAt: Date.now() });
      return NextResponse.json({ ok: true, state: toPublic(state) });
    }
    if (body.action === 'reset') {
      const state = await writeState({ launchId: null, launchedAt: null });
      return NextResponse.json({ ok: true, state: toPublic(state) });
    }
  } catch (error) {
    console.error('[state] write failed:', error);
    return NextResponse.json({ error: 'Could not save. Try again in a moment.' }, { status: 502 });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
