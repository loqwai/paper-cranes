/**
 * hearth-silk-3 — shadow dancers. Two dancers by the fire, one silk between their hands, and the giant
 * shadows of all of it on the wall. Load after wavelet-ease and hearth-mosaic.
 *
 * The shader draws each body twice: as it stands, and again looked up through the lamp it stands before.
 */
import { glowUntilPicture } from './hearth-silk-ember.js'
import { dancerAt, frameAt, smooth } from './hearth-silk-body.js'
import { dancerUniforms, silkUniforms, bezier, reachOf, pleatBlur, foldBlur, makeEars } from './hearth-silk-cloth.js'

const COLUMNS = 48
const LATE = 2.25
// lamps: where each dancer's own light stands, which decides where her shadow falls.
const CLOSE = { size: 0.31, apart: 0.235, lamps: [0.272, 0.258], arc: [0.23, 0.16], wide: 0 }
const WIDE = { size: 0.40, apart: 0.62, lamps: [0.40, 0.38], arc: [0.34, 0.34], wide: 1 }

const placesIn = ({ size, apart }) => [-apart, apart].map(x => ({ x, y: -0.80, size }))

const handOf = (which, seconds, places) => {
    const place = places[which]
    const frame = frameAt(seconds - which * LATE)
    const hand = which ? frame.left.palm : frame.right.palm
    return [place.x + hand[0] * place.size, place.y + hand[1] * place.size]
}

// A high arc over the fire, so it stays a clean arc even when the two hands come close together.
const between = (seconds, places, [out, up], billow) => Array.from({ length: COLUMNS }, (_, i) => {
    const t = i / (COLUMNS - 1)
    const lift = Math.sin(Math.PI * t)
    const lag = lift * 0.6
    const drift = 0.05 * Math.sin(seconds * 0.7)
    const [x, y] = bezier([handOf(0, seconds - lag, places), [drift - out, up], [out + drift, up + drift], handOf(1, seconds - lag, places)], t)
    return {
        x, y: y + 0.022 * Math.sin(t * 12 - seconds * 1.7) * lift * billow,
        width: 0.014 + 0.115 * billow * smooth(0, 0.4, t) * smooth(1, 0.6, t),
        twist: 0.9 * Math.sin(t * 5 - seconds * 0.8) * lift,
        along: t * 2.4, front: 1,
    }
})

export function make(cranes) {
    glowUntilPicture(cranes)
    const ears = makeEars()
    return (features) => {
        const { hs_swell, hs_spark, heat, drop, dance: seconds } = ears(features)
        const alone = !features.h_scene?.[1]
        const half = reachOf(features.h_scene)
        const scene = alone && half > 1 ? WIDE : CLOSE
        const places = placesIn(scene)
        return {
            hs_swell, hs_spark,
            hs_half: half,
            hs_set: [scene.size, ...scene.lamps, scene.wide],
            hs_time: seconds % 3600,
            hs_pleatBlur: [pleatBlur(seconds), pleatBlur(seconds - LATE), 0, 0],
            hs_foldBlur: Math.max(foldBlur(seconds), foldBlur(seconds - LATE)),
            ...dancerUniforms(places.map((place, i) => ({ ...place, body: dancerAt(seconds - i * LATE) }))),
            ...silkUniforms([between(seconds, places, scene.arc, alone ? 0.85 + 0.5 * heat + 0.6 * drop : 1)]),
        }
    }
}
