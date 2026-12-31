/**
 * hearth-plasma — the sixteen plasma-event-horizon knobs, eased, and the clocks they turn.
 *
 * Load after wavelet-ease, hearth-mosaic and hearth-ears:
 *   ?shader=redaphid/wip/the-hearth/plasma-1&wavelet=true&controller=wavelet-ease
 *     &controller=hearth-mosaic&controller=hearth-ears&controller=hearth-plasma
 *
 * A knob nobody has touched rests at the value Aaron saved for plasma-event-horizon/4.
 * Alone, a speed knob or a loud room changes how fast a phase advances, so nothing jumps.
 * As a mosaic tile, everything that decides where something is comes from the shared clock and the
 * knobs in the link. Knobs moved later, and sound, change light only.
 */
import { DAY } from './hearth-mosaic.js'

const TAU = Math.PI * 2
const SAVED = {
    1: 0.346, 2: 0.031, 3: 0.488, 4: 1, 5: 0.85, 6: 1, 7: 0.882, 8: 0.976,
    9: 0, 10: 0.622, 11: 0.362, 12: 0.528, 13: 0, 14: 0.394, 15: 0.417, 16: 0.102,
}
const mix = (a, b, x) => a + (b - a) * x
const unit = x => Math.max(0, Math.min(1, x))

// A hit jumps to 1 and dies away. It can start at most every REST_S seconds, so whatever it lights
// stays under three flashes a second however fast the track is.
const REST_S = 0.35
const makeHit = (fade) => {
    let slow = 0, level = 0, since = REST_S
    return (value, open, dt) => {
        since += dt
        slow += (value - slow) * (1 - Math.exp(-dt / 0.25))
        level *= Math.exp(-dt / fade)
        if (open && since >= REST_S && value > slow * 1.25 + 0.06) {
            level = 1
            since = 0
        }
        return level
    }
}

// Speeds in units per second, and the period each one wraps at.
const CLOCKS = {
    turnA: [k => 0.4 * mix(0.2, 1.8, k(1)) * 0.6, TAU],
    turnB: [k => 0.3 * mix(0.2, 1.8, k(1)) * 0.6, TAU],
    flow: [() => 0.55, TAU * 2],
    drift: [k => mix(0, 2, k(11)), TAU * 100],
    evolve: [k => mix(0, 2, k(9)), TAU * 1000],
    wave: [k => mix(0.05, 0.45, k(6)) * TAU, TAU],
    spin: [k => k(2) * 0.6, TAU],
    fall: [() => 1, 256],
    orbit: [k => mix(0.03, 0.10, k(1)), 1],
    pour: [k => 0.05 + 0.10 * k(11), TAU * 2],
}

// A day holds a whole number of turns, so the shared clock has no seam at midnight.
const onSharedClock = (time, speed, period) => {
    const turns = Math.round((speed * DAY) / period)
    return (((time * turns) / DAY) % 1) * period
}

export function make() {
    const link = new URLSearchParams(location.search)
    const fromLink = Object.fromEntries(Object.entries(SAVED).map(([n, saved]) => {
        const value = parseFloat(link.get(`knob_${n}`))
        return [n, Number.isFinite(value) ? value : saved]
    }))
    const eased = { ...fromLink }
    // The seeds of taco/clean-plasma, from the link only, so nine phones with one link agree.
    const seeds = [['seed', 0.618], ['seed2', 0.755], ['seed3', 0.892], ['seed4', 0.029]].map(([name, usual]) => {
        const value = parseFloat(link.get(name))
        return Number.isFinite(value) ? value : usual
    })
    const phase = Object.fromEntries(Object.keys(CLOCKS).map(name => [name, 0]))
    const held = link.has('clock')
    const kick = makeHit(0.17), snap = makeHit(0.11)
    let last = performance.now()
    let balance = 0, gather = 0

    return (features) => {
        const now = performance.now()
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        const tiled = (features.h_scene?.[1] ?? 0) > 0.5
        for (const n in eased) {
            const target = Number.isFinite(features[`knob_${n}`]) ? features[`knob_${n}`] : SAVED[n]
            eased[n] += (target - eased[n]) * (1 - Math.exp(-dt / 0.15))
        }
        const light = n => eased[n]
        const place = tiled ? n => fromLink[n] : light
        const heat = features.h_heat ?? 0.3
        const loud = unit((heat - 0.32) / 0.42)
        const swell = unit((features.h_swell ?? 0) / 0.58)
        const awake = (features.quietGate ?? 0) > 0.25
        const pace = 0.55 + 0.75 * loud
        balance += (loud * 2 - 1 - balance) * (1 - Math.exp(-dt / 4))
        gather += ((features.h_tension ?? 0) - gather) * (1 - Math.exp(-dt / 2))
        const lean = features.p_lean ?? balance, tight = features.p_tight ?? gather

        for (const [name, [speed, period]] of Object.entries(CLOCKS)) {
            phase[name] = tiled || held
                ? onSharedClock(features.h_time ?? 0, speed(place), period)
                : (phase[name] + speed(place) * pace * dt) % period
        }
        const { turnA, turnB, flow, drift, evolve, wave, spin, fall, pour, orbit } = phase
        const breath = Math.sin((TAU * (features.h_time ?? 0)) / 18)

        return {
            p_turn: [
                turnA + Math.sin(drift * 0.07) * 0.5 + Math.sin(drift * 0.13) * 0.3,
                turnB + Math.cos(drift * 0.11) * 0.4 + Math.cos(drift * 0.05) * 0.6,
                flow,
                fall,
            ],
            p_fold: [
                Math.sin(evolve * 0.041) * 0.5 + Math.cos(evolve * 0.067) * 0.4,
                Math.sin(evolve * 0.029) * 0.6 + Math.cos(evolve * 0.083) * 0.3,
                Math.sin(evolve * 0.053) * 0.4 + Math.cos(evolve * 0.037) * 0.5,
                mix(1, 4, place(3)),
            ],
            p_shape: [
                mix(0, 1.2, place(7)),
                mix(0.3, 2.5, place(8)),
                place(10) * 0.4,
                mix(0.10, 0.40, place(5)) + (tiled ? 0.012 * breath : 0.09 * loud + 0.08 * swell - 0.03),
            ],
            p_ring: [mix(0.15, 0.55, place(12)), wave, spin, mix(0.45, 0.95, place(16))],
            p_music: [
                loud,
                swell,
                features.p_kick ?? kick(Math.max(features.waveletBand0Normalized ?? 0, features.waveletBand1Normalized ?? 0), awake, dt),
                features.p_snap ?? snap(Math.max(features.waveletBand4Normalized ?? 0, features.waveletBand5Normalized ?? 0), awake, dt),
            ],
            p_orbit: orbit,
            p_seed: seeds,
            // plasma-8: fire against ice, layers drawn together, glow drawn to the seam. The first two move things, so a tile holds them still.
            p_sway: tiled ? [0, 0, tight] : [0.13 * lean + 0.10 * swell, tight, tight],
            p_rise: tiled ? 0.7 : 0.50 + 0.38 * loud + 0.35 * swell, // each tile hears its own mic, so height would not join up
            p_pour: pour, // for thin layers over the whole frame, where flow would sweep them past too fast
            p_light: [light(4), mix(0, 1.6, light(13)), light(14), light(15)],
        }
    }
}
