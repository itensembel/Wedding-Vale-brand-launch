# WeddingVale brand launch

The launch page: the live stream in a gold frame on a deep wine ground with falling rose petals, the live chat beside it, and the comments below. It's built with Next.js 14 and needs no database.

```bash
npm install
npm run dev     # http://localhost:3002
```

## Playing the stream

Paste the link in the host panel (below), or set `STREAM_URL` in Vercel. The page plays:

| Link | How it plays |
| --- | --- |
| YouTube (`youtube.com/live/…`, `watch?v=…`, `youtu.be/…`) | YouTube's player inside the page |
| HLS live link ending in `.m3u8` | Directly in the page; no third-party player needed |
| Vimeo, Facebook, Twitch, Kick, `.mp4`, or any player embed link | That service's player inside the page |

**If YouTube refuses to play inside the page**, viewers see a "Watch the launch live" card that opens YouTube in a new tab, instead of YouTube's grey error screen. To get it playing inside the page:

1. In YouTube Studio → Content → Live → the stream → Details → Show more, tick **Allow embedding**. Also check that the stream is not set to "Made for kids" and has no age restriction; both stop embedding. New channels may also need phone verification (youtube.com/verify) before live embeds work.
2. If YouTube still won't allow it, stream from OBS to YouTube **and** to a service that gives an `.m3u8` link. Paste that link in the host panel and it plays here directly. Options include Cloudflare Stream Live (Live Inputs → add a YouTube output too), Mux, or a restream service. Keep the YouTube link in the panel's chat field, so the YouTube live chat still shows.

To try a link on your own screen only, open `/?v=<link>`.

## Host controls (hidden launch button)

1. Set `HOST_KEY` in Vercel to a long random value, and connect **Upstash Redis** (Vercel → Storage → Upstash Redis → connect to this project). Redeploy.
2. On the computer you present from, open the site once as `https://<site>/?host=<HOST_KEY>`. The browser remembers it and the host panel opens.
   - To rehearse with the test audience, open `https://<site>/?preview=<PREVIEW_KEY>&host=<HOST_KEY>` instead (or press **Open with test audience** in the panel). The **Restart test audience** button shows only on the preview link, since that is the only place the test audience runs.
   - The link to give others for a preview is `https://<site>/?preview=<PREVIEW_KEY>` (**Copy preview link to share** in the panel). Never share a link with `host=` in it.
3. After that, the **small gold diamond in the footer** (between "© WeddingVale" and "Brand created by MarkTale World") opens and closes the panel. For everyone else it does nothing. On a browser that hasn't been set up, clicking it five times quickly asks for the host key.

The panel has:

- **Launch WeddingVale**: press twice (the first press arms it). Every open page plays the celebration within about 3 seconds. That's the ribbon cut, the WV monogram rising, poppers with rose petals, fireworks and balloons, about 16 seconds in all. Anyone who opens the page in the next 2 minutes sees it too. After that the header shows "Launched".
- **Rehearse on my screen**: plays it on your screen only.
- **Live chat: Pause / Stop / Resume**: Pause keeps the messages on screen but nobody except the host can send. Stop closes the chat for viewers (they see "The chat is closed"). Resume opens it again. It reaches every viewer within about 3 seconds; the host can still post in every mode.
- **Reset launch**: clears the launch so it can be fired again after a rehearsal.
- **Video link / YouTube link for chat**: change what every viewer plays without redeploying.

Under `npm run dev` this works without Redis: open `http://localhost:3002/?host=<HOST_KEY>` from `.env.local`.

## Live chat and numbers

- **Live chat** (right side) is the site's own chat. Anyone can type a name once, then send messages, and everyone watching sees them within about 3 seconds. Messages are kept in the same Upstash Redis as the host controls (the latest 300). There are some limits against spam:
  - one message every 3 seconds per network
  - 200 characters per message
  - no links
  - names like "WeddingVale", "MarkTale" or "admin" are refused
- **In host mode** your messages post as **WeddingVale** with the gold owner badge. Hovering a viewer's message shows a × that removes it for everyone.
- **Watching now, likes, subscribers** come from the YouTube Data API (`YOUTUBE_API_KEY`) and refresh every 15 seconds. Without a key they are hidden.

## Testing with a simulated audience

Under `npm run dev` the chat and comments fill with a generated audience (`lib/simulate.ts`); real messages typed into the chat appear among the generated ones. On the deployed site it shows only for `/?preview=<PREVIEW_KEY>`. Delete `PREVIEW_KEY` (or set `SIMULATE_AUDIENCE=0`) before the launch.

## Brand files

`public/brand/weddingvale-logo.webp` is the WV monogram (gold rings and roses), used in the header, the waiting screen, the footer and the celebration; `weddingvale-logo-white.webp` is a white version. The "WeddingVale" wordmark is live text in Cormorant Garamond painted with the gold gradient. `weddingvale-avatar.png` is the monogram on a wine disc (the host's chat avatar), `logo.png` and `favicon.ico` are the site icons, `og-launch.jpg` is the 1200×630 link-preview card, and `marktale.png` is the MarkTale logo.

Theme colours are at the top of `app/globals.css` (wine `#3e1520`, gold, rose `#c96b82`, blush and cream, as on weddingvale.in).
