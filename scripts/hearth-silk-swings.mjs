// A swing is a rise or fall of at least `step` that `counts` accepts, given the frames of its low and high ends. Two make a flash.
const swingsOf = (values, times, { step, counts }) => {
    const at = []
    let low = 0
    let high = 0
    let direction = 0
    values.forEach((v, f) => {
        if (v < values[low]) low = f
        if (v > values[high]) high = f
        const rose = direction !== 1 && v - values[low] >= step && counts(low, f)
        const fell = direction !== -1 && values[high] - v >= step && counts(f, high)
        if (!rose && !fell) return
        at.push(times[f])
        direction = rose ? 1 : -1
        low = high = f
    })
    return at
}

/** frames: relative luminance per spot, per frame. A swing is 10% of full luminance with its darker side below 0.8. */
export const worstFlashing = (frames, times) => worstOf(frames[0].length, times, (p) => {
    const light = frames.map(f => f[p])
    return swingsOf(light, times, { step: 0.1, counts: (low) => light[low] < 0.8 })
})

/**
 * The red rule the other lanes count by, so results compare. frames: redness per spot, per frame, from screen values as they are:
 * 320 * (R - G - B) / 255 where R is 80% or more of R + G + B, otherwise 0. A swing is 20 or more.
 */
export const rednessOf = (r, g, b) => (r / (r + g + b + 1) >= 0.8 ? Math.max(0, (r - g - b) / 255 * 320) : 0)
export const worstRedFlashing = (frames, times) => worstOf(frames[0].length, times, (p) => swingsOf(frames.map(f => f[p]), times, { step: 20, counts: () => true }))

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

// The second in which most spots flash more than 3 times, and which spots.
const worstOf = (count, times, swings) => {
    const all = Array.from({ length: count }, (_, p) => swings(p))
    let worst = { share: 0, second: times[0], spots: [] }
    for (let t = times[0]; t < times.at(-1); t += 0.2) {
        const spots = all.flatMap((at, p) => (at.filter(x => x >= t && x < t + 1).length > 6 ? [p] : []))
        if (spots.length / count > worst.share) worst = { share: spots.length / count, second: t, spots }
    }
    return worst
}
