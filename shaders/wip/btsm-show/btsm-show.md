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
