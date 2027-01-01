# The Coat, at Midnight

One figure in a big fur coat, in six acts that run into each other. On New Year's Eve the picture slowly turns
into a clock, and at midnight it goes gold.

Open it with both controllers and the wavelets:

```
?shader=coat-midnight/1&wavelet=true&controller=wavelet-ease&controller=coat-midnight&fullscreen=true
```

`1.frag` paints. `controllers/coat-midnight.js` decides which act is on, what time it is and what the music just did.
Without the controllers the shader still draws the coat, with plain values.

## Sticker dials

Add them to the link. Leave one out, or set it to 0, for the flagship look.
**These numbers are on stickers. Never change what a number draws. Add a new number instead.**

| dial | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| `cm_fur` | Shag | Curl | Leopard | Chevron | Sequin | Patchwork |
| `cm_hair` | Curls | Tophat | Mane | Spikes | Hood | Crown |
| `cm_sky` | Desert | Skyline | Moon | Aurora | Fireworks | Galaxy |
| `cm_halo` | Clock | Sunburst | Runes | Orbit | Crescent | |
| `cm_lining` | Hourglass | Galaxy | Silk | Molten | Champagne | |
| `cm_trim` | Plain | Buttons | Chain | Bowtie | Epaulettes | |

`cm_a` is the coat's hue. The fur runs from about `cm_a + 0.3` at the hem to `cm_a - 0.75` at the collar, the other way
round when `cm_a` is under 2.9, so that no coat turns magenta. `cm_b` the hue of the lining and halo, `cm_s` the hue of the sand and sparks. All three are
Oklch hues in radians, and 0 means the default (4.95, 3.5 and 1.45).
`cm_start` (0 to 6) is where in the story the link begins. `cm_seed` (0 to 1) moves the stars, the dunes and the locks of fur.

The dials in this table and `cm_seed` are compiled in from the link (`// @fixed` in the shader), because compiling all 27
choices took a phone three times as long. So they cannot change while the page runs: change the link and reload.

In the last hour the hoops are gold clock faces. From the last hour of the year, every lining shows the hourglass and every halo also shows the clock.

The time is always on the halo: a big gem for the hour, a small bright one for the minute, a spark for the second.

## Acts

The music flies the figure through six places. The world comes out of the halo and passes the viewer.
An act lasts about 24 seconds, and a drop takes you to the next one in a second and a half. `knob_5` above 0.02 holds act `floor(knob_5 * 6)`.

| act | the coat | what flies past |
|---|---|---|
| 0 Arrival | the coat in the dark, mostly outline and eyes | stars and a valley of gold dunes, deep blue |
| 1 Glow | the fur lights and works as an equaliser | teal hoops with a level meter on the rim |
| 2 Sandstorm | gold grains swirl round the figure | the throat of a gold sandstorm |
| 3 Temple | rings of glyphs turn behind the head | copper doorways of glyphs |
| 4 Shatter | shards and sparks fly past you | streaks and prism shards |
| 5 Eternity | the coat opens on an endless loop of sand | gold figures of eight, violet |

## What each sound does

| sound | uniform | job |
|---|---|---|
| kick | `onsetKick`, `cm_kick` | fur and shoulders puff out, a ring of light runs down the coat |
| snare | `onsetSnare` | sparks off the cuffs and the collar |
| hats | `onsetHat` | sequins in the fur twinkle |
| six wavelet octaves | `cm_e0..5`, `cm_g0..5` | six tiers of fur, hem lowest and collar highest: length, then glow |
| held bass | `cm_bass` | the hem flares |
| melody | `cm_melody` | a gem rides round the halo |
| brightness | `cm_cen` | eyes open wide, light climbs to the collar |
| flux | `cm_flux` | wind in the strands |
| entropy | `cm_ent` | strands curl |
| roughness | `cm_rough` | the edge of the fur frizzes |
| kurtosis | `cm_kurt` | the halo ring sharpens |
| crest | `cm_crest` | the sheen sharpens |
| skew | `cm_skew` | the head tilts |
| rolloff, spread | `cm_roll`, `cm_spread` | more stars, wider halo glow |
| steady rise (slope times rSquared) | `cm_build` | the halo tightens and the coat lifts |
| bass and energy | `cm_pFly` | how fast we fly: slow in a breakdown, never still, never back |
| wobbling bass | `cm_wub`, `cm_bend` | the gates, the dunes and the storm bend with the wobble |
| drop | `cm_burst`, `cm_rush` | a wave bends the picture outward, the flight rushes and lands in the next act |

Light hits are at least 0.42 s apart, so the picture stays under three flashes a second. Shape follows every hit.

## New Year

`cm_nye` goes from 0 to 1 by the phone's own clock on December 31, and is 0 on other days. It brings in champagne gold,
bubbles, gold tips on the fur, a brighter clock, and in the last hour an hourglass whose sand is the time left. The last ten seconds count
down on the chest. Then gold, and the numerals of the new year.

`&midnight=<seconds>` pretends that many seconds are left. Try 3600, 20 and 2. It names the nearest New Year: this year's until June, next year's from July.
