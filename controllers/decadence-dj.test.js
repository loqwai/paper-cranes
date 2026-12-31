import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeStory } from './decadence-hourglass.js'
import { makeDj } from './decadence-dj.js'

const PHASES = ['ds_wind', 'ds_fall', 'ds_swirl', 'ds_spin', 'ds_blow', 'ds_loop']
let now
beforeEach(() => { now = 0; delete globalThis.__decadenceStory; vi.spyOn(performance, 'now').mockImplementation(() => now); vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 30, 22) }) })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

// a room with a 140 bpm kick, so the ears have something to hear
const room = (t) => {
  const beat = (t * 140 / 60) % 1, thump = Math.exp(-beat * 6)
  return { energy: 0.03 + 0.03 * thump, energyMean: 0.04, energyZScore: 0.3 * Math.sin(t / 7), waveletBand0: 0.2 * thump, waveletBand1: 0.3 * thump, waveletBand2: 0.2, waveletBand3: 0.1 + 0.1 * Math.sin(t * 3), waveletBand4: 0.1 * Math.exp(-((beat + 0.5) % 1) * 9), waveletBand5: 0.05, waveletBass: 0.4 * thump, wavelet_bassHit: beat < 0.05 ? 0.5 : 0, melodyFlow: (t / 9) % 1 }
}
const rig = (sound = room) => {
  const story = makeStory(), dj = makeDj(), frames = []
  const run = (secs, set = {}, fps = 60) => {
    for (let i = 0; i < Math.round(secs * fps); i++) {
      now += 1000 / fps
      vi.setSystemTime(Date.now() + 1000 / fps)
      const f = { ...sound(now / 1000), ...(typeof set === 'function' ? set(i / fps) : set) }
      const o = story(f)
      frames.push({ t: now / 1000, o, out: dj.paint(dj.steer(f, o)) })
    }
    return frames.at(-1)
  }
  return { run, frames }
}
const HITS = /^ds_(e|b\d?|kick|snare)$/                // what he always has in hand while he leads
const flashesIn = (frames) => frames.filter(({ out }, i) => i && out.ds_kick > frames[i - 1].out.ds_kick + 0.1 && frames[i - 1].out.ds_shatter > 0.04).map((x) => x.t)
const mostPerSecond = (ts) => Math.max(0, ...ts.map((t) => ts.filter((u) => u >= t && u < t + 1).length))

