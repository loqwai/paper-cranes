/**
 * btsm-show — the Tiger's Eye storyline for shaders/wip/btsm-show/.
 *
 * Load AFTER wavelet-ease:  ?wavelet=true&controller=wavelet-ease&controller=btsm-show
 *
 * One eye, six acts. The music moves the story (docs/storylines.md): a confident build arms the
 * pounce, the wavelet-confirmed drop fires it, a long calm or a long quiet lets the eye rest.
 * Every story param GLIDES toward its act's target; nothing snaps.
 *
 *   0 POWER ON     the visor boots, the lid cracks open on a dim amber eye
 *   1 TIGER'S EYE  gold stroma, tiger stripes, round black pupil
 *   2 NEON HUNT    the eye turns electric (cyan / magenta split), it starts to look around
 *   3 THE MACHINE  the pupil becomes a six-blade aperture, chrome and a red LED ring
 *   4 POUNCE       the drop: fire, the dive into the tunnel, stripes everywhere (short)
 *   5 AFTERGLOW    the lid sinks to a slit, embers; then the eye is reborn as act 1
 *
 * Outputs (declare `uniform float <name>;`):
 *   bt_act, bt_actT            act index, seconds in it
 *   bt_open                    eyelid: 0 shut … 1 wide (above ~0.97 no lids are drawn)
 *   bt_stripe                  tiger stripes in the stroma
 *   bt_neon                    two-tone neon split of the palette
 *   bt_visor                   helmet visor scanlines
 *   bt_machine                 aperture-blade pupil + LED ring
 *   bt_fire                    ember tips, hotter tunnel, more feedback
 *   bt_dive                    zoom into the fractal tunnel
 *   bt_dark                    scene dimming
 *   bt_gaze                    how much the eye hunts around
 *   bt_hueA, bt_hueB           Oklch hues (rad) the palette swings between (unwrapped, so a glide
 *                              from afterglow back to the tiger sweeps the whole wheel: the rebirth)
 *   bt_kick                    a kick: instant attack, cubic ease-out (~0.35 s)
 *   bt_pounce                  1 at the moment of the pounce, easing to 0 over ~6 s
 *
 * knob_5 STORY: 0 = auto. Anything above 0.02 forces act floor(k × 6) (still gliding in).
 */

const FALLBACK = 150   // seconds: the story moves on even if the music never asks

// p: open stripe neon visor machine fire dive dark gaze hueA hueB
const ACTS = [
  { name: 'POWER ON', ease: 12, min: 20,
    p: { open: 0.42, stripe: 0.3, neon: 0.0, visor: 0.8, machine: 0.0, fire: 0.0, dive: 0.0, dark: 0.45, gaze: 0.0, hueA: 1.05, hueB: 1.35 },
    next: (m, d) => (m.building && d > 20) || d > 40 ? [1, m.building ? 'build' : 'wake'] : null },
  { name: "TIGER'S EYE", ease: 20, min: 30,
    p: { open: 1.0, stripe: 1.0, neon: 0.0, visor: 0.0, machine: 0.0, fire: 0.1, dive: 0.1, dark: 0.0, gaze: 0.15, hueA: 1.15, hueB: 1.55 },
    next: (m, d) => m.drop && d > 30 ? [4, 'drop'] : (m.building && d > 50) || (m.calm && d > 60) || d > FALLBACK ? [2, m.building ? 'build' : m.calm ? 'calm' : 'fallback'] : null },
  { name: 'NEON HUNT', ease: 15, min: 30,
    p: { open: 1.0, stripe: 0.5, neon: 1.0, visor: 0.55, machine: 0.0, fire: 0.1, dive: 0.25, dark: 0.0, gaze: 1.0, hueA: 3.4, hueB: 5.7 },
    next: (m, d) => m.drop && d > 25 ? [4, 'drop'] : (m.building && d > 45) || (m.calm && d > 60) || d > FALLBACK ? [3, m.building ? 'build' : m.calm ? 'calm' : 'fallback'] : null },
  { name: 'THE MACHINE', ease: 15, min: 30,
    p: { open: 1.0, stripe: 0.25, neon: 0.35, visor: 0.3, machine: 1.0, fire: 0.2, dive: 0.35, dark: 0.05, gaze: 0.35, hueA: 6.0, hueB: 6.75 },
    next: (m, d) => m.drop && d > 20 ? [4, 'drop'] : (m.low && d > 40) || d > FALLBACK ? [4, m.low ? 'low' : 'fallback'] : null },
  { name: 'POUNCE', ease: 3, min: 25,
    p: { open: 1.0, stripe: 1.0, neon: 0.5, visor: 0.0, machine: 0.3, fire: 1.0, dive: 1.0, dark: 0.0, gaze: 0.2, hueA: 6.55, hueB: 7.45 },
    next: (m, d) => d > 32 ? [5, 'spent'] : null },
  { name: 'AFTERGLOW', ease: 25, min: 40,
    p: { open: 0.3, stripe: 0.6, neon: 0.0, visor: 0.15, machine: 0.0, fire: 0.35, dive: 0.0, dark: 0.35, gaze: 0.0, hueA: 6.6, hueB: 7.2 },
    next: (m, d) => (m.building && d > 40) || d > 90 ? [1, m.building ? 'build' : 'rebirth'] : null },
]
const KEYS = Object.keys(ACTS[0].p)

