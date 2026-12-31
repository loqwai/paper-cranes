/**
 * hearth-silk-2 — dancers in palace arches, moving in canon. Load after wavelet-ease and hearth-mosaic.
 *
 * One arch per spot of the mosaic, whatever cols and rows are, so every phone gets a dancer of its own.
 * A lone wide screen gets one row of five large arches under a snowy roof instead.
 * The same phrase starts a little later along each diagonal; odd rows are mirrored (in the shader).
 */
import { glowUntilPicture } from './hearth-silk-ember.js'
import { dancerAt } from './hearth-silk-body.js'
import { dancerUniforms, reachOf, pleatBlur, makeEars } from './hearth-silk-cloth.js'
import { layoutOf } from './hearth-mosaic.js'

const VOICES = 3
const LATE = 1.1
const ARCADE = { pitch: [0.71, 1.5], cols: 5, rows: 1, lift: -0.13 }

export function make(cranes) {
    glowUntilPicture(cranes)
    const ears = makeEars()
    const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
    const number = (name, fallback) => { const v = parseFloat(params.get(name)); return Number.isFinite(v) ? v : fallback }
    const layout = layoutOf({ cols: Math.max(1, number('cols', 3)), rows: Math.max(1, number('rows', 3)), gap: number('gap', 0.08) })
    const wall = { pitch: [layout.cellW + layout.space, layout.cellH + layout.space], cols: layout.cols, rows: layout.rows, lift: 0 }
    return (features) => {
        const { hs_swell, hs_spark, dance: seconds } = ears(features)
        const half = reachOf(features.h_scene)
        const scene = !features.h_scene?.[1] && half > 1 ? ARCADE : wall
        const height = scene === ARCADE ? ARCADE.pitch[1] : layout.cellH
        const size = height * 0.385
        const voices = Array.from({ length: VOICES }, (_, i) => ({ x: 0, y: -height * 0.375, size, body: dancerAt(seconds - i * LATE) }))
        return {
            hs_swell, hs_spark,
            hs_half: half,
            hs_time: seconds % 3600,
            hs_grid: [...scene.pitch, scene.cols, scene.rows],
            hs_lift: scene.lift,
            hs_size: size,
            hs_pleatBlur: [...voices.map((_, i) => pleatBlur(seconds - i * LATE)), 0],
            ...dancerUniforms(voices),
        }
    }
}
