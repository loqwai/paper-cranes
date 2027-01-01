/**
 * coat-midnight: the story, the ears and the clock for shaders/coat-midnight/.
 *
 * Load AFTER wavelet-ease:  ?wavelet=true&controller=wavelet-ease&controller=coat-midnight
 *
 * ONE COAT, SIX ACTS, one continuous story that slides forever and never cuts:
 *   0 ARRIVAL    a silhouette in rim light, breathing, night behind it
 *   1 GLOW       the coat lights, its six fur tiers are an equaliser
 *   2 SANDSTORM  gold grains leave the fur and swirl round the figure
 *   3 TEMPLE     the halo locks into turning glyph rings
 *   4 SHATTER    the drop: the fur bursts outward, shards and sparks past the viewer
 *   5 ETERNITY   the coat opens on a river of sand in its lining
 *
 * LIGHT AND SHAPE ARE SEPARATE. Shape (cm_e*, onset*) may follow every hit. Anything that changes how
 * bright an area is (cm_kick, cm_snare, cm_ring, cm_g*) is limited: hits at least BEAT apart, and a glow
 * that lets go slowly. That is what keeps fast music under three flashes a second.
 *
 * EARS. A phone mic in a crowd hears energy of 0.01 to 0.07 and little below 100 Hz, so nothing is compared
 * with a fixed level: every band is placed between its own recent floor and peak.
 *
 * THE FLIGHT. cm_pFly carries the figure through the places: one unit is one gate passed, energy and bass set the
 * speed, and it never stops or turns back. It wraps at LAP, so everything the shader builds on it must repeat
 * after LAP gates. A drop rushes the flight (cm_rush) and lands it in the next act. At most MAX_SPEED gates a
 * second pass, or a pixel would blink more than three times a second.
 * A kick is a push: it adds to the speed and bleeds off over a second. No sound sets a place, a size or an angle.
 * cm_wub is how much the bass wobbles, eased over seconds: it puts longer bends in the road ahead, and never rocks the view.
 *
 * NEW YEAR. On Dec 31, by this device's clock, cm_nye grows from slight to everything; see nyeWeight.
 * Preview with &midnight=<seconds to pretend are left>.
 *
 * knob_5 STORY: 0 = auto, above 0.02 holds act floor(k * 6).
 * Sticker dials read here: cm_a cm_b cm_s (hues), cm_start (where the story begins), cm_seed.
 */

const SECS_PER_ACT = 24
const TURN = 0.8         // an act stands still for 0.6 of its time and has half become the next one here
const WARP = 1.5        // seconds a drop takes to reach the next act
export const LAP = 1024
const MAX_SPEED = 2.4
const TAU = Math.PI * 2
const HOUR = 3600
const LINGER = 95      // seconds the midnight gold takes to let go
const BEAT = 0.42      // least seconds between two hits that change light

export const ACTS = [
  { name: 'ARRIVAL',   p: { lit: 0.4,  sky: 1.0,  storm: 0.0,  temple: 0.0,  shatter: 0.0, open: 0.12, loop: 0.0, trail: 0.15, dune: 1, hoop: 0 } },
  { name: 'GLOW',      p: { lit: 1.0,  sky: 0.9,  storm: 0.0,  temple: 0.0,  shatter: 0.0, open: 0.45, loop: 0.0, trail: 0.15, dune: 0, hoop: 1 } },
  { name: 'SANDSTORM', p: { lit: 0.95, sky: 0.5,  storm: 1.0,  temple: 0.0,  shatter: 0.0, open: 0.25, loop: 0.0, trail: 0.6, dune: 0.7, hoop: 0 } },
  { name: 'TEMPLE',    p: { lit: 0.95, sky: 0.4,  storm: 0.0,  temple: 1.0,  shatter: 0.0, open: 0.35, loop: 0.0, trail: 0.3, dune: 0, hoop: 0 } },
  { name: 'SHATTER',   p: { lit: 1.0,  sky: 0.25, storm: 0.0,  temple: 0.0,  shatter: 1.0, open: 0.2,  loop: 0.0, trail: 0.75, dune: 0, hoop: 0 } },
  { name: 'ETERNITY',  p: { lit: 0.85, sky: 0.7,  storm: 0.0,  temple: 0.0,  shatter: 0.0, open: 1.0,  loop: 1.0, trail: 0.45, dune: 0, hoop: 0 } },
]
const N = ACTS.length
const [GLOW, SHATTER] = [1, 4]
const KEYS = Object.keys(ACTS[0].p)

