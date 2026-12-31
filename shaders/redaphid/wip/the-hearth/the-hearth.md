# The Hearth

Several phones laid side by side make one picture: a great fire in a moonlit palace courtyard, with dancers around it. One phone alone shows the whole picture.

## Open it

Whole picture, with a grid to tap your spot:

`?shader=redaphid/wip/the-hearth/1&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-dance&controller=hearth-ears`

Add `&tile=5` for one phone's piece. Tiles count left to right, top to bottom. A tile link needs no taps.

| Setting | Meaning | Default |
|---|---|---|
| `tile` | this phone's spot | whole picture |
| `cols`, `rows` | mosaic size | 3, 3 |
| `gap` | dead space between two screens, as a share of one screen's width | 0.08 |
| `grid=0` | whole picture without the grid | on |
| `clock` | hold the shared clock at this many seconds, for stills | live |

## Why the tiles agree without talking

- Position and motion come only from the shared clock. `hearth-mosaic` works it out, corrected against Cloudflare's clock.
- No shader or controller state decides where something is. Silk is the hand's own path a moment ago, worked out again each frame, not a simulation.
- Sound changes light only, so phones that hear different things never disagree about where a dancer is.

## Sound

| Signal | Drives | Why |
|---|---|---|
| `h_heat`, loudness over about 1 s | flame height, glow on the court | large areas must move slowly |
| `h_swell`, one long rise and fall | the drop | one clean swell, no strobe |
| `h_beat`, bass | belt coins, headband, lamp cores | small details may hit on the beat |
| `h_air`, treble | ember brightness | small details |

## Trap

The dancer's index into `h_body` must not be a compile-time constant. With a constant, the Direct3D shader compiler dropped the first dancer's forearms.
