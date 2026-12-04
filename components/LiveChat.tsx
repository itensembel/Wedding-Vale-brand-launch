'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChatMessage } from '@/lib/simulate';
import type { ChatMode } from '@/lib/store';
import { Avatar } from './Avatar';
import { useAudience } from './useAudience';

const POLL_MS = 2500;
const NAME_STORAGE = 'weddingvale-chat-name';
const MAX_NAME = 32;
const MAX_TEXT = 200;

interface Props {
  /** Local testing: mix the generated audience's messages in with the real ones. */
  simulate: boolean;
  /** Set when this browser is in host mode: posts as WeddingVale and can remove messages. */
  hostKey: string | null;
  /** Set by the host: open, paused (no new messages from viewers) or stopped (chat closed). */
  mode: ChatMode;
  /** When the host last changed the mode. */
  modeAt: number | null;
}

// The chat beside the player: this site's own chat, open to anyone who gives a name.
export function LiveChat({ simulate, hostKey, mode, modeAt }: Props) {
  return (
    <div className={`ychat is-${mode}`}>
      <div className="ychat-header">
        <span className="ychat-title">
          <span className="live-dot" aria-hidden="true" />
          Live chat
        </span>
        {mode !== 'open' && <span className="ychat-state">{mode === 'paused' ? 'Paused' : 'Closed'}</span>}
      </div>
      <SiteChat simulate={simulate} hostKey={hostKey} mode={mode} modeAt={modeAt} />
    </div>
  );
}

// ---- The site's own chat ----------------------------------------------------------------------

function newId(): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `u-${random.toLowerCase()}`;
}

/** Real messages from everyone watching, polled every couple of seconds. */
function useSiteMessages() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // Messages this browser sent that the server list may not include yet.
  const pending = useRef<ChatMessage[]>([]);
  const removed = useRef<Set<string>>(new Set());

  const merge = useCallback((server: ChatMessage[]) => {
    const ids = new Set(server.map((m) => m.id));
    pending.current = pending.current.filter((m) => !ids.has(m.id) && Date.now() - m.at < 30_000);
    setMessages([...server, ...pending.current].filter((m) => !removed.current.has(m.id)));
  }, []);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch('/api/chat');
        if (res.ok && alive) merge(((await res.json()) as { messages: ChatMessage[] }).messages);
      } catch {
        /* keep what is shown */
      }
    };
    poll();
    const timer = window.setInterval(poll, POLL_MS);
    const onVisible = () => !document.hidden && poll();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [merge]);

  const addLocal = useCallback((message: ChatMessage) => {
    pending.current = [...pending.current, message];
    setMessages((list) => [...list, message]);
  }, []);

  const dropLocal = useCallback((id: string) => {
    pending.current = pending.current.filter((m) => m.id !== id);
    removed.current.add(id);
    setMessages((list) => list.filter((m) => m.id !== id));
  }, []);

  return { messages, addLocal, dropLocal };
}

