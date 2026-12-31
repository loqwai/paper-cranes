/**
 * decadence-dj: lets a DJ steer the Sands of Eternity story on every sticker phone at once.
 *
 * Not a stage of its own: decadence-tag and decadence-hourglass lay it over the story they already run,
 * once it has loaded. The story underneath is never touched, it plays on unseen. With no DJ every value
 * passes through exactly as it came.
 *
 * Read as features every frame, written by decadence-live.js (or by hand: ?dj_on=1&dj_act=3):
 *   dj_on      0/1
 *   dj_act     0 = the story decides, 1..6 = hold DUSK HOURGLASS SANDSTORM TEMPLE SHATTER ETERNITY
 *   dj_drop    a counter: each rise is one drop. Below 0 = not known, the socket is down
 *   dj_energy dj_hue dj_speed   0..1, 0.5 neutral
 *   dj_beat    any number that changes whenever the server is heard; still for 15 s = the DJ is gone
 *
 * PRECEDENCE  his drop > the midnight countdown > his act > the story.
 * FLASHES     his taps and the mic's kicks share one budget of 3 a second while a drop is showing. Shards
 *             that sweep past a spot too fast flicker it just the same, so a drop throws them hard once,
 *             and taps close behind it kick the picture without throwing again.
 * FORWARD     phases only gain; the glass is one phase too: 0..1 it empties, 1..2 it turns over, and
 *             an empty glass at half a turn is a full one at none, so 2 is 0.
 */
import { ACTS, midnightState, secondsToNewYear } from './decadence-hourglass.js'

const LEVELS = ['dune', 'glass', 'flow', 'storm', 'temple', 'shatter', 'eternity', 'trail']
const PHASES = ['wind', 'fall', 'swirl', 'spin', 'blow', 'loop']
const HEARD = ['ds_e', 'ds_b', 'ds_b0', 'ds_b1', 'ds_b2', 'ds_b3', 'ds_b4', 'ds_b5']
const [SHATTER, ETERNITY] = [4, 5]
const TAU = Math.PI * 2
const GONE = 15          // seconds without a new dj_beat
const HOLD = 8           // seconds a drop holds SHATTER
const PER_SECOND = 3     // flashes

// Where the hue fader pulls each family. Every anchor and every sticker lies on the arc from orange
// through teal to violet, and a pull goes between two of them, so magenta cannot come up.
const PULL = 0.65
const ANCHOR = { night: [3.65, 5.15], neon: [3.2, 4.5], warm: [1.75, 1.0], cool: [4.5, 3.4] }

const clamp01 = (x) => Math.max(0, Math.min(1, x))
const num = (x, d = 0) => (Number.isFinite(x) ? x : d)
const mix = (a, b, w) => a + (b - a) * w
const ease = (dt, secs) => 1 - Math.exp(-dt / secs)
const pull = (hue, x, [down, up]) => hue + Math.abs(x) * PULL * ((x < 0 ? down : up) - hue)
const glassPhase = (o) => (o.ds_ang > 0 ? 1 + o.ds_ang / Math.PI : 1 - o.ds_fill) % 2

