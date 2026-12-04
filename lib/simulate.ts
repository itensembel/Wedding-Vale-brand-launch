// LOCAL TESTING ONLY. A made-up audience (viewer count, likes, chat, comments) for trying the
// watch page without a YouTube API key. app/page.tsx switches it on only under `next dev`, so a
// production build never shows invented numbers or messages as if they were real viewers.

export type ChatRole = 'owner' | 'moderator' | 'member' | null;

export interface ChatMessage {
  id: string;
  author: string;
  role: ChatRole;
  text: string;
  at: number;
}

export interface VideoComment {
  id: string;
  author: string;
  text: string;
  at: number;
  likes: number;
}

export interface Audience {
  startedAt: number;
  watching: number;
  likes: number;
  subscribers: number;
  chat: ChatMessage[];
  comments: VideoComment[];
}

const FIRST = ['Priya', 'Rahul', 'Ananya', 'Karthik', 'Sneha', 'Arjun', 'Divya', 'Vikram', 'Meera', 'Rohan', 'Kavya', 'Aditya', 'Nisha', 'Suresh', 'Pooja', 'Manoj', 'Lakshmi', 'Harsha', 'Deepa', 'Nikhil', 'Shruti', 'Varun', 'Asha', 'Prakash', 'Ritu', 'Sandeep', 'Anjali', 'Ganesh', 'Swathi', 'Imran', 'Farah', 'Joseph', 'Neha', 'Akash', 'Bhavana', 'Chetan'];
const LAST = ['Rao', 'Sharma', 'Iyer', 'Reddy', 'Nair', 'Gowda', 'Menon', 'Kulkarni', 'Shetty', 'Patel', 'Hegde', 'Pillai', 'Joshi', 'Krishnan', 'Das', 'Khan', 'Thomas', 'Bhat', 'Murthy', 'Singh'];

const CHAT_LINES = [
  'Hello from Delhi 👋',
  'Congratulations on the launch!',
  'Audio is clear 👍',
  'Hi everyone',
  'Watching from Pune',
  'Finally live 🎉',
  'All the best team WeddingVale',
  'Do you plan destination weddings in Udaipur?',
  'Do you handle the mehendi and sangeet too?',
  'Can you work within a fixed budget?',
  'Looking for a venue for 300 guests in December',
  'Great initiative',
  'Hello from Jaipur',
  'Can NRI families book through you?',
  'Do you do beach weddings in Goa?',
  'How do I book a first call?',
  'Beautiful presentation',
  '🌸🌸🌸',
  'Video quality is good',
  'Joined a little late, what did I miss?',
  'Will the recording be available later?',
  'The décor ideas look lovely 😍',
  'Greetings from Lucknow',
  'This is helpful, thanks',
  'Do you arrange the baraat as well?',
  'What packages do you have?',
  'Good luck with the launch 🙌',
  'Hello from Gurugram',
  'Can you share the website link?',
  'Waiting to see the mandap designs',
  '👏👏',
  'Very well organised',
  'Do you do intimate weddings at home too?',
  'Hi from Dubai, watching live',
  'Nice to see one team for the whole wedding',
];

const MOD_LINES = ['Welcome everyone! Drop your questions in the chat', 'Please keep the chat friendly 🙏', 'Questions will be taken at the end of the session', 'Website: weddingvale.in'];

const COMMENT_LINES = [
  'Congratulations to the whole team on the launch. Wishing you lots of success!',
  'Clear explanation of how the planning works. Looking forward to the packages.',
  'Watched the full stream. Would love a follow up session on budgets and décor.',
  'Good to see one team that handles everything from roka to reception. Will check the website.',
  'Very elegant launch. All the best!',
  'Can you make a separate video on destination weddings?',
  'The floral décor is gorgeous. Hoping to see more haldi and mehendi setups.',
  'Joined from Hyderabad, beautifully presented.',
];

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const name = () => `${pick(FIRST)} ${pick(LAST)}`;
let seq = 0;
const nextId = () => `sim-${Date.now().toString(36)}-${(seq++).toString(36)}`;