const clamp01 = (x) => Math.max(0, Math.min(1, x))
const num = (x, d = 0) => (Number.isFinite(x) ? x : d)
const ss = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const mix = (a, b, w) => a + (b - a) * w
const ease = (dt, secs) => 1 - Math.exp(-dt / secs)

// Seconds until New Year by the local clock: negative on Jan 1, null on any other day.
export const secondsToNewYear = (d) => {
  const [month, day] = [d.getMonth(), d.getDate()]
  if (month === 11 && day === 31) return (new Date(d.getFullYear() + 1, 0, 1) - d) / 1000
  if (month === 0 && day === 1) return (new Date(d.getFullYear(), 0, 1) - d) / 1000
  return null
}

// How much of the picture belongs to New Year, from the seconds left.
const NYE = [
  [86400, 0.05], [6 * HOUR, 0.12], [3 * HOUR, 0.3], [HOUR, 0.6], [300, 0.9], [10, 1], [-LINGER, 1],
  [-20 * 60, 0.5], [-3 * HOUR, 0.5], [-5 * HOUR, 0.15], [-12 * HOUR, 0],
]
export const nyeWeight = (left) => {
  if (left === null) return 0
  const i = NYE.findIndex(([at]) => left >= at)
  if (i === 0) return NYE[0][1]
  if (i < 0) return 0
  const [[t0, v0], [t1, v1]] = [NYE[i - 1], NYE[i]]
  return mix(v0, v1, (t0 - left) / (t0 - t1))
}

// What midnight asks of the picture, from the seconds left. All rest values when it has nothing to say.
export const midnightState = (left) => {
  const rest = { hour: 0, lock: 0, gold: 0, count: -1, tick: 0, yearW: 0, fill: 1 }
  if (left === null || left > HOUR) return rest
  if (left > 0) return {
    ...rest, hour: ss((HOUR - left) / 60), lock: ss((300 - left) / 120), fill: left / HOUR,
    count: left <= 10 ? left : -1, tick: left <= 10 ? Math.pow(left % 1, 3) : 0,
  }
  const since = -left
  const gold = 1 - ss((since - 50) / (LINGER - 50))
  // the numerals stand alone in the gold, then stay in the coat, fainter, until the small hours
  const stay = 0.55 * (1 - ss((since - 3 * HOUR) / HOUR))
  return { ...rest, gold, fill: 0, yearW: ss((since - 2.5) / 2.5) * Math.max(gold, stay) }
}

