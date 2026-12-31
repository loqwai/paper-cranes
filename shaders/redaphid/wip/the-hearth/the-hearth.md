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

## The evening

Five acts of 48 seconds, the same on every phone: a solo, a circle that carries the dancers behind the fire and from phone to phone, a line with arms on shoulders, a whirl, and long silks. `&bpm=140` sets the dancers' tempo; put the same number in every phone's link.

A phone showing the whole picture has nobody to agree with, so loud music hurries its dancers along. Tiles do not do this.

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

## Flash safety

Motion runs on the clock, not the music, so a short sample misses most of it. Step the whole 240 second evening. Dark folds in the silk once flashed 13% of the centre tile as they swept over the fire; softer, more see-through silk brought that under 2%.

## Trap

The dancer's index into `h_body` must not be a compile-time constant. With a constant, the Direct3D shader compiler dropped the first dancer's forearms.
