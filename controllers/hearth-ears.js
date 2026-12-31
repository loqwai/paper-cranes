/**
 * hearth-ears — what this phone hears, slowed down enough to light a whole screen safely.
 *
 * Needs wavelet-ease before it. These values may differ from phone to phone, so the shader uses them for
 * brightness and flame only, never for where something is.
 *   h_heat   0..1  loudness over about a second. Fire size and glow. Large areas may follow this.
 *   h_swell  0..1  one long rise and fall when a drop lands. Large areas may follow this.
 *   h_beat   0..1  the bass as it hits. Small details only: coins, lamp cores, sparks.
 *   h_air    0..1  treble. Small details only.
 */

const REST = 0.3
const toward = (value, target, dt, seconds) => value + (target - value) * (1 - Math.exp(-dt / seconds))

export function make() {
    let last = performance.now()
    let heat = REST, long = REST, beat = 0, air = 0, swell = 0, push = 0, wait = 0
    return (features) => {
        const now = performance.now()
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        const gate = features.quietGate ?? 0
        const loud = REST + gate * (0.15 + 0.55 * Math.max(0, Math.min(1, features.energySpring ?? 0)))

        heat = toward(heat, loud, dt, loud > heat ? 0.9 : 1.6)
        long = toward(long, loud, dt, 9)
        wait = Math.max(0, wait - dt)
        if (heat - long > 0.12 && wait === 0) {
            push = 1
            wait = 14
        }
        push = toward(push, 0, dt, 2.2)
        swell = toward(swell, push, dt, 0.7)
        beat = toward(beat, gate * Math.max(0, Math.min(1, features.waveletBassSpring ?? 0)), dt, 0.05)
        air = toward(air, gate * Math.max(0, Math.min(1, features.waveletBand5Spring ?? 0)), dt, 0.08)
        return { h_heat: heat, h_swell: swell, h_beat: beat, h_air: air }
    }
}