// What the mic hears, made level-free. State: one floor, peak and envelope per band.
const BANDS = 6
const makeEars = () => {
  const lo = Array(BANDS).fill(null), hi = Array(BANDS).fill(0), env = Array(BANDS).fill(0), glow = Array(BANDS).fill(0)
  const E = { gate: 0, eLo: null, eHi: 0, e: 0, bass: 0, hitPeak: 0, low: 0, lowMean: 0, lowPeak: 0, lowHold: 0, away: 0, refr: 0, hit: 0, slow4: 0, risePeak: 0, sRefr: 0, melody: 0.5 }
  // 0..1 between a slowly rising floor and a slowly sinking peak; steady noise has no range and reads 0
  const place = (x, l, h) => clamp01((x - l) / Math.max(h - l, 1e-6)) * ss(((h - l) / Math.max(h, 1e-6) - 0.25) / 0.4)
  const floorOf = (l, x, dt) => (l === null ? x : l + (x - l) * ease(dt, x < l ? 0.15 : 12))
  const peakOf = (h, x, dt) => (x > h ? h + (x - h) * ease(dt, 0.03) : h + (x - h) * ease(dt, 9))

  return (f, dt) => {
    const energy = num(f.energy)
    const open = ss((energy - 0.0008) / 0.0052)
    E.gate += (open - E.gate) * ease(dt, open > E.gate ? 0.15 : 0.8)
    for (let i = 0; i < BANDS; i++) {
      const x = num(f['waveletBand' + i + 'Spring'], num(f['waveletBand' + i]))
      lo[i] = floorOf(lo[i], x, dt)
      hi[i] = peakOf(hi[i], x, dt)
      const v = place(x, lo[i], hi[i]) * E.gate
      env[i] += (v - env[i]) * ease(dt, v > env[i] ? 0.02 : 0.14)
      glow[i] += (v - glow[i]) * ease(dt, v > glow[i] ? 0.1 : 0.8)
    }
    E.eLo = floorOf(E.eLo, energy, dt)
    E.eHi = peakOf(E.eHi, energy, dt)
    E.e += (place(energy, E.eLo, E.eHi) * E.gate - E.e) * ease(dt, 0.25)
    E.bass += (Math.max(env[0], env[1], 0.8 * env[2]) - E.bass) * ease(dt, 0.3)

    // kick: the onset detector's, or a wavelet bass hit that is large next to the recent ones
    const hit = num(f.wavelet_bassHit)
    E.hitPeak = Math.max(hit, E.hitPeak * Math.exp(-dt / 5))
    E.refr -= dt
    const byWave = hit > 0.4 * E.hitPeak && hit > 0.12 * num(f.waveletBass)
    const kicked = (num(f.onsetKickTrigger) > 0.5 || byWave) && E.gate > 0.2 && E.refr <= 0
    if (kicked) { E.refr = 0.2; E.hit = (0.6 + 0.4 * Math.max(num(f.onsetKickStrength), hit / Math.max(E.hitPeak, 1e-6))) * E.gate }

    // snare: the onset detector's, or a sudden rise of band 4 (0.7 to 1.4 kHz)
    const x4 = num(f.waveletBand4), rise = x4 - E.slow4
    E.slow4 += rise * ease(dt, 0.09)
    E.risePeak = Math.max(rise, E.risePeak * Math.exp(-dt / 5))
    E.sRefr -= dt
    const snared = (num(f.onsetSnareTrigger) > 0.5 || (rise > 0.45 * E.risePeak && rise > 0.18 * x4)) && E.gate > 0.2 && E.sRefr <= 0
    if (snared) E.sRefr = 0.22

    const d = ((num(f.melodyFlow, 0.5) - E.melody + 1.5) % 1) - 0.5
    E.melody = (E.melody + d * ease(dt, 0.35) + 1) % 1

    // bass that was away and comes back: the low bands against their last few seconds and their last peak
    const low = num(f.waveletBand0) + num(f.waveletBand1)
    E.low += (low - E.low) * ease(dt, 0.15)
    E.lowMean += (E.low - E.lowMean) * ease(dt, 3)
    E.lowPeak = Math.max(E.low, E.lowPeak * Math.exp(-dt / 25))
    // half-time kicks leave long gaps: only more than a second without any counts as away
    E.lowHold = Math.max(E.low, E.lowHold * Math.exp(-dt / 0.5))
    const wasAway = E.away > 1.2
    E.away = E.lowHold < 0.45 * E.lowPeak ? E.away + dt : Math.max(0, E.away - 6 * dt)
    const back = (wasAway || E.away > 0.6) && E.low > 1.9 * E.lowMean && E.low > 0.6 * E.lowPeak
    return { ...E, env, glow, kicked, snared, back }
  }
}

// How much the bass wobbles. The low bands, unsmoothed (the springs are slower than a wobble), against their own
// slow mean, so no level matters. The slow swing of the bar is taken out first. What is left counts by how deep it
// swings times how often it swings up: a plain kick does that about twice a second, a wobble bass three to eight times.
const makeWub = () => {
  const W = { slow: 0, mid: 0, fast: 0, depth: 0, rate: 0, up: false, wub: 0 }
  return (f, gate, dt) => {
    const low = 0.5 * num(f.waveletBand0) + num(f.waveletBand1) + 1.5 * num(f.waveletBand2)
    W.slow += (low - W.slow) * ease(dt, 1)
    W.mid += (low - W.mid) * ease(dt, 0.13)
    W.fast += (low - W.fast) * ease(dt, 0.02)
    const dev = Math.max(-1, Math.min(1, (W.fast - W.mid) / Math.max(W.slow, 1e-5)))
    W.depth += (Math.abs(dev) - W.depth) * ease(dt, 0.5)
    W.rate *= Math.exp(-dt / 0.8)
    if (!W.up && dev > 0.3 * W.depth) { W.up = true; W.rate += 1 / 0.8 }
    if (W.up && dev < -0.3 * W.depth) W.up = false
    const want = ss((W.depth - 0.025) / 0.07) * ss((W.rate - 2.3) / 2.2) * gate
    W.wub += (want - W.wub) * ease(dt, want > W.wub ? 1.2 : 2.5)
    return W
  }
}

