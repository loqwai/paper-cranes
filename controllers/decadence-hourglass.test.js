import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeStory } from './decadence-hourglass.js'

const yearAt = (date, midnight) => {
  vi.setSystemTime(date)
  return makeStory()(midnight === undefined ? {} : { midnight }).ds_year
}

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); delete globalThis.__decadenceStory })
afterEach(() => { vi.useRealTimers(); delete globalThis.__decadenceStory })

describe('the year in the numerals', () => {
  it.each([
    ['Dec 31, before midnight', new Date(2026, 11, 31, 23, 59, 50), 2027],
    ['Jan 1, just after midnight', new Date(2027, 0, 1, 0, 0, 10), 2027],
    ['Jan 1, in the evening', new Date(2027, 0, 1, 20), 2027],
    ['mid-year', new Date(2027, 5, 15), 2028],
  ])('by the real clock on %s', (_, date, year) => expect(yearAt(date)).toBe(year))

  it.each([
    ['Dec 31', new Date(2026, 11, 31, 20), 2027],
    ['Jan 1', new Date(2027, 0, 1, 2), 2027],
    ['June 30', new Date(2027, 5, 30, 23), 2027],
    ['July 1', new Date(2027, 6, 1, 1), 2028],
  ])('is the nearest New Year when midnight is pretended on %s', (_, date, year) => expect(yearAt(date, 20)).toBe(year))

  it('does not change when the pretended midnight passes', () => {
    vi.setSystemTime(new Date(2027, 0, 1, 2))
    const story = makeStory()
    expect(story({ midnight: 5 }).ds_year).toBe(2027)
    vi.setSystemTime(new Date(2027, 0, 1, 2, 0, 15))
    const after = story({ midnight: 5 })
    expect(after.ds_yearW).toBeGreaterThan(0.9)
    expect(after.ds_year).toBe(2027)
  })
})
