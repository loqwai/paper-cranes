// A swing is a rise or fall of 10% of full relative luminance whose darker side is below 0.8. Two make a flash.
const swingsOf = (values, times) => {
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
        at.push(times[f])
        direction = rose ? 1 : -1
        low = high = v
    })
    return at
}

/** frames: luminance per spot, per frame. Finds the second in which most spots flash more than 3 times, and which spots. */
export const worstFlashing = (frames, times) => {
    const count = frames[0].length
    const swings = Array.from({ length: count }, (_, p) => swingsOf(frames.map(f => f[p]), times))
    let worst = { share: 0, second: times[0], spots: [] }
    for (let t = times[0]; t < times.at(-1); t += 0.2) {
        const spots = swings.flatMap((at, p) => (at.filter(x => x >= t && x < t + 1).length > 6 ? [p] : []))
        if (spots.length / count > worst.share) worst = { share: spots.length / count, second: t, spots }
    }
    return worst
}
