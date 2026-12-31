// One DJ page and a crowd of listening pages over the real relay, in rooms of their own.
//
//   node scripts/nfc/dj-key.mjs <test link file> --print-views > <views.json>
//   node scripts/nfc/dj-crowd.mjs <site> <test link file> <views.json> [phones=24]
//
// Prints press-to-page delay, how many followed, what a hostile listener managed, and how phones recover.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { WebSocket } from 'ws'

const [site, linkFile, viewsFile, count = '24'] = process.argv.slice(2)
const views = JSON.parse(readFileSync(viewsFile, 'utf8'))
const key = readFileSync(linkFile, 'utf8').trim().split('#key=')[1]
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
const context = async (options = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', ...options })
  await ctx.addInitScript((v) => { globalThis.__decadenceViews = v }, views)
  return ctx
}

// Real sticker pages: the starters first, then the numbered ones.
const stickers = ['nfc-starters', 'nfc-variants'].flatMap((f) => JSON.parse(readFileSync(new URL(`../../shaders/wip/decadence-show/${f}.json`, import.meta.url), 'utf8')))
const WATCH = () => {
  window.__log = []
  window.__sent = 0
  const send = WebSocket.prototype.send
  WebSocket.prototype.send = function (...a) { window.__sent++; return send.apply(this, a) }
  let before = ''
  setInterval(() => {
    const m = window.cranes?.messageParams, v = m && 'dj_on' in m ? m : null
    window.__now = v?.dj_on ? { ...v } : null
    const mark = v ? `${v.dj_on} ${v.dj_act} ${v.dj_drop}` : 'none'
    if (mark !== before) { before = mark; window.__log.push({ at: Date.now(), mark }) }
  }, 8)
}
const phones = []
for (let i = 0; i < Number(count); i++) {
  const ctx = await context()
  await ctx.addInitScript(WATCH)
  const page = await ctx.newPage()
  const { pathname, search } = new URL(stickers[i].full)
  await page.goto(`${site}${pathname}${search}`)
  phones.push({ ctx, page, name: stickers[i].title })
}
const all = (fn) => Promise.all(phones.map(({ page }) => page.evaluate(fn)))
await wait(8000)
console.log('phones not listening:', (await Promise.all(phones.map(async ({ page, name }) => ((await page.evaluate(() => window.__log.at(-1)?.mark)) === 'none' ? name : null)))).filter(Boolean))
console.log('before any DJ, phones with a value:', (await all(() => window.__now)).filter(Boolean).length)

const djCtx = await context()
const dj = await djCtx.newPage()
const posted = []
dj.on('request', (r) => { if (r.url().includes(key) || (r.postData() ?? '').includes(key)) posted.push(r.url().slice(0, 60)) })
await dj.goto(`${site}/decadence-dj.html#key=${key}`)
await dj.waitForFunction(() => document.body.dataset.link === 'on', null, { timeout: 20000 })
await wait(2500)
console.log('DJ page says:', await dj.textContent('#state'), '|', await dj.textContent('#detail'), '| key in address:', (await dj.evaluate(() => location.href)).includes(key), '| http requests carrying the key:', posted.length)
console.log('connected but not leading, phones with a value:', (await all(() => window.__now)).filter(Boolean).length)

const press = async (selector, mark) => {
  await dj.evaluate((s) => { const el = document.querySelector(s); window.__pressed = Date.now(); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })) }, selector)
  const at = await dj.evaluate(() => window.__pressed)
  await wait(1500)
  const logs = await all(() => window.__log)
  const delays = logs.map((log) => log.find((e) => e.at >= at && new RegExp(mark).test(e.mark))?.at - at).filter(Number.isFinite).sort((a, b) => a - b)
  console.log(`${selector}: ${delays.length} of ${phones.length} followed, delay ms median ${delays[delays.length >> 1]}, slowest ${delays.at(-1)}`)
}
await press('[data-act="4"]', '^1 4 ')
await press('#drop', '^1 4 1$')
await wait(1000)
await press('[data-act="6"]', '^1 6 ')
console.log('DJ page says:', await dj.textContent('#state'), '|', await dj.textContent('#detail'))

const evil = (url, frames, origin = 'https://visuals.beadfamous.com') => new Promise((done) => {
  const ws = new WebSocket(url, { origin })
  const heard = []
  ws.on('open', () => frames.forEach((f) => ws.send(JSON.stringify(f))))
  ws.on('message', (m) => heard.push(JSON.parse(String(m)).type))
  ws.on('error', (e) => done(`refused: ${e.message}`))
  setTimeout(() => { ws.close(); done([...new Set(heard)].join(',') || 'nothing') }, 2500)
})
const forged = { dj: 1, s: Date.now() + 1e9, on: 1, act: 1, drop: 99, ago: 0, energy: 1, hue: 1, speed: 1 }
const attack = [
  { type: 'display-hello', data: { key: crypto.randomUUID(), path: '/', shader: 'x' } },
  { type: 'mirror-frame', data: forged }, { type: 'mirror-state', data: { code: 'x' } },
  { type: 'update-params', data: { knob_5: 0.1, shader: 'evil' } }, { type: 'inspect', data: { id: 1, op: 'eval' } },
]
const marks = async () => JSON.stringify([...new Set((await all(() => window.__log.at(-1).mark)))])
const calm = await marks()
console.log('hostile listener on /view hears:', await evil(`wss://relay.beadfamous.com/view/${views[0]}`, attack))
console.log('hostile page joining /ws/<view id> hears:', await evil(`wss://relay.beadfamous.com/ws/${views[0]}`, attack))
console.log('phones before and after the attack:', calm, await marks())

const one = phones[0]
await one.ctx.setOffline(true)
await wait(10000)
await one.ctx.setOffline(false)
const back = Date.now()
await press('[data-act="2"]', '^1 2 ')
await wait(3000)
const again = (await one.page.evaluate(() => window.__log)).find((e) => e.at >= back && /^1 2 /.test(e.mark))
console.log('phone offline 10 s, following again after ms:', again ? again.at - back : 'never')

await dj.reload()
await dj.waitForFunction(() => document.body.dataset.link === 'on', null, { timeout: 20000 })
console.log('DJ page after a reload:', await dj.textContent('#state'))
await press('[data-act="5"]', '^1 5 ')
await dj.click('#let-go')
await wait(1500)
console.log('after Let go:', await marks())
await press('[data-act="3"]', '^1 3 ')
const gone = Date.now()
await djCtx.close()
await wait(10500)
const quiet = (await all(() => window.__log)).map((log) => log.find((e) => e.at >= gone && e.mark.startsWith('0 '))?.at - gone)
console.log('DJ page vanished: phones let go after ms, first and last:', Math.min(...quiet), Math.max(...quiet))
console.log('messages sent by all phones:', (await all(() => window.__sent)).reduce((a, b) => a + b, 0))
await browser.close()
process.exit(0)
