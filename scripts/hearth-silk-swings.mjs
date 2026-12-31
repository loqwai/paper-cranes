import { readFileSync } from 'fs'

// A swing is a rise or fall of 10% of full relative luminance whose darker side is below 0.8. Two make a flash.
const swingsOf = (values) => {
    const at = []
    let low = values[0]
    let high = values[0]
    let direction = 0
    values.forEach((v, f) => {
        low = Math.min(low, v)
        high = Math.max(high, v)
        const rose = direction !== 1 && v - low >= 0.1 && low < 0.8
        const fell = direction !== -1 && high - v >= 0.1 && v < 0.8
        if (!rose && !fell) return
        at.push(f)
        direction = rose ? 1 : -1
        low = high = v
    })
    return at
}

/** frames: relative luminance per spot, per frame. */
export const worstFlashing = (frames, times) => worstOf(frames[0].map((_, p) => p), times, (p) => swingsOf(frames.map(f => f[p])))

// list-review's counter, byte for byte, so every lane's red numbers compare. Update it by copying theirs again.
const shared = {}
new Function('window', readFileSync(new URL('./hearth-silk-redtrack.js', import.meta.url), 'utf8'))(shared)

/**
 * frames: linear r, g, b per spot, per frame. `red` is WCAG 2.2's red flash, `old` the older working definition.
 * `need` is the share of red that counts as saturated: 0.8 is the rule, 0.75 shows how near the rest is.
 */
export const worstRedFlashing = (frames, times, need = 0.8) => {
    const spots = frames[0].length / 3
    const track = shared.redTrack(spots, need)
    frames.forEach((f, i) => { for (let c = 0; c < spots; c++) track.put(c, f[c * 3], f[c * 3 + 1], f[c * 3 + 2], i) })
    const all = Array.from({ length: spots }, (_, p) => p)
    return { red: worstOf(all, times, p => track.ev[p]), old: worstOf(all, times, p => track.dv[p]), top: track.top() }
}

/** Share of the screen in the largest patch of touching spots, on a square grid. */
export const connectedShare = (spots, count) => {
    const side = Math.sqrt(count)
    const left = new Set(spots)
    let largest = 0
    for (const first of spots) {
        if (!left.delete(first)) continue
        const patch = [first]
        for (const p of patch) {
            const x = p % side
            for (const q of [x > 0 ? p - 1 : -1, x < side - 1 ? p + 1 : -1, p - side, p + side]) if (left.delete(q)) patch.push(q)
        }
        largest = Math.max(largest, patch.length)
    }
    return largest / count
}

// The second in which most spots flash more than 3 times, and which spots. swings gives the frames at which a spot swings.
const worstOf = (all, times, swings) => {
    const at = Array.from(all, p => swings(p).map(f => times[f]))
    let worst = { share: 0, second: times[0], spots: [] }
    for (let t = times[0]; t < times.at(-1); t += 0.2) {
        const spots = at.flatMap((when, p) => (when.filter(x => x >= t && x < t + 1).length > 6 ? [p] : []))
        if (spots.length / at.length > worst.share) worst = { share: spots.length / at.length, second: t, spots }
    }
    return worst
}