function SiteChat({ simulate, hostKey, mode, modeAt }: { simulate: boolean; hostKey: string | null; mode: ChatMode; modeAt: number | null }) {
  const audience = useAudience(simulate);
  const { messages: real, addLocal, dropLocal } = useSiteMessages();
  const list = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [mine, setMine] = useState<Set<string>>(() => new Set());

  const messages = useMemo(() => {
    // While the chat is paused or stopped, the test audience stops talking too.
    const since = mode === 'open' ? null : modeAt ?? 0;
    const generated = (audience?.chat ?? []).filter((m) => since == null || m.at <= since);
    return [...generated, ...real].sort((a, b) => a.at - b.at).slice(-250);
  }, [audience?.chat, real, mode, modeAt]);

  // Follow new messages unless the viewer has scrolled up to read.
  useLayoutEffect(() => {
    const el = list.current;
    if (el && atBottom) el.scrollTop = el.scrollHeight;
  }, [messages, atBottom]);

  // Stopped: viewers see a closed notice instead of the messages. The host still sees them.
  if (mode === 'stopped' && !hostKey) {
    return (
      <div className="ychat-closed" role="status">
        <p className="ychat-closed-title">The chat is closed</p>
        <p className="ychat-closed-text">Thank you for all your messages. Keep watching the launch.</p>
      </div>
    );
  }

  function onScroll() {
    const el = list.current;
    if (el) setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 32);
  }

  function jump() {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setAtBottom(true);
  }

  async function remove(id: string) {
    if (!hostKey) return;
    dropLocal(id);
    await fetch(`/api/chat?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: { 'x-host-key': hostKey } }).catch(() => undefined);
  }

  return (
    <>
      <div className="ychat-list" ref={list} onScroll={onScroll} role="log" aria-live="polite" aria-label="Live chat messages">
        <div className="ychat-spacer" />
        {messages.length === 0 && <p className="ychat-empty">Be the first to say hello 👋</p>}
        {messages.map((m) => (
          <ChatRow key={m.id} message={m} mine={mine.has(m.id)} onRemove={hostKey && m.id.startsWith('u-') ? () => remove(m.id) : undefined} />
        ))}
      </div>

      {!atBottom && (
        <button type="button" className="ychat-jump" onClick={jump} aria-label="Scroll to latest messages">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path fill="currentColor" d="m18 9.28-6.35 6.35-6.37-6.35.72-.71 5.64 5.65 5.65-5.65z" />
          </svg>
        </button>
      )}

      {mode !== 'open' && (
        <p className="ychat-notice" role="status">
          {mode === 'paused'
            ? hostKey
              ? 'Chat paused for viewers. Only you can post.'
              : 'The host has paused the chat for a moment.'
            : 'Chat closed for viewers. Only you can see and post.'}
        </p>
      )}

      <Composer
        hostKey={hostKey}
        locked={mode !== 'open' && !hostKey}
        onSend={(message) => {
          setMine((set) => new Set(set).add(message.id));
          addLocal(message);
          setAtBottom(true);
        }}
        onFailed={dropLocal}
      />
    </>
  );
}

function Composer({
  hostKey,
  locked,
  onSend,
  onFailed,
}: {
  hostKey: string | null;
  /** True while the host has paused the chat: viewers can read but not send. */
  locked: boolean;
  onSend: (m: ChatMessage) => void;
  onFailed: (id: string) => void;
}) {
  const [name, setName] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setName(localStorage.getItem(NAME_STORAGE));
    } catch {
      /* storage blocked */
    }
    setReady(true);
  }, []);

  const author = hostKey ? 'WeddingVale' : name;

  function saveName(event: React.FormEvent) {
    event.preventDefault();
    const clean = nameDraft.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
    if (!clean) return;
    try {
      localStorage.setItem(NAME_STORAGE, clean);
    } catch {
      /* storage blocked */
    }
    setName(clean);
    setError(null);
    window.setTimeout(() => input.current?.focus(), 0);
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const body = text.replace(/\s+/g, ' ').trim();
    if (!body || !author) return;
    const message: ChatMessage = { id: newId(), author, text: body, role: hostKey ? 'owner' : null, at: Date.now() };
    setText('');
    setError(null);
    onSend(message);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(hostKey ? { 'x-host-key': hostKey } : {}) },
        body: JSON.stringify({ id: message.id, author, text: body }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Could not send. Try again.');
      }
    } catch (err) {
      onFailed(message.id);
      setText(body);
      setError(err instanceof Error ? err.message : 'Could not send. Try again.');
    }
  }

  if (!ready) return <div className="ychat-footer" />;

  if (locked) return null;

  if (!author) {
    return (
      <form className="ychat-footer ychat-join" onSubmit={saveName}>
        <label className="ychat-join-label" htmlFor="chat-name">
          Join the chat
        </label>
        <div className="ychat-row-form">
          <input
            id="chat-name"
            className="ychat-field"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Your name"
            maxLength={MAX_NAME}
            autoComplete="name"
          />
          <button type="submit" className="ychat-send is-text" disabled={!nameDraft.trim()}>
            Join
          </button>
        </div>
        {error && <p className="ychat-error">{error}</p>}
      </form>
    );
  }

  return (
    <form className="ychat-footer ychat-compose" onSubmit={send}>
      <div className="ychat-as">
        {hostKey ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/brand/weddingvale-avatar.png" alt="" width={24} height={24} className="ychat-avatar" />
        ) : (
          <Avatar name={author} size={24} className="ychat-avatar" />
        )}
        <span>
          {hostKey ? 'Posting as WeddingVale (host)' : <>Chatting as <strong>{author}</strong></>}
        </span>
        {!hostKey && (
          <button
            type="button"
            className="ychat-change"
            onClick={() => {
              setNameDraft(author);
              setName(null);
            }}
          >
            Change
          </button>
        )}
      </div>
      <div className="ychat-row-form">
        <input
          ref={input}
          className="ychat-field"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Say something…"
          maxLength={MAX_TEXT}
          aria-label="Chat message"
          enterKeyHint="send"
        />
        <button type="submit" className="ychat-send" disabled={!text.trim()} aria-label="Send">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" />
          </svg>
        </button>
      </div>
      {text.length > MAX_TEXT - 40 && <p className="ychat-count">{MAX_TEXT - text.length} characters left</p>}
      {error && <p className="ychat-error">{error}</p>}
    </form>
  );
}

function ChatRow({ message: m, mine, onRemove }: { message: ChatMessage; mine: boolean; onRemove?: () => void }) {
  return (
    <div className={`ychat-row${mine ? ' is-mine' : ''}`}>
      {m.role === 'owner' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/brand/weddingvale-avatar.png" alt="" width={24} height={24} className="ychat-avatar" />
      ) : (
        <Avatar name={m.author} size={24} className="ychat-avatar" />
      )}
      <div className="ychat-content">
        <span className={`ychat-author${m.role ? ` is-${m.role}` : ''}`}>
          {m.author}
          {m.role === 'moderator' && (
            <svg className="ychat-badge" viewBox="0 0 16 16" width="14" height="14" aria-label="Moderator">
              <path fill="currentColor" d="M9.6 5.6a2.6 2.6 0 0 0-3.2-3.3l1.6 1.6-.5 1.6-1.6.5-1.6-1.6a2.6 2.6 0 0 0 3.3 3.2l4 4 1.6-1.6-3.6-4.4z" />
            </svg>
          )}
          {m.role === 'member' && (
            <svg className="ychat-badge" viewBox="0 0 16 16" width="14" height="14" aria-label="Member">
              <path fill="currentColor" d="M8 1.5 9.9 5.4l4.3.6-3.1 3 .7 4.3L8 11.3l-3.8 2 .7-4.3-3.1-3 4.3-.6z" />
            </svg>
          )}
        </span>
        <span className="ychat-text">{m.text}</span>
      </div>
      {onRemove && (
        <button type="button" className="ychat-remove" onClick={onRemove} aria-label={`Remove message from ${m.author}`} title="Remove for everyone">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z" />
          </svg>
        </button>
      )}
    </div>
  );
}
