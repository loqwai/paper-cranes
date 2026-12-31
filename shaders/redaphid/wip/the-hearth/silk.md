# The Hearth: dancers and silk

Variants of The Hearth where the dancer and the silk are the subject. Tiles and the shared clock come
from `controllers/hearth-mosaic.js`; open any scene with

`?shader=redaphid/wip/the-hearth/silk-N&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-silk-N`

and add `tile=1..9` for one phone of a 3 x 3 wall (`cols`, `rows`, `gap` change the wall).

## How it works

- `controllers/hearth-silk-body.js` solves one dancer from the clock: eight authored poses joined by a
  smooth curve, forearm 0.14 s and hand 0.3 s late, skirt and braid later still. No state, no microphone,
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
| `trebleNormalized` x `quietGate` | coins, bangles, silk creases, embers | 0.12 s, small details only |

Movement never follows the microphone: two phones hear different things and the picture would tear.

## Scenes

- **silk-1, the veil dancer.** One sheet of saffron silk comes in from the top of the picture, runs through
  one hand, behind her back, through the other hand and out at the bottom. Its lining is teal, so a turn shows.
- **silk-2, the arches.** One arch, one lamp and one dancer per spot of the mosaic, for any `cols` and `rows`.
  Three voices of the same phrase, 1.1 s apart along the diagonals, odd rows mirrored. Two silks weave along each row.
- **silk-3, the shadow dancers.** Two dancers by the fire share one silk. Each stands before a lamp of her own,
  so her giant shadow on the wall is the same body looked up through that lamp: one lapis, one ember, both darker
  where they cross. The silk throws coloured light, not black.
