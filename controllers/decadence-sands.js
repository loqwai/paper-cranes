/**
 * decadence-sands (was decadence-story) — the Sands of Eternity storyline for shaders/wip/decadence-show/.
 *
 * Load AFTER wavelet-ease:  ?wavelet=true&controller=wavelet-ease&controller=decadence-sands
 *
 * ONE CONTINUOUS STORY of one hourglass. A story position slides forever through six acts and is
 * always somewhere between two of them. The music sets the speed; a quiet room still moves. A
 * confirmed drop swells SHATTER in over whatever is playing and lets go of it again.
 *
 *   0 DUSK       night dunes, wind, stars, the glass a faint outline
 *   1 HOURGLASS  the glass lights up, sand falls through the neck, bass drives the flow
 *   2 SANDSTORM  grains leave the glass and swirl in neon currents
 *   3 TEMPLE     grains lock into turning gold rings of glyphs
 *   4 SHATTER    the glass bursts, sand blows out past the viewer
 *   5 ETERNITY   a slow infinity loop, which stands up into an 8 as the glass turns over
 *
 * MIDNIGHT. On Dec 31, by this device's clock, the sand left in the top bulb over the final hour is
 * the real time left. The story settles on the glass for the last minutes, the last ten seconds
 * are counted in numerals, and 00:00 sets off a gold SHATTER that lingers, then the story goes on.
 * Every other day it does nothing. Preview: &midnight=<seconds to pretend are left>.
 *
 * Outputs (declare `uniform float <name>;`):
 *   ds_dune ds_glass ds_flow ds_storm ds_temple ds_shatter ds_eternity ds_trail   act levels, 0..1
 *   ds_hueA ds_hueB ds_gold     Oklch hues (rad): the night, the neon, the sand
 *   ds_fill ds_ang              sand left in the top bulb 0..1, the glass's turn (rad)
 *   ds_wind ds_fall ds_swirl ds_spin ds_blow ds_loop   motion phases, only ever forward
 *   ds_e ds_b ds_tr ds_kick     loudness, bass, treble (quiet-gated), eased kick
 *   ds_burst                    1 at a drop, easing to 0 over ~5 s
 *   ds_dt                       frame time in 60ths of a second, for frame-rate-free trails
 *   ds_count ds_tick            seconds left when 10 or fewer (else -1), a pulse on each second
 *   ds_new ds_year ds_yearW     midnight gold 0..1, the new year, how visible its numerals are
 *
 * knob_5 STORY: 0 = auto. Above 0.02 it holds act floor(k × 6).
 */

const SECS_PER_ACT = 34
const TAU = Math.PI * 2
const HOUR = 3600
const LINGER = 95      // seconds the midnight gold takes to let go

const ACTS = [
  { name: 'DUSK',      p: { dune: 1.0,  glass: 0.26, flow: 0.0, storm: 0.0,  temple: 0.0, shatter: 0.0, eternity: 0.0, trail: 0.25, hueA: 5.15, hueB: 3.5 } },
  { name: 'HOURGLASS', p: { dune: 0.8,  glass: 1.0,  flow: 1.0, storm: 0.0,  temple: 0.0, shatter: 0.0, eternity: 0.0, trail: 0.2,  hueA: 5.3,  hueB: 3.4 } },
  { name: 'SANDSTORM', p: { dune: 0.3,  glass: 0.5,  flow: 1.0, storm: 1.0,  temple: 0.0, shatter: 0.0, eternity: 0.0, trail: 0.7,  hueA: 5.75, hueB: 3.25 } },
  { name: 'TEMPLE',    p: { dune: 0.12, glass: 0.0,  flow: 0.5, storm: 0.1,  temple: 1.0, shatter: 0.0, eternity: 0.0, trail: 0.35, hueA: 4.9,  hueB: 3.05 } },
  { name: 'SHATTER',   p: { dune: 0.0,  glass: 0.0,  flow: 0.0, storm: 0.0,  temple: 0.0, shatter: 1.0, eternity: 0.0, trail: 0.85, hueA: 5.6,  hueB: 3.7 } },
  { name: 'ETERNITY',  p: { dune: 0.15, glass: 0.0,  flow: 0.0, storm: 0.0,  temple: 0.0, shatter: 0.0, eternity: 1.0, trail: 0.7,  hueA: 5.05, hueB: 3.35 } },
]
const N = ACTS.length
const [HOURGLASS, SHATTER, ETERNITY] = [1, 4, 5]
const KEYS = Object.keys(ACTS[0].p)

const clamp01 = (x) => Math.max(0, Math.min(1, x))
const num = (x, d = 0) => (Number.isFinite(x) ? x : d)
const ss = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const mix = (a, b, w) => a + (b - a) * w
const ease = (dt, secs) => 1 - Math.exp(-dt / secs)

// The glass empties from HOURGLASS to TEMPLE, then turns over through ETERNITY. An empty glass at
// half a turn is the same picture as a full one at none, so the wrap from 6 to 0 has no seam.
const fillAt = (p) => clamp01(1 - (p - 0.8) / 2.6)
const angleAt = (p) => (p < SHATTER ? 0 : p < ETERNITY ? ss(p - SHATTER) * Math.PI / 2 : Math.PI / 2 * (1 + ss(p - ETERNITY)))

