/**
 * decadence-tag: one NFC sticker's own version of the Sands of Eternity story.
 *
 *   ?shader=wip/decadence-show/2&wavelet=true&controller=wavelet-ease&controller=decadence-tag&dv_...
 *
 * It runs decadence-hourglass unchanged (acts, sound, drops, midnight) and then gives the story this
 * sticker's palette and starting point. The shapes are uniforms that 2.frag reads from the URL itself.
 * With none of these set it is decadence-hourglass.
 *
 *   dv_a dv_b dv_s   Oklch hues (rad) of the night, the neon and the sand; the acts still sway them
 *   dv_start         where in the story it opens, 0..6
 *
 * decadence-dj lays a live DJ over the story, and passes it through untouched while there is none.
 *
 * STICKERS CARRY THESE LINKS. Do not change what this file, decadence-hourglass.js, wavelet-ease.js or
 * 2.frag draw for an existing link; make a new file instead.
 */
import * as hourglass from './decadence-hourglass.js'

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
// the arc from red round to violet; magenta lies outside it
const RED = 0.35, VIOLET = 5.2
const STORY = { a: 4.9, b: 3.4, s: 1.42 }          // the hues the story sways around
const tint = (hue, swayed, centre) => (hue > 0 ? clamp(hue + 0.6 * (swayed - centre), RED, VIOLET) : swayed)

export function make() {
  const fresh = !globalThis.__decadenceStory
  // a phone may still hold an older decadence-hourglass, whose make is the bare story
  const story = (hourglass.makeStory ?? hourglass.make)()
  const dj = hourglass.followDj?.() ?? { steer: (_, o) => o, paint: (o) => o }
  let placed = !fresh
  return (f) => {
    if (!placed) { placed = true; globalThis.__decadenceStory.pos = f.dv_start > 0 ? f.dv_start % 6 : 0 }
    const o = dj.steer(f, story(f))
    return dj.paint({ ...o, ds_hueA: tint(f.dv_a, o.ds_hueA, STORY.a), ds_hueB: tint(f.dv_b, o.ds_hueB, STORY.b), ds_gold: tint(f.dv_s, o.ds_gold, STORY.s) })
  }
}
