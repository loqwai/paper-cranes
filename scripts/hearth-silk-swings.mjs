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

/** frames: luminance per spot, per frame. Returns the largest share of spots above 3 flashes in any one second. */
export const worstFlashing = (frames, times) => {
    const spots = frames[0].length
    const swings = Array.from({ length: spots }, (_, p) => swingsOf(frames.map(f => f[p]), times))
    let worst = { share: 0, second: times[0] }
    for (let t = times[0]; t < times.at(-1); t += 0.2) {
        const share = swings.filter(at => at.filter(x => x >= t && x < t + 1).length > 6).length / spots
        if (share > worst.share) worst = { share, second: t }
    }
    return worst
}
