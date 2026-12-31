/**
 * hearth-palace: the clock for the-hearth/palace-*. Load it last:
 *   ?controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-palace&wavelet=true
 *
 * hp_clock  seconds. On one tile of a wall it is the shared clock, so every phone agrees. When this phone shows
 *           the whole picture it runs faster as the music gets louder, and slows down while a build holds the
 *           bass back.
 */
const WRAP = 4096 // a phone's float still resolves 0.5 ms here, a whole day would not

export function make() {
    let last = null
    let own = 0
    return ({ h_time = 0, h_scene = [0, 0], h_heat = 0.3, h_tension = 0, h_swell = 0 }) => {
        const dt = last === null ? 0 : Math.min(0.1, Math.max(0, h_time - last))
        const pace = (0.7 + 0.8 * h_heat) * (1 - 0.65 * h_tension) + 0.5 * h_swell
        own = last === null ? h_time % WRAP : (own + dt * pace) % WRAP
        last = h_time
        return { hp_clock: h_scene[1] ? h_time % WRAP : own }
    }
}
