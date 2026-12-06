# btsm-show — The Tiger's Eye

A story in one iris for a Black Tiger Sex Machine night (Mesa, 2026-12-05): forked from
`redaphid/iris/1` (the wavelet iris), with original visuals only — no band logos or artwork, just the
mood: black, electric, a tiger's eye behind an LED visor.

```
?shader=wip/btsm-show/1&wavelet=true&controller=wavelet-ease&controller=btsm-show&fullscreen=true
```

The `btsm-show` controller (`controllers/btsm-show.js`) runs the acts the way `black-sun` runs the sun
(docs/storylines.md): every param glides, the music decides when the story moves.

| # | act | what you see | moves on when |
|---|---|---|---|
| 0 | POWER ON | visor scanlines boot, the lid cracks open on a dim amber eye | a build, or 40 s |
| 1 | TIGER'S EYE | gold stroma, fur stripes curling round it, black pupil | drop → POUNCE; build / calm / 150 s → NEON HUNT |
| 2 | NEON HUNT | cyan / magenta two-tone split, the eye starts looking around | drop → POUNCE; build / calm / 150 s → MACHINE |
| 3 | THE MACHINE | six-blade aperture pupil that snaps on kicks, red LED ring | drop, or a long low stretch → POUNCE |
| 4 | POUNCE | the drop: fire tips, dive into the tunnel, limbus flare | after 32 s → AFTERGLOW |
| 5 | AFTERGLOW | lid sinks to a slit, embers, dim | a build or 90 s → TIGER'S EYE (the hue sweeps the whole wheel: rebirth) |

`knob_5` forces an act (`floor(k × 6)`; 0 = auto), e.g. `&knob_5=0.75` holds the POUNCE.
Every other dial is baked into `#define K1..K41` at the top of the shader so the phone needs no URL
knobs; edit those to retune.

## Phone / projector

- `@mobile: true`. Cuts vs iris/1: 12 petals (15), 4 plasma steps (5), the half-scale sub-layer only
  while diving (it doubled the fractal cost on every frame before).
- Works off the live mic (external mic on the Fold). Story timing uses energy trend + the
  wavelet-confirmed drop, so it needs `wavelet=true`.

## Iterations

### 1.frag
First cut, written in the hour before doors. Story params: `bt_open bt_stripe bt_neon bt_visor
bt_machine bt_fire bt_dive bt_dark bt_gaze bt_hueA bt_hueB bt_kick bt_pounce`.

## 2026-12-06, at the show: one continuous story, full palette

Aaron on the Fold at the venue: "Its mostly red. I want a continuous story."

- **Continuous story (controllers/btsm-show.js).** No held acts and no state-machine cuts. A story
  position slides forever through the acts (POWER ON once, then TIGER → NEON → MACHINE → POUNCE →
  AFTERGLOW → TIGER …), eased so it glides through each act without stopping, ~38 s per act at
  average energy. The music sets the speed (louder and building faster, calm and quiet slower).
  A confirmed drop swells the POUNCE in over whatever is playing and fades it back out (~14 s).
- **Palette.** Act hues are complementary pairs well away from red: tiger gold/violet, neon
  cyan/magenta, machine acid green/purple, pounce magenta/gold, afterglow indigo/teal, power-on
  blue/cyan. On top, the whole wheel drifts once every ~2 min (faster with the music). hueA blends
  as a direction and is followed unwrapped with a rate limit; hueB = hueA + a span that blends as a
  number, so the swing between them never flips. The hard-coded red rim and LED ring are gone.
- knob_5 still forces an act, now as an eased hold.

## 2026-12-06: the camera picks the palette (controllers/btsm-camera.js)

Aaron at the show: "uses my camera on my phone to sample the videos and color and theme match".
Chain `&controller=btsm-camera` after `btsm-show`. It opens the back camera (front if none), samples a
48×27 frame every 150 ms, finds the room's two strongest colours (Oklab hue histogram weighted by
chroma² × lightness, second peak at least 60° from the first) and its brightness, and pulls the
story's hueA/hueB toward them (rate-limited, never snaps). A vivid room raises neon, a dark room
dims a little, a sudden brightening (a strobe) flares the fire. The story keeps flowing and the
audio keeps driving it. knob_6 sets how much the room wins (default 0.85).
- Renamed to `btsm-camera` (old `btsm-cam` re-exports it; now `btsm-eyecam`) so phones skip the service worker's stale
  copy. It now tries the camera on load AND shows a full-screen "Tap to start camera + sound" overlay
  (the tap also resumes audio), retries exact-back → back → front → any camera, and keeps a status
  badge bottom-right (on / asking / denied with how to allow it in Chrome). Tap the badge to retry.
- Now `btsm-eyecam` (older names re-export it). Aaron: "Start 100% camera so I know it works, then
  have it fade over 20s to the visuals blending." Once the camera runs, the raw feed covers the screen
  at 100%, then over 20 s a plain video layer fades 1 → 0 while a `mix-blend-mode: screen` layer
  fades 0 → 0.4, so it settles as the room screened over the eye. CSS layers, not a shader texture:
  fastest at the show; a real in-shader blend is a later improvement.

## 2.frag: the tiger-head mask, plus recording (2026-12-06, at the show)

Aaron: "use the btsm logo as a mask as well through some of it" and "I need to be able to record
this screen". The mask is a front-facing tiger head drawn here as a 2D SDF (skull, jaw and muzzle,
cheek ruffs, ears; slanted eyes, nose, forehead and cheek stripes cut out). It is our own mark in
the spirit of the band's tiger, not their artwork.

- `bt_logo` (controllers/btsm-story.js): REVEAL. The scene shows only inside the head, with a neon
  edge and dark fur outside. Rises with the pounce overlay on a drop and through the POUNCE act.
- `bt_logoCut`: CUT. The head becomes a dark neon-edged silhouette over the eye, through THE MACHINE.
- The head breathes a little and swells on kicks.
- `controllers/btsm-show.js` is now `btsm-story.js` (the old name re-exports it), a fresh name past
  the service worker's stale copy.
- `controllers/btsm-rec.js`, chained last: a REC button top-left. Tap to start (pulsing red dot and
  timer), tap to stop and the file downloads. It composites the canvas with the camera layers at the
  opacity and blend the page shows, adds the mic track, and records mp4 where the browser can, else
  webm, capped at 1280 px wide.
- Aaron: "I do not want to see through the camera at all for 20s". `btsm-roomcam` (the one to use
  now) never shows the camera: it only samples the room's colours. Its tap prompt is a slim bar at
  the bottom, so the visuals stay in full view; the badge stays bottom-right. `btsm-eyecam` keeps the
  intro for anyone who wants it.
