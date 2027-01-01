/**
 * decadence-hourglass (was decadence-sands, decadence-story): the Sands of Eternity storyline for
 * shaders/wip/decadence-show/.
 *
 * Load AFTER wavelet-ease:  ?wavelet=true&controller=wavelet-ease&controller=decadence-hourglass
 *
 * ONE CONTINUOUS STORY of one hourglass. A story position slides forever through six acts and is
 * always somewhere between two of them. The music sets the speed; a quiet room still moves. A
 * drop swells SHATTER in over whatever is playing and lets go of it again.
 *
 *   0 DUSK       night dunes, wind, stars, the glass a faint outline
 *   1 HOURGLASS  the glass lights up, sand falls through the neck, bass drives the flow
 *   2 SANDSTORM  grains leave the glass and swirl in neon currents
 *   3 TEMPLE     grains lock into turning gold rings of glyphs
 *   4 SHATTER    the glass bursts, sand blows out past the viewer
 *   5 ETERNITY   a slow infinity loop, which stands up into an 8 as the glass turns over
 *
 * EARS. A phone mic in a crowd hears energy of 0.01 to 0.07 and little below 100 Hz, so nothing here
 * compares audio with a fixed level. Each wavelet band is read against its own recent floor and
 * peak, and a kick is a wavelet_bassHit that is large next to the recent hits.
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
 *   ds_b0 .. ds_b5              the six wavelet octave bands, 0..1 (43-86 Hz up to 1.4-2.8 kHz)
 *   ds_e ds_b                   loudness and held bass, 0..1
 *   ds_kick ds_snare            hits: instant attack, cubic ease-out
 *   ds_melody                   the melody's place on the pitch circle, 0..1, gliding
 *   ds_burst                    1 at a drop, easing to 0 over ~5 s
 *   ds_dt                       frame time in 60ths of a second, for frame-rate-free trails
 *   ds_count ds_tick            seconds left when 10 or fewer (else -1), a pulse on each second
 *   ds_new ds_year ds_yearW     midnight gold 0..1, the new year, how visible its numerals are
 *
 * knob_5 STORY: 0 = auto. Above 0.02 it holds act floor(k × 6).
 *
 * knob_7 REACTIVITY: how hard 1.frag answers the music. 0.5 = the default, 1 = half as strong again (more than that flashes), 0.02 = almost still.
 *   dr_react 0..1.5   dr_sec how loud this part is against the last minute   dr_slam a drop, 1 and falling
 *   dr_e dr_b dr_b0..5 dr_air dr_lead dr_rush: see makeReact. 2.frag, and so every numbered sticker, ignores them.
 *
 * LIVE DJ. A sticker's link lets decadence-dj lay his moves over the story. Without him, and on the
 * link with the room camera and the recorder, the story comes out exactly as makeStory tells it.
 */

const SECS_PER_ACT = 34
const TAU = Math.PI * 2
const HOUR = 3600
const LINGER = 95      // seconds the midnight gold takes to let go