// Hits that change light: at least BEAT seconds apart whoever asks, a snare may share a kick's moment.
const makeHits = () => {
  const H = { t: 0, at: -9, kAt: -9, kPeak: 0, sAt: -9, sPeak: 0 }
  const curve = (peak, age, len) => peak * Math.pow(1 - Math.min(1, age / len), 3)
  return ({ kicked, snared, hit }, dt) => {
    H.t += dt
    const ready = H.t - H.at >= BEAT
    if (kicked && ready) { H.at = H.kAt = H.t; H.kPeak = hit }
    if (snared && (H.t - H.at < 0.06 || (H.t - H.at >= BEAT && H.t - H.kAt > 0.6))) { if (H.t - H.at >= BEAT) H.at = H.t; H.sAt = H.t; H.sPeak = 1 }
    return { kick: curve(H.kPeak, H.t - H.kAt, 0.4), snare: curve(H.sPeak, H.t - H.sAt, 0.34), ring: Math.min(9, H.t - H.kAt) }
  }
}

// The features that each have one small job, smoothed so none of them can shiver the picture.
const SLOW = { Centroid: 'cen', Flux: 'flux', Entropy: 'ent', Roughness: 'rough', Crest: 'crest', Kurtosis: 'kurt', Skew: 'skew', Rolloff: 'roll', Spread: 'spread' }

