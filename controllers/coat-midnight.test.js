import { describe, it, expect } from 'vitest'
import { ACTS, LAP, makeStory, midnightState, nyeWeight, secondsToNewYear } from './coat-midnight.js'

const HOUR = 3600
const at = (h, m = 0, s = 0, month = 11, day = 31, year = 2026) => new Date(year, month, day, h, m, s)

// Runs the story on a pretend clock. `feed(t)` gives the features at second t. Returns every frame's output.
const play = (secs, { start = new Date(2026, 5, 10, 21), feed = () => ({}), fps = 60 } = {}) => {
  let t = 0
  const story = makeStory({ now: () => t, clock: () => new Date(start.getTime() + t * 1000) })
  const out = []
  for (let n = 0; n <= secs * fps; n++) { t = n / fps; out.push(story(feed(t))) }
  return out
}
// A beat: a kick every `gap` seconds over moving bands, a snare halfway.
const beat = (gap) => (t) => {
  const age = t % gap, late = (t + gap / 2) % gap, env = Math.exp(-age * 9)
  return { energy: 0.02 + 0.03 * env, energyZScore: env - 0.3, waveletBand0: env, waveletBand1: 0.7 * env, waveletBand4: 0.4 * Math.exp(-late * 12), onsetKickTrigger: age < 1 / 60 ? 1 : 0, onsetKickStrength: 1, onsetSnareTrigger: late < 1 / 60 ? 1 : 0 }
}
const rises = (xs, by = 0.3) => xs.flatMap((x, i) => (i && x - xs[i - 1] > by ? [i / 60] : []))

describe('the clock', () => {
  it('counts down on Dec 31, up on Jan 1, and is silent on other days', () => {
    expect(secondsToNewYear(at(23, 59, 50))).toBe(10)
    expect(secondsToNewYear(at(0, 0, 5, 0, 1, 2027))).toBe(-5)
    expect(secondsToNewYear(at(23, 59, 50, 11, 30))).toBe(null)
    expect(secondsToNewYear(at(0, 0, 5, 0, 2, 2027))).toBe(null)
  })

  it('gives New Year the agreed share of the picture through the night', () => {
    for (const [h, m, s, want] of [[18, 0, 0, 0.12], [21, 0, 0, 0.3], [23, 0, 0, 0.6], [23, 55, 0, 0.9], [23, 59, 50, 1]])
      expect(nyeWeight(secondsToNewYear(at(h, m, s)))).toBeCloseTo(want, 5)
    expect(nyeWeight(secondsToNewYear(at(2, 0, 0, 0, 1, 2027)))).toBeCloseTo(0.5, 5)
    expect(nyeWeight(secondsToNewYear(at(5, 0, 0, 0, 1, 2027)))).toBeCloseTo(0.15, 5)
    expect(nyeWeight(secondsToNewYear(at(13, 0, 0, 0, 1, 2027)))).toBe(0)
    expect(nyeWeight(null)).toBe(0)
  })

  it('never lets that share fall before midnight', () => {
    const shares = Array.from({ length: 12000 }, (_, i) => nyeWeight(24 * HOUR - 1 - i * 7.19))
    expect(shares.every((w, i) => !i || w >= shares[i - 1])).toBe(true)
  })

  it('counts only the last ten seconds, and empties the glass exactly at midnight', () => {
    expect(midnightState(10.5).count).toBe(-1)
    expect(midnightState(9.2).count).toBe(9.2)
    expect(midnightState(-0.1).count).toBe(-1)
    expect(midnightState(HOUR / 2).fill).toBeCloseTo(0.5)
    expect(midnightState(0.001).fill).toBeLessThan(0.001)
  })

  it('shows the same year before and after midnight', () => {
    const out = play(20, { start: at(23, 59, 50) })
    expect(new Set(out.map((o) => o.cm_year))).toEqual(new Set([2027]))
    expect(out[5 * 60].cm_yearW).toBe(0)
    expect(out.at(-1).cm_yearW).toBeGreaterThan(0.9)
    expect(out.at(-1).cm_gold).toBe(1)
  })

  it('points both hands at twelve at midnight, and the hour hand down at six', () => {
    const noon = play(0, { start: at(0, 0, 0, 0, 1, 2027) })[0], six = play(0, { start: at(18) })[0]
    expect([noon.cm_hh, noon.cm_mm, noon.cm_ss]).toEqual([0, 0, 0])
    expect([six.cm_hh, six.cm_mm]).toEqual([0.5, 0])
  })

  it('previews midnight on any day, with the nearest New Year', () => {
    const days = [[at(20), 2027], [at(1, 30, 0, 0, 1, 2027), 2027], [at(12, 0, 0, 5, 30, 2027), 2027], [at(12, 0, 0, 6, 1, 2027), 2028]]
    for (const [start, year] of days) {
      const o = play(4, { start, feed: () => ({ midnight: 3 }) })
      expect(o[60].cm_count).toBeCloseTo(2, 1)
      expect(o.at(-1).cm_gold).toBe(1)
      expect(new Set(o.map((f) => f.cm_year))).toEqual(new Set([year]))
    }
  })
})

