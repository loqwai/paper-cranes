import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { getPresetUrl } from './presetUrl.js'

const COAT = 'http://localhost:6969/jam.html?shader=redaphid/the-coat/painterly-groove&controller=the-coat&knob_1=0.4'
const presetParams = (line) => new URL(getPresetUrl('/?shader=redaphid/the-coat/painterly-groove', line)).searchParams

describe('preset links from shader comments', () => {
  beforeEach(() => vi.stubGlobal('window', { location: new URL('https://visuals.beadfamous.com/list.html') }))
  afterEach(() => vi.unstubAllGlobals())

  it('drops audio=tab, so the row listens to the mic', () => {
    expect(presetParams(`${COAT}&audio=tab`).has('audio')).toBe(false)
  })

  it('keeps the rest of the preset', () => {
    const params = presetParams(`${COAT}&audio=tab`)
    expect(params.get('knob_1')).toBe('0.4')
    expect(params.getAll('controller')).toEqual(['the-coat'])
  })

  it('keeps other audio settings', () => {
    expect(presetParams(`${COAT}&audio=none`).get('audio')).toBe('none')
  })
})
