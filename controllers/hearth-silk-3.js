/**
 * hearth-silk-3 — shadow dancers. Two dancers by the fire, one silk between their hands, and the giant
 * shadows of all of it on the wall. Load after wavelet-ease and hearth-mosaic.
 *
 * The shader draws each body twice: as it stands, and again looked up through the lamp it stands before.
 */
import { dancerAt, frameAt, smooth } from './hearth-silk-body.js'
import { dancerUniforms, silkUniforms, bezier, reachOf, makeEars } from './hearth-silk-cloth.js'

const COLUMNS = 48
const LATE = 2.25
const SIZE = 0.31
const PLACES = [{ x: -0.235, y: -0.80, size: SIZE }, { x: 0.235, y: -0.80, size: SIZE }]

const handOf = (which, seconds) => {
    const place = PLACES[which]
    const frame = frameAt(seconds - which * LATE)
    const hand = which ? frame.left.palm : frame.right.palm
    return [place.x + hand[0] * SIZE, place.y + hand[1] * SIZE]
}

// A high arc over the fire, so it stays a clean arc even when the two hands come close together.
const between = (seconds) => Array.from({ length: COLUMNS }, (_, i) => {
    const t = i / (COLUMNS - 1)
    const lift = Math.sin(Math.PI * t)
    const lag = lift * 0.6
    const drift = 0.05 * Math.sin(seconds * 0.7)
    const [x, y] = bezier([handOf(0, seconds - lag), [-0.23 + drift, 0.16], [0.23 + drift, 0.16 + drift], handOf(1, seconds - lag)], t)
    return {
        x, y: y + 0.022 * Math.sin(t * 12 - seconds * 1.7) * lift,
        width: 0.014 + 0.115 * smooth(0, 0.4, t) * smooth(1, 0.6, t),
        twist: 0.9 * Math.sin(t * 5 - seconds * 0.8) * lift,
        along: t * 2.4, front: 1,
    }
})

export function make() {
    const ears = makeEars()
    return (features) => {
        const { hs_swell, hs_spark, dance: seconds } = ears(features)
        return {
            hs_swell, hs_spark,
            hs_half: reachOf(features.h_scene),
            hs_time: seconds % 3600,
            ...dancerUniforms(PLACES.map((place, i) => ({ ...place, body: dancerAt(seconds - i * LATE) }))),
            ...silkUniforms([between(seconds)]),
        }
    }
}
