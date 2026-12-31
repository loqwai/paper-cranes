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
 * FLASHES     while he leads, and until his last move has faded, his taps and the mic's kicks and snares share one budget of BEAT seconds
 *             between hits, under 3 a second. Hits that come faster are skipped, so a 240 bpm kick shows
 *             every second beat, and the glow of the bands lets go too slowly to pulse between them.
 *             Shards that sweep past a spot too fast flicker it just the same, so a drop throws them
 *             hard once and then lets them coast slowly, and taps close behind it do not throw again.
 *             The sandstorm's swirl does the same, so the speed fader can slow it but not hurry it.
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
const BEAT = 0.42        // least seconds between two hits the picture shows
const RELEASE = 0.7      // seconds the bands' glow takes to let go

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
  let holdT = 0, burst = 0, surge = 0, heardTap = -9, drop = 0, tapAt = -9
  let led = 0, beatAt = -9, kickAt = -9                        // led: how far he has the hits in hand, 0..1
  const hit = { ds_kick: { raw: 0, peak: 0, t: 9, len: 0.38 }, ds_snare: { raw: 0, peak: 0, t: 9, len: 0.28 } }, glow = {}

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

  const strike = (k, peak) => { hit[k].peak = peak; hit[k].t = 0 }
  const shown = ({ peak, t, len }) => peak * (1 - Math.min(1, t / len)) ** 3

  // what the picture may show of the hits, and of the bands that glow with them
  const beatStep = (o, on, dt) => {
    const his = on || w[0] < 1 || drop > 0 || Object.values(fader).some((x) => x !== 0)   // to the end of the glide back
    led += ((his ? 1 : 0) - led) * ease(dt, his ? 0.1 : 1)
    if (!his && led < 1e-3) led = 0
    const struck = {}
    for (const k in hit) {
      hit[k].t += dt
      struck[k] = o[k] > hit[k].raw + 0.12
      hit[k].raw = o[k]
    }
    const ready = time - beatAt >= BEAT && time - tapAt >= 1
    if (struck.ds_kick) kickAt = time
    if (struck.ds_kick && ready) { beatAt = time; strike('ds_kick', o.ds_kick) }
    // a snare lands with a kick, or alone where no kick is keeping time: it must not take the kick's turn
    if (struck.ds_snare && (time - beatAt < 0.06 || (ready && time - kickAt > 0.6))) { if (ready) beatAt = time; strike('ds_snare', o.ds_snare) }
    for (const k of HEARD) glow[k] = led === 0 || !(k in glow) ? o[k] : glow[k] + (o[k] - glow[k]) * ease(dt, o[k] > glow[k] ? 0.08 : RELEASE)
  }

  // his drop: everything it adds
  const dropStep = (tapped, dt) => {
    if (tapped) {
      const first = time - heardTap > 1.5                        // a tap after a pause throws; a run of taps does not
      heardTap = time
      const fresh = holdT === 0 && drop < 0.05                   // the first tap never waits
      holdT = HOLD
      if (fresh || time - tapAt >= 0.5) {
        if (first) surge = 1
        tapAt = beatAt = time
        burst = Math.max(burst, first ? 1 : 0.35)
        strike('ds_kick', first ? 1 : 0.45)
      }
    }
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
    beatStep(o, on, dt)
    dropStep(tapped, dt)

    const speed = 2 ** (1.3 * fader.speed)
    const out = { ...o }
    for (const k of PHASES) {
      const step = o['ds_' + k] - (last[k] ?? o['ds_' + k])
      last[k] = o['ds_' + k]
      const rate = k === 'blow' ? mix(Math.min(speed, 1), Math.min(speed, 0.8), drop) : k === 'swirl' ? Math.min(speed, 1) : speed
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

    if (led > 0) {
      for (const k of HEARD) out[k] = mix(o[k], glow[k], led)
      for (const k in hit) out[k] = mix(o[k], shown(hit[k]), led)
    }
    const x = fader.energy
    if (x > 0) {
      HEARD.forEach((k, i) => { out[k] += x * (0.36 + 0.12 * Math.sin(out.ds_wind * 2.1 + i * 1.7)) * (1 - clamp01(out[k])) })
      for (const k of ['ds_kick', 'ds_snare']) out[k] = Math.max(out[k], Math.min(1, out[k] * (1 + 0.6 * x)))
    }
    if (x < 0) for (const k of [...HEARD, 'ds_kick', 'ds_snare']) out[k] *= 1 + 0.75 * x

    if (drop > 0) {
      for (const k of LEVELS) out['ds_' + k] = mix(out['ds_' + k], ACTS[SHATTER].p[k], drop)
      out.ds_kick = mix(out.ds_kick, shown(hit.ds_kick), Math.min(1, drop * 4))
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
