// The sticker writer (nfc-writer.html) at phone size, against a fake Web NFC that behaves like Chrome on
// Android where it matters (services/device/nfc/android NfcImpl.java):
//   - a write goes at once to a sticker still in range, and otherwise waits for the next one
//   - `reading` fires once, when a sticker arrives, never for one that stays
//   - overwrite: false is refused with NotAllowedError when the sticker holds a message
// Needs a build (`npm run build`) or E2E_BASE_URL.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { startSmoke, hasTarget, PHONE } from './smoke-env.js'

const FAKE_NFC = () => {
  const nfc = window.__nfc = { sticker: null, pending: null, scanner: null, failNext: 0, buzzes: [] }
  navigator.vibrate = (pattern) => { nfc.buzzes.push(pattern); return true }
  const fail = (name) => new DOMException('fake', name)
  const flush = () => {
    const { pending, sticker } = nfc
    if (!pending || !sticker) return
    nfc.pending = null
    if (nfc.failNext > 0) { nfc.failNext--; return pending.reject(fail('NetworkError')) }
    if (!pending.overwrite && sticker.url) return pending.reject(fail('NotAllowedError'))
    sticker.url = pending.url
    sticker.writes = (sticker.writes ?? 0) + 1
    pending.resolve()
  }
  window.NDEFReader = class extends EventTarget {
    async scan() { nfc.scanner = this }
    write({ records }, { overwrite = true, signal } = {}) {
      return new Promise((resolve, reject) => {
        nfc.pending = { url: records[0].data, overwrite, resolve, reject }
        signal?.addEventListener('abort', () => { nfc.pending = null; reject(fail('AbortError')) })
        flush()
      })
    }
  }
  window.__hold = (sticker) => {
    nfc.sticker = sticker
    const event = new Event('reading')
    event.message = { records: sticker.url ? [{ recordType: 'url', data: new TextEncoder().encode(sticker.url) }] : [] }
    nfc.scanner?.dispatchEvent(event)
    flush()
  }
  window.__lift = () => { nfc.sticker = null }
}

const START = 'https://2cb.pw/sands/'

describe.skipIf(!hasTarget())('sticker writer', () => {
  let env
  beforeAll(async () => { env = await startSmoke() })
  afterAll(() => env?.close())

  const open = async (hash = '', init = FAKE_NFC) => {
    const { page } = await env.newPage({ viewport: PHONE, touch: true, init, name: 'nfc-writer' })
    await page.goto(`${env.base}/nfc-writer${hash}`)
    await page.waitForFunction(() => document.body.dataset.phase === 'idle')
    return page
  }
  const phase = page => page.evaluate(() => document.body.dataset.phase)
  const until = (page, want) => page.waitForFunction(p => document.body.dataset.phase === p, want)
  const hold = (page, url = null) => page.evaluate(async (url) => {
    const sticker = { url }
    window.__hold(sticker)
    await new Promise(r => setTimeout(r, 50))
    return sticker
  }, url)
  const name = page => page.locator('#next-name').textContent()

  it('writes sticker after sticker from one press, each with its own link', async () => {
    const page = await open()
    await page.tap('#write')
    await until(page, 'ready')
    const written = [await hold(page), await hold(page), await hold(page)].map(s => s.url)
    expect(written).toEqual([`${START}story`, `${START}dusk`, `${START}hourglass`])
    expect(await phase(page)).toBe('wrote')
    expect(await page.locator('#progress').textContent()).toBe('3 written')
  })

  it('never puts the next link on a sticker that stays on the phone or bounces', async () => {
    const page = await open()
    await page.tap('#write')
    await until(page, 'ready')
    const result = await page.evaluate(async () => {
      const wait = () => new Promise(r => setTimeout(r, 60))
      const sticker = { url: null }
      window.__hold(sticker); await wait()
      await new Promise(r => setTimeout(r, 400))
      window.__lift(); window.__hold(sticker); await wait()
      return sticker
    })
    expect(result).toEqual({ url: `${START}story`, writes: 1 })
    expect(await name(page)).toBe('Dusk')
  })

  it('says a write failed, keeps the place, and the same sticker works next time', async () => {
    const page = await open()
    await page.tap('#write')
    await until(page, 'ready')
    await page.evaluate(() => { window.__nfc.failNext = 1 })
    expect((await hold(page)).url).toBe(null)
    expect(await phase(page)).toBe('failed')
    expect(await page.evaluate(() => window.__nfc.buzzes.at(-1))).toEqual([700])
    expect((await hold(page)).url).toBe(`${START}story`)
    expect(await phase(page)).toBe('wrote')
  })

  it('leaves a sticker that holds something alone until the button is pressed', async () => {
    const page = await open()
    await page.tap('#write')
    await until(page, 'ready')
    expect((await hold(page, 'https://2cb.pw/mon-ume')).url).toBe('https://2cb.pw/mon-ume')
    expect(await phase(page)).toBe('taken')
    await page.tap('#write')
    await until(page, 'wrote')
    expect(await page.evaluate(() => window.__nfc.sticker.url)).toBe(`${START}story`)
  })

  it('keeps the place across a reload, and can redo the last one', async () => {
    const page = await open()
    await page.tap('#write')
    await until(page, 'ready')
    await hold(page)
    await hold(page)
    await page.reload()
    await until(page, 'idle')
    expect(await name(page)).toBe('Hourglass')
    expect(await page.locator('#progress').textContent()).toBe('2 written')
    await page.tap('#write')
    await until(page, 'ready')
    await page.tap('#redo')
    expect((await hold(page)).url).toBe(`${START}dusk`)
    expect(await name(page)).toBe('Hourglass')
  })

  it('still offers the older sets, and reads progress they saved by position', async () => {
    const page = await open('#clit-set')
    await page.evaluate(() => localStorage.setItem('clit-set-nfc-writer-state', JSON.stringify({ index: 3, done: [0, 1, 2] })))
    await page.reload()
    await until(page, 'idle')
    expect(await page.locator('#progress').textContent()).toBe('3 written')
    await page.tap('#write')
    await until(page, 'ready')
    expect((await hold(page)).url).toBe('https://2cb.pw/clit-new/5')
    expect(await page.locator('#set option').allTextContents()).toHaveLength(6)
  })

  it('fits the phone: the signal and the controls are on screen without scrolling', async () => {
    const page = await open()
    const bottom = await page.evaluate(() => document.querySelector('.controls').getBoundingClientRect().bottom)
    expect(bottom).toBeLessThanOrEqual(PHONE.height)
  })
})
