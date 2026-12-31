# Live DJ for the Decadence stickers

One page leads every phone that shows a Decadence sticker. Guests set nothing up: the page behind the
sticker listens by itself. With no DJ, no signal or no free slot, a sticker plays as it always has.

```
decadence-dj.html#key=…  ── a socket per room, /ws/dj-<key>-0 ──►  relay  ── /view/<view id> ──►  sticker pages
   buttons, faders           registered display: mirror-frame            read-only: a viewer's     controllers/decadence-live.js
                                                                         messages are dropped      -> dj_* features -> decadence-dj.js
```

It uses the relay as deployed ([board-mirror.md](board-mirror.md)). Nothing in the Worker changed.

| file | job |
|---|---|
| `decadence-dj.html`, `src/dj/` | the DJ page and its connection |
| `controllers/decadence-live.js` | listens, checks and smooths the numbers, writes the `dj_*` features |
| `controllers/decadence-dj.js` | turns `dj_*` into the picture |
| `scripts/nfc/dj-key.mjs` | mints the key and the public view ids |
| `scripts/nfc/dj-crowd.mjs` | the crowd test over the real relay |

## Who can send

- **The key is the lock.** 256 random bits in the DJ link's hash. It names the relay room, and only a page in
  the room can feed its viewers.
- **The key stays on the DJ page.** Before any other script runs, it moves from the address to the state of that
  history entry, which no other page can read. The service worker leaves the DJ page alone.
- **Stickers hold only view ids.** The relay makes them one way from the room names. They let a page listen.
- **Never put the DJ link in the repo, a log, a chat or a public page.**

To replace a leaked key, run `node scripts/nfc/dj-key.mjs <file outside the repo> --new` and deploy the new
`controllers/decadence-live.js`. Stickers and short links stay as they are. The old key stops working on each
phone as it loads the new version: at the next page load, or the one after if the service worker had a copy.

## What a phone accepts

Eight numbers, each clamped; anything else in a message is ignored. Never code, a shader name, a link or
text. Drops are at least 2 s apart, acts at least 0.7 s, and faders glide, whatever is sent. Phones send nothing.

If the DJ layer throws or gives a value that is not a number, that phone drops it until the next page load and
keeps its own story. If its files are blocked or slow, the story runs without them.

## Two DJ pages

Phones follow the page touched last. Opening a page takes nothing over. The other page says "No longer leading"
and its Let go button becomes "Take over".

## Limits

- One room: 32 viewers, one of which is the DJ page's own listener. `ROOMS` in `src/dj/rooms.js` is the one
  setting. The relay's limit of 32 is deliberate, so raising `ROOMS` is Aaron's decision. Then run `dj-key.mjs`
  on the same link file, which keeps the key, and deploy.
- Phones that find the room full play their own story. They try again for half a minute, then every 45 to 135 s.
- Phones can take every place, the DJ page's included. He can still lead; the page says "full".
- A locked phone gives its place back and asks again when it is unlocked.
- After 8 s without a message, a phone goes back to its own story.
