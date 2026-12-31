/**
 * hearth-ears — what this phone hears, slowed down enough to light a whole screen safely.
 *
 * Needs wavelet-ease before it. These values may differ from phone to phone, so the shader uses them for
 * brightness and flame only, never for where something is.
 *   h_heat     0..1  loudness over about a second. Fire size and glow. Large areas may follow this.
 *   h_tension  0..1  climbs over several seconds while the bass is away, lets go when it returns. Large areas may follow this.
 *   h_swell    0..1  one long rise and fall when the bass comes back. Large areas may follow this.
 *   h_beat     0..1  the bass as it hits. Small details only: coins, lamp cores, sparks.
 *   h_air      0..1  treble. Small details only.
 */

const REST = 0.3
const AWAY = 0.3 // bass below this share of its usual level counts as gone
const BACK = 0.5 // and above this share as returned
const BREAK_SECONDS = 2.5 // shorter gaps are just the rhythm
const GIVE_UP_SECONDS = 32 // a song without bass is not a build
const SWELL_GAP_SECONDS = 14
const toward = (value, target, dt, seconds) => value + (target - value) * (1 - Math.exp(-dt / seconds))

// Loudness cannot find a drop: a hissy build is louder than the bass that follows it. The bass is compared
// with its own usual level, so a quiet phone microphone and a loud one agree.
const makeBassWatch = () => {
    let level = 0, usual = 0, heard = 0, away = 0
    return (bass, dt) => {
        level = toward(level, bass, dt, 0.2)
        const gone = level < AWAY * usual
        if (!gone) {
            usual = toward(usual, level, dt, level > usual ? 1.5 : 12)
            heard += dt
        }
        const known = heard > 3
        const returned = known && away > BREAK_SECONDS && level > BACK * usual
        if (known && gone) away += dt
        if (returned || (!gone && away < BREAK_SECONDS)) away = 0
        return { away, returned }
    }
}

export function make() {
    let last = performance.now()
    let heat = REST, tension = 0, beat = 0, air = 0, swell = 0, push = 0, wait = 0
    const watchBass = makeBassWatch()
    return (features) => {
        const now = performance.now()
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        const gate = features.quietGate ?? 0
        const loud = REST + gate * (0.15 + 0.55 * Math.max(0, Math.min(1, features.energySpring ?? 0)))
        heat = toward(heat, loud, dt, loud > heat ? 0.9 : 1.6)

        const { away, returned } = watchBass(features.waveletBass ?? 0, dt)
        wait = Math.max(0, wait - dt)
        if (returned && wait === 0) {
            push = 1
            wait = SWELL_GAP_SECONDS
        }
        push = toward(push, 0, dt, 2.2)
        swell = toward(swell, push, dt, 0.7)
        const building = away > 1 && away < GIVE_UP_SECONDS
        tension = toward(tension, building ? 1 : 0, dt, building ? 4.5 : away ? 8 : 1.2)

        beat = toward(beat, gate * Math.max(0, Math.min(1, features.waveletBassSpring ?? 0)), dt, 0.05)
        air = toward(air, gate * Math.max(0, Math.min(1, features.waveletBand5Spring ?? 0)), dt, 0.08)
        return { h_heat: heat, h_tension: tension, h_swell: swell, h_beat: beat, h_air: air }
    }
}
