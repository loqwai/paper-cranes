/**
 * hearth-silk-5 — the whirling skirt. Load after wavelet-ease and hearth-mosaic.
 * One slow breath of 96 s opens the skirt from a dancer's size until it covers the whole wall, and closes it.
 */
import { smooth } from './hearth-silk-body.js'
import { reachOf, makeEars } from './hearth-silk-cloth.js'

const TAU = Math.PI * 2
const BREATH = 96
// The embroidery has 32 stars around: any faster and they pass a point more than 3 times a second.
const CLOTH_TURN = 27
const HER_TURN = 13.5

export function make() {
    const ears = makeEars()
    return (features) => {
        const { hs_swell, hs_spark, dance: seconds } = ears(features)
        const half = features.h_scene?.[0] ?? 0.48
        const open = smooth(0.06, 0.94, 0.5 - 0.5 * Math.cos(TAU * seconds / BREATH))
        const corner = Math.hypot(half, 1) * 1.12
        return {
            hs_swell, hs_spark,
            hs_half: reachOf(features.h_scene),
            hs_time: seconds % 3600,
            hs_her: TAU * ((seconds / HER_TURN) % 1),
            hs_whirl: [TAU * ((seconds / CLOTH_TURN) % 1), 0.42 + (corner - 0.42) * open, open, 0.205 + 0.055 * open],
        }
    }
}