describe('the story', () => {
  it('moves through every act by itself, and only forward', () => {
    const acts = play(ACTS.length * 40).map((o) => o.cm_act)
    expect(new Set(acts.map(Math.floor)).size).toBe(ACTS.length)
    expect(acts.every((a, i) => !i || (a - acts[i - 1] + ACTS.length) % ACTS.length < 0.05)).toBe(true)
  })

  it('only ever moves its phases forward, whatever the music does', () => {
    const out = play(40, { feed: (t) => (t % 9 < 5 ? beat(0.43)(t) : {}) })
    for (const k of ['cm_pWind', 'cm_pFall', 'cm_pSwirl', 'cm_pSpin', 'cm_pBlow', 'cm_pLoop'])
      expect(out.every((o, i) => !i || o[k] > out[i - 1][k]), k).toBe(true)
  })

  it('holds the act knob_5 asks for', () => {
    expect(play(3, { feed: () => ({ knob_5: 0.6 }) }).at(-1).cm_vTemple).toBeGreaterThan(0.95)
  })

  it('never hands the shader a value that is not a number', () => {
    const broken = () => ({ energy: NaN, waveletBand0: undefined, energyMean: 0, energySlope: 1, energyRSquared: 1 })
    for (const feed of [() => ({}), broken, beat(0.3)])
      expect(play(3, { feed }).flatMap((o) => Object.entries(o).filter(([, v]) => !Number.isFinite(v)))).toEqual([])
  })
})

describe('the flight', () => {
  // a beat, a breakdown without bass, and the bass back at second `at`
  const dropAt = (at) => (t) => (t < at - 8 || t > at ? beat(0.86)(t) : { energy: 0.02, energyZScore: 0, waveletBand3: 0.1 })
  const ahead = (a, b, lap) => (b - a + lap) % lap

  it.each([0.5, 1.1, 2.9, 4.95])('lands in the next act within two seconds of a drop (from act %f)', (from) => {
    const out = play(30, { feed: (t) => ({ ...dropAt(24)(t), cm_start: from }) })
    const hit = out.findIndex((o, i) => i > 20 * 60 && o.cm_burst > 0.9)
    expect(hit).toBeGreaterThan(0)
    const shows = (o) => Math.floor(o.cm_act + 0.2) % ACTS.length
    expect(shows(out[hit + 120])).toBe((shows(out[hit - 1]) + 1) % ACTS.length)
  })

  it('always flies forward: slowly in silence, faster on bass, fastest right after a drop', () => {
    const out = play(30, { feed: (t) => (t < 4 ? {} : dropAt(24)(t)) })
    const gates = out.map((o, i) => (i ? ahead(out[i - 1].cm_pFly, o.cm_pFly, LAP) : 0.001))
    expect(gates.every((g) => g > 0 && g < 2.5 / 60)).toBe(true)
    const speed = (a, b) => gates.slice(a * 60, b * 60).reduce((s, g) => s + g, 0) / (b - a)
    const drop = out.findIndex((o, i) => i > 20 * 60 && o.cm_burst > 0.9) / 60
    expect(speed(8, 14)).toBeGreaterThan(1.5 * speed(1, 4))
    expect(speed(drop + 0.5, drop + 1.5)).toBeGreaterThan(1.8 * speed(8, 14))
  })

  // the low bands under a wobble of `hz`, at a loudness of `level`
  const wobble = (hz, level = 1) => (t) => { const x = level * (1 + 0.5 * Math.sin(t * hz * Math.PI * 2)); return { energy: 0.03, waveletBand0: x, waveletBand1: x, waveletBand2: x } }
  const wub = (feed) => { const o = play(10, { feed }).slice(-120); return o.reduce((s, x) => s + x.cm_wub, 0) / o.length }

  it('hears a wobbling bass at any level, and not a held bass or a plain half-time kick', () => {
    for (const level of [1, 0.01]) expect(wub(wobble(4.67, level))).toBeGreaterThan(0.6)
    expect(wub(wobble(0))).toBeLessThan(0.02)
    expect(wub(beat(0.857))).toBeLessThan(0.1)
  })

  it('lets the wobble in over seconds, so it cannot shake the road', () => {
    const o = play(12, { feed: wobble(4.67) }).map((x) => x.cm_wub)
    expect(Math.max(...o.map((w, i) => (i ? Math.abs(w - o[i - 1]) : 0)))).toBeLessThan(0.02)
  })

  it('takes a kick as a push: faster for a moment, then back to cruising, never backwards', () => {
    const out = play(12, { feed: (t) => ({ energy: 0.03, waveletBand0: 1, onsetKickTrigger: t > 8 && t < 8.02 ? 1 : 0, onsetKickStrength: 1 }) })
    const speed = (t) => ahead(out[t * 60 - 6].cm_pFly, out[t * 60].cm_pFly, LAP) * 10
    expect(speed(8.5)).toBeGreaterThan(speed(7.9) + 0.08)
    expect(speed(11.5)).toBeLessThan(speed(7.9) + 0.04)
  })
})

