'use client';

import { useState } from 'react';
import { restartAudience } from '@/lib/simulate';
import type { ChatMode, PublicState } from '@/lib/store';

interface Props {
  hostKey: string;
  state: PublicState;
  shared: boolean;
  /** True when the generated test audience is on (local dev or the ?preview= link). */
  simulate: boolean;
  /** PREVIEW_KEY, so the panel can open and share the preview link. Null when it is not set. */
  previewKey: string | null;
  onState: (state: PublicState) => void;
  onLaunched: (state: PublicState) => void;
  onRehearse: () => void;
  onClose: () => void;
  onSignOut: () => void;
}

// Only the host sees this. It sets the link every viewer plays and fires the launch for everyone.
export function HostPanel({ hostKey, state, shared, simulate, previewKey, onState, onLaunched, onRehearse, onClose, onSignOut }: Props) {
  const [stream, setStream] = useState(state.stream ?? '');
  const [chat, setChat] = useState(state.chat ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [armed, setArmed] = useState(false);

  async function send(action: 'stream' | 'launch' | 'reset' | 'chat-mode', extra: Record<string, string> = {}) {
    setBusy(action);
    setNote(null);
    try {
      const res = await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-host-key': hostKey },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; state?: PublicState };
      if (!res.ok || !data.state) throw new Error(data.error || `The server answered ${res.status}.`);
      return data.state;
    } catch (error) {
      setNote({ text: error instanceof Error ? error.message : 'Something went wrong.', error: true });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function saveStream(event: React.FormEvent) {
    event.preventDefault();
    const next = await send('stream', { stream, chat });
    if (next) {
      onState(next);
      setNote({ text: stream ? 'Saved. Every viewer switches to this link within a few seconds.' : 'Cleared. Viewers see the link from the project settings.' });
    }
  }

  async function launch() {
    // First press arms the button, second press fires it, so a stray click cannot launch.
    if (!armed) {
      setArmed(true);
      window.setTimeout(() => setArmed(false), 4000);
      return;
    }
    setArmed(false);
    const next = await send('launch');
    if (next) onLaunched(next);
  }

  async function copyPreview() {
    if (!previewKey) return;
    const link = `${window.location.origin}/?preview=${encodeURIComponent(previewKey)}`;
    try {
      await navigator.clipboard.writeText(link);
      setNote({ text: `Copied: ${link}` });
    } catch {
      setNote({ text: `Preview link: ${link}` });
    }
  }

  async function setChatMode(mode: ChatMode) {
    const next = await send('chat-mode', { mode });
    if (next) {
      onState(next);
      setNote({
        text:
          mode === 'open'
            ? 'Chat resumed. Viewers can send messages again.'
            : mode === 'paused'
              ? 'Chat paused. Viewers still see the messages but cannot send new ones.'
              : 'Chat stopped. Viewers see “The chat is closed”.',
      });
    }
  }

  const chatMode: ChatMode = state.chatMode ?? 'open';

  async function reset() {
    const next = await send('reset');
    if (next) {
      onState(next);
      setNote({ text: 'Launch reset. The button can be used again.' });
    }
  }

  return (
    <aside className="host" aria-label="Host controls">
      <div className="host-head">
        <span className="host-title">Host controls</span>
        <button type="button" className="host-x" onClick={onClose} aria-label="Hide host controls">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z" />
          </svg>
        </button>
      </div>

      {!shared && <p className="host-warn">Shared storage is not connected, so changes here only reach this computer. See README → Host controls.</p>}

      <button type="button" className={`host-launch${armed ? ' is-armed' : ''}`} onClick={launch} disabled={busy !== null}>
        {busy === 'launch' ? 'Launching…' : armed ? 'Press again to launch for everyone' : 'Launch WeddingVale'}
      </button>
      <div className="host-row">
        <button type="button" className="host-btn" onClick={onRehearse}>
          Rehearse on my screen
        </button>
        <button type="button" className="host-btn" onClick={reset} disabled={busy !== null || !state.launchId}>
          Reset launch
        </button>
      </div>
      {state.launchedAt && <p className="host-meta">Launched at {new Date(state.launchedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</p>}

      <div className="host-chat">
        <p className="host-chat-head">
          Live chat
          <span className={`host-chat-state is-${chatMode}`}>{chatMode === 'open' ? 'Open' : chatMode === 'paused' ? 'Paused' : 'Stopped'}</span>
        </p>
        <div className="host-row host-row-3">
          <button type="button" className="host-btn" onClick={() => setChatMode('paused')} disabled={busy !== null || chatMode === 'paused'}>
            Pause
          </button>
          <button type="button" className="host-btn" onClick={() => setChatMode('stopped')} disabled={busy !== null || chatMode === 'stopped'}>
            Stop
          </button>
          <button type="button" className="host-btn" onClick={() => setChatMode('open')} disabled={busy !== null || chatMode === 'open'}>
            Resume
          </button>
        </div>
        <p className="host-sim-note">Pause: messages stay, nobody can send. Stop: the chat closes for viewers. Resume: open again.</p>
      </div>

      <div className="host-sim">
        {simulate ? (
          <>
            <button
              type="button"
              className="host-btn"
              onClick={() => {
                restartAudience(15);
                setNote({ text: 'Test audience restarted on this screen: 15 watching, empty chat.' });
              }}
            >
              Restart test audience
            </button>
            <p className="host-sim-note">This screen only. Viewers on other devices are not affected.</p>
          </>
        ) : previewKey ? (
          <>
            <button
              type="button"
              className="host-btn"
              onClick={() => {
                // Host mode stays on (this browser remembers the key); ?host= also reopens this panel.
                const params = new URLSearchParams({ preview: previewKey, host: hostKey });
                window.location.assign(`/?${params}`);
              }}
            >
              Open with test audience
            </button>
            <p className="host-sim-note">The test audience and its Restart button run only on the preview link. The normal link stays real.</p>
          </>
        ) : (
          <p className="host-sim-note">Test audience is off: PREVIEW_KEY is not set in Vercel.</p>
        )}
        {previewKey && (
          <button type="button" className="host-btn" onClick={copyPreview}>
            Copy preview link to share
          </button>
        )}
      </div>

      <form className="host-form" onSubmit={saveStream}>
        <label className="host-label">
          Video link
          <input value={stream} onChange={(e) => setStream(e.target.value)} placeholder="YouTube, .m3u8, Vimeo, Facebook, Twitch…" spellCheck={false} />
        </label>
        <label className="host-label">
          YouTube link for chat <span>(only if the video is not on YouTube)</span>
          <input value={chat} onChange={(e) => setChat(e.target.value)} placeholder="https://www.youtube.com/live/…" spellCheck={false} />
        </label>
        <button type="submit" className="host-btn host-save" disabled={busy !== null}>
          {busy === 'stream' ? 'Saving…' : 'Show to everyone'}
        </button>
      </form>

      {note && (
        <p className={`host-note${note.error ? ' is-error' : ''}`} role="status">
          {note.text}
        </p>
      )}

      <button type="button" className="host-signout" onClick={onSignOut}>
        Sign out of host mode on this browser
      </button>
    </aside>
  );
}
