/**
 * hearth-silk-4 — the garden from above. Three dancers circle the fire, each turning, each trailing one
 * long ribbon. Load after wavelet-ease and hearth-mosaic.
 *
 * A ribbon point is where her hand was a moment ago, let go outwards: turning plus circling draws the loops.
 */
import { smooth } from './hearth-silk-body.js'
import { silkUniforms, lookedAt, reachOf, makeEars } from './hearth-silk-cloth.js'

const COLUMNS = 40
const TRAIL = 4.1
const REACH = 0.172
const TAU = Math.PI * 2

// Whole laps and whole turns fit the day, so midnight has no jump. The turn and the pleat count in the
// shader go together: pleats must pass a point less than 3 times a second.
const LAP = 40
const TURN = 4.5

const dancer = (which, seconds, half) => {
    const lap = TAU * (seconds / LAP + which / 3)
    const breathe = 1 + 0.07 * Math.sin(seconds * 0.45 + which * 2)
    return {
        x: Math.cos(lap) * Math.min(0.68, half * 0.66) * breathe,
        y: Math.sin(lap) * 0.66 * breathe,
        spin: TAU * (seconds / TURN) + which * 2.1 + 0.5 * Math.sin(seconds * 0.7 + which),
    }
}

const ribbonAt = (which, seconds, half, age) => {
    const then = dancer(which, seconds - age * TRAIL, half)
    const reach = REACH * (1.08 + 0.75 * age)
    return {
        x: then.x + Math.cos(then.spin) * reach, y: then.y + Math.sin(then.spin) * reach,
        width: 0.014 + 0.105 * smooth(0, 0.3, age) * smooth(1.04, 0.72, age),
        twist: 0.9 * Math.sin(age * 9 - seconds * 1.1 + which * 2), along: age * 4, front: 0,
    }
}

const ribbon = (which, seconds, half, view) => {
    const pointAt = (age) => ribbonAt(which, seconds, half, age)
    return lookedAt(COLUMNS, pointAt, view).map(pointAt)
}

export function make() {
    const ears = makeEars()
    return (features) => {
        const { hs_swell, hs_spark, dance: seconds } = ears(features)
        const half = features.h_scene?.[0] ?? 0.48
        return {
            hs_swell, hs_spark,
            hs_half: reachOf(features.h_scene),
            hs_time: seconds % 3600,
            hs_above: [0, 1, 2].flatMap(i => { const d = dancer(i, seconds, half); return [d.x, d.y, d.spin % TAU, REACH] }),
            ...silkUniforms([0, 1, 2].map(i => ribbon(i, seconds, half, features.h_view))),
        }
    }
}
