# The Hearth

Several phones laid side by side make one picture: a great fire in a snowy, moonlit palace courtyard, with three dancers around it. One phone alone shows the whole picture. A projector shows a wider courtyard.

## Open it

Whole picture, with a grid to tap your spot:

`?shader=redaphid/wip/the-hearth/1&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-dance&controller=hearth-ears`

Add `&tile=5` for one phone's piece. Tiles count left to right, top to bottom. A tile link needs no taps.

Add `&grid=0` for a projector. A landscape screen then gets a wider courtyard with a bigger fire and moon, and no bars.

| Setting | Meaning | Default |
|---|---|---|
| `tile` | this phone's spot | whole picture |
| `cols`, `rows` | mosaic size | 3, 3 |
| `gap` | dead space between two screens, as a share of one screen's width | 0.08 |
| `grid=0` | whole picture without the grid | on |
| `clock` | hold the shared clock at this many seconds, for stills | live |

## The evening

Five acts of 48 seconds, the same on every phone: a solo, a circle that carries the dancers behind the fire and from phone to phone, a line with arms on shoulders, a whirl, and long silks. Each dancer has their own moves and coat.

A screen showing the whole picture has nobody to agree with, so its dancers quicken with about a second of loud music and surge once on a drop. Tiles stay on the shared clock.

The figure is the series' shared body: `controllers/hearth-silk-body.js` for the joints and `silk-parts/dancer.glsl` for the drawing, copied into `1.frag`. `framesOf` in the body file gives a dancer their own list of poses.

## Why the tiles agree without talking

- Position and motion come only from the shared clock. `hearth-mosaic` works it out from the `Date` header of a small request to the site, and falls back to the phone's own clock.
- No shader or controller state decides where something is. Silk is the hand's own path a moment ago, worked out again each frame, not a simulation.
- On tiles, sound changes light only, so phones that hear different things never disagree about where a dancer is.

## Sound

| Signal | Drives | Why |
|---|---|---|
| `h_heat`, loudness over about 1 s | glow on the court, and flame height on a screen showing the whole picture | large areas must move slowly |
| `h_tension`, climbs while the bass is away | the build, on a screen showing the whole picture: cold closes in from the edges, snow thickens, the fire sinks. Warmth returns from the fire outward | the drop needs something to warm. The darkest point keeps about a third of the drop's brightness, for a small projector |
| `h_swell`, one long rise and fall | the bass coming back | one clean swell, no strobe |
| `h_beat`, bass | lamp cores | small details may hit on the beat |
| `h_air`, treble | ember brightness | small details |

## Flash safety

Motion runs on the clock, not the music, so a short sample misses most of it. Step the whole 240 second evening. Dark folds in the silk once flashed 13% of the centre tile as they swept over the fire; softer, more see-through silk brought that under 2%. Firelit skirt pleats flashed 10.5% of the bottom centre tile in a fast turn; they now blur as the turn speeds up.

## Trap

The dancer's index into `h_cast` and `hs_node` must not be a compile-time constant. With a constant, the Direct3D shader compiler dropped the first dancer's forearms.
