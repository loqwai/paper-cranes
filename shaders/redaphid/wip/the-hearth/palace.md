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
| `h_heat` (1 s loudness), `h_swell` (drop) | firelight, only when one phone shows the whole picture |

On a wall the mic reaches only the middle of each phone and fades to nothing at its edge, so no seam shows.

The girih is polygons in contact on the 3.12.12 tiling: twelve-point stars, with a contact angle that moves.

- `palace-1`: the flames are dancers, under an arch with the moon behind and a pool below.
