import { NextRequest, NextResponse } from 'next/server';
import { addMessage, allowSend, clean, hasLink, hideMessage, listMessages, MAX_NAME, MAX_TEXT, reservedName } from '@/lib/chat';
import type { ChatMessage } from '@/lib/simulate';
import { isHost, readState, storeReady } from '@/lib/store';

export const dynamic = 'force-dynamic';

const ID = /^u-[a-z0-9-]{8,64}$/;

// Every viewer polls this every couple of seconds; Vercel's edge cache answers almost all of them.
export async function GET() {
  const messages = await listMessages();
  return NextResponse.json({ messages }, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=1, stale-while-revalidate=1' } });
}

export async function POST(request: NextRequest) {
  if (!storeReady()) return NextResponse.json({ error: 'Chat is not available right now.' }, { status: 503 });

  let body: { id?: unknown; author?: unknown; text?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  }

  const host = isHost(request.headers.get('x-host-key'));
  const id = typeof body.id === 'string' && ID.test(body.id) ? body.id : null;
  const author = host ? 'WeddingVale' : clean(body.author, MAX_NAME);
  const text = clean(body.text, MAX_TEXT);

  if (!host) {
    const { chatMode } = await readState();
    if (chatMode === 'paused') return NextResponse.json({ error: 'The host has paused the chat for a moment.' }, { status: 423 });
    if (chatMode === 'stopped') return NextResponse.json({ error: 'The chat is closed.' }, { status: 423 });
  }

  if (!id) return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  if (!author) return NextResponse.json({ error: 'Add your name first.' }, { status: 400 });
  if (!text) return NextResponse.json({ error: 'Type a message first.' }, { status: 400 });
  if (!host && reservedName(author)) return NextResponse.json({ error: 'Please use your own name.' }, { status: 400 });
  if (!host && hasLink(text)) return NextResponse.json({ error: 'Links can’t be posted in the chat.' }, { status: 400 });

  if (!host) {
    const visitor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local';
    if (!(await allowSend(visitor))) return NextResponse.json({ error: 'Slow down a little — one message every few seconds.' }, { status: 429 });
  }

  const message: ChatMessage = { id, author, text, role: host ? 'owner' : null, at: Date.now() };
  try {
    await addMessage(message);
  } catch (error) {
    console.error('[chat] write failed:', error);
    return NextResponse.json({ error: 'Could not send. Try again.' }, { status: 502 });
  }
  return NextResponse.json({ message });
}

// The host removes a message for everyone.
export async function DELETE(request: NextRequest) {
  if (!isHost(request.headers.get('x-host-key'))) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 });
  const id = request.nextUrl.searchParams.get('id') ?? '';
  if (!ID.test(id)) return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  try {
    await hideMessage(id);
  } catch (error) {
    console.error('[chat] delete failed:', error);
    return NextResponse.json({ error: 'Could not remove. Try again.' }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
