# The Hearth: palace variants

The place and the fire are the subject. Dancers are fully clothed figures inside the scene.

Open any of them with
`?shader=redaphid/wip/the-hearth/palace-1&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-palace`

Each scene is one function, `picture(p, T)`: a position in the whole picture and the shared clock. `hearth-mosaic`
decides which piece a phone shows, so tiles join without talking to each other.

| Sound | What it moves |
|---|---|
| `h_beat` (bass) | gold line glint, sparks, lamp cores |
| `h_air` (treble) | stars and small glints |
| `h_heat` (1 s loudness) | firelight, only when one phone shows the whole picture |
| `h_tension` (climbs while the bass is away) | flames sink, frost and snow creep in, dancers slow; whole picture only |
| `h_swell` (the bass comes back) | one long rise: tall flames, bright room, frost melts; whole picture only |

On a wall the mic reaches only the middle of each phone and fades to nothing at its edge, so no seam shows.

The girih is polygons in contact on the 3.12.12 tiling: twelve-point stars, with a contact angle that moves.

- `palace-1`: the flames are dancers, under an arch with the moon behind and a pool below. The torn tongues behind them and the sway of their edges climb slowly: at twice the speed they flicker red 3 times a second over a tenth of the centre phone.
- `palace-2`: a wall of lamp-lit arches, a figure or a screen in each, around one great portal with the fire.
- `palace-3`: a court from a high balcony. The floor's stars open and close in rings around the fire, people dance around
  it, and settled snow has melted only where it is warm.
- `palace-4`: rooftops under a huge moon, a beacon fire, and dancers who swing fire on chains.
- `palace-5`: a coloured glass window with the fire behind it. Its light and the dancers' shadows cross the floor.
- `palace-6`: a winter night, made for a 16:9 projector. Snow, moonlight and saguaros outside the arches, the fire inside.
  Frost grows in from the frames and melts back as the music gets louder.

Compile time matters more than frame cost here. Call `dancer`, `city` and `glass` once in the source, inside a loop:
start loops at `ZERO`, so that the compiler cannot unroll them. With separate calls `palace-1` took 18 s to compile on Windows and could kill the tab. In a loop it takes 1.5 s.

## The drop

A hissy build is louder than the bass drop after it, so loudness cannot find the drop. `hearth-ears` compares the
bass with its own usual level. The swell starts when bass returns after at least 2.5 s away, at most once in 14 s.
In a noisy room it may miss a drop, but noise did not make it fire at a wrong moment.

In palace 2 and 5 the light itself carries the build. `hp_dim` remembers how far the bass has been away: lamps go out
one by one (2), the windows fade (5). When the bass returns, `hp_front` travels outward from the fire at one picture
unit a second and relights what it passes, so each lamp rises once. Both are 0 on wall tiles.