describe('the music', () => {
  it.each([140, 174, 240])('keeps hits that change light at least 0.42 s apart at %i bpm, and still has some', (bpm) => {
    const out = play(20, { feed: beat(60 / bpm) })
    const hits = [...rises(out.map((o) => o.cm_kick)), ...rises(out.map((o) => o.cm_snare))].sort((a, b) => a - b)
    expect(hits.length).toBeGreaterThan(15)
    // a snare may share its kick's moment, inside 0.06 s
    expect(hits.slice(1).map((t, i) => t - hits[i]).filter((gap) => gap > 0.07 && gap < 0.4)).toEqual([])
  })

  it('moves the tier whose band plays, at the level of a phone in a crowd, and not the others', () => {
    const o = play(6, { feed: (t) => ({ energy: 0.02 + 0.01 * Math.sin(t * 15), waveletBand3: 0.02 * (1 + Math.sin(t * 15)) }) }).slice(-60)
    expect(Math.max(...o.map((x) => x.cm_e3))).toBeGreaterThan(0.5)
    expect(Math.max(...o.map((x) => x.cm_e0))).toBe(0)
  })

  it('stays still in silence', () => {
    for (const o of play(5).slice(-60)) expect([o.cm_kick, o.cm_snare, o.cm_e0, o.cm_g5, o.cm_burst]).toEqual([0, 0, 0, 0, 0])
  })

  it('swells the coat with held bass, but a beat cannot shake it, and the wind only blows forward', () => {
    const held = play(8, { feed: (t) => ({ energy: 0.03, waveletBand0: t > 4 && t < 6 ? 1 : 0.05 }) })
    expect(held[3.9 * 60].cm_sub).toBeLessThan(0.1)
    expect(held[5.5 * 60].cm_sub).toBeGreaterThan(0.7)
    const out = play(20, { feed: (t) => ({ ...beat(60 / 140)(t), spectralFluxNormalized: Math.random(), spectralRoughnessNormalized: Math.random(), spectralSkewNormalized: Math.random() }) }).slice(600)
    const step = (k) => Math.max(...out.slice(1).map((o, i) => Math.abs(o[k] - out[i][k])))
    for (const k of ['cm_t0', 'cm_sub', 'cm_gust', 'cm_wild', 'cm_tilt']) expect(step(k)).toBeLessThan(0.03)
    expect(out.slice(1).every((o, i) => o.cm_pStream > out[i].cm_pStream)).toBe(true)
  })
})