// Hues stay between teal (3.0) and violet (5.2): past that lies magenta, which this show never uses.
const ACTS = [
  { name: 'DUSK',      p: { dune: 1.0,  glass: 0.26, flow: 0.0, storm: 0.0,  temple: 0.0, shatter: 0.0, eternity: 0.0, trail: 0.25, hueA: 5.0,  hueB: 3.65 } },
  { name: 'HOURGLASS', p: { dune: 0.8,  glass: 1.0,  flow: 1.0, storm: 0.0,  temple: 0.0, shatter: 0.0, eternity: 0.0, trail: 0.2,  hueA: 5.05, hueB: 3.4 } },
  { name: 'SANDSTORM', p: { dune: 0.3,  glass: 0.5,  flow: 1.0, storm: 1.0,  temple: 0.0, shatter: 0.0, eternity: 0.0, trail: 0.7,  hueA: 4.95, hueB: 3.25 } },
  { name: 'TEMPLE',    p: { dune: 0.12, glass: 0.0,  flow: 0.5, storm: 0.1,  temple: 1.0, shatter: 0.0, eternity: 0.0, trail: 0.35, hueA: 4.7,  hueB: 3.2 } },
  { name: 'SHATTER',   p: { dune: 0.0,  glass: 0.0,  flow: 0.0, storm: 0.0,  temple: 0.0, shatter: 1.0, eternity: 0.0, trail: 0.85, hueA: 4.95, hueB: 3.6 } },
  { name: 'ETERNITY',  p: { dune: 0.15, glass: 0.0,  flow: 0.0, storm: 0.0,  temple: 0.0, shatter: 0.0, eternity: 1.0, trail: 0.7,  hueA: 4.75, hueB: 3.35 } },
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

// What the phone's mic hears, made level-free. State: one floor, peak and envelope per band.
const BANDS = 6
const makeEars = () => {
  const lo = Array(BANDS).fill(null), hi = Array(BANDS).fill(0), env = Array(BANDS).fill(0)
  const E = { gate: 0, eLo: null, eHi: 0, e: 0, bass: 0, hitPeak: 0, low: 0, lowMean: 0, lowPeak: 0, refr: 0, kPeak: 0, kT: 9, kick: 0, slow4: 0, risePeak: 0, sRefr: 0, sPeak: 0, sT: 9, snare: 0, melody: 0.5 }
  // 0..1 between a slowly rising floor and a slowly sinking peak; steady noise has no range and reads 0
  const place = (x, l, h) => clamp01((x - l) / Math.max(h - l, 1e-6)) * ss(((h - l) / Math.max(h, 1e-6) - 0.25) / 0.4)
  const floorOf = (l, x, dt) => (l === null ? x : l + (x - l) * ease(dt, x < l ? 0.15 : 12))
  const peakOf = (h, x, dt) => (x > h ? h + (x - h) * ease(dt, 0.03) : h + (x - h) * ease(dt, 9))
  const hitCurve = (peak, t, len) => peak * Math.pow(1 - Math.min(1, t / len), 3)

  return (f, dt) => {
    const energy = num(f.energy)
    const open = ss((energy - 0.0008) / 0.0052)
    E.gate += (open - E.gate) * ease(dt, open > E.gate ? 0.15 : 0.8)
    for (let i = 0; i < BANDS; i++) {
      const x = num(f['waveletBand' + i])
      lo[i] = floorOf(lo[i], x, dt)
      hi[i] = peakOf(hi[i], x, dt)
      const v = place(x, lo[i], hi[i]) * E.gate
      env[i] += (v - env[i]) * ease(dt, v > env[i] ? 0.02 : 0.16)
    }
    E.eLo = floorOf(E.eLo, energy, dt)
    E.eHi = peakOf(E.eHi, energy, dt)
    E.e += (place(energy, E.eLo, E.eHi) * E.gate - E.e) * ease(dt, 0.25)
    E.bass += (Math.max(env[0], env[1], 0.8 * env[2]) - E.bass) * ease(dt, 0.3)

    // kick: the wavelet bass hit, large next to the hits of the last few seconds
    const hit = num(f.wavelet_bassHit)
    E.hitPeak = Math.max(hit, E.hitPeak * Math.exp(-dt / 5))
    E.refr -= dt
    E.kT += dt
    const kicked = hit > 0.4 * E.hitPeak && hit > 0.12 * num(f.waveletBass) && E.gate > 0.2 && E.refr <= 0
    if (kicked) { E.refr = 0.2; E.kPeak = Math.max(E.kick, 0.55 + 0.45 * hit / E.hitPeak) * E.gate; E.kT = 0 }
    E.kick = hitCurve(E.kPeak, E.kT, 0.38)

    // snare: the same test on a sudden rise of band 4 (0.7 to 1.4 kHz)
    const x4 = num(f.waveletBand4)
    const rise = x4 - E.slow4
    E.slow4 += rise * ease(dt, 0.09)
    E.risePeak = Math.max(rise, E.risePeak * Math.exp(-dt / 5))
    E.sRefr -= dt
    E.sT += dt
    if (rise > 0.45 * E.risePeak && rise > 0.18 * x4 && E.gate > 0.2 && E.sRefr <= 0) { E.sRefr = 0.22; E.sPeak = Math.max(E.snare, rise / E.risePeak) * E.gate; E.sT = 0 }
    E.snare = hitCurve(E.sPeak, E.sT, 0.28)

    const d = ((num(f.melodyFlow, 0.5) - E.melody + 1.5) % 1) - 0.5
    E.melody = (E.melody + d * ease(dt, 0.4) + 1) % 1

    // bass that was away and comes back: the low bands against their last few seconds and their last peak
    const low = num(f.waveletBand0) + num(f.waveletBand1)
    E.low += (low - E.low) * ease(dt, 0.15)
    E.lowMean += (E.low - E.lowMean) * ease(dt, 3)
    E.lowPeak = Math.max(E.low, E.lowPeak * Math.exp(-dt / 25))
    const back = E.low > 1.9 * E.lowMean && E.low > 0.6 * E.lowPeak
    return { ...E, env, kicked, back }
  }
}

// The same bands for 1.frag, measured against the last minute's peak. makeEars measures against a recent floor,
// so a loud, steady, compressed drop has no range there and reads as silence.
const makeReact = () => {
  const peak = Array(BANDS).fill(0), level = Array(BANDS).fill(0), slow = Array(BANDS).fill(0)
  const R = { lowPeak: 0, low: 0, mid: 0, sec: 0, past: 0, slam: 0, since: 0, top: 0, topPeak: 0, air: 0, lead: 0.5, lo: 1, hi: 4, rush: 0 }
  return (f, ear, dt) => {
    const k7 = num(f.knob_7), react = k7 > 0 ? Math.min(2 * k7, 0.5 + k7) : 1
    for (let i = 0; i < BANDS; i++) {
      const x = num(f['waveletBand' + i])
      peak[i] = Math.max(peak[i] + (x - peak[i]) * ease(dt, x > peak[i] ? 0.25 : 45), 1e-6)
      slow[i] += (x - slow[i]) * ease(dt, 1)
      // half how loud the band is, half how far it stands above its own last second
      const v = clamp01(0.5 * x / peak[i] + 0.9 * (x - slow[i]) / peak[i]) * ear.gate
      level[i] += (v - level[i]) * ease(dt, v > level[i] ? 0.02 : 0.16)
    }
    const low = num(f.waveletBand0) + num(f.waveletBand1)
    R.lowPeak = Math.max(R.lowPeak + (low - R.lowPeak) * ease(dt, low > R.lowPeak ? 0.6 : 60), 1e-6)
    R.low += (low - R.low) * ease(dt, 0.45)   // single kicks in a quiet part do not make it loud
    // an intro has no loud part to be measured against yet, so its own mids say how much bass a full one would have
    R.mid += (num(f.waveletBand2) + num(f.waveletBand3) + num(f.waveletBand4) - R.mid) * ease(dt, 2)
    const loud = ss((R.low / Math.max(R.lowPeak, 1.6 * R.mid) - 0.15) / 0.45) * ear.gate
    R.sec += (loud - R.sec) * ease(dt, loud > R.sec ? 0.35 : 1.6)
    R.past += (loud - R.past) * ease(dt, 4)

    // a drop: the low end arrives after a stretch without it
    R.since += dt
    R.slam *= Math.exp(-dt / 5)
    if (loud > 0.6 && loud - R.past > 0.42 && R.since > 9) { R.since = 0; R.slam = 1 }

    const top = num(f.treble)
    R.topPeak = Math.max(R.topPeak + (top - R.topPeak) * ease(dt, top > R.topPeak ? 0.1 : 30), 1e-6)
    R.top += (top - R.top) * ease(dt, 0.5)
    const air = clamp01(5 * (top - R.top) / R.topPeak) * ear.gate
    R.air += (air - R.air) * ease(dt, air > R.air ? 0.015 : 0.14)

    // where the tune sits among bands 2 to 5, spread over the range it has used lately
    let sum = 1e-6, at = 0
    for (let i = 2; i < BANDS; i++) { const v = num(f['waveletBand' + i]) / peak[i]; sum += v; at += i * v }
    const c = at / sum
    R.lo += (c - R.lo) * ease(dt, c < R.lo ? 0.2 : 8)
    R.hi += (c - R.hi) * ease(dt, c > R.hi ? 0.2 : 8)
    R.lead += ((R.hi - R.lo > 0.05 ? clamp01((c - R.lo) / (R.hi - R.lo)) : 0.5) * ear.gate + 0.5 * (1 - ear.gate) - R.lead) * ease(dt, 0.35)

    R.rush += dt * Math.min(react, 1.5) * (1.1 * ear.kick + 0.8 * R.sec * level[0] + 1.6 * R.slam)
    const e = clamp01(0.55 * R.sec + 0.45 * Math.max(...level))
    return {
      dr_react: react, dr_sec: R.sec, dr_slam: R.slam, dr_air: R.air, dr_lead: R.lead, dr_rush: R.rush,
      dr_e: e, dr_b: Math.max(level[0], level[1], 0.8 * level[2]),
      dr_b0: level[0], dr_b1: level[1], dr_b2: level[2], dr_b3: level[3], dr_b4: level[4], dr_b5: level[5],
    }
  }
}

export function makeStory() {
  // State lives on the page so a hot swap resumes the story instead of restarting it.
  const S = (globalThis.__decadenceStory ??= {
    lastT: null, time: 0, pos: 0, sustE: 0, trend: 0, buildT: 0, armed: 0, frame: 1 / 60,
    loud: 0, sinceDrop: 0, burst: 0, pw: 0, pwT: 0, forceW: 0, forceAct: 0,
    holdFill: 1, holdFlip: 0, pretendAt: null, rang: false, log: [],
    ph: { wind: 0, fall: 0, swirl: 0, spin: 0, blow: 0, loop: 0 },
  })
  S.ears ??= makeEars()
  S.react ??= makeReact()

  return (f) => {
    const now = performance.now() / 1000
    const dt = S.lastT == null ? 1 / 60 : Math.min(0.1, Math.max(0, now - S.lastT))
    S.lastT = now
    S.time += dt

    // ── the music ──
    const ear = S.ears(f, dt)
    const { gate, e, bass: b, env } = ear
    const react = S.react(f, ear, dt)
    const eZ = num(f.energyZScore)
    const breath = (0.5 + 0.5 * Math.sin(S.time * 0.9)) * (1 - gate)   // a quiet room still breathes
    S.sustE += (eZ - S.sustE) * ease(dt, 3)
    // the slope is per frame, so a 120 Hz phone reads half what a 60 Hz one does: make it the share of the mean gained per second
    S.frame += (dt - S.frame) * ease(dt, 2)
    S.trend += (num(f.energySlope) * num(f.energyRSquared) / Math.max(S.frame, 1 / 240) / Math.max(num(f.energyMean), 0.001) - S.trend) * ease(dt, 1.5)
    S.loud += (gate - S.loud) * ease(dt, 2)
    S.buildT = S.trend > 0.06 && num(f.spectralFluxZScore) > -0.2 ? S.buildT + dt : Math.max(0, S.buildT - dt * 2)
    const building = S.buildT > 4
    if (building) S.armed = 1

    // ── midnight ──
    if (S.pretendAt === null && Number.isFinite(f.midnight)) S.pretendAt = Date.now() + f.midnight * 1000
    const clock = new Date()
    const left = S.pretendAt === null ? secondsToNewYear(clock) : (S.pretendAt - Date.now()) / 1000
    const M = midnightState(left)
    if (M.gold > 0 && !S.rang) { S.rang = true; S.burst = 1; S.pos = Math.floor(S.pos / N) * N + SHATTER }
    if (M.gold === 0) S.rang = false
    const newYear = clock.getFullYear() + ((S.pretendAt === null ? left !== null && left <= 0 : clock.getMonth() < 6) ? 0 : 1)   // a pretended midnight is the nearest one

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
    S.sinceDrop += dt
    const confirmed = S.armed && num(f.wavelet_confirmedDrop) > 0.5 && eZ - S.sustE > 0.4
    if ((ear.back || confirmed) && S.loud > 0.8 && S.sinceDrop > 14 && M.lock < 0.5) {
      S.sinceDrop = 0
      S.armed = 0
      S.buildT = 0
      S.burst = 1
      S.pwT = 1
      S.log.push({ t: +S.time.toFixed(1), at: ACTS[Math.floor(S.pos) % N].name, cause: ear.back ? 'bass is back' : 'build' })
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
      ds_hueA: Math.min(5.2, o.hueA + 0.3 * Math.sin(S.time * TAU / 140)),
      ds_hueB: Math.max(3.05, o.hueB + 0.3 * Math.sin(S.time * TAU / 97 + 1)),
      ds_gold: 1.42 + 0.16 * Math.sin(S.time * TAU / 61) * (1 - M.gold),
      ds_fill: fill, ds_ang: ang,
      ds_wind: ph.wind, ds_fall: ph.fall, ds_swirl: ph.swirl, ds_spin: ph.spin, ds_blow: ph.blow, ds_loop: ph.loop,
      ds_e: e + 0.15 * breath, ds_b: b + 0.12 * breath, ds_kick: ear.kick, ds_snare: ear.snare, ds_melody: ear.melody,
      ds_b0: env[0], ds_b1: env[1], ds_b2: env[2], ds_b3: env[3], ds_b4: env[4], ds_b5: env[5],
      ds_burst: S.burst, ds_dt: dt * 60,
      ...react,
      ds_count: M.count, ds_tick: M.tick, ds_new: M.gold, ds_year: newYear, ds_yearW: M.yearW,
    }
  }
}

// decadence-dj, once it has loaded; until then, if it never does, or once it has thrown or given a value
// that is not a number, the story as it is
const PLAIN = { steer: (f, o) => o, paint: (o) => o }
export const followDj = () => {
  const dj = { ...PLAIN }
  const guarded = (step) => (...args) => {
    const story = args.at(-1)
    try {
      const out = step(...args)
      if (Object.keys(story).every((k) => Number.isFinite(out[k]) || !Number.isFinite(story[k]))) return out
      throw new Error('a value is not a number')
    } catch (e) {
      console.warn('DJ dropped:', e.message)
      Object.assign(dj, PLAIN)
      return story
    }
  }
  const own = typeof location === 'undefined' || /controller=decadence-(room|tap)?(light|cam|rec)/.test(location.search)
  if (!own) import('./decadence-dj.js').then((m) => { const { steer, paint } = m.makeDj(); Object.assign(dj, { steer: guarded(steer), paint: guarded(paint) }); m.listenLive() }).catch((e) => console.warn('no live DJ:', e.message))
  return dj
}

export function make() {
  const story = makeStory(), dj = followDj()
  return (f) => dj.paint(dj.steer(f, story(f)))
}

export { ACTS }
