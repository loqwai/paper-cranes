// A New Year Coat sticker outlives the night, and a phone that tapped one keeps the redirect for a year.
// So the shader, the controllers and the dials its link names must keep their names.
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
const read = (path) => readFileSync(`${ROOT}/${path}`, 'utf8')
const stickers = JSON.parse(read('shaders/coat-midnight/nfc-variants.json'))
const numbered = stickers.filter((s) => s.n > 0)
const query = (s) => new URL(s.full).searchParams
const shaderOf = (s) => `shaders/${query(s).get('shader')}.frag`

describe('New Year Coat stickers', () => {
  it('open a shader and controllers that exist', () => {
    const needed = [...new Set(stickers.flatMap((s) => [shaderOf(s), ...query(s).getAll('controller').map((c) => `controllers/${c}.js`)]))]
    expect(needed.filter((f) => !existsSync(`${ROOT}/${f}`))).toEqual([])
  })

  it('set only dials that the shader or its controller still reads', () => {
    const code = [...new Set(stickers.flatMap((s) => [shaderOf(s), 'controllers/coat-midnight.js']))].map(read).join('\n')
    const dials = [...new Set(numbered.flatMap((s) => [...query(s).keys()].filter((k) => k.startsWith('cm_'))))]
    expect(dials.length).toBeGreaterThan(0)
    expect(dials.filter((d) => !new RegExp(`\\b${d}\\b`).test(code))).toEqual([])
  })

  it('carry the production address, and the dials the picture was made with', () => {
    for (const s of stickers) {
      expect(new URL(s.full).origin).toBe('https://visuals.beadfamous.com')
      expect(Object.fromEntries([...query(s)].filter(([k]) => k.startsWith('cm_')).map(([k, v]) => [k, Number(v)]))).toEqual(s.params ?? {})
    }
  })

  it('are the ones the writer puts on tags, each with a picture', () => {
    const html = read('nfc-writer.html')
    expect(Number(html.match(/^const COATS = (\d+)/m)[1])).toBe(numbered.length)
    expect(stickers.map((s) => s.n)).toEqual(stickers.map((_, i) => i))
    expect(stickers.map((s) => s.short)).toEqual(stickers.map((s) => 'https://2cb.pw/nye' + (s.n ? `/${s.n}` : '')))
    expect(stickers.filter((s) => !existsSync(`${ROOT}/public/nfc/nye/${s.n}.jpg`)).map((s) => s.n)).toEqual([])
  })

  it('have names that tell them apart', () => {
    expect(new Set(stickers.map((s) => s.title)).size).toBe(stickers.length)
  })
})
