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

`makeEars` in `controllers/hearth-silk-cloth.js` reads `controllers/hearth-ears.js`, so all Hearth looks land together.

| signal | drives | speed |
|---|---|---|
| loudness | brightness of fire, silk and windows | about 1 s |
| bass away, then back | light holds back, then one long swell, at most every 14 s | seconds |
| treble | trims, silk creases, embers | fast, small details only |

On a tile, movement never follows the microphone: two phones hear different things and the picture would tear.
A lone screen has no neighbours, so there the dance keeps its own clock and quickens with loudness and the swell, and
the silk in scenes 1 and 3 flies fuller.

## Scenes

Winter is outside and the hearth inside: snow falls and lies by position and clock alone, frost grows in the upper
corners. Wide versions: 1 adds lamplit rooms, 2 one row of five large arches, 3 a window onto the snow, 4 and 5 a
snowy court.

While the shader compiles, `controllers/hearth-silk-ember.js` lays a dim ember glow over the black page.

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

`node scripts/hearth-silk-music.mjs <local server> N --bpm 140,174,240 [--tile 1,2,3 --view 412x915 --at 3]` plays drop
tracks through the real page in Firefox (Chromium under Playwright never loads the audio worklet) and measures the screen.
The area above 3 flashes a second must stay below 10%; aim for 5%. A run does not count when no music reached the scene, a
second drew fewer than 30 frames, or the server sends an old controller. `--strobe 5` must report about 25%. `--map` and
`--trace` show where a spot flashes and why: use them before changing anything. `hearth-silk-flash.mjs` is quicker but draws
small, so it misses thin trims.

What has flashed so far, all of it movement and none of it light:

- Folds of silk and pleats sweeping past in fast moves. They soften with speed (`foldBlur`, `pleatBlur`).
- Narrow gathered silk swinging across the moon. Its creases are always soft.
- The dance itself at full speed, so everything runs at three quarters (`TEMPO`).
- The 32 embroidered stars of silk-5, so its cloth turns slowly.
