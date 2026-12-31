/**
 * hearth-palace: the clock for the-hearth/palace-*. Load it last:
 *   ?controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-ears&controller=hearth-palace&wavelet=true
 *
 * hp_clock  seconds. On one tile of a wall it is the shared clock, so every phone agrees. When this phone shows
 *           the whole picture it runs faster as the music gets louder, and slows down while a build holds the
 *           bass back.
 * hp_dim    0..1, how far the lamps have gone out. Follows h_tension up, then holds until the front has passed.
 * hp_front  how far the returning light has travelled, in picture units; 0 when no wave is running.
 *           Both stay 0 on a tile: each phone hears its own music, so a wave would break at the edges.
 */
const WRAP = 4096 // a phone's float still resolves 0.5 ms here, a whole day would not
const FRONT_SPEED = 1
const FRONT_END = 3.4 // past the corners of a wide screen

const makeLightWave = () => {
    let dim = 0
    let front = 0
    return (tension, dt) => {
        if (front > 0) {
            front += dt * FRONT_SPEED
            if (front > FRONT_END) front = dim = 0
        } else if (dim > 0.12 && tension < dim - 0.03) {
            front = dt * FRONT_SPEED
        } else {
            dim += (tension - dim) * (1 - Math.exp(-dt / 0.4))
        }
        return { hp_dim: dim, hp_front: front }
    }
}

export function make() {
    let last = null
    let own = 0
    const lightWave = makeLightWave()
    return ({ h_time = 0, h_scene = [0, 0], h_heat = 0.3, h_tension = 0, h_swell = 0 }) => {
        const dt = last === null ? 0 : Math.min(0.1, Math.max(0, h_time - last))
        const pace = (0.7 + 0.8 * h_heat) * (1 - 0.65 * h_tension) + 0.5 * h_swell
        own = last === null ? h_time % WRAP : (own + dt * pace) % WRAP
        last = h_time
        if (h_scene[1]) return { hp_clock: h_time % WRAP, hp_dim: 0, hp_front: 0 }
        return { hp_clock: own, ...lightWave(h_tension, dt) }
    }
}
