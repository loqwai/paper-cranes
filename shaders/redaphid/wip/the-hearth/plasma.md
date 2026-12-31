# The Hearth: plasma

Winter cold against hearth fire, from `redaphid/wip/plasma-event-horizon/4`. No file was ever called "plasma advanced". That one has the most knobs of any plasma and the settings Aaron saved while playing it.

## Open it

https://2cb.pw/hearth always opens the newest draft. It points at `/draft` on the `hearth-plasma` preview, and `public/_redirects` decides what `/draft` opens.

`?shader=redaphid/wip/the-hearth/plasma-1&wavelet=true&grid=0&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma&controller=hearth-looks`

Tap the left or right edge of the screen, or press the arrow keys, for the next look (`controllers/hearth-looks.js`). This is off on a mosaic tile and on the spot grid. A step lets go of the knobs in the link, so a preset does not leak into the next look.

For a mosaic, use `&tile=1` to `&tile=9` on nine phones. See `the-hearth.md` for the other mosaic settings.

## Drafts

| Draft | Look |
|---|---|
| `plasma-1` | a smooth ember orb, ribbons of ice light behind it |
| `plasma-2` | the same orb with a cooling crust, gold in the cracks, and faceted frost around it |
| `plasma-3` | fire and ice marbled over the whole frame in thin layers, gold where they touch |
| `plasma-4` | aurora over a bed of coals, tongues of plasma between them |
| `plasma-5` | a black hole: fire in fine threads round the dark, a photon ring, ice light bent behind it |
| `plasma-6` | warm and cold silk over the whole frame, after `taco/clean-plasma` |
| `plasma-7` | the bands of `plasma-knobs` as a flat poster, frost and ember, inked in black |
| `plasma-8` | the marble of `plasma-3` made to answer the music. Loudness slowly leans it to fire or ice, a build draws the light in to the seam, the drop opens it. The border stays near the middle, so one phone always shows both |
| `plasma-9` | combed fur, warm round a hearth and frosted beyond it: the strands, stars and outgoing waves of `taco/clean-plasma` |

## Colour

Everything has a temperature: moonlight, ice, teal, lapis, night, ember, gold. Fire and ice only meet through night, so no blend can pass through magenta.

## Knobs

Numbers and meanings are those of `plasma-event-horizon/4`. An untouched knob rests at the saved value. Not every look uses every knob: SOFTNESS moves only 1 and 2, PHOTON RING only 1, 2 and 5, and VOID INNER does nothing on 6 and 7.

| Knob | Name | Saved | Here |
|---|---|---|---|
| 1 | SHAPE TWIST | 0.346 | how fast the fire turns over |
| 2 | COLOR SPIN | 0.031 | bands sliding along the temperature scale |
| 3 | FRACTAL DENSITY | 0.488 | how tightly the folds pack |
| 4 | WARM DEPTH | 1 | darker, deeper embers |
| 5 | THEME ICE-FIRE | 0.85 | reach of the fire: 0 mostly winter, 1 mostly hearth |
| 6 | RADIATION RATE | 1 | speed of the slow rings, at most one every 2 s |
| 7 | WAVE STRENGTH | 0.882 | depth of the folds |
| 8 | SOFTNESS | 0.976 | soft or hard edge to the plasma |
| 9 | FRACTAL EVOLVE | 0 | slow change of the folds themselves |
| 10 | LENS STRENGTH | 0.622 | pull towards the centre |
| 11 | DRIFT SPEED | 0.362 | slow wandering of the shape |
| 12 | PHOTON RING | 0.528 | radius of the moonlight ring |
| 13 | DROP FLARE | 0 | extra glow in the swell of a drop |
| 14 | BRIGHT LIFT | 0.394 | overall lift |
| 15 | BEAT PUNCH | 0.417 | how hard the kick hits cracks, edges and rings |
| 16 | VOID INNER | 0.102 | where the cold light fades to night |

## Presets on plasma-2

| Preset | Add to the link |
|---|---|
| deep winter | `&knob_5=0.25&knob_16=0.8` |
| wild fire | `&knob_5=1&knob_4=0.3&knob_3=0.8&knob_7=1` |
| calm eclipse | `&knob_3=0.1&knob_7=0.35&knob_8=0.4&knob_12=0.9&knob_5=0.5` |

## Presets on plasma-9

These are the seeds saved with `taco/clean-plasma` and `taco/plasma`. There they only nudged the hue and the number of waves. Here each also places the hearth and sets how big it burns, which way the fur is combed and how coarse it is.

| Preset | Add to the link |
|---|---|
| tiger hide (also the default) | `&seed=0.618&seed2=0.755&seed3=0.892&seed4=0.029` |
| last ember | `&seed=0.236&seed2=0.373&seed3=0.51&seed4=0.647` |
| big blaze | `&seed=0.854&seed2=0.991&seed3=0.128&seed4=0.265` |
| woven blanket | `&seed=0.472&seed2=0.609&seed3=0.746&seed4=0.883` |
| snowed in | `&seed=0.09&seed2=0.227&seed3=0.364&seed4=0.501` |

## Sound

Large areas follow loudness over about a second (`h_heat`) and one long rise when the bass comes back (`h_swell`). `plasma-8` also follows a build (`h_tension`). The kick (low wavelet bands) lights cracks, edges and rings. The snap (high bands) lights snow, sparks and fine ice. Each starts at most once every 0.35 s. In a mosaic, sound and moved knobs change light only.

## Traps

Measure saturated red in linear light. In screen values these oranges look safely below the 0.80 line, in linear light most of the fire scale from ember to orange is above it. So anything that pulses in the fire counts as red flashing, and the kick must stay on thin lines there.

On a tile everything is magnified, so a line that is thin on one screen is a wide area there. `plasma-3`, `5`, `6`, `7` and `9` give the kick or snap less light when `h_scene.y` is 1. The layers of `plasma-7` also run on the slow clock `p_pour` there. The shared clock alone made them flash, at some times of day and not others, so count a tile at several clock times.

Thin layers over the whole frame flash as they sweep past. The first `plasma-3` ran on the same clock as the orb and flashed 39% of the screen. It has its own slow clock, `p_pour`.
