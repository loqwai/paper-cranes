/**
 * hearth-silk-1 — the veil dancer. Load after wavelet-ease and hearth-mosaic:
 *   ?shader=redaphid/wip/the-hearth/silk-1&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-silk-1
 *
 * One sheet of silk: in from one corner of the picture, through her hand, behind her back, through the
 * other hand and out of the opposite corner.
 */
import { glowUntilPicture } from './hearth-silk-ember.js'
import { dancerAt, frameAt, mix, smooth } from './hearth-silk-body.js'
import { dancerUniforms, silkUniforms, bezier, reachOf, pleatBlur, foldBlur, makeEars } from './hearth-silk-cloth.js'

const STREAM = 40
const BACK = 16
const PLACE = { x: 0, y: -0.76, size: 0.74 }

const inPicture = (p) => [PLACE.x + p[0] * PLACE.size, PLACE.y + p[1] * PLACE.size]

const streamColumn = (a, seconds, sideways, wide, billow) => {
    const past = frameAt(seconds - a * 1.5)
    const hand = inPicture((sideways > 0 ? past.right : past.left).palm)
    const far = wide + 0.3
    const path = sideways > 0
        ? [hand, [0.62 * wide, 0.72], [0.15, 1.12], [-far, 0.62]]
        : [hand, [-0.85 * wide, -0.18], [-0.3, -0.98], [far, -0.62]]
    const [x, y] = bezier(path, a)
    const [bx, by] = bezier(path, a + 0.01)
    const n = Math.hypot(bx - x, by - y) || 1
    const swing = billow * (0.075 * a * Math.sin(a * 7.5 - seconds * 1.35 + sideways) + 0.03 * a * Math.sin(a * 17 - seconds * 2.2))
    return {
        x: x - (by - y) / n * swing, y: y + (bx - x) / n * swing,
        width: 0.035 + 0.40 * billow * mix(1, 1.25, smooth(0.7, 1.5, wide)) * smooth(0, 0.75, a) * (0.85 + 0.15 * Math.sin(a * 5 - seconds * 0.6)),
        twist: 0.95 * Math.sin(a * 5.2 - seconds * 0.75 + sideways * 1.3) * smooth(0.02, 0.35, a),
        along: a * 2.4 * sideways, front: sideways < 0 ? 1 : 0,
    }
}

/** billow: how full the silk flies, 1 on a wall of phones, following the music on a lone screen. */
export const veil = (seconds, wide, billow = 1) => {
    const now = frameAt(seconds)
    const [r, l] = [inPicture(now.right.palm), inPicture(now.left.palm)]
    const right = Array.from({ length: STREAM }, (_, i) => streamColumn(1 - i / STREAM, seconds, 1, wide, billow))
    const back = Array.from({ length: BACK }, (_, i) => {
        const t = i / BACK
        const hang = Math.sin(Math.PI * t)
        const x = mix(r[0], l[0], t)
        const width = 0.035 + 0.44 * hang ** 0.8
        return { x, y: mix(r[1], l[1], t) - hang * 0.16 - width * 0.32, width, twist: 0, tangent: [-1, 0], along: t * 0.8, front: 0 }
    })
    const left = Array.from({ length: STREAM }, (_, i) => streamColumn(i / (STREAM - 1), seconds, -1, wide, billow))
    return [...right, ...back, ...left]
}

export function make(cranes) {
    glowUntilPicture(cranes)
    const ears = makeEars()
    return (features) => {
        const { hs_swell, hs_spark, heat, drop, dance: seconds } = ears(features)
        const wide = reachOf(features.h_scene)
        const alone = !features.h_scene?.[1]
        return {
            hs_swell, hs_spark,
            hs_half: wide,
            hs_time: seconds % 3600,
            hs_pleatBlur: [pleatBlur(seconds), 0, 0, 0],
            hs_foldBlur: foldBlur(seconds),
            ...dancerUniforms([{ ...PLACE, body: dancerAt(seconds) }]),
            ...silkUniforms([veil(seconds, wide, alone ? 0.85 + 0.5 * heat + 0.6 * drop : 1)]),
        }
    }
}