export function makeDj() {
  let time = 0, beat, beatAge = 0, seen = null
  let act = 0, sinceAct = 9
  const goal = Array(7).fill(0), w = Array(7).fill(0)          // 0 the story, 1..6 the acts; w chases goal chases the pick
  goal[0] = w[0] = 1
  const fader = { energy: 0, hue: 0, speed: 0 }                // -1..1, 0 neutral
  const ahead = Object.fromEntries(PHASES.map((k) => [k, 0])), last = {}
  let glass = null, turning = 0                                // the glass's own phase and speed while he holds an act
  let holdT = 0, burst = 0, surge = 0, surgeAt = -9, drop = 0, flashes = [], tapAt = -9, punch = 0, punchT = 9, lastKick = 0

  const listen = (f, dt) => {
    beatAge = f.dj_beat === beat && Number.isFinite(beat) ? beatAge + dt : 0
    beat = f.dj_beat
    const heard = beatAge < GONE
    const on = heard && num(f.dj_on) > 0.5
    const count = heard && f.dj_drop >= 0 ? f.dj_drop : null    // undefined and NaN are not >= 0
    const tapped = on && seen !== null && count !== null && count > seen
    seen = count
    return { on, tapped, pick: on ? Math.max(0, Math.min(6, Math.round(num(f.dj_act)))) : 0 }
  }

  const flash = (peak) => { flashes.push(time); punch = peak; punchT = 0 }

  // his drop: everything it adds, and the kick the picture may show while it lasts
  const dropStep = (o, tapped, dt) => {
    punchT += dt
    flashes = flashes.filter((t) => time - t < 1)
    if (tapped) {
      if (holdT === 0 && drop < 0.05) flashes = []              // the first tap never waits
      holdT = HOLD
      if (flashes.length < PER_SECOND && time - tapAt >= 0.34) {
        const first = time - surgeAt > 2
        if (first) { surgeAt = time; surge = 1 }
        tapAt = time
        burst = Math.max(burst, first ? 1 : 0.35)
        flash(first ? 1 : 0.6)
      }
    }
    const kicked = o.ds_kick > lastKick + 0.15
    lastKick = o.ds_kick
    if (kicked && drop > 0.05 && time - tapAt > 1 && flashes.every((t) => time - t > 0.4)) flash(o.ds_kick)
    holdT = Math.max(0, holdT - dt)
    burst = Math.max(0, burst - dt / 3)
    surge *= Math.exp(-dt / 0.3)
    if (surge < 1e-3) surge = 0
    drop += ((holdT > 0 ? 1 : 0) - drop) * ease(dt, holdT > 0 ? 0.1 : 1.5)
    if (holdT === 0 && drop < 1e-3) drop = 0
  }

  const glassStep = (o, midnight, speed, dt) => {
    const story = glassPhase(o)
    if (w[0] === 1 && glass === null) return
    glass ??= story
    const chase = act === 0 || midnight ? story : act === ETERNITY + 1 ? 1.5 : null
    if (chase === null) {
      const want = glass < 1 ? speed * (0.7 + 0.8 * o.ds_b) / 50 : sinceAct < 3 ? 0.8 : 0.29
      turning += (want - turning) * ease(dt, 0.2)
      glass = (glass + turning * dt) % 2
      return
    }
    const d = (chase - glass + 2) % 2
    if (d > 1.85) { glass += (d - 2) * ease(dt, 1); turning = 0 }   // a touch too far on: the story catches up
    else {
      turning += (Math.max(0.05, Math.min(1.6, 1.8 * d)) - turning) * ease(dt, 0.15)
      glass += Math.min(d, turning * dt)
    }
    glass = (glass + 2) % 2
    if (act === 0 && w[0] === 1 && Math.min(d, 2 - d) < 0.003) glass = null
  }

  // Lays his moves over one frame of the story. Runs before the sticker's own palette.
  const steer = (f, o) => {
    const dt = num(o.ds_dt, 1) / 60
    time += dt
    const { on, tapped, pick } = listen(f, dt)
    sinceAct += dt
    if (pick !== act) { act = pick; sinceAct = 0; holdT = 0 }       // a new pick ends a drop still ringing
    for (const k in fader) {
      const to = on ? 2 * clamp01(num(f['dj_' + k], 0.5)) - 1 : 0
      fader[k] += (to - fader[k]) * ease(dt, on ? 0.12 : 1.2)
      if (to === 0 && Math.abs(fader[k]) < 1e-3) fader[k] = 0
    }
    const glide = on ? 0.24 : 1
    for (let i = 0; i < 7; i++) {
      goal[i] += ((i === act ? 1 : 0) - goal[i]) * ease(dt, glide)
      w[i] += (goal[i] - w[i]) * ease(dt, glide)
    }
    if (act === 0 && w[0] > 0.999) { goal.fill(0); w.fill(0); goal[0] = w[0] = 1 }
    dropStep(o, tapped, dt)

    const speed = 2 ** (1.3 * fader.speed)
    const out = { ...o }
    for (const k of PHASES) {
      const step = o['ds_' + k] - (last[k] ?? o['ds_' + k])
      last[k] = o['ds_' + k]
      const rate = k === 'blow' ? Math.min(speed, 1.25) : speed
      if (rate !== 1) ahead[k] += step * (rate - 1)
      if (k === 'blow' && surge > 0) ahead[k] += dt * surge
      out['ds_' + k] = o['ds_' + k] + ahead[k]
    }

    const S = globalThis.__decadenceStory
    const M = midnightState(S.pretendAt === null ? secondsToNewYear(new Date()) : (S.pretendAt - Date.now()) / 1000)
    const mine = (1 - w[0]) * (1 - Math.max(M.lock, M.gold))        // how much of the picture is his act
    if (mine > 0) {
      const his = (k) => ACTS.reduce((sum, a, i) => sum + a.p[k] * w[i + 1], 0) / (1 - w[0])
      for (const k of LEVELS) out['ds_' + k] = mix(o['ds_' + k], his(k), mine)
      out.ds_glass = Math.max(out.ds_glass, 0.6 * M.hour)
      out.ds_hueA = mix(o.ds_hueA, Math.min(5.2, his('hueA') + 0.3 * Math.sin(S.time * TAU / 140)), mine)
      out.ds_hueB = mix(o.ds_hueB, Math.max(3.05, his('hueB') + 0.3 * Math.sin(S.time * TAU / 97 + 1)), mine)
    }
    glassStep(o, M.hour > 0 || M.gold > 0, speed, dt)
    if (glass !== null) { out.ds_fill = clamp01(1 - glass); out.ds_ang = Math.max(0, glass - 1) * Math.PI }

    const x = fader.energy
    if (x > 0) {
      HEARD.forEach((k, i) => { out[k] = o[k] + x * (0.36 + 0.12 * Math.sin(out.ds_wind * 2.1 + i * 1.7)) * (1 - clamp01(o[k])) })
      for (const k of ['ds_kick', 'ds_snare']) out[k] = Math.max(o[k], Math.min(1, o[k] * (1 + 0.6 * x)))
    }
    if (x < 0) for (const k of [...HEARD, 'ds_kick', 'ds_snare']) out[k] = o[k] * (1 + 0.75 * x)

    if (drop > 0) {
      for (const k of LEVELS) out['ds_' + k] = mix(out['ds_' + k], ACTS[SHATTER].p[k], drop)
      out.ds_kick = mix(out.ds_kick, punch * (1 - Math.min(1, punchT / 0.38)) ** 3, Math.min(1, drop * 4))
      out.ds_snare *= 1 - 0.7 * drop
      out.ds_burst = Math.max(o.ds_burst * (1 - drop), burst)
    }
    return out
  }

  // The hue fader, after the sticker's palette.
  const paint = (o) => {
    const x = fader.hue
    if (x === 0) return o
    return { ...o, ds_hueA: pull(o.ds_hueA, x, ANCHOR.night), ds_hueB: pull(o.ds_hueB, x, ANCHOR.neon), ds_gold: pull(o.ds_gold, x, o.ds_gold < 2.4 ? ANCHOR.warm : ANCHOR.cool) }
  }

  return { steer, paint }
}

// The live link belongs to decadence-live.js. A sticker plays on without it, and a link that sets
// dj_on itself is a test that no live show should overrule. The address is worked out here at run time
// because Vite answers 500 for this whole file when a written-out import is missing.
export const listenLive = () => {
  if (typeof location === 'undefined' || new URLSearchParams(location.search).has('dj_on')) return
  import(/* @vite-ignore */ new URL('./decadence-live.js', import.meta.url).href).then((m) => m.connect()).catch((e) => console.warn('no live DJ:', e.message))
}
