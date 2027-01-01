import { afterEach, describe, expect, it } from 'vitest'
import { LAP, SPEED, makeDrive } from './decadence-drive.js'

const PHASES = Object.keys(SPEED)
const music = (over = {}) => ({ ds_dt: 1, dr_react: 1, dr_sec: 1, dr_e: 0.8, mids: 0.3, ds_kick: 0, ds_snare: 0, dr_slam: 0, ds_new: 0, ds_burst: 0, ds_yearW: 0, ...over })
// `secs` of 60 fps, kicks `per` seconds apart that fade as decadence-hourglass's do
const play = (drive, secs, { per = 0, ...over } = {}) => Array.from({ length: Math.round(secs * 60) }, (_, i) => {
  const age = per ? (i / 60) % per : 9
  return drive(music({ ds_kick: Math.pow(1 - Math.min(1, age / 0.38), 3), ...over }))
})
const speeds = (rows, k) => rows.slice(1).map((r, i) => (((r[k] - rows[i][k]) % LAP) + LAP) % LAP * 60)
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length

afterEach(() => { delete globalThis.__decadenceStory })

describe('decadence-drive', () => {
  it('never turns a phase back or passes its cap, through kicks, a drop, silence and midnight', () => {
    const drive = makeDrive()
    const rows = [...play(drive, 6, { per: 0.25 }), ...play(drive, 2, { per: 0.25, dr_slam: 1 }), ...play(drive, 3, { dr_sec: 0, dr_e: 0 }), ...play(drive, 4, { per: 0.43, ds_new: 1 })]
    for (const k of PHASES) {
      expect(Math.min(...speeds(rows, k)), k).toBeGreaterThan(0)
      expect(Math.max(...speeds(rows, k)), k).toBeLessThanOrEqual(SPEED[k].cap + 1e-6)
    }
  })

  it('answers each kick with speed that is mostly gone a second later', () => {
    const drive = makeDrive()
    play(drive, 4)
    const hit = speeds(play(drive, 1.5, { per: 9 }), 'drv_go')
    expect(hit[3]).toBeGreaterThan(1.8 * hit.at(-1))
    expect(hit[62] - hit.at(-1)).toBeLessThan(0.2 * (hit[3] - hit.at(-1)))
  })

  it('keeps the speed-up clear between kicks at 140', () => {
    const drive = makeDrive()
    play(drive, 6, { per: 60 / 140 })
    for (const k of PHASES) {
      const v = speeds(play(drive, 6, { per: 60 / 140 }), k)
      expect(Math.max(...v) / Math.min(...v), k).toBeGreaterThan(2.5)
    }
  })

  it('lets small hits between the kicks push less than the kicks', () => {
    const top = (kick) => {
      const drive = makeDrive()
      play(drive, 3)
      return Math.max(...speeds([drive(music()), drive(music({ ds_kick: kick })), drive(music({ ds_kick: 0 }))], 'drv_go'))
    }
    expect(top(1)).toBeGreaterThan(2 * top(0.74))
  })

  it('makes a drop faster than any kick, and a quiet kick slower than a loud one', () => {
    const peak = (over) => { const drive = makeDrive(); play(drive, 6, { per: 0.43, ...over }); return (more) => Math.max(...speeds(play(drive, 1.2, { per: 0.43, ...over, ...more }), 'drv_go')) }
    const groove = peak({})({}), quiet = peak({ dr_sec: 0, dr_e: 0.1 })({}), drop = peak({})({ dr_slam: 1 })
    expect(drop).toBeGreaterThan(1.5 * groove)
    expect(quiet).toBeLessThan(0.6 * groove)
  })

  it('holds the levels that set brightness nearly still while the beat swings them', () => {
    const drive = makeDrive()
    const rows = Array.from({ length: 900 }, (_, i) => drive(music({ dr_b0: Math.exp(-((i / 60) % 0.43) * 6) }))).slice(600).map((r) => r.dr_b0)
    expect(Math.max(...rows) - Math.min(...rows)).toBeLessThan(0.25)
  })

  it('winds up through a build and rushes at the drop', () => {
    const drive = makeDrive()
    const calm = mean(speeds(play(drive, 20, { dr_sec: 0, dr_e: 0.2, mids: 0.1 }), 'drv_go').slice(-60))
    const build = speeds(play(drive, 8, { dr_sec: 0, dr_e: 0.2, mids: 0.5 }), 'drv_go')
    const rush = speeds(play(drive, 1.4, { dr_slam: 1, dr_sec: 1 }), 'drv_go')
    expect(mean(build.slice(-60))).toBeGreaterThan(2 * calm)
    expect(mean(build.slice(-60))).toBeGreaterThan(mean(build.slice(60, 120)))
    expect(mean(rush.slice(-30))).toBeGreaterThan(mean(build.slice(-60)))
  })

  it('carries the full story on to the next act at a drop, and never to Shatter and back', () => {
    globalThis.__decadenceStory = { pos: 2.1, pwT: 1, forceW: 0 }
    const drive = makeDrive()
    play(drive, 1)
    play(drive, 2, { ds_burst: 1 })
    expect(globalThis.__decadenceStory).toMatchObject({ pos: 3, pwT: 0 })
  })

  it('keeps the year up until the gold has gone', () => {
    const drive = makeDrive()
    play(drive, 1, { ds_new: 1, ds_yearW: 1 })
    expect(play(drive, 1, { ds_new: 0.6, ds_yearW: 0 }).at(-1).ds_yearW).toBe(1)
    expect(play(drive, 1, { ds_new: 0, ds_yearW: 0 }).at(-1).ds_yearW).toBe(0)
  })

  it('stands at rest speed with the knob at nothing', () => {
    const drive = makeDrive()
    const v = speeds(play(drive, 3, { per: 0.43, dr_react: 0, dr_slam: 1 }), 'drv_go')
    expect(Math.max(...v)).toBeCloseTo(SPEED.drv_go.rest, 4)
  })
})
