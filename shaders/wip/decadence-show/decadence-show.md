# decadence-show: Sands of Eternity

One hourglass of glowing sand for Decadence Arizona (Phoenix Raceway, 2026-12-30 and 31, theme "Sands
of Eternity"). Original visuals only: no festival logos or artwork. Modelled on `btsm-show`.

```
?shader=wip/decadence-show/1&wavelet=true&controller=wavelet-ease&controller=decadence-hourglass&controller=decadence-roomlight&controller=decadence-rec&fullscreen=true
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
moves. A confirmed drop swells SHATTER in over whatever is playing. `knob_5` holds an act; 0 is auto.
In a held act the glass empties in about a minute and turns over by itself.

## Midnight

On Dec 31, by the phone's own clock:

- 23:00 to 00:00: the glass stays visible and the sand in the top bulb is the real time left. The
  area of the sand matches the share of the hour, so half the sand is 23:30.
- From 23:55 the story settles on the HOURGLASS and stops moving on.
- The last ten seconds count down in numerals, with a ring closing in on every second.
- 00:00: a gold SHATTER and the new year in sand. It lingers about 90 s, then flows into ETERNITY.

Any other day it does nothing. Preview with `&midnight=<seconds to pretend are left>`, such as
`&midnight=20`.

## Audio

| what moves | feature |
|---|---|
| story speed, wind, currents | `energySpring` |
| stream width, splash, dial and core glow | `waveletBassSpring` |
| glass wall, sand flash, zoom | `ds_kick`, an eased `wavelet_bassHit` |
| twinkle of stars and grains | `waveletBand5Spring` |
| SHATTER on a drop | `wavelet_confirmedDrop` after a build |

All levels are multiplied by `quietGate`. All motion is `phase += rate * dt` in the controller.

## Things to know before editing

- The palette is in linear light. Dim sand goes to violet, because dim gold is brown.
- The final soft ceiling lifts dark values. `prevAt` undoes it; without that, trails never fade.
- Each act is behind a level check, so a frame pays for one or two acts.
- `decadence-roomlight` and `decadence-rec` are copies of the BTSM ones, not imports. A phone's service
  worker can hold an old copy of a file, so a new export added to a BTSM file could be missing there.
  The camera steers only the two night hues; the sand stays gold. It is never shown.

## Iterations

### 1.frag
The first cut, written on the evening of Dec 30 as the gates opened. Then, the same evening:

- Drops. The BTSM rule never fired on a test build and drop: it reads the energy slope per frame, so a
  120 Hz phone sees half the rise a 60 Hz one does. The slope is now per second, and the kick coming
  back after a loud gap of 3.5 s or more counts as a drop too. At most one drop in 16 s.
- The numerals draw over the trails with a dark edge, so gold reads on gold.
- Cost: 0.31 to 0.53 ms of GPU time a frame at 768x860 on a desktop card, against 0.83 to 0.96 ms for
  `btsm-show/2`. Not measured on a phone.
- Testing with sound: Playwright stalls `audioWorklet.addModule`, so every feature stays empty there.
  Launch Chromium directly with `--use-file-for-fake-audio-capture=<wav>` instead.
- `decadence-story` is now `decadence-hourglass`; the old name forwards to it. Measured on the preview: a
  browser that had opened the first version got the new shader at once, but ran the old controller for
  that whole visit. After changing a controller for a live show, give it a new name.
