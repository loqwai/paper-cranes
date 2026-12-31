import { describe, it, expect } from 'vitest'
import { createFollower, readFrame, VIEWS } from './decadence-live.js'
import { ROOMS } from '../src/dj/rooms.js'

const data = { dj: 1, s: 100, on: 1, act: 3, drop: 0, ago: 0, energy: 1, hue: 0.2, speed: 0.9 }
const text = (over = {}, type = 'mirror-frame') => JSON.stringify({ type, data: { ...data, ...over } })
const run = (follower, from, ms, frames = {}) => {
  let out = null
  for (let t = from; t <= from + ms; t += 10) { if (frames[t]) follower.take(readFrame(text(frames[t])), t); out = follower.step(0.01, t) }
  return out
}

describe('what a phone takes from the relay', () => {
  it('takes nothing but the known numbers', () => {
    const frame = readFrame(text({ shader: 'evil', shaderCode: 'void main(){}', controller: 'https://evil.example/x.js', knob_5: 1, __proto__x: 1 }))
    expect(Object.keys(frame).sort()).toEqual(['act', 'ago', 'drop', 'energy', 'hue', 'on', 's', 'speed'])
    expect(Object.values(frame).every(Number.isFinite)).toBe(true)
  })
  it('clamps every number', () => {
    expect(readFrame(text({ on: 9, act: 99, energy: 1e9, hue: -5, speed: 2 }))).toMatchObject({ on: 1, act: 6, energy: 1, hue: 0, speed: 1 })
  })
  it('refuses text, missing parts, other messages and oversized ones', () => {
    for (const bad of [text({ energy: '1' }), text({ hue: null }), text({ speed: undefined }), text({ dj: 2 }), text({}, 'update-params'), text({}, 'mirror-state'), 'null', '[]', '{', text({ pad: 'x'.repeat(700) }), undefined]) expect(readFrame(bad)).toBe(null)
  })
})

describe('what the story gets', () => {
  it('is nothing at all until someone leads', () => {
    const follower = createFollower()
    expect(run(follower, 0, 500)).toBe(null)
    expect(run(follower, 510, 500, { 600: { on: 0 } })).toBe(null)
  })
  it('follows, then lets go when he stops or goes quiet', () => {
    const follower = createFollower()
    expect(run(follower, 0, 3000, { 0: {} })).toMatchObject({ dj_on: 1, dj_act: 3, dj_energy: expect.closeTo(1, 1) })
    expect(run(follower, 3010, 8000)).toMatchObject({ dj_on: 0, dj_act: 0, dj_energy: expect.closeTo(0.5, 1) })
  })
  it('counts one drop per press, never two within 2 s, never an old one', () => {
    const follower = createFollower()
    expect(run(follower, 0, 100, { 0: { drop: 5, ago: 60000 } }).dj_drop).toBe(0)
    expect(run(follower, 110, 100, { 120: { drop: 6 }, 150: { drop: 6 } }).dj_drop).toBe(1)
    expect(run(follower, 220, 1000, { 300: { drop: 7 }, 500: { drop: 8 }, 700: { drop: 9 } }).dj_drop).toBe(1)
    expect(run(follower, 1230, 1500, { 2300: { drop: 10 } }).dj_drop).toBe(2)
  })
  it('cannot be made to flicker: full swings at 10 a second barely move it', () => {
    const follower = createFollower()
    const seen = [], acts = []
    for (let t = 0; t < 6000; t += 10) {
      if (t % 100 === 0) follower.take(readFrame(text({ energy: (t / 100) % 2, act: 1 + (t / 100) % 6 })), t)
      const out = follower.step(0.01, t)
      if (t > 2000) { seen.push(out.dj_energy); acts.push(out.dj_act) }
    }
    expect(Math.max(...seen) - Math.min(...seen)).toBeLessThan(0.15)
    expect(acts.filter((a, i) => i && a !== acts[i - 1]).length / 4).toBeLessThan(3)
  })
  it('follows the DJ page touched last, and an untouched one cannot end the lead', () => {
    const follower = createFollower()
    expect(run(follower, 0, 2000, { 0: { s: 200, act: 2 }, 100: { s: 100, act: 5 }, 200: { s: 0, on: 0 } })).toMatchObject({ dj_on: 1, dj_act: 2 })
    expect(run(follower, 2010, 1500, { 2100: { s: 300, act: 6 }, 2200: { s: 200, act: 2 } }).dj_act).toBe(6)
    expect(run(follower, 3520, 500, { 3600: { s: 400, on: 0 } }).dj_on).toBe(0)
  })
})

it('has one public id for each room', () => {
  expect(new Set(VIEWS).size).toBe(ROOMS)
  expect(VIEWS.every((v) => /^[0-9a-f]{64}$/.test(v))).toBe(true)
})
