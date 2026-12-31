# Live DJ for the Decadence stickers

One page leads every phone that shows a Decadence sticker. Guests set nothing up: the page behind the
sticker listens by itself. With no DJ, no signal or no free slot, a sticker plays as it always has.

```
decadence-dj.html#key=…  ── 16 sockets, /ws/dj-<key>-0..15 ──►  relay  ── /view/<view id> ──►  sticker pages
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

- **The key is the lock.** 256 random bits in the DJ link's hash. It names the relay rooms, and only a page in
  a room can feed its viewers. The page moves the key from the address to the tab's session storage before
  any other script runs.
- **The service worker skips an address with a key**, and the page deletes copies an older worker made. Cached
  addresses can be read by any script on the site.
- **Stickers hold only view ids.** The relay makes them one way from the room names. They let a page listen.
- **Never put the DJ link in the repo, a log, a chat or a public page.** To replace a leaked key, run
  `node scripts/nfc/dj-key.mjs <file outside the repo>` and deploy the new `decadence-live.js`.

## What a phone accepts

Eight numbers, each clamped; anything else in a message is ignored. Never code, a shader name, a link or
text. Drops are at least 2 s apart, acts at least 0.7 s, and faders glide, whatever is sent. Phones send nothing.

## Two DJ pages

Phones follow the page touched last. The other one says "Another page leads" until it is pressed again.

## Limits

- 32 phones a room, 16 rooms: 512 phones. Someone who opens hundreds of sockets can fill the slots. Phones
  left out play their own story, and nobody gains control.
- A locked phone gives its slot back and rejoins when it is unlocked.
- After 8 s without a message, a phone goes back to its own story.
