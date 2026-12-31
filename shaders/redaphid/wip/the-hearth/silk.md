# The Hearth: dancers and silk

Variants of The Hearth where the dancer and the silk are the subject. Tiles and the shared clock come
from `controllers/hearth-mosaic.js`; open any scene with

`?shader=redaphid/wip/the-hearth/silk-N&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-silk-N`

and add `tile=1..9` for one phone of a 3 x 3 wall (`cols`, `rows`, `gap` change the wall).

For a projector or any lone landscape screen, add `grid=0` instead. Each scene has a wide version of its own there.

## How it works

- `controllers/hearth-silk-body.js` solves one dancer from the clock: eight authored poses joined by a
  smooth curve, forearm 0.14 s and hand 0.3 s late, skirt later still. No state, no microphone,
  so every phone draws the same body.
- `controllers/hearth-silk-cloth.js` turns bodies and silk paths into short point lists. The shader only
  draws lines with thickness and cloth cells, which is what keeps it cheap.
- `silk-parts/*.glsl` are the shared pieces. `node scripts/hearth-silk-build.mjs` joins them into
  `silk-N.frag`. Edit the parts, not the joined files.
- `node scripts/hearth-silk-sheet.mjs N out.png` draws six moments; add `--mosaic 3x3@8` for the tiles.

## Sound

| signal | drives | speed |
|---|---|---|
| `energySpring` x `quietGate` | brightness of fire, silk and windows, up to about a third | 1 s average |
| `trebleNormalized` x `quietGate` | trims, silk creases, embers | 0.12 s, small details only |

On a tile, movement never follows the microphone: two phones hear different things and the picture would tear.
A lone screen has no neighbours, so there `makeEars` runs its own dance clock, 0.9 to 1.4 times normal speed with the
1 s loudness, and gives one slow swell when the music lands, at most every 14 s. Silk in scenes 1 and 3 flies fuller with both.

## Scenes

Winter is outside and the hearth inside: snow falls and lies by position and clock alone, frost grows in the upper
corners. Wide versions: 1 adds lamplit rooms, 2 one row of five large arches, 3 a window onto the snow, 4 and 5 a
snowy court.

- **silk-1, the veil dancer.** One sheet of saffron silk comes in from the top of the picture, runs through
  one hand, behind her back, through the other hand and out at the bottom. Its lining is teal, so a turn shows.
- **silk-2, the arches.** One arch, one lamp and one dancer per spot of the mosaic, for any `cols` and `rows`.
  Three voices of the same phrase, 1.1 s apart along the diagonals, odd rows mirrored. Two silks weave along each row.
- **silk-3, the shadow dancers.** Two dancers by the fire share one silk. Each stands before a lamp of her own,
  so her giant shadow on the wall is the same body looked up through that lamp: one lapis, one ember, both darker
  where they cross. The silk throws coloured light, not black.
- **silk-4, the garden from above.** Three dancers circle the fire in a courtyard with four water channels. A ribbon
  point is where her hand was a moment ago, let go outwards, so turning plus circling draws the loops.
- **silk-5, the whirling skirt.** A three-tiered skirt opens over 48 s from a dancer's size to a mandala as big as
  the wall, and closes again.

## Flash safety

`node scripts/hearth-silk-music.mjs <local server> N --bpm 140,174,240 [--tile T --view 412x915]` plays a synthesized
track through the real page in Firefox (Chromium under Playwright never loads the audio worklet) and measures the screen.
The area above 3 flashes a second must stay below 10%. A run that draws under about 30 frames a second proves nothing.
Run it with `--strobe 5` first: it must report about 25%, or the check itself is broken.
`hearth-silk-flash.mjs` is the quick version without a browser page.

Highest result over 140, 174 and 240 bpm, about 34 s each:

| scene | projector view | tile |
|---|---|---|
| silk-1 | 1.7% | 7.6% (tile 5), 2.7% (tile 8) |
| silk-2 | 1.1% | 4.8% (tile 5) |
| silk-3 | 0.6% | 2.2% (tile 8) |
| silk-4 | 1.4% | 1.3% (tile 5) |
| silk-5 | 7.8% | 6.8% (tile 1) |

Turning patterns are the risk, not the light. The first silk-5 failed at 32% because 32 embroidered stars passed each
point too often; that is why its cloth turns in 27 s and silk-4's skirts have only 8 petals.