// The channel owner and two moderators, so the chat shows YouTube's role styles.
const OWNER = 'WeddingVale';
const MODS = ['Aishwarya Rao', 'Kiran Shetty'];

// How the audience behaves. Viewers arrive one at a time and each stays a while, so the count
// moves by a few people per second instead of jumping. The arrival rate starts at a trickle and
// builds up. Starting from 40–50 people it gives roughly: 1 min ≈ 50 watching, 5 min ≈ 110,
// 8 min ≈ 175, 15 min ≈ 345, 30 min ≈ 600, levelling off near 800. Likes, subscribers, chat and comments all follow the audience size.
const START_VIEWERS = [40, 50]; // already watching when the page opens (picked at random)
const BASE_JOIN_PER_S = 0.1; // arrivals per second at the very start
const PEAK_JOIN_PER_S = 1.2; // arrivals per second once word has spread
const JOIN_RAMP_MIN = 12; // how quickly arrivals build up
const AVG_STAY_S = 600; // how long a viewer stays on average
const LIKE_PER_VIEWER = 0.05; // share of arriving viewers who press like
const SUB_PER_VIEWER = 0.004; // share who subscribe
const MAX_CHAT = 150;
const MAX_FAST_FORWARD_S = 4 * 3600;

let state: Audience | null = null;
const listeners = new Set<() => void>();
let started = false;
let recentLines: string[] = [];

function emit() {
  listeners.forEach((fn) => fn());
}

function update(patch: Partial<Audience>) {
  state = { ...state!, ...patch };
  emit();
}

/** A random whole number of events, given how many are expected (Poisson). */
function poisson(mean: number): number {
  if (mean <= 0) return 0;
  if (mean > 30) return Math.max(0, Math.round(mean + Math.sqrt(mean) * gaussian()));
  const limit = Math.exp(-mean);
  let k = 0;
  let p = Math.random();
  while (p > limit) {
    k++;
    p *= Math.random();
  }
  return k;
}

