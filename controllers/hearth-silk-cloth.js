/**
 * hearth-silk-cloth — turns solved dancers and silk paths into the arrays silk-parts/*.glsl read.
 * Imported by the hearth-silk-* controllers. No state except the light-only audio averages.
 */
import { clamp, smooth, frameAt } from './hearth-silk-body.js'
import { make as makeHearthEars } from './hearth-ears.js'

export const DAY = 86400

/** place: { x, y, size } puts dancer space (feet at 0, 1.7 tall) into the picture (2 units tall). */
export const dancerUniforms = (dancers) => {
    const node = []
    const skirt = []
    const box = []
    for (const { x, y, size, body } of dancers) {
        const at = (p) => [x + p[0] * size, y + p[1] * size]
        const lo = [Infinity, Infinity]
        const hi = [-Infinity, -Infinity]
        const cover = ([px, py], r) => {
            lo[0] = Math.min(lo[0], px - r); lo[1] = Math.min(lo[1], py - r)
            hi[0] = Math.max(hi[0], px + r); hi[1] = Math.max(hi[1], py + r)
        }
        for (const [nx, ny, r, joined] of body.nodes) {
            const p = at([nx, ny])
            node.push(p[0], p[1], r * size, joined)
            cover(p, r * size)
        }
        // Whole turns come off all rows together: wrapping each row alone tears the pleats between two rows.
        const turns = Math.floor(body.skirt[0][3] / (Math.PI * 2)) * Math.PI * 2
        for (const [sx, sy, half, turn] of body.skirt) {
            const p = at([sx, sy])
            skirt.push(p[0], p[1], half * size, turn - turns)
            cover(p, half * size * 1.03)
        }
        lo[1] -= 0.1 * size
        box.push((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (hi[0] - lo[0]) / 2 + 0.03 * size, (hi[1] - lo[1]) / 2 + 0.03 * size)
    }
    return { hs_node: node, hs_skirt: skirt, hs_box: box }
}

/**
 * sheets: arrays of columns { x, y, width, twist, along, front }. The cloth lies across its own
 * path; twist turns it edge on and over, which is what shows the lining.
 */
export const silkUniforms = (sheets) => {
    const silk = []
    const cloth = []
    const boxes = []
    for (const columns of sheets) {
        const edges = columns.map((c, i) => {
            const a = columns[Math.max(0, i - 1)]
            const b = columns[Math.min(columns.length - 1, i + 1)]
            let [tx, ty] = c.tangent ?? [b.x - a.x, b.y - a.y]
            const n = Math.hypot(tx, ty) || 1
            tx /= n
            ty /= n
            const half = c.width * 0.5 * Math.cos(c.twist)
            const slide = c.width * 0.16 * Math.sin(c.twist)
            return [c.x - ty * half + tx * slide, c.y + tx * half + ty * slide, c.x + ty * half - tx * slide, c.y - tx * half - ty * slide]
        })
        edges.forEach((e, i) => {
            silk.push(...e)
            cloth.push(columns[i].along, columns[i].front ? -columns[i].width : columns[i].width)
        })
        for (let g = 0; g < columns.length; g += 8) {
            const group = edges.slice(g, g + 9)
            const xs = group.flatMap(e => [e[0], e[2]])
            const ys = group.flatMap(e => [e[1], e[3]])
            const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
            boxes.push((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2)
        }
    }
    return { hs_silk: silk, hs_cloth: cloth, hs_silkBox: boxes }
}

/** Half the width the cloth has to cross: the mosaic's, or all of a lone screen that is wider. */
export const reachOf = ([half = 0.45, isTile = 0] = []) =>
    isTile || typeof innerWidth === 'undefined' ? Math.max(0.42, half) : Math.max(0.42, half, innerWidth / innerHeight)

/**
 * Where along a path (0..1) to put `count` columns. A phone showing one tile magnifies the cloth three
 * times, so most columns go to the stretch it can see. The path is the same on every phone; only the
 * sampling differs.
 */
export const lookedAt = (count, pointAt, [cx, cy, w, h] = [0, 0, 99, 99]) => {
    const STEPS = 48
    const total = [0]
    for (let i = 0; i < STEPS; i++) {
        const { x, y } = pointAt((i + 0.5) / STEPS)
        const outside = Math.max(Math.abs(x - cx) - w / 2, Math.abs(y - cy) - h / 2, 0)
        total.push(total[i] + 0.12 + Math.exp(-((outside / 0.12) ** 2)))
    }
    let k = 0
    return Array.from({ length: count }, (_, i) => {
        const want = total[STEPS] * i / (count - 1)
        while (k < STEPS - 1 && total[k + 1] < want) k++
        return (k + (want - total[k]) / (total[k + 1] - total[k])) / STEPS
    })
}

export const bezier = (p, t) => {
    const u = 1 - t
    const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
    return [0, 1].map(k => p.reduce((sum, q, i) => sum + q[k] * w[i], 0))
}

// Everything dances at three quarters speed. Faster, and the silk and sleeves crossing the bright moon flash.
// Every loop still fits a whole number of times into the day, so midnight has no jump.
const TEMPO = 0.75

const FOLD_CALM = 0.25 // hand speed in dancer heights a second, folds still sharp
const FOLD_RUSH = 0.7 // folds gone

/**
 * What this screen hears, from hearth-ears, so every Hearth look lands on the same moment. hs_swell is about a second
 * slow and may light large areas; it holds back while the bass is away and rises once when it returns. hs_spark is
 * quick and only for small glints.
 *
 * dance is the clock to dance by. A phone that is one tile must agree with its neighbours, so there it is the
 * shared clock. A lone screen (the projector) has no neighbours: its clock runs slower in quiet music and faster in loud.
 */
export const makeEars = () => {
    const hear = makeHearthEars()
    let last = null
    let dance = null
    return (features) => {
        const { h_heat: heat, h_tension: tension, h_swell: swell, h_air: air } = hear(features)
        const clock = features.h_time ?? performance.now() / 1000
        const dt = last === null ? 0 : clamp(clock - last, 0, 0.1)
        last = clock
        const alone = !features.h_scene?.[1]
        dance = alone && dance !== null ? dance + dt * TEMPO * (0.72 + 0.52 * heat + 0.30 * swell - 0.15 * tension) : clock * TEMPO
        return { hs_swell: clamp(0.90 * heat + 0.50 * swell - 0.15 * tension), hs_spark: air, heat, drop: alone ? swell : 0, dance }
    }
}

// Folds and pleats that sweep past more than three times a second would flash, so they soften with speed, as in a photograph.
const STEP = 0.1
const fastest = (seconds, span, pointAt) => {
    const points = Array.from({ length: Math.round(span / STEP) + 1 }, (_, i) => pointAt(seconds - i * STEP))
    return Math.max(...points.slice(1).map((p, i) => Math.hypot(...p.map((v, k) => v - points[i][k])) / STEP))
}

/** 0..1, how blurred the pleats of a skirt are. The skirt trails the body by up to 0.6 s. */
export const pleatBlur = (seconds) => smooth(0.4, 1.1, fastest(seconds, 0.6, t => [frameAt(t, joints => joints.turn)]))

/** 0..1, how blurred the folds of silk held by these hands are. */
export const foldBlur = (seconds) => smooth(FOLD_CALM, FOLD_RUSH, Math.max(...['right', 'left'].map(side =>
    fastest(seconds, 0.3, t => frameAt(t, joints => joints[side].palm)))))
