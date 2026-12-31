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
 * WCAG's red flash. frames: per spot, per frame, 1000 * max(0, R - G - B) in linear light, plus SATURATED when R is 80% or more
 * of R + G + B. A swing is 20/320 or more and passes through saturated red anywhere between its two ends.
 */
export const SATURATED = 32768
export const worstRedFlashing = (frames, times) => worstOf(frames[0].length, times, (p) => {
    const raw = frames.map(f => f[p])
    const saturated = (a, b) => { for (let f = Math.min(a, b); f <= Math.max(a, b); f++) if (raw[f] >= SATURATED) return true; return false }
    return swingsOf(raw.map(v => v % SATURATED), times, { step: 62, counts: saturated })
})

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
