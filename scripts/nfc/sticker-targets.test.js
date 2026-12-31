// Stickers outlive the show, and a phone that tapped one keeps the redirect for a year. So every shader
// and controller that a Decadence sticker names must stay in the repo under that name.
import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
const DIR = `${ROOT}/shaders/wip/decadence-show`
const stickers = readdirSync(DIR).filter(f => /^nfc-.*\.json$/.test(f)).flatMap(f => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')))
const filesFor = ({ full }) => {
  const q = new URL(full).searchParams
  return [`shaders/${q.get('shader')}.frag`, ...q.getAll('controller').map(c => `controllers/${c}.js`)]
}

describe('Decadence stickers', () => {
  it('open files that exist', () => {
    const needed = [...new Set(stickers.flatMap(filesFor))]
    expect(needed.filter(f => !existsSync(`${ROOT}/${f}`))).toEqual([])
  })

  it('each have their own link, short enough for the smallest tag', () => {
    const links = stickers.map(s => s.short)
    expect(new Set(links).size).toBe(links.length)
    expect(links.filter(l => !/^https:\/\/2cb\.pw\/sands\/[a-z0-9]+$/.test(l) || l.length > 40)).toEqual([])
  })

  it('never ask a stranger for the camera or start a recording', () => {
    expect(stickers.filter(s => /roomlight|roomcam|taprec|decadence-rec/.test(s.full))).toEqual([])
  })
})
