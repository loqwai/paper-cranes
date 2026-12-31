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
- `palace-2`: a wall of lamp-lit arches, a figure or a screen in each, around one great portal with the fire.
- `palace-3`: from above. A girih floor whose stars open and close in rings that leave the fire, with whirling skirts.
- `palace-4`: rooftops under a huge moon, a beacon fire, and dancers who swing fire on chains.
- `palace-5`: a coloured glass window with the fire behind it. Its light and the dancers' shadows cross the floor.
- `palace-6`: a winter night, made for a 16:9 projector. Snow, moonlight and saguaros outside the arches, the fire inside.
  Frost grows in from the frames and melts back as the music gets louder.

Compile time matters more than frame cost here. Call `dancer`, `city` and `glass` once in the source, inside a loop:
with separate calls `palace-1` took 18 s to compile on Windows and could kill the tab. In a loop it takes 1.5 s.
