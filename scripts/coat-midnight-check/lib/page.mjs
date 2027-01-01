// Opens the visual in a headless Chromium, in real time or on a virtual clock.
// On the virtual clock a frame is always 1/60 s and every random number is seeded, so two runs differ
// only in the sound features given to them.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { PAGE } from './count.mjs'

export const BASE = process.env.BASE ?? 'http://localhost:6975'
export const LINK = `${BASE}/?shader=coat-midnight/1&wavelet=true&controller=wavelet-ease&controller=coat-midnight&fullscreen=true`
export const SIZES = { portrait: { width: 390, height: 844 }, landscape: { width: 1280, height: 720 } }

export const launch = () => chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })

export const withParams = (url, q = {}) => {
  const u = new URL(url)
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v)
  return u.href
}

// An edit to the code while a run is on must not reload the page under it.
// SHA=<commit> serves the shader and its controller as they were in that commit, whatever is on disk now.
const PINNED = ['shaders/coat-midnight/1.frag', 'controllers/coat-midnight.js']
export const quiet = async (page) => {
  await page.routeWebSocket(/./, () => {})
  // NEXT=<file> serves that file as coat-midnight/next, so an edit cannot change what is measured
  if (process.env.NEXT) await page.route((u) => u.pathname === '/shaders/coat-midnight/next.frag', (r) => r.fulfill({ contentType: 'text/plain', body: readFileSync(process.env.NEXT, 'utf8') }))
  if (process.env.SHA) for (const file of PINNED) {
    const body = execFileSync('git', ['show', `${process.env.SHA}:${file}`], { encoding: 'utf8' })
    await page.route((u) => u.pathname === '/' + file, (r) => r.fulfill({ contentType: file.endsWith('.js') ? 'text/javascript' : 'text/plain', body }))
  }
}

// Runs in the page before anything else. Timers stay real, so loading and shader compiles still finish.
const VIRTUAL = ({ base, seeds }) => {
  let now = 0, queue = [], id = 0, state = 1
  localStorage.setItem('paperCranes.seeds', JSON.stringify(seeds))
  performance.now = () => now
  const RealDate = Date
  window.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(base + now) }
    static now() { return base + now }
  }
  window.requestAnimationFrame = (f) => { queue.push([++id, f]); return id }
  window.cancelAnimationFrame = (i) => { queue = queue.filter(([j]) => j !== i) }
  Math.random = () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  window.__reseed = (s) => { state = s }
  window.__tick = (ms) => { now += ms; const q = queue; queue = []; for (const [, f] of q) f(now) }
  window.__now = () => now
}

// What the sound analysis would have published. __feed(t) returns { audio, wavelet } for t seconds into the run.
const FEED = () => {
  const source = { getFeatures: () => window.__frameFeatures?.audio ?? {} }
  window.__step = async (frames, grabEvery = 0, size = null) => {
    const out = []
    for (let i = 0; i < frames; i++) {
      window.__frameFeatures = window.__feed(window.__clock)
      window.cranes.audio = source
      window.cranes.waveletFeatures = window.__frameFeatures.wavelet
      window.__tick(1000 / 60)
      window.__clock += 1 / 60
      if (grabEvery && i % grabEvery === 0) out.push(window.__grab(size))
      if (i % 12 === 11) await new Promise((r) => setTimeout(r, 0))
    }
    return out
  }
  window.__grab = ([w, h]) => {
    const c = window.__gc ??= document.createElement('canvas')
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
    const g = c.getContext('2d', { willReadFrequently: true })
    g.imageSmoothingQuality = 'high'
    g.drawImage(document.getElementById('visualizer'), 0, 0, w, h)
    const d = g.getImageData(0, 0, w, h).data
    let s = ''
    for (let i = 0; i < d.length; i += 4) s += String.fromCharCode(d[i], d[i + 1], d[i + 2])
    return btoa(s)
  }
}

// feed: a function source string, called with (t) in the page; args are bound as `A`.
export const openVirtual = async (browser, url, { size = 'portrait', date = new Date(2026, 6, 10, 21, 0, 0), feed, args, seeds = [0.31, 0.62, 0.17, 0.84] }) => {
  const context = await browser.newContext({ viewport: SIZES[size], serviceWorkers: 'block' })
  const page = await context.newPage(), errors = []
  await quiet(page)
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  await page.addInitScript(PAGE)
  await page.addInitScript(VIRTUAL, { base: +date, seeds })
  await page.addInitScript(FEED)
  await page.goto(withParams(url, { noaudio: 'true' }), { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.evaluate(([src, args]) => { const A = args; window.__clock = 0; window.__feed = (0, eval)(`(A) => (${src})`)(A) }, [feed.toString(), args])
  // `error` turns from undefined to null when the shader has compiled and linked.
  const t0 = Date.now()
  const state = await page.evaluate(async () => {
    const give = Date.now(); let n = 0
    while (n++ < 2400) { window.__tick(0.001); if (window.cranes && window.cranes.error !== undefined) break; await new Promise((r) => setTimeout(r, 25)) }
    return window.cranes?.error === null ? 'ok' : JSON.stringify(window.cranes?.error ?? 'never compiled')
  })
  if (state !== 'ok') { await context.close(); throw new Error(`shader: ${state} ${errors.join(' | ')}`) }
  await page.evaluate(() => { window.__reseed(7); window.__clock = 0 })
  return { page, errors, compileMs: Date.now() - t0, close: () => context.close(),
    step: (frames, every = 0, grab = null) => page.evaluate(([f, e, g]) => window.__step(f, e, g), [frames, every, grab]),
    shot: async (path) => { const b = await page.evaluate(() => document.getElementById('visualizer').toDataURL('image/png')); (await import('node:fs')).writeFileSync(path, Buffer.from(b.split(',')[1], 'base64')) } }
}
