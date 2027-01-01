// The sticker writer's New Year Coat set (nfc-writer.html#nye, the default), at phone size, with a fake
// Web NFC. Needs a build (`npm run build`) or E2E_BASE_URL.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { startSmoke, hasTarget, PHONE } from './smoke-env.js'

const FAKE_NFC = () => {
  window.__tags = []
  window.NDEFReader = class {
    async write({ records }) {
      if (window.__failNext) { window.__failNext = false; throw new Error('lost the tag') }
      window.__tags.push(records[0].data)
    }
  }
}

describe.skipIf(!hasTarget())('New Year Coat stickers', () => {
  let env
  beforeAll(async () => { env = await startSmoke() })
  afterAll(() => env?.close())

  const open = async (hash = '', init = FAKE_NFC) => {
    const { page } = await env.newPage({ viewport: PHONE, touch: true, init, name: 'nye-writer' })
    await page.goto(`${env.base}/nfc-writer.html${hash}`)
    await page.waitForFunction(() => document.querySelectorAll('#queue li').length > 0)
    return page
  }
  const write = async (page) => {
    const before = await page.evaluate(() => window.__tags.length)
    await page.tap('#write')
    await page.waitForFunction((n) => window.__tags.length > n, before)
  }
  const named = (page, text) => page.waitForFunction((t) => document.getElementById('next-name').textContent.includes(t), text)

  it('opens on the coats and writes one after another, each with its own link', async () => {
    const page = await open()
    expect(await page.locator('#title').textContent()).toBe('New Year Coat stickers')
    for (let i = 0; i < 3; i++) await write(page)
    expect(await page.evaluate(() => window.__tags)).toEqual(['https://2cb.pw/nye', 'https://2cb.pw/nye/1', 'https://2cb.pw/nye/2'])
    await named(page, '#3')
    expect(await page.locator('#queue li.done').count()).toBe(3)
  })

  it('shows a number, a name and a picture that loads for every sticker', async () => {
    const page = await open()
    const list = await page.evaluate(async () => (await fetch('/shaders/coat-midnight/nfc-variants.json')).json())
    await page.waitForFunction((t) => document.querySelector('#queue li:last-child').textContent.includes(t), list.at(-1).title)
    const rows = await page.locator('#queue li').allTextContents()
    expect(rows).toEqual(list.map((s) => (s.n ? `#${s.n} ` : '') + s.title))
    const broken = await page.evaluate(() => Promise.all([...document.querySelectorAll('#queue img')].map(async (img) => {
      const copy = new Image(); copy.src = img.src
      return copy.decode().then(() => null, () => img.src)
    })))
    expect(broken.filter(Boolean)).toEqual([])
  })

  it('keeps the same sticker up after a failed write', async () => {
    const page = await open()
    await write(page)
    await page.evaluate(() => { window.__failNext = true })
    await page.tap('#write')
    await page.waitForFunction(() => document.getElementById('status').textContent.includes('lost the tag'))
    await named(page, '#1')
    await write(page)
    expect((await page.evaluate(() => window.__tags)).at(-1)).toBe('https://2cb.pw/nye/1')
  })

  it('jumps to a tapped coat, and remembers the written ones after a reload', async () => {
    const page = await open()
    await page.locator('#queue li').nth(5).tap()
    await named(page, '#5')
    await write(page)
    await page.reload()
    await named(page, '#6')
    expect(await page.locator('#queue li.done').count()).toBe(1)
  })

  it('reaches the other sets from the picker and leaves their progress alone', async () => {
    const saved = JSON.stringify({ index: 'clit-new-4', done: ['clit-new-2', 'clit-new-3'] })
    const page = await open('', FAKE_NFC)
    await page.evaluate((s) => localStorage.setItem('clit-set-nfc-writer-state', s), saved)
    await write(page)
    expect(await page.evaluate(() => localStorage.getItem('clit-set-nfc-writer-state'))).toBe(saved)
    await page.selectOption('#set', 'clit-set')
    await named(page, 'clit-new-4')
    expect(await page.locator('#progress').textContent()).toBe('2 / 200')
  })
})
