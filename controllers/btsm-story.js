/**
 * btsm-story (was btsm-show) — the Tiger's Eye storyline for shaders/wip/btsm-show/.
 *
 * Load AFTER wavelet-ease:  ?wavelet=true&controller=wavelet-ease&controller=btsm-show
 *
 * ONE CONTINUOUS STORY. There are no held acts and no cuts: a story position slides forever
 * through the acts, always somewhere between two of them, easing through each one without
 * stopping. The music sets the speed (louder and building runs faster, calm and quiet drift
 * slower). A wavelet-confirmed drop does not jump anywhere: the POUNCE swells in over the story
 * that is already playing and fades back out of it.
 *
 *   0 POWER ON     blue visor boot, the lid cracks open (only at the very start)
 *   1 TIGER'S EYE  gold stroma against violet, tiger stripes, round pupil
 *   2 NEON HUNT    cyan / magenta split, the eye hunts around
 *   3 THE MACHINE  six-blade aperture pupil, acid green and purple, LED ring
 *   4 POUNCE       magenta and gold laser fire, the dive into the tunnel
 *   5 AFTERGLOW    the lid sinks, indigo and teal embers; then on into the tiger again
 *
 * The palette also turns on its own (a slow full-wheel drift, faster with the music), so no
 * colour stays on screen for long.
 *
 * Outputs (declare `uniform float <name>;`):
 *   bt_act, bt_actT            the act the story is nearest, 0..1 progress to the next one
 *   bt_open bt_stripe bt_neon bt_visor bt_machine bt_fire bt_dive bt_dark bt_gaze
 *   bt_hueA, bt_hueB           Oklch hues (rad) the palette swings between
 *   bt_kick                    a kick: instant attack, cubic ease-out (~0.35 s)
 *   bt_pounce                  the drop's flash, easing to 0 over ~6 s
 *   bt_logo                    the tiger-head mask REVEALS the scene (drops and the POUNCE act)
 *   bt_logoCut                 the tiger-head mark CUTS OUT of the scene (THE MACHINE act)
 *
 * knob_5 STORY: 0 = auto. Anything above 0.02 eases into act floor(k × 6) and holds it there.
 */

const SECS_PER_ACT = 38   // at average energy; the music stretches or shrinks it

// p: open stripe neon visor machine fire dive dark gaze hueA hueB
const ACTS = [
  { name: 'POWER ON',
    p: { open: 0.45, stripe: 0.3, neon: 0.3, visor: 0.9, machine: 0.0, fire: 0.0, dive: 0.0, dark: 0.35, gaze: 0.0, hueA: 4.4, hueB: 3.3 } },
  { name: "TIGER'S EYE",
    p: { open: 1.0, stripe: 1.0, neon: 0.0, visor: 0.0, machine: 0.0, fire: 0.15, dive: 0.15, dark: 0.0, gaze: 0.2, hueA: 1.45, hueB: 4.9 } },
  { name: 'NEON HUNT',
    p: { open: 1.0, stripe: 0.45, neon: 1.0, visor: 0.55, machine: 0.0, fire: 0.1, dive: 0.3, dark: 0.0, gaze: 1.0, hueA: 3.3, hueB: 5.75 } },
  { name: 'THE MACHINE',
    p: { open: 1.0, stripe: 0.2, neon: 0.6, visor: 0.35, machine: 1.0, fire: 0.2, dive: 0.4, dark: 0.0, gaze: 0.35, hueA: 2.3, hueB: 5.2 } },
  { name: 'POUNCE',
    p: { open: 1.0, stripe: 1.0, neon: 0.8, visor: 0.0, machine: 0.3, fire: 1.0, dive: 1.0, dark: 0.0, gaze: 0.25, hueA: 5.75, hueB: 1.4 } },
  { name: 'AFTERGLOW',
    p: { open: 0.55, stripe: 0.6, neon: 0.4, visor: 0.2, machine: 0.0, fire: 0.35, dive: 0.05, dark: 0.2, gaze: 0.1, hueA: 4.6, hueB: 3.0 } },
]
const KEYS = Object.keys(ACTS[0].p).filter(k => k !== 'hueA' && k !== 'hueB')
const CYCLE = [1, 2, 3, 4, 5]
const seq = (i) => (i <= 0 ? 0 : CYCLE[(i - 1) % CYCLE.length])
const TAU = Math.PI * 2

const clamp01 = (x) => Math.max(0, Math.min(1, x))
const num = (x, d = 0) => (Number.isFinite(x) ? x : d)
const ss = (x) => x * x * (3 - 2 * x)
const angD = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d }
const mixHue = (a, b, w) => a + angD(a, b) * w