// Seconds until New Year by the local clock: negative just after it, null on any other day.
export const secondsToNewYear = (d) => {
  const [month, day] = [d.getMonth(), d.getDate()]
  if (month === 11 && day === 31) return (new Date(d.getFullYear() + 1, 0, 1) - d) / 1000
  if (month === 0 && day === 1) return (new Date(d.getFullYear(), 0, 1) - d) / 1000
  return null
}

// What midnight asks of the picture, from the seconds left. All zeros when it has nothing to say.
export const midnightState = (left) => {
  if (left === null || left > HOUR || left < -LINGER) return { hour: 0, lock: 0, gold: 0, count: -1, tick: 0, yearW: 0, fill: 1 }
  if (left > 0) return {
    hour: ss((HOUR - left) / 60), lock: ss((300 - left) / 120), gold: 0, fill: left / HOUR, yearW: 0,
    count: left <= 10 ? left : -1,
    tick: left <= 10 ? Math.pow(left % 1, 3) : 0,
  }
  const since = -left
  const gold = 1 - ss((since - 50) / (LINGER - 50))
  return { hour: 0, lock: 0, gold, count: -1, tick: 0, fill: 0, yearW: ss((since - 3.5) / 3) * (1 - ss((since - 42) / 10)) }
}

export function make() {
  // State lives on the page so a hot swap resumes the story instead of restarting it.
  const S = (globalThis.__decadenceStory ??= {
    lastT: null, time: 0, pos: 0, sustE: 0, trend: 0, buildT: 0, armed: 0,
    kPeak: 0, kT: 9, kRefr: 0, kick: 0, frame: 1 / 60, beats: 0, gap: 0, loud: 0, sinceDrop: 99, burst: 0, pw: 0, pwT: 0, forceW: 0, forceAct: 0,
    holdFill: 1, holdFlip: 0, pretendAt: null, rang: false, log: [],
    ph: { wind: 0, fall: 0, swirl: 0, spin: 0, blow: 0, loop: 0 },
  })

  return (f) => {
    const now = performance.now() / 1000
    const dt = S.lastT == null ? 1 / 60 : Math.min(0.1, Math.max(0, now - S.lastT))
    S.lastT = now
    S.time += dt

    // ── the music ──
    const gate = num(f.quietGate)
    const eZ = num(f.energyZScore)
    const e = clamp01(num(f.energySpring)) * gate
    const b = clamp01(num(f.waveletBassSpring)) * gate
    const tr = clamp01(num(f.waveletBand5Spring)) * gate
    const breath = (0.5 + 0.5 * Math.sin(S.time * 0.9)) * (1 - gate)   // a quiet room still breathes
    S.sustE += (eZ - S.sustE) * ease(dt, 3)
    // the slope is per frame, so a 120 Hz phone reads half what a 60 Hz one does: put it back in seconds
    S.frame += (dt - S.frame) * ease(dt, 2)
    S.trend += (num(f.energySlope) * num(f.energyRSquared) * 50 / Math.max(S.frame, 1 / 240) - S.trend) * ease(dt, 1.5)
    S.kRefr -= dt
    S.kT += dt
    // the kick coming back after a loud gap, in music that had a beat, is a drop too
    S.loud += (gate - S.loud) * ease(dt, 2)
    S.beats *= Math.exp(-dt / 20)
    S.gap += dt
    let kickIsBack = false
    if (num(f.wavelet_bassHit) > 0.9 && S.kRefr <= 0) {
      kickIsBack = S.gap > 3.5 && S.beats > 4 && S.loud > 0.6
      S.beats += 1
      S.gap = 0
      S.kRefr = 0.12
      S.kPeak = Math.max(S.kick, clamp01(0.55 + 0.25 * num(f.wavelet_bassHit)) * gate)
      S.kT = 0
    }
    S.kick = S.kPeak * Math.pow(1 - Math.min(1, S.kT / 0.35), 3)
    S.buildT = S.trend > 0.5 && num(f.spectralFluxZScore) > -0.2 ? S.buildT + dt : Math.max(0, S.buildT - dt * 2)
    const building = S.buildT > 6
    if (building) S.armed = 1

    // ── midnight ──
    if (S.pretendAt === null && Number.isFinite(f.midnight)) S.pretendAt = Date.now() + f.midnight * 1000
    const clock = new Date()
    const left = S.pretendAt === null ? secondsToNewYear(clock) : (S.pretendAt - Date.now()) / 1000
    const M = midnightState(left)
    if (M.gold > 0 && !S.rang) { S.rang = true; S.burst = 1; S.pos = Math.floor(S.pos / N) * N + SHATTER }
    if (M.gold === 0) S.rang = false
    const newYear = left !== null && left <= 0 && S.pretendAt === null ? clock.getFullYear() : clock.getFullYear() + 1

    // ── the story clock: always moving, the music sets the speed ──
    const k5 = num(f.knob_5)
    const forcing = k5 > 0.02
    if (forcing) S.forceAct = Math.min(N - 1, Math.floor(k5 * N))
    if (forcing && S.time < 0.5) S.forceW = 1
    S.forceW += ((forcing ? 1 : 0) - S.forceW) * ease(dt, 3)
    const held = Math.max(S.forceW, M.lock, M.gold)
    const opening = S.pos < 1 ? 1.8 : 1                                // the glass lights up soon after opening
    S.pos += dt * (0.8 + 0.7 * e) * (building ? 1.5 : 1) * opening * (1 - held) / SECS_PER_ACT

    // ── the drop ──
    const confirmed = f.wavelet_confirmedDrop == null ? eZ > 0.8 : num(f.wavelet_confirmedDrop) > 1.0
    S.sinceDrop += dt
    const drop = kickIsBack || (S.armed && confirmed && eZ - S.sustE > 0.4)
    if (drop && S.sinceDrop > 16 && M.lock < 0.5) {
      S.sinceDrop = 0
      S.armed = 0
      S.buildT = 0
      S.burst = 1
      S.pwT = 1
      S.log.push({ t: +S.time.toFixed(1), at: ACTS[Math.floor(S.pos) % N].name, cause: kickIsBack ? 'kick is back' : 'build' })
      if (S.log.length > 40) S.log.shift()
    }
    S.pwT = Math.max(0, S.pwT - dt / 12)
    S.pw += ((S.pwT > 0 ? 1 : 0) - S.pw) * ease(dt, S.pwT > 0 ? 0.5 : 5)
    S.burst = Math.max(0, S.burst - dt / 5)

    // ── where we are: blend the two nearest acts, then whatever overrides them ──
    const p = S.pos % N
    const i = Math.floor(p)
    const w = ss(p - i)
    const [A, B] = [ACTS[i].p, ACTS[(i + 1) % N].p]
    const o = {}
    for (const k of KEYS) {
      o[k] = mix(A[k], B[k], w)
      o[k] = mix(o[k], ACTS[SHATTER].p[k], S.pw * 0.9)
      o[k] = mix(o[k], ACTS[S.forceAct].p[k], S.forceW)
      o[k] = mix(o[k], ACTS[HOURGLASS].p[k], M.lock)
      o[k] = mix(o[k], ACTS[SHATTER].p[k], M.gold)
    }
    if (p > ETERNITY) o.glass += 0.55 * Math.sin((p - ETERNITY) * Math.PI) * (1 - held)
    o.glass = Math.max(o.glass, 0.6 * M.hour)

    // a held act runs its own glass: a minute of sand, then it turns over
    if (S.holdFlip > 0) {
      S.holdFlip += dt / 3.5
      if (S.holdFlip >= 1) { S.holdFlip = 0; S.holdFill = 1 }
    } else {
      S.holdFill = Math.max(0, S.holdFill - dt * (0.7 + 0.8 * b) / 50)
      if (S.holdFill === 0) S.holdFlip = 1e-6
    }
    const holdAng = S.forceAct === ETERNITY ? Math.PI / 2 : ss(S.holdFlip) * Math.PI
    const free = S.forceW * (1 - M.hour)
    const fill = mix(mix(fillAt(p), S.forceAct === 0 ? 1 : S.holdFill, free), M.fill, M.hour)
    const ang = mix(angleAt(p), holdAng, S.forceW) * (1 - Math.max(M.hour, M.gold))

    // ── motion ──
    const ph = S.ph
    ph.wind += dt * (0.35 + 0.6 * e)
    ph.fall += dt * (0.55 + 1.1 * b)
    ph.swirl += dt * (0.22 + 0.5 * e + 0.15 * b)
    ph.spin += dt * (0.12 + 0.3 * b)
    ph.blow += dt * (0.28 + 0.4 * e + 0.5 * S.pw * S.burst + 0.5 * S.burst)
    ph.loop += dt * (0.2 + 0.35 * e)

    return {
      ds_dune: o.dune, ds_glass: clamp01(o.glass), ds_flow: o.flow, ds_storm: o.storm, ds_temple: o.temple,
      ds_shatter: o.shatter, ds_eternity: o.eternity, ds_trail: o.trail,
      ds_hueA: o.hueA + 0.45 * Math.sin(S.time * TAU / 140),
      ds_hueB: o.hueB + 0.4 * Math.sin(S.time * TAU / 97 + 1),
      ds_gold: 1.42 + 0.16 * Math.sin(S.time * TAU / 61) * (1 - M.gold),
      ds_fill: fill, ds_ang: ang,
      ds_wind: ph.wind, ds_fall: ph.fall, ds_swirl: ph.swirl, ds_spin: ph.spin, ds_blow: ph.blow, ds_loop: ph.loop,
      ds_e: e + 0.18 * breath, ds_b: b + 0.15 * breath, ds_tr: tr, ds_kick: S.kick,
      ds_burst: S.burst, ds_dt: dt * 60,
      ds_count: M.count, ds_tick: M.tick, ds_new: M.gold, ds_year: newYear, ds_yearW: M.yearW,
    }
  }
}

export { ACTS }
