/**
 * hearth-silk-5 — the whirling skirt. Load after wavelet-ease and hearth-mosaic.
 * One slow breath of 96 s opens the skirt from a dancer's size until it covers the whole wall, and closes it.
 */
import { glowUntilPicture } from './hearth-silk-ember.js'
import { smooth } from './hearth-silk-body.js'
import { reachOf, makeEars } from './hearth-silk-cloth.js'

const TAU = Math.PI * 2
const BREATH = 96
// The embroidery has 32 stars around: any faster and they pass a point more than 3 times a second.
const CLOTH_TURN = 27
// A lone screen dances up to 1.4 times faster when the music is loud, so its turn starts slower.
const LONE_TURN = 40
const HER_TURN = 13.5

export function make(cranes) {
    glowUntilPicture(cranes)
    const ears = makeEars()
    return (features) => {
        const { hs_swell, hs_spark, dance: seconds } = ears(features)
        const half = reachOf(features.h_scene)
        const wide = !features.h_scene?.[1] && half > 1
        const least = wide ? 0.86 : 0.42
        const open = smooth(0.06, 0.94, 0.5 - 0.5 * Math.cos(TAU * seconds / BREATH))
        const corner = Math.hypot(half, 1) * 1.12
        return {
            hs_swell, hs_spark,
            hs_half: half,
            hs_time: seconds % 3600,
            hs_her: TAU * ((seconds / HER_TURN) % 1),
            hs_whirl: [TAU * ((seconds / (wide ? LONE_TURN : CLOTH_TURN)) % 1), least + (corner - least) * open, open, (wide ? 0.29 : 0.205) + 0.055 * open],
        }
    }
}
