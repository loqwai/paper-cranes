import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// The DJ layer goes wrong on demand; the story must come out as if it were not there.
let fault = null
vi.mock('./decadence-dj.js', () => ({
  listenLive: () => {},
  makeDj: () => ({
    steer: (f, o) => { if (fault === 'steer throws') throw new Error('boom'); return { ...o, ds_dune: fault === 'steer NaN' ? NaN : 0.123 } },
    paint: (o) => { if (fault === 'paint throws') throw new Error('boom'); return fault === 'paint gives nothing' ? undefined : o },
  }),
}))
beforeEach(() => { fault = null; vi.stubGlobal('location', { search: '' }); delete globalThis.__decadenceStory })
afterEach(() => vi.unstubAllGlobals())

it.each(['steer throws', 'steer NaN', 'paint throws', 'paint gives nothing'])('keeps the story and drops the DJ for good when %s', async (what) => {
  const { make } = await import('./decadence-hourglass.js')
  const run = make()
  await vi.waitFor(() => expect(run({}).ds_dune).toBe(0.123))
  fault = what
  run({})
  for (let i = 0; i < 3; i++) {
    const out = run({})
    expect(Object.values(out).every((v) => typeof v !== 'number' || Number.isFinite(v))).toBe(true)
  }
  fault = null
  expect(run({}).ds_dune).not.toBe(0.123)
})