describe('decadence-dj', () => {
  it('passes the story through untouched with no DJ and with dj_on 0', () => {
    for (const set of [{}, { dj_on: 0, dj_act: 4, dj_drop: 9, dj_energy: 1, dj_hue: 1, dj_speed: 0 }]) {
      const r = rig()
      r.run(240, set)
      for (const { o, out } of r.frames) expect(out).toEqual(o)
    }
  })

  it('changes only the hits and their glow while he leads with everything neutral', () => {
    const r = rig()
    r.run(40, { dj_on: 1, dj_act: 0, dj_drop: 3, dj_energy: 0.5, dj_hue: 0.5, dj_speed: 0.5 })
    for (const { o, out } of r.frames) for (const k in o) {
      if (HITS.test(k)) expect(out[k], k).toBeGreaterThanOrEqual(0)
      else expect(out[k], k).toBe(o[k])
    }
  })

  const fastBass = (bpm) => (t) => { const b = (t * bpm / 60) % 1, h = Math.exp(-b * 6), q = Math.exp(-((b + 0.5) % 1) * 6); return { energy: 0.015 + 0.04 * h, waveletBand0: 0.25 * h, waveletBand1: 0.3 * h, waveletBand4: 0.2 * q, waveletBass: 0.4 * h, wavelet_bassHit: b < 0.09 ? 0.5 : 0 } }
  const hitTimes = (frames) => frames.filter(({ out }, i) => i && ['ds_kick', 'ds_snare'].some((k) => out[k] > frames[i - 1].out[k] + 0.1)).map((x) => x.t)
  const closest = (ts) => Math.min(...ts.slice(1).map((t, i) => t - ts[i]))
  it.each([140, 174, 240, 300].flatMap((bpm) => [0, 1, 2, 3, 4, 5, 6].map((act) => [bpm, act])))('shows under 3 hits a second at %i bpm with act %i, energy at 1', (bpm, dj_act) => {
    const r = rig(fastBass(bpm)), set = { dj_on: 1, dj_act, dj_energy: 1 }
    r.run(6, set)
    const from = r.frames.length
    r.run(12, set)
    const hits = hitTimes(r.frames.slice(from))
    expect(closest(hits)).toBeGreaterThan(0.4)
    expect(hits.length / 12).toBeGreaterThan(1.2)
  })

  it('keeps the cap through the glide back, then lets the sticker go', () => {
    const r = rig(fastBass(300)), set = { dj_on: 1, dj_act: 5, dj_energy: 1 }
    r.run(8, set)
    const from = r.frames.length
    r.run(30, { dj_on: 0 })
    const back = r.frames.slice(from), gliding = back.filter(({ o, out }) => Math.abs(out.ds_shatter - o.ds_shatter) > 0.02)
    expect(gliding.length).toBeGreaterThan(60)
    expect(closest(hitTimes(gliding))).toBeGreaterThan(0.4)
    const { o, out } = back.at(-1)
    for (const k in o) if (!PHASES.includes(k)) expect(out[k], k).toBeCloseTo(o[k], 5)
  })

  it('glides to his act in about a second, without a cut, and stays', () => {
    const r = rig()
    r.run(10)
    const from = r.frames.length
    r.run(1.2, { dj_on: 1, dj_act: 4 })
    expect(r.frames.at(-1).out.ds_temple).toBeGreaterThan(0.9)
    const steps = r.frames.slice(from).map(({ out }, i) => Math.abs(out.ds_temple - r.frames[from + i - 1].out.ds_temple))
    expect(Math.max(...steps)).toBeLessThan(0.05)
    for (let i = 0; i < 5; i++) expect(r.run(40, { dj_on: 1, dj_act: 4 }).out.ds_temple).toBeCloseTo(1, 3)
  })

  it.each([['AUTO', { dj_on: 1, dj_act: 0 }], ['dj_on 0', { dj_on: 0, dj_act: 4 }], ['the values vanishing', {}]])('goes back to the very same story after %s', (_, release) => {
    const r = rig()
    r.run(20, { dj_on: 1, dj_act: 6, dj_energy: 0.9, dj_hue: 0.1 })
    r.run(20, release)
    const { o, out } = r.frames.at(-1)
    for (const k in o) if (!PHASES.includes(k) && !(release.dj_on && HITS.test(k))) expect(out[k], k).toBeCloseTo(o[k], 5)
  })

  it('lets go when dj_beat stops changing, and not before', () => {
    const r = rig()
    let n = 0
    r.run(30, () => ({ dj_on: 1, dj_act: 4, dj_beat: Math.floor(n++ / 300) }))
    expect(r.frames.at(-1).out.ds_temple).toBeGreaterThan(0.99)
    r.run(12, { dj_on: 1, dj_act: 4, dj_beat: 99 })
    expect(r.frames.at(-1).out.ds_temple).toBeGreaterThan(0.99)
    r.run(10, { dj_on: 1, dj_act: 4, dj_beat: 99 })
    expect(r.frames.at(-1).out.ds_temple).toBeCloseTo(r.frames.at(-1).o.ds_temple, 1)
  })

  it('drops at once, on top of a held act, and hands the act back', () => {
    const r = rig()
    r.run(5, { dj_on: 1, dj_act: 4, dj_drop: 7 })
    expect(r.run(1 / 60, { dj_on: 1, dj_act: 4, dj_drop: 8 }).out.ds_burst).toBeGreaterThan(0.99)
    expect(r.run(0.25, { dj_on: 1, dj_act: 4, dj_drop: 8 }).out.ds_shatter).toBeGreaterThan(0.9)
    expect(r.run(16, { dj_on: 1, dj_act: 4, dj_drop: 8 }).out.ds_temple).toBeGreaterThan(0.97)
  })

  it('never replays drops a phone was not there for', () => {
    const r = rig()
    r.run(3)
    r.run(3, { dj_on: 1, dj_drop: 12 })                  // joins late
    r.run(3, { dj_on: 1, dj_drop: -1 })                  // socket down
    r.run(3, { dj_on: 1, dj_drop: 15 })                  // back, three drops later
    r.run(3, { dj_on: 1, dj_drop: 2 })                   // counter restarted
    r.run(3, { dj_on: 1, dj_drop: NaN })
    r.run(3, { dj_on: 1, dj_drop: 4 })
    for (const { o, out } of r.frames) expect(out.ds_shatter).toBe(o.ds_shatter)
    expect(r.run(0.3, { dj_on: 1, dj_drop: 5 }).out.ds_shatter).toBeGreaterThan(0.9)
  })

  it('takes a drop that is his very first move', () => {
    const r = rig()
    r.run(3, { dj_on: 0, dj_drop: 0 })
    expect(r.run(0.3, { dj_on: 1, dj_drop: 1 }).out.ds_shatter).toBeGreaterThan(0.9)
  })

  it.each([2, 3, 5, 8, 20, 60])('never flashes more than 3 times a second at %i taps a second, over a fast kick', (rate) => {
    const r = rig()
    let t0 = null
    r.run(8, { dj_on: 1, dj_drop: 0 })
    r.run(12, (t) => ({ dj_on: 1, dj_drop: Math.floor(t * rate) }))
    r.run(9, { dj_on: 1, dj_drop: 12 * rate })
    expect(mostPerSecond(flashesIn(r.frames))).toBeLessThanOrEqual(3)
    expect(flashesIn(r.frames).length).toBeGreaterThan(12)
  })

  it('throws the shards once, however fast he taps', () => {
    const thrown = (rate) => {
      delete globalThis.__decadenceStory
      const r = rig()
      r.run(8, { dj_on: 1, dj_drop: 0 })
      const from = r.frames.at(-1)
      const to = r.run(1.5, (t) => ({ dj_on: 1, dj_drop: 1 + Math.floor(t * rate) }))
      return to.out.ds_blow - from.out.ds_blow - (to.o.ds_blow - from.o.ds_blow)
    }
    expect(thrown(20)).toBeGreaterThan(0.2)
    expect(thrown(20)).toBeCloseTo(thrown(0), 2)
  })

  it('only ever moves forward, whatever the faders do', () => {
    const r = rig()
    r.run(120, (t) => ({ dj_on: t % 30 < 25 ? 1 : 0, dj_act: Math.floor(t / 4) % 7, dj_drop: Math.floor(t / 11), dj_speed: Math.floor(t * 3) % 2, dj_energy: Math.floor(t * 2) % 2 }))
    r.frames.forEach(({ out }, i) => { if (i) for (const k of PHASES) {
      const step = out[k] - r.frames[i - 1].out[k]
      expect(step, k).toBeGreaterThan(0)
      expect(step, k).toBeLessThan(0.12)
    } })
  })

  it.each([3, 0])('lets the speed fader slow the sandstorm but never hurry it, with act %i', (dj_act) => {
    const swirled = (dj_speed) => {
      now = 0                                            // the same music each time
      delete globalThis.__decadenceStory
      const r = rig()
      r.run(20, { dj_on: 1, dj_act, dj_speed, knob_5: 0.42 })
      return r.frames.at(-1).out.ds_swirl - r.frames[600].out.ds_swirl
    }
    const middle = swirled(0.5)
    for (const fast of [0.6, 0.8, 1]) expect(swirled(fast)).toBeCloseTo(middle, 2)
    expect(swirled(0)).toBeLessThan(middle * 0.6)
  })

  it('turns the glass forward through every change of act', () => {
    const r = rig()
    r.run(150, (t) => ({ dj_on: 1, dj_act: [2, 6, 2, 0, 3, 6, 0, 5, 2][Math.floor(t / 9) % 9] }))
    const phase = ({ out }) => (out.ds_ang > 0 ? 1 + out.ds_ang / Math.PI : 1 - out.ds_fill)
    r.frames.forEach((x, i) => { if (i) {
      const d = (phase(x) - phase(r.frames[i - 1]) + 3) % 2 - 1
      expect(d).toBeGreaterThan(-0.004)
      expect(d).toBeLessThan(0.05)
    } })
  })

  it('keeps hues on the arc between orange and violet at every fader setting', () => {
    for (const dj_hue of [0, 0.2, 0.8, 1]) for (const [a, b, s] of [[5.2, 4.95, 1.0], [3.45, 3.3, 1.82], [5.15, 4.5, 3.35], [3.7, 3.4, 5.0]]) {
      const dj = makeDj()
      makeStory()
      for (let i = 0; i < 120; i++) dj.steer({ dj_on: 1, dj_hue }, { ...makeStory()({}), ds_dt: 1 })
      const o = dj.paint({ ds_hueA: a, ds_hueB: b, ds_gold: s })
      for (const h of Object.values(o)) { expect(h).toBeGreaterThanOrEqual(1.0); expect(h).toBeLessThanOrEqual(5.2) }
    }
  })

  describe('midnight', () => {
    const at = (h, m, s) => vi.setSystemTime(new Date(2026, 11, 31, h, m, s))
    it('beats his act, and his drop beats midnight', () => {
      at(23, 59, 0)
      const r = rig()
      r.run(10, { dj_on: 1, dj_act: 4, dj_drop: 0 })
      const { o, out } = r.frames.at(-1)
      for (const k of ['ds_glass', 'ds_temple', 'ds_fill', 'ds_ang', 'ds_count']) expect(out[k], k).toBeCloseTo(o[k], 5)
      expect(r.run(0.4, { dj_on: 1, dj_act: 4, dj_drop: 1 }).out.ds_shatter).toBeGreaterThan(0.9)
      r.run(44, { dj_on: 1, dj_act: 4, dj_drop: 1 })
      expect(r.frames.at(-1).out.ds_count).toBeGreaterThan(0)
      r.run(12, { dj_on: 1, dj_act: 4, dj_drop: 1 })
      expect(r.frames.at(-1).out.ds_new).toBe(1)
      expect(r.frames.at(-1).out.ds_shatter).toBeCloseTo(1, 3)
      expect(r.run(100, { dj_on: 1, dj_act: 4, dj_drop: 1 }).out.ds_temple).toBeGreaterThan(0.99)
    })
    it('shows the real sand left through the last hour while he holds an act', () => {
      at(23, 20, 0)
      const r = rig()
      const { o, out } = r.run(20, { dj_on: 1, dj_act: 4 })
      expect(out.ds_temple).toBeGreaterThan(0.99)
      expect(out.ds_glass).toBeGreaterThanOrEqual(0.59)
      expect(out.ds_fill).toBeCloseTo(o.ds_fill, 2)
    })
  })
})