const clamp01 = (x) => Math.max(0, Math.min(1, x))
const num = (x, d = 0) => (Number.isFinite(x) ? x : d)

export function make() {
  // State lives on the page so a hot swap of this file resumes the story instead of restarting it.
  const S = (globalThis.__btsmShow ??= {
    lastT: null, time: 0, act: 0, actT: 0, log: [],
    sustE: 0, trend: 0, buildT: 0, armed: 0, calmT: 0, lowT: 0,
    kick: 0, kPeak: 0, kT: 9, kRefr: 0, pounce: 0,
    ...ACTS[0].p, open: 0.0,   // start shut: the first thing anyone sees is the lid opening
  })

  return (f) => {
    const now = performance.now() / 1000
    const dt = S.lastT == null ? 1 / 60 : Math.min(0.1, Math.max(0, now - S.lastT))
    S.lastT = now
    S.time += dt

    const gate = num(f.quietGate, 1)
    const eZ = num(f.energyZScore)
    const fluxZ = num(f.spectralFluxZScore)
    // sustained energy (≈3 s) and a confident trend (slope × R²), as black-sun does
    S.sustE += (eZ - S.sustE) * (1 - Math.exp(-dt / 3))
    const trendRaw = num(f.energySlope) * num(f.energyRSquared) * 3000
    S.trend += (trendRaw - S.trend) * (1 - Math.exp(-dt / 1.5))

    // kick: wavelet bass hit, instant attack, cubic ease-out
    S.kRefr -= dt
    S.kT += dt
    const hit = num(f.wavelet_bassHit) > 0.9 && S.kRefr <= 0
    if (hit) { S.kRefr = 0.12; S.kPeak = Math.max(S.kick, clamp01(0.55 + 0.25 * num(f.wavelet_bassHit)) * gate); S.kT = 0 }
    S.kick = S.kPeak * Math.pow(1 - Math.min(1, S.kT / 0.35), 3)

    // musical state
    S.buildT = S.trend > 0.5 && fluxZ > -0.2 ? S.buildT + dt : Math.max(0, S.buildT - dt * 2)
    if (S.buildT > 8) S.armed = 1
    S.calmT = Math.abs(S.sustE) < 0.25 && Math.abs(S.trend) < 0.3 ? S.calmT + dt : 0
    S.lowT = S.sustE < -0.25 || gate < 0.5 ? S.lowT + dt : 0
    const confirmed = f.wavelet_confirmedDrop == null ? eZ > 0.8 : num(f.wavelet_confirmedDrop) > 1.0
    const m = {
      building: S.buildT > 8,
      drop: S.armed > 0 && confirmed && eZ - S.sustE > 0.4,
      calm: S.calmT > 15,
      low: S.lowT > 10,
    }

    const goTo = (i, cause) => {
      if (i === S.act) return
      S.log.push({ t: +S.time.toFixed(1), from: ACTS[S.act].name, to: ACTS[i].name, cause })
      if (S.log.length > 40) S.log.shift()
      S.act = i; S.actT = 0
      if (i === 4) { S.armed = 0; S.pounce = 1 }
    }

    S.actT += dt
    const k5 = num(f.knob_5)
    if (k5 > 0.02) goTo(Math.min(ACTS.length - 1, Math.floor(k5 * ACTS.length)), 'knob')
    else {
      const nx = ACTS[S.act].next(m, S.actT)
      if (nx && S.actT >= ACTS[S.act].min) goTo(nx[0], nx[1])
    }

    const A = ACTS[S.act]
    const a = 1 - Math.exp(-dt * 3 / A.ease)
    for (const k of KEYS) S[k] += (A.p[k] - S[k]) * a
    S.pounce = Math.max(0, S.pounce - dt / 6)

    // the eye breathes a little with the music: louder opens it, a kick blinks it a hair
    const open = clamp01(S.open + 0.06 * clamp01(num(f.energySpring)) * gate - 0.05 * S.kick * (1 - S.machine))

    return {
      bt_act: S.act, bt_actT: S.actT,
      bt_open: open, bt_stripe: S.stripe, bt_neon: S.neon, bt_visor: S.visor, bt_machine: S.machine,
      bt_fire: S.fire, bt_dive: S.dive, bt_dark: S.dark, bt_gaze: S.gaze,
      bt_hueA: S.hueA, bt_hueB: S.hueB, bt_kick: S.kick, bt_pounce: S.pounce,
    }
  }
}

export { ACTS }