function gaussian(): number {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

function joinRate(at: number): number {
  const minutes = Math.max(0, (at - state!.startedAt) / 60_000);
  return BASE_JOIN_PER_S + PEAK_JOIN_PER_S * (1 - Math.exp(-minutes / JOIN_RAMP_MIN));
}

function chatLine(): string {
  for (let i = 0; i < 6; i++) {
    const line = pick(CHAT_LINES);
    if (!recentLines.includes(line)) {
      recentLines = [...recentLines.slice(-12), line];
      return line;
    }
  }
  return pick(CHAT_LINES);
}

function addChat(message: Omit<ChatMessage, 'id' | 'at'>) {
  const msg = { ...message, id: nextId(), at: Date.now() };
  update({ chat: [...state!.chat, msg].slice(-MAX_CHAT) });
}

// Once a second: some people arrive, some leave, a few of the new ones like or subscribe.
function tickAudience() {
  const s = state!;
  const joined = poisson(joinRate(Date.now()));
  const left = Math.min(s.watching, poisson(s.watching / AVG_STAY_S));
  const watching = Math.max(0, s.watching + joined - left);
  const likes = s.likes + poisson(joined * LIKE_PER_VIEWER);
  const subscribers = s.subscribers + poisson(joined * SUB_PER_VIEWER);

  // Now and then someone likes one of the comments.
  let comments = s.comments;
  if (comments.length && Math.random() < watching / 4000) {
    const i = Math.floor(Math.random() * comments.length);
    comments = comments.map((c, j) => (j === i ? { ...c, likes: c.likes + 1 } : c));
  }
  update({ watching, likes, subscribers, comments });
}

// Messages arrive at random gaps whose average shrinks as the audience grows: about one every
// 3 s at the start, about one a second at a few hundred viewers, nearly two a second at the
// peak. The uneven gaps are what make it read like people typing.
function scheduleChat() {
  const perSecond = Math.min(2, 0.25 + state!.watching / 900);
  const gap = -Math.log(1 - Math.random()) / perSecond;
  window.setTimeout(() => {
    const roll = Math.random();
    if (roll < 0.015) addChat({ author: OWNER, role: 'owner', text: 'Thank you all for joining! 🙏' });
    else if (roll < 0.04) addChat({ author: pick(MODS), role: 'moderator', text: pick(MOD_LINES) });
    else addChat({ author: name(), role: Math.random() < 0.08 ? 'member' : null, text: chatLine() });
    scheduleChat();
  }, gap * 1000);
}

// Comments are rarer than chat: about one every 45 s at first, every 30 s at a few hundred
// viewers, every 17-20 s at the peak.
function scheduleComment() {
  const perSecond = 0.02 + state!.watching / 20_000;
  const gap = -Math.log(1 - Math.random()) / perSecond;
  window.setTimeout(() => {
    const comment = { id: nextId(), author: name(), text: pick(COMMENT_LINES), at: Date.now(), likes: 0 };
    update({ comments: [comment, ...state!.comments].slice(0, 30) });
    scheduleComment();
  }, gap * 1000);
}

function start() {
  if (started) return;
  started = true;
  // Keep the stream's start time across reloads in this tab, so the counts carry on from where
  // they were. A new tab starts a fresh stream from zero.
  const saved = Number(sessionStorage.getItem('sim-started-at'));
  const startedAt = saved > 0 ? saved : Date.now();
  sessionStorage.setItem('sim-started-at', String(startedAt));
  const savedStart = Number(sessionStorage.getItem('sim-start-viewers'));
  const [lo, hi] = START_VIEWERS;
  const startViewers = savedStart > 0 ? savedStart : lo + Math.floor(Math.random() * (hi - lo + 1));
  sessionStorage.setItem('sim-start-viewers', String(startViewers));
  state = { startedAt, watching: startViewers, likes: 0, subscribers: 1240, chat: [], comments: [] };

  // After a reload, replay the time already passed (average behaviour, one step per second).
  const elapsed = Math.min(MAX_FAST_FORWARD_S, Math.floor((Date.now() - startedAt) / 1000));
  let watching = startViewers;
  let likes = 0;
  let subscribers = state.subscribers;
  for (let t = 0; t < elapsed; t++) {
    const joined = joinRate(startedAt + t * 1000);
    watching += joined - watching / AVG_STAY_S;
    likes += joined * LIKE_PER_VIEWER;
    subscribers += joined * SUB_PER_VIEWER;
  }
  state.watching = Math.round(watching);
  state.likes = Math.round(likes);
  state.subscribers = Math.round(subscribers);
  state.chat = [{ id: nextId(), author: OWNER, role: 'owner', text: 'Welcome to the WeddingVale brand launch! 🌸', at: Date.now() }];

  window.setInterval(tickAudience, 1000);
  scheduleChat();
  scheduleComment();
}

export function subscribe(fn: () => void) {
  start();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getSnapshot(): Audience | null {
  return state;
}

export function getServerSnapshot(): Audience | null {
  return null;
}

/** For the like button: the viewer's own like moves the count by one. */
export function nudgeLikes(delta: number) {
  if (state) update({ likes: Math.max(0, state.likes + delta) });
}

/**
 * Host testing: start this browser's generated audience over, from a small crowd with an empty
 * chat. Only this tab is affected; nobody else's screen changes.
 */
export function restartAudience(startViewers = 15) {
  if (!state) return;
  const startedAt = Date.now();
  sessionStorage.setItem('sim-started-at', String(startedAt));
  sessionStorage.setItem('sim-start-viewers', String(startViewers));
  recentLines = [];
  update({
    startedAt,
    watching: startViewers,
    likes: 0,
    chat: [{ id: nextId(), author: OWNER, role: 'owner', text: 'Welcome to the WeddingVale brand launch! 🌸', at: Date.now() }],
    comments: [],
  });
}
