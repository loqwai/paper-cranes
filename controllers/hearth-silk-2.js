/**
 * hearth-silk-2 — dancers in palace arches, moving in canon. Load after wavelet-ease and hearth-mosaic.
 *
 * One arch per spot of the mosaic, whatever cols and rows are, so every phone gets a dancer of its own.
 * The same phrase starts a little later along each diagonal; odd rows are mirrored (in the shader).
 */
import { dancerAt } from './hearth-silk-body.js'
import { dancerUniforms, makeEars } from './hearth-silk-cloth.js'
import { layoutOf } from './hearth-mosaic.js'

const VOICES = 3
const LATE = 1.1

export function make() {
    const ears = makeEars()
    const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
    const number = (name, fallback) => { const v = parseFloat(params.get(name)); return Number.isFinite(v) ? v : fallback }
    const layout = layoutOf({ cols: Math.max(1, number('cols', 3)), rows: Math.max(1, number('rows', 3)), gap: number('gap', 0.08) })
    const size = layout.cellH * 0.385
    return (features) => {
        const seconds = features.h_time ?? performance.now() / 1000
        const voices = Array.from({ length: VOICES }, (_, i) => ({ x: 0, y: -layout.cellH * 0.375, size, body: dancerAt(seconds - i * LATE) }))
        return {
            ...ears(features),
            hs_time: seconds % 3600,
            hs_grid: [layout.cellW + layout.space, layout.cellH + layout.space, layout.cols, layout.rows],
            hs_size: size,
            ...dancerUniforms(voices),
        }
    }
}
