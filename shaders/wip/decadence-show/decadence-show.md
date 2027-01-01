# decadence-show: Sands of Eternity

One hourglass of glowing sand for Decadence Arizona (Phoenix Raceway, 2026-12-30 and 31, theme "Sands
of Eternity"). Original visuals only: no festival logos or artwork. Modelled on `btsm-show`.

```
?shader=wip/decadence-show/1&wavelet=true&controller=wavelet-ease&controller=decadence-hourglass&controller=decadence-roomlight&controller=decadence-taprec&fullscreen=true
```

| # | act | what you see | `knob_5` |
|---|---|---|---|
| 0 | DUSK | night dunes, wind lifting grains, stars, the glass a faint outline | 0.08 |
| 1 | HOURGLASS | the glass lights up, sand falls through the neck, bass widens the stream | 0.25 |
| 2 | SANDSTORM | grains leave the glass and swirl in neon currents | 0.42 |
| 3 | TEMPLE | grains lock into turning gold rings of glyphs round a sundial | 0.58 |
| 4 | SHATTER | the drop: glass shards and sand blow out past the viewer | 0.75 |
| 5 | ETERNITY | a slow infinity loop that stands up into an 8 as the glass turns over | 0.92 |

One continuous story, about 34 s an act. Louder and building music runs it faster; a quiet room still
moves. A drop swells SHATTER in over whatever is playing. `knob_5` holds an act; 0 is auto.
In a held act the glass empties in about a minute and turns over by itself.

## Midnight

On Dec 31, by the phone's own clock:

- 23:00 to 00:00: the glass stays visible and the sand in the top bulb is the real time left. The
  area of the sand matches the share of the hour, so half the sand is 23:30.
- From 23:55 the story settles on the HOURGLASS and stops moving on.
- The last ten seconds count down in numerals, with the glass flashing on every second.
- 00:00: a gold SHATTER and the new year in sand. It lingers about 90 s, then flows into ETERNITY.

Any other day it does nothing. Preview with `&midnight=<seconds to pretend are left>`, such as
`&midnight=20`.

## Audio

It is tuned for a phone mic in a crowd, which hears energy of 0.01 to 0.07 and little below 100 Hz.
`wavelet-ease`'s `quietGate` is shut for most of that range, so `decadence-hourglass` does not use it.
It reads every band against that band's own recent floor and peak, and opens its own gate between
energy 0.0008 and 0.006.

Each part of the music has its own job, so the ear can match each one to the eye:

| in the music | uniform, from | what it does | why |
|---|---|---|---|
| kick | `ds_kick`, from `wavelet_bassHit` | punches the glass, dial and loop bigger; the sand splashes; the storm's currents surge | instant attack, cubic ease-out in 0.38 s, large enough to see across a room |
| snare | `ds_snare`, a sudden rise of `waveletBand4` | sparks fly off the neck, single glyphs flash, shard edges flare | small and bright, never where the kick is |
| held bass | `ds_b`, from bands 0 to 2 | widens the falling stream, lengthens the dial's rays, fattens the storm's currents | bass is slow and heavy, so it changes thickness |
| bands 0 to 5 | `ds_b0` to `ds_b5` | the end plates of the glass are a level meter; each dune crest, temple ring and shard layer follows its own band | parts of the picture move independently |
| hats, band 5 | `ds_b5` | stars and loose grains twinkle | high sounds, fine detail |
| melody | `ds_melody`, from `melodyFlow` | a lit patch of glyphs travels round each temple ring | pitch is a place on a circle |
| loudness | `ds_e` | speed of the wind, currents and story | changes pace, not whole-frame brightness |
| drop | `ds_burst`, `ds_shatter` | SHATTER takes over and the picture bends outward | the largest event in the set |

A drop is the bass coming back after being away: bands 0 and 1 rise to 1.9 times their 3 s mean and
60% of their 25 s peak. `wavelet_confirmedDrop` after a build also counts. At most one in 14 s.

All motion is `phase += rate * dt`, so it only goes forward. Hues follow the clock and the room only.

## Recording

`decadence-taprec`: four quick taps start a video, four more save it to the phone's downloads. Details,
and how a take survives a locked or closed page, are at the top of the file. `&recover=1` downloads
the takes of the last day again. The page's 9-tap install shortcut is off while it is loaded.

## Things to know before editing

- The palette is in linear light. Dim sand goes to violet, because dim gold is brown.
- The final soft ceiling lifts dark values. `prevAt` undoes it; without that, trails never fade.
- Each act is behind a level check, so a frame pays for one or two acts.
- `noMagenta` runs last. Violet light over gold sand adds up to pink, so the lesser of red and blue
  gives way. The act hues also stay below 5.2 rad, and the room camera's hues never cross 5.2 to 6.6.
- `decadence-roomlight` is a copy of the BTSM room camera, not an import. A phone's service worker can
  hold an old copy of a file, so a new export added to a BTSM file could be missing there. It steers
  only the two night hues; the sand stays gold. The camera image is never shown.

## Iterations

### 1.frag
The first cut, written on the evening of Dec 30 as the gates opened. Then, the same evening:

- Drops. The BTSM rule never fired on a test build and drop: it reads the energy slope per frame, so a
  120 Hz phone sees half the rise a 60 Hz one does, and its threshold assumes a line feed. See Audio.
- Phone-mic test: two CC-licensed electronic tracks with the lows cut at 110 Hz, crowd noise added and
  a mean of -36 dB. `quietGate` stayed under 0.35; the bands ran 0 to 1. All three known drops fired
  within a second of the bass returning, with no false ones in 100 s.
- The numerals draw over the trails with a dark edge, so gold reads on gold.
- Cost: 0.31 to 0.53 ms of GPU time a frame at 768x860 on a desktop card, against 0.83 to 0.96 ms for
  `btsm-show/2`. Not measured on a phone.
- Testing with sound: Playwright stalls `audioWorklet.addModule`, so every feature stays empty there.
  Launch Chromium directly with `--use-file-for-fake-audio-capture=<wav>` instead.
- `decadence-story` and `decadence-sands` are now `decadence-hourglass`; the old names forward to it. Measured: a
  browser that had opened the first version got the new shader at once, but ran the old controller for
  that whole visit. After changing a controller for a live show, give it a new name.

### 2.frag: the sticker edition
For NFC stickers that people tap and keep. With no `dv_` numbers in the link it draws what 1.frag
draws (0 of 1,267,200 channels differed in each of the six acts before the flash safety below). Each sticker's link sets some of them, listed at the
top of the file: glass, frame, land, sky, sand pattern, currents, glyphs, rings, shards and the loop.
`controllers/decadence-tag.js` runs `decadence-hourglass` unchanged, then gives the sticker its palette
(`dv_a`, `dv_b`, `dv_s`) and its starting place in the story (`dv_start`). No camera, no recorder.

Flash safety in 2.frag, measured on loud tracks at 140, 174 and 240 bpm: no scene punches twice within 0.4 s, falls
and contour currents (`dv_flow=4` and `5`) sweep at half speed, SHATTER's streaks are longer and staggered so they do not blink, and spiral
streaks (`dv_break=3`) instead fly at 0.3 speed, are not bent by a drop, zoom less on a kick and pulse half as much with the music.

- The stickers are in `nfc-variants.json`, made by `scripts/nfc/decadence-variants.mjs`, which only ever
  appends. Each one differs from every other in at least two of sky, land, glass, sand and frame, or in
  four of them when the palette is the same, and its hourglass picture must measure at least 0.055 away
  in Oklab from every other.
- **Stickers carry these links.** `2.frag`, `decadence-tag.js`, `decadence-hourglass.js` and
  `wavelet-ease.js` must keep drawing the same picture for them. Add new `dv_` numbers or new files.
- First picture: as fast as 1.frag on an OpenGL driver. On Windows, D3D takes 4 to 7 s to compile it the
  first time, against 2 to 3 s for 1.frag.

### 4.frag: sound sets speed
Needs one more controller, after the usual two: `&controller=decadence-drive`. Without it the picture runs on
decadence-hourglass's numbers: still forward only, a little plainer.

- That fallback matters on phones. The service worker answers from its cache and reloads the page as soon as one
  file is new, so for a visit a phone can pair a new 4.frag with an old decadence-drive. Once this is live, do not
  rename what decadence-drive sends. Give a changed controller a new file name.
- The live DJ's speed fader does nothing here: decadence-drive replaces the speeds that it scales. His act, colour
  and energy controls still pass through. Read from the code, not tried.

- Sound never sets a place, a size or an angle. A kick adds speed that is all but gone a second later, a build
  winds the speed up over ten seconds, a drop rushes on for a second and a half. Every phase only gains. The
  speeds and their caps are one table in `controllers/decadence-drive.js`.
- Every look travels: ridges come up at the horizon and pass under the viewer, stars fly out, Temple's rings
  leave the sundial and pass, Sandstorm's current runs one way and a drop carries the glass off one side and
  brings it in from the other, Eternity turns half round and looks the same.
- In the full story a drop moves on to the next act. 1.frag visits Shatter and comes back.
- Nothing large lights up on a hit. The bands that set brightness and width ease over half a second up and a
  second down.
- What flashed before, above all on a tall screen: zooming in and out on each kick (four light swings a kick over
  every edge), fine texture jumping several cells, and a fading level multiplied by a growing count.
- K7 only turns it down from the default.
- The shader takes two to three seconds to compile for a first visitor on a Windows desktop. decadence-drive shows
  a still dusk until then.
- What twinkles runs on the page's clock in whole turns per 1000 s, because that clock wraps there.

## Live DJ

`controllers/decadence-dj.js` lays a DJ's moves over the story on every sticker phone. `decadence-tag` and
`decadence-hourglass` load it by themselves, so links do not change. The link with the room camera and the
recorder does not load it. `controllers/decadence-live.js` brings the values.

| Value | What it does |
|---|---|
| `dj_on` | 0: the sticker's own story, number for number what it was without a DJ |
| `dj_act` | 0 the story, 1 to 6 glides to that act in about a second and holds it |
| `dj_drop` | each rise throws SHATTER over whatever plays for 8 s. The first value a phone sees never does |
| `dj_energy` | 0 calms what the phone hears, 1 lifts it |
| `dj_hue` | pulls night, neon and sand 65% of the way to shared anchors: 0 teal and gold, 1 violet and orange |
| `dj_speed` | 0.4 to 2.5 times the motion; the shards of SHATTER never go faster than their own pace, and at 0.8 of it during a drop: faster ones flicker |

While he leads, and until his last move has faded, kicks, snares and drops together show at most one hit every 0.42 s, so faster music shows every
second beat. Without a DJ the hits are as they were.

His drop beats the midnight countdown, the countdown beats his act. Through the last hour he can still
choose acts, with the glass showing the real time left; from five minutes before midnight it takes over.

Try it without a DJ page: `&dj_on=1&dj_act=4&dj_hue=0`. A link with `dj_on` in it ignores the live show.
Tests: `npx vitest run controllers/decadence-dj.test.js`.