export function makeStory({ now = () => performance.now() / 1000, clock = () => new Date() } = {}) {
  const S = {
    lastT: null, time: 0, pos: null, sustE: 0, trend: 0, buildT: 0, build: 0, armed: 0, frame: 1 / 60,
    loud: 0, sinceDrop: 0, burst: 0, pw: 0, pwT: 0, goal: null, glide: 0, rush: 0, push: 0, speed: 0.3, fly: 0, forceW: 0, forceAct: 0,
    fill: 1, flip: 0, pretendAt: null, rang: false, drops: [],
    ph: { wind: 0, fall: 0, swirl: 0, spin: 0, blow: 0, loop: 0 },
    slow: Object.fromEntries(Object.values(SLOW).map((k) => [k, 0.4])),
  }
  const ears = makeEars(), hits = makeHits(), wobble = makeWub()

  const story = (f) => {
    const t = now()
    const dt = S.lastT == null ? 1 / 60 : Math.min(0.1, Math.max(0, t - S.lastT))
    S.lastT = t
    S.time += dt
    S.pos ??= Math.max(0, num(f.cm_start)) || 0.85

    // ── the music ──
    const ear = ears(f, dt), light = hits(ear, dt), wub = wobble(f, ear.gate, dt)
    const { gate, e, bass: b, env, glow } = ear
    const breath = (0.5 + 0.5 * Math.sin(S.time * 0.9)) * (1 - gate)    // a quiet room still breathes
    for (const [name, k] of Object.entries(SLOW)) S.slow[k] += (clamp01(num(f[`spectral${name}Normalized`], 0.4)) - S.slow[k]) * ease(dt, 0.35)

    // ── what moves the coat itself: heavy, so a beat cannot shake it. About .4 s in and 1 s out, or eased over seconds ──
    const H = (S.heavy ??= { tier: Array(BANDS).fill(0), sub: 0, gust: 0.4, wild: 0.4, tilt: 0.4, stream: 0 })
    const heave = (from, to) => from + (to - from) * ease(dt, to > from ? 0.35 : 0.5)
    for (let i = 0; i < BANDS; i++) H.tier[i] = heave(H.tier[i], glow[i])
    H.sub = heave(H.sub, Math.max(glow[0], glow[1]))
    H.gust += (clamp01(num(f.spectralFluxNormalized, 0.4)) - H.gust) * ease(dt, 1)
    H.wild += (clamp01(num(f.spectralRoughnessNormalized, 0.4)) - H.wild) * ease(dt, 1)
    H.tilt += (clamp01(num(f.spectralSkewNormalized, 0.4)) - H.tilt) * ease(dt, 2)
    H.stream += dt * (0.2 + 1.3 * H.gust)                     // the wind in the fur: flux sets its speed, and it never turns back
    const eZ = num(f.energyZScore)
    S.sustE += (eZ - S.sustE) * ease(dt, 3)
    // the slope is per frame, so a 120 Hz phone reads half of what a 60 Hz one does: make it the share of the mean gained per second
    S.frame += (dt - S.frame) * ease(dt, 2)
    const perSec = num(f.energySlope) * num(f.energyRSquared) / Math.max(S.frame, 1 / 240) / Math.max(num(f.energyMean), 0.001)
    S.trend += (perSec - S.trend) * ease(dt, 1.5)
    S.loud += (gate - S.loud) * ease(dt, 2)
    S.buildT = S.trend > 0.06 && num(f.spectralFluxZScore) > -0.2 ? S.buildT + dt : Math.max(0, S.buildT - dt * 2)
    const building = S.buildT > 4
    if (building) S.armed = 1
    S.build += (clamp01(S.trend / 0.25) * gate - S.build) * ease(dt, 0.8)

    // ── the clock ──
    if (S.pretendAt === null && Number.isFinite(f.midnight)) S.pretendAt = clock().getTime() + f.midnight * 1000
    const real = clock()
    const left = S.pretendAt === null ? secondsToNewYear(real) : (S.pretendAt - real.getTime()) / 1000
    const M = midnightState(left)
    if (M.gold > 0 && !S.rang) { S.rang = true; S.burst = 1; S.goal = null; S.pos = Math.floor(S.pos / N) * N + SHATTER }
    if (M.gold === 0) S.rang = false
    const year = real.getFullYear() + (real.getMonth() < 6 ? 0 : 1)   // the nearest New Year, so a preview on Jan 1 names the year that just began
    // the hands show the real time; in a preview, the pretended one
    const day = S.pretendAt === null ? real.getHours() * HOUR + real.getMinutes() * 60 + real.getSeconds() + real.getMilliseconds() / 1000 : ((-left % 86400) + 86400) % 86400

    // ── the story: always moving, the music sets the speed ──
    const k5 = num(f.knob_5)
    const forcing = k5 > 0.02
    if (forcing) S.forceAct = Math.min(N - 1, Math.floor(k5 * N))
    if (forcing && S.time < 0.5) S.forceW = 1
    S.forceW += ((forcing ? 1 : 0) - S.forceW) * ease(dt, 3)
    const held = Math.max(S.forceW, M.lock, M.gold)
    S.pos += dt * (0.8 + 0.7 * e) * (building ? 1.5 : 1) * (1 - held) / SECS_PER_ACT

    // ── the drop ──
    S.sinceDrop += dt
    const confirmed = S.armed && num(f.wavelet_confirmedDrop) > 0.5 && eZ - S.sustE > 0.4
    if ((ear.back || confirmed) && S.loud > 0.8 && S.sinceDrop > 14 && M.lock < 0.5) {
      Object.assign(S, { sinceDrop: 0, armed: 0, buildT: 0, burst: 1, pwT: 1 })
      // on to the act after the one that shows now; past TURN it is already the next one that shows
      S.goal = Math.floor(S.pos + 1 - TURN) + 1
      S.glide = (S.goal - S.pos) / WARP
      S.drops.push({ t: +S.time.toFixed(1), cause: ear.back ? 'bass is back' : 'build' })
      if (S.drops.length > 40) S.drops.shift()
    }
    if (S.goal !== null) {
      S.pos = Math.min(S.goal, S.pos + S.glide * dt * (1 - held))
      if (S.pos >= S.goal || held > 0.5) S.goal = null
    }
    S.pwT = Math.max(0, S.pwT - dt / WARP)
    S.pw += ((S.pwT > 0 ? 1 : 0) - S.pw) * ease(dt, S.pwT > 0 ? 0.25 : 0.7)
    S.rush += ((S.pwT > 0 || (M.gold > 0 && left > -2) ? 1 : 0) - S.rush) * ease(dt, S.pwT > 0 ? 0.15 : 0.6)
    S.burst = Math.max(0, S.burst - dt / 5)

    // ── where we are: the two nearest acts, then whatever overrides them ──
    const p = S.pos % N, i = Math.floor(p), w = ss((p - i - 0.6) / 0.4)
    const o = {}
    for (const k of KEYS) {
      o[k] = mix(ACTS[i].p[k], ACTS[(i + 1) % N].p[k], w)
      o[k] = mix(o[k], ACTS[SHATTER].p[k], S.pw * 0.5)
      o[k] = mix(o[k], ACTS[S.forceAct].p[k], S.forceW)
      o[k] = mix(o[k], ACTS[GLOW].p[k], M.lock)
      o[k] = mix(o[k], ACTS[SHATTER].p[k], M.gold)
    }
    o.open = Math.max(o.open, 0.85 * M.hour * (1 - M.gold))
    o.loop *= 1 - M.hour
    o.hoop = Math.max(o.hoop, 0.5 * M.hour * (1 - M.gold))

    // the lining's own glass: about a minute of sand, then it turns over
    if (S.flip > 0) {
      S.flip += dt / 3
      if (S.flip >= 1) { S.flip = 0; S.fill = 1 }
    } else {
      S.fill = Math.max(0, S.fill - dt * (0.7 + 0.8 * b) / 50)
      if (S.fill === 0) S.flip = 1e-6
    }

    // ── motion: phases only ever gain ──
    const ph = S.ph
    ph.wind += dt * (0.35 + 0.5 * e)
    ph.fall += dt * (0.55 + 0.9 * b)
    ph.swirl += dt * (0.2 + 0.25 * e + 0.6 * S.rush)
    ph.spin += dt * (0.12 + 0.2 * b)
    ph.blow += dt * (0.26 + 0.3 * e + 0.45 * S.rush)
    ph.loop += dt * (0.2 + 0.3 * e)

    S.push = Math.min(0.6, S.push * Math.exp(-dt) + (ear.kicked ? 0.28 * ear.hit : 0))
    const speed = Math.min(MAX_SPEED - 1.1 * o.temple,     // a doorway is several bright lines, so fewer may pass
       0.18 + 0.3 * S.heavy.gust * gate + 0.55 * S.heavy.sub + S.push + 0.25 * S.build + 1.4 * S.rush)
    S.speed += (speed - S.speed) * ease(dt, speed > S.speed ? 0.25 : 0.9)
    S.fly = (S.fly + S.speed * dt) % LAP

    const nye = nyeWeight(left)
    const hue = (k, d) => (num(f[k]) > 0.01 ? f[k] : d)
    return {
      cm_on: 1, cm_dt: dt * 60, cm_nye: nye, cm_act: p,
      cm_vLit: o.lit, cm_vSky: o.sky, cm_vStorm: o.storm, cm_vTemple: o.temple, cm_vShatter: o.shatter, cm_vOpen: o.open, cm_vLoop: o.loop, cm_vTrail: o.trail, cm_vDune: o.dune, cm_vHoop: o.hoop,
      cm_pWind: ph.wind, cm_pFall: ph.fall, cm_pSwirl: ph.swirl, cm_pSpin: ph.spin, cm_pBlow: ph.blow, cm_pLoop: ph.loop,
      cm_pFly: S.fly, cm_rush: S.rush, cm_wub: wub.wub,
      // hues stay between gold and violet by way of teal: past 5.2 rad lies magenta
      cm_hA: Math.min(5.2, hue('cm_a', 4.95) + 0.1 * Math.sin(S.time * TAU / 140)),
      cm_hB: Math.min(5.2, hue('cm_b', 3.5) + 0.16 * Math.sin(S.time * TAU / 97 + 1)),
      cm_hS: hue('cm_s', 1.45) + 0.08 * Math.sin(S.time * TAU / 61),
      cm_e0: env[0], cm_e1: env[1], cm_e2: env[2], cm_e3: env[3], cm_e4: env[4], cm_e5: env[5],
      cm_g0: glow[0], cm_g1: glow[1], cm_g2: glow[2], cm_g3: glow[3], cm_g4: glow[4], cm_g5: glow[5],
      cm_loud: e + 0.15 * breath, cm_bass: b + 0.12 * breath, cm_kick: light.kick, cm_snare: light.snare, cm_ring: light.ring,
      cm_melody: ear.melody, cm_build: S.build, cm_burst: S.burst,
      cm_cen: S.slow.cen, cm_flux: S.slow.flux, cm_ent: S.slow.ent, cm_rough: S.slow.rough, cm_crest: S.slow.crest,
      cm_kurt: S.slow.kurt, cm_skew: S.slow.skew, cm_roll: S.slow.roll, cm_spread: S.slow.spread,
      cm_t0: H.tier[0], cm_t1: H.tier[1], cm_t2: H.tier[2], cm_t3: H.tier[3], cm_t4: H.tier[4], cm_t5: H.tier[5],
      cm_sub: H.sub, cm_gust: H.gust, cm_wild: H.wild, cm_tilt: H.tilt, cm_pStream: H.stream,
      cm_hh: (day / (12 * HOUR)) % 1, cm_mm: (day / HOUR) % 1, cm_ss: (day / 60) % 1,
      cm_hourW: M.hour, cm_fill: mix(S.fill, M.fill, M.hour), cm_turn: ss(S.flip) * (1 - M.hour),
      cm_count: M.count, cm_tick: M.tick, cm_gold: M.gold, cm_year: year, cm_yearW: M.yearW,
    }
  }
  story.state = S
  return story
}

export function make() {
  const story = makeStory()
  globalThis.__coatStory = story.state        // the sticker renderer holds the story still through this
  return story
}