export function make() {
  // State lives on the page so a hot swap of this file resumes the story instead of restarting it.
  const S = (globalThis.__btsmShow2 ??= {
    lastT: null, time: 0, pos: 0, drift: 0, hA: null, log: [],
    sustE: 0, trend: 0, buildT: 0, armed: 0, calmT: 0, lowT: 0,
    kick: 0, kPeak: 0, kT: 9, kRefr: 0, pounce: 0, pw: 0, forceW: 0, forceAct: 1, wake: 0,
  })

  return (f) => {
    const now = performance.now() / 1000
    const dt = S.lastT == null ? 1 / 60 : Math.min(0.1, Math.max(0, now - S.lastT))
    S.lastT = now
    S.time += dt

    const gate = num(f.quietGate, 1)
    const eZ = num(f.energyZScore)
    const fluxZ = num(f.spectralFluxZScore)
    const eSpring = clamp01(num(f.energySpring, 0.4))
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
    if (S.buildT > 6) S.armed = 1
    S.calmT = Math.abs(S.sustE) < 0.25 && Math.abs(S.trend) < 0.3 ? S.calmT + dt : 0
    S.lowT = S.sustE < -0.25 || gate < 0.5 ? S.lowT + dt : 0
    const confirmed = f.wavelet_confirmedDrop == null ? eZ > 0.8 : num(f.wavelet_confirmedDrop) > 1.0
    const building = S.buildT > 6
    const drop = S.armed > 0 && confirmed && eZ - S.sustE > 0.4

    // THE STORY CLOCK: always moving, the music sets the speed
    let rate = (0.55 + 0.9 * eSpring * gate) * (building ? 1.5 : 1) * (S.calmT > 15 ? 0.75 : 1) * (S.lowT > 10 ? 0.6 : 1)
    const k5 = num(f.knob_5)
    const forcing = k5 > 0.02
    if (forcing) S.forceAct = Math.min(ACTS.length - 1, Math.floor(k5 * ACTS.length))
    S.forceW += ((forcing ? 1 : 0) - S.forceW) * (1 - Math.exp(-dt / 4))
    S.pos += dt * rate * (1 - S.forceW) / SECS_PER_ACT

    // the drop: the pounce swells in over whatever is playing, then lets go of it
    if (drop) {
      S.armed = 0; S.buildT = 0
      if (!(S.pwT > 0)) { S.pounce = 1; S.log.push({ t: +S.time.toFixed(1), at: ACTS[seq(Math.floor(S.pos))].name, cause: 'drop' }) }
      S.pwT = 1
    }
    S.pwT = Math.max(0, num(S.pwT) - dt / 14)          // hold-ish for ~14 s after the last drop frame
    const pwTarget = S.pwT > 0 ? 1 : 0
    S.pw += (pwTarget - S.pw) * (1 - Math.exp(-dt / (pwTarget > S.pw ? 1.2 : 6)))
    S.pounce = Math.max(0, S.pounce - dt / 6)
    if (S.log.length > 40) S.log.shift()

    // where we are between two acts (eased, so it glides through each act without stopping)
    const i = Math.floor(S.pos)
    const w = ss(S.pos - i)
    const A = ACTS[seq(i)].p, B = ACTS[seq(i + 1)].p, P = ACTS[4].p, F = ACTS[S.forceAct].p
    const out = {}
    for (const k of KEYS) {
      let v = A[k] + (B[k] - A[k]) * w
      v += (P[k] - v) * S.pw * 0.85
      v += (F[k] - v) * S.forceW
      out[k] = v
    }
    // HUES. hueA is blended as a direction (no wrap flips) and then followed unwrapped, so it never
    // jumps; hueB is hueA plus a span that blends as a plain number, so the swing between them
    // never flips direction either.
    const vx = (h, k) => Math.cos(h) * k, vy = (h, k) => Math.sin(h) * k
    let x = vx(A.hueA, 1 - w) + vx(B.hueA, w), y = vy(A.hueA, 1 - w) + vy(B.hueA, w)
    const pk = S.pw * 0.85
    x = x * (1 - pk) + vx(P.hueA, pk); y = y * (1 - pk) + vy(P.hueA, pk)
    x = x * (1 - S.forceW) + vx(F.hueA, S.forceW); y = y * (1 - S.forceW) + vy(F.hueA, S.forceW)
    const span = (h) => h.hueB - h.hueA
    let sp = span(A) + (span(B) - span(A)) * w
    sp += (span(P) - sp) * pk
    sp += (span(F) - sp) * S.forceW

    // the palette turns on its own: about one full wheel every ~2 minutes, faster with the music
    S.drift += dt * TAU / 130 * (0.5 + eSpring * gate + 0.8 * S.pw)
    const tgt = Math.atan2(y, x) + S.drift
    // rate-limited follow: where the blend passes near the wheel's centre the direction can swing fast
    S.hA = S.hA == null ? tgt : S.hA + Math.max(-dt * 0.8, Math.min(dt * 0.8, angD(S.hA, tgt)))
    if (S.hA > 2 * TAU) { S.hA -= TAU; S.drift -= TAU }
    if (S.hA < 0) { S.hA += TAU; S.drift += TAU }
    const hA = S.hA, hB = S.hA + sp

    // the tiger-head mark: reveals on drops and through the POUNCE act, cuts out through THE MACHINE
    const actW = (n) => ((seq(i) === n ? 1 - w : 0) + (seq(i + 1) === n ? w : 0)) * (1 - S.forceW) + (S.forceAct === n ? S.forceW : 0)
    const logo = clamp01(Math.max(S.pw, actW(4)))
    const logoCut = clamp01(0.75 * actW(3) * (1 - S.pw))

    // first seconds: the lid opens from shut
    S.wake = Math.min(1, S.wake + dt / 8)
    const open = clamp01(out.open * ss(S.wake) + 0.06 * eSpring * gate - 0.05 * S.kick * (1 - out.machine))

    return {
      bt_act: seq(w < 0.5 ? i : i + 1), bt_actT: S.pos - i,
      bt_open: open, bt_stripe: out.stripe, bt_neon: out.neon, bt_visor: out.visor, bt_machine: out.machine,
      bt_fire: out.fire, bt_dive: out.dive, bt_dark: out.dark, bt_gaze: out.gaze,
      bt_hueA: hA, bt_hueB: hB, bt_kick: S.kick, bt_pounce: S.pounce,
      bt_logo: logo, bt_logoCut: logoCut,
    }
  }
}

export { ACTS }
