// Make the New Year Coat stickers: shaders/coat-midnight/nfc-variants.json and a picture of each one.
//
//   npm run dev, then:  node scripts/nfc/coat-midnight-variants.mjs <count> <outDir> [port=6969]
//   after a change to the shader, redraw the pictures only:  ... coat-midnight-variants.mjs pictures <outDir> [port]
//
// APPEND ONLY. Entries already in the file are kept as they are, because stickers may carry them. A run
// adds new ones until there are <count>, or until nothing distinct enough is left to add. Entry 0 is the
// flagship, the whole story with no dials.
//
// Each candidate is a palette plus one choice from each list in TRAITS. It must differ from every accepted
// one in several things you see at arm's length, then it is rendered in five acts and measured: rejected
// if near-black, white, grey, pink, mostly red, or too close to an accepted picture.
// Writes public/nfc/nye/<n>.jpg for the writer, and <outDir>/sheet-<act>.jpg and measured.json to look at.
// The pictures show the resting look at 22:55 on New Year's Eve, with no sound.
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const { chromium } = createRequire(resolve(import.meta.dirname, '../../package.json'))('playwright')
const [count = '24', outDir = 'out', port = '6969'] = process.argv.slice(2)
const ROOT = resolve(import.meta.dirname, '../..')
const FILE = `${ROOT}/shaders/coat-midnight/nfc-variants.json`
const PICS = `${ROOT}/public/nfc/nye`
const LINK = 'https://visuals.beadfamous.com/?shader=coat-midnight/1&wavelet=true&controller=wavelet-ease&controller=coat-midnight&fullscreen=true'
for (const dir of [outDir, PICS]) mkdirSync(dir, { recursive: true })

// coat, lining and halo and sky, sand: Oklch hues in radians, orange through teal to violet. Past 5.2 lies
// magenta, a yellow coat (1.7 to 2.4) turns olive in the folds, and a gold sky (1.3 to 2) turns olive too.
const PALETTES = {
  Velvet: [0, 0, 0], Champagne: [1.5, 4.8, 1.5], Emerald: [2.7, 3.4, 1.55], Ember: [0.85, 4.4, 1.4],
  Glacier: [4.0, 5.1, 3.4], Copper: [1.05, 3.5, 1.6], Amethyst: [5.15, 1.15, 1.75], Peacock: [3.4, 5.1, 1.3],
  Sapphire: [4.5, 3.1, 1.5], Lagoon: [3.75, 1.1, 1.3], Indigo: [4.75, 4.3, 3.6], Jade: [3.0, 4.4, 1.2],
}
const TRAITS = {
  hair: ['Curls', 'Top Hat', 'Mane', 'Spikes', 'Hood', 'Crown'],
  fur: ['Shag', 'Curl', 'Leopard', 'Chevron', 'Sequin', 'Patchwork'],
  trim: ['', 'Buttons', 'Chain', 'Bow Tie', 'Epaulettes'],
  sky: ['', 'Skyline', 'Moon', 'Aurora', 'Fireworks', 'Galaxy'],
  halo: ['', 'Sunburst', 'Runes', 'Orbit', 'Crescent'],
  lining: ['', 'Nebula', 'Silk', 'Molten', 'Champagne'],
}
// Turned down by eye: the first two go olive, the rest look like a sticker that is already in the set
const AVOID = new Set(['Amethyst Mane', 'Champagne Hood', 'Ember Crown', 'Sapphire Spikes', 'Velvet Crown', 'Peacock Crown'])
const SEEN = ['hair', 'fur', 'trim', 'sky', 'halo']     // what shows with the coat closed
// The first picture a tap shows: mostly the lit coat, sometimes a later act
const STARTS = [0.85, 1.05, 0.6, 0.85, 2.05, 0.85, 3.05, 1.05, 5.0, 0.85]

// Seeded, so a run from the same file makes the same stickers
let rng = 0
const random = () => { rng = (rng + 0x6D2B79F5) | 0; let t = Math.imul(rng ^ (rng >>> 15), 1 | rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = (list) => list[Math.floor(random() * list.length)]

const variants = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [{ n: 0, name: 'nye', title: 'New Year Coat', shader: 'coat-midnight/1', short: 'https://2cb.pw/nye', full: LINK }]
const numbered = () => variants.filter((v) => v.n > 0)
const differ = (a, b, keys) => keys.filter((k) => a[k] !== b[k]).length
const titleOf = (t) => `${t.palette} ${TRAITS.hair[t.hair]}`        // one coat per colour and head, so the name finds it
const farEnough = (t) => !AVOID.has(titleOf(t)) && numbered().every(({ traits: o }) => differ(t, o, SEEN) >= (t.palette === o.palette ? 4 : 3) && titleOf(t) !== titleOf(o))
const paramsOf = (t, n) => {
  const [a, b, s] = PALETTES[t.palette]
  const p = { a, b, s, start: STARTS[n % STARTS.length], seed: Math.round(((n * 0.618034) % 1) * 980 + 10) / 1000 }
  for (const k of Object.keys(TRAITS)) p[k] = t[k]
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== 0).map(([k, v]) => [`cm_${k}`, v]))
}

// ── rendering: one page, the story held still at each act ──
const POSES = count === 'pictures' ? { glow: 1 } : { glow: 1, storm: 2, temple: 3, shatter: 4, eternity: 5 }
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 360, height: 780 } })
const waits = []
page.on('pageerror', (e) => console.log('page error', e.message))

// Runs in the page. Oklab of the canvas: shares of bad pixels, and a small picture to compare.
const shoot = async ([pos, ms]) => {
  const S = globalThis.__coatStory
  const until = performance.now() + ms
  while (performance.now() < until) {
    Object.assign(S, { pos, time: 12, fill: 0.6, flip: 0, pretendAt: Date.now() + 3900e3 })
    Object.assign(S.ph, { wind: 6, fall: 5, swirl: 4, spin: 3, blow: 5, loop: 4 })
    await new Promise(requestAnimationFrame)
  }
  await new Promise(requestAnimationFrame)
  const canvas = document.querySelector('canvas'), g = canvas.getContext('webgl2')
  const { width: w, height: h } = canvas, px = new Uint8Array(w * h * 4)
  g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px)
  const lin = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  const TW = 18, TH = 39, thumb = new Float32Array(TW * TH * 3), m = { L: 0, black: 0, white: 0, grey: 0, pink: 0, red: 0 }
  const n = w * h
  for (let i = 0; i < n; i++) {
    const r = lin[px[4 * i]], G = lin[px[4 * i + 1]], b = lin[px[4 * i + 2]]
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * G + 0.0514459929 * b), k = Math.cbrt(0.2119034982 * r + 0.6806995451 * G + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * G + 0.6299787005 * b)
    const L = 0.2104542553 * l + 0.793617785 * k - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * k + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * k - 0.808675766 * s
    const C = Math.hypot(A, B), H = (Math.atan2(B, A) + 2 * Math.PI) % (2 * Math.PI)
    m.L += L
    if (L < 0.12) m.black++
    if (L > 0.96) m.white++
    if (L > 0.25 && C < 0.03) m.grey++
    if (C > 0.09 && (H > 5.5 || H < 0.3)) m.pink++
    if (C > 0.12 && H >= 0.3 && H < 0.8) m.red++
    const at = 3 * (Math.floor((i % w) / w * TW) + TW * Math.floor(Math.floor(i / w) / h * TH))
    thumb[at] += L; thumb[at + 1] += A; thumb[at + 2] += B
  }
  for (const k in m) m[k] = +(m[k] / n).toFixed(4)
  const small = Object.assign(document.createElement('canvas'), { width: 180, height: 390 }), c = small.getContext('2d')
  c.imageSmoothingQuality = 'high'
  c.drawImage(canvas, 0, 0, 180, 390)
  return { m, thumb: Array.from(thumb, (v) => +(v / (n / TW / TH)).toFixed(3)), jpg: small.toDataURL('image/jpeg', 0.72) }
}
const linkOf = (params = {}) => LINK + Object.entries(params).map(([k, x]) => `&${k}=${x}`).join('')

// Each coat is opened by its own link, as a phone does: the shader is compiled for the choices in the link.
// onGlow sees the lit coat first; if it finds something wrong, the other acts are not worth drawing.
const render = async (params, onGlow = () => []) => {
  const opened = Date.now()
  await page.goto(`http://localhost:${port}/${new URL(linkOf(params)).search}&noaudio=true`)
  await page.waitForFunction(() => globalThis.__coatStory, null, { timeout: 45000 })
  while ((await page.evaluate(shoot, [POSES.glow, 100])).m.black > 0.99) {
    if (Date.now() - opened > 90000) throw new Error(`still black after 90 s: ${linkOf(params)}`)
  }
  waits.push((Date.now() - opened) / 1000)
  const shots = {}
  for (const [act, pos] of Object.entries(POSES)) {
    shots[act] = await page.evaluate(shoot, [pos, act === 'glow' ? 700 : 260])
    if (act === 'glow' && onGlow(shots).length) break
  }
  return shots
}

const LIMITS = { white: 0.01, grey: 0.4, pink: 0.015, red: 0.3, black: 0.72 }
const faults = (shots) => Object.entries(shots).flatMap(([act, { m }]) => [
  ...Object.keys(LIMITS).filter((k) => m[k] > LIMITS[k]).map((k) => `${act} ${k} ${m[k]}`),
  ...(m.L < 0.12 ? [`${act} dark ${m.L}`] : []), ...(m.L > 0.75 ? [`${act} bright ${m.L}`] : []),
])
const apart = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i += 3) sum += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]); return sum / (a.length / 3) }
const NEAR = Number(process.env.NEAR ?? 0.05)          // mean Oklab distance of the lit coats; 0.02 is a just visible difference
const SAME = 0.01          // two drawings of one coat differ by less than this
const done = []
const nearest = (shots, params) => {
  const near = done.reduce((best, d) => { const x = apart(shots.glow.thumb, d.shots.glow.thumb); return x < best.x ? { x, n: d.v.n } : best }, { x: 9, n: 0 })
  if (near.x < SAME) throw new Error(`same picture as sticker ${near.n} (${near.x.toFixed(4)}), so the dials do nothing: ${linkOf(params)}`)
  return near
}
for (const v of variants) {
  const shots = await render(v.params)
  nearest(shots, v.params)
  done.push({ v, shots })
}

const used = (k, i) => numbered().filter((v) => v.traits[k] === i).length
let misses = 0
while (variants.length <= Number(count) && misses < 40) {
  const n = variants.length
  rng = n * 7919 + misses * 104729
  let best = null
  for (let i = 0; i < 3000; i++) {
    const t = { palette: pick(Object.keys(PALETTES)) }
    for (const k of Object.keys(TRAITS)) t[k] = Math.floor(random() * TRAITS[k].length)
    if (!farEnough(t)) continue
    // spread every choice evenly, and keep the latest stickers unlike each other
    let cost = 3 * used('palette', t.palette)
    for (const k of Object.keys(TRAITS)) cost += used(k, t[k]) * TRAITS[k].length / 6
    for (const v of numbered().slice(-8)) cost += (v.traits.palette === t.palette ? 6 : 0) + (6 - differ(t, v.traits, SEEN)) * 0.4
    if (!best || cost < best.cost) best = { t, cost }
  }
  if (!best) { console.log('nothing distinct left to try'); break }
  const { t } = best, params = paramsOf(t, n)
  const wrong = (shots) => { const near = nearest(shots, params); return [...faults(shots), ...(near.x < NEAR ? [`too like ${near.n}: ${near.x.toFixed(3)}`] : [])] }
  const shots = await render(params, wrong), why = wrong(shots), near = nearest(shots, params)
  if (why.length) { misses++; console.log('reject', JSON.stringify(t), why.join('; ')); continue }
  misses = 0
  const title = titleOf(t)
  const v = { n, name: `nye-${n}`, title, shader: 'coat-midnight/1', traits: t, params, short: `https://2cb.pw/nye/${n}`, full: linkOf(params) }
  variants.push(v)
  done.push({ v, shots })
  console.log(n, title, 'nearest', near.n, near.x.toFixed(3))
}
if (count !== 'pictures') writeFileSync(FILE, JSON.stringify(variants, null, 1) + '\n')
for (const { v, shots } of done) writeFileSync(`${PICS}/${v.n}.jpg`, Buffer.from(shots.glow.jpg.split(',')[1], 'base64'))
writeFileSync(`${outDir}/measured.json`, JSON.stringify(done.map(({ v, shots }) => ({ n: v.n, title: v.title, faults: faults(shots), ...Object.fromEntries(Object.entries(shots).map(([k, s]) => [k, s.m])) })), null, 1))

const COLS = Math.min(13, done.length)
for (const act of Object.keys(POSES)) {
  const sheet = await browser.newPage({ viewport: { width: COLS * 148 + 4, height: 300 } })
  await sheet.setContent(`<style>body{margin:2px;background:#fff;font:12px sans-serif;color:#000}div{display:grid;grid-template-columns:repeat(${COLS},144px);gap:4px}img{width:144px;height:312px;display:block}p{margin:0}</style><div>${done.map(({ v, shots }) => `<p><img src="${shots[act].jpg}">${v.n} ${v.title}</p>`).join('')}</div>`)
  await sheet.waitForTimeout(300)
  await sheet.locator('div').screenshot({ path: `${outDir}/sheet-${act}.jpg`, type: 'jpeg', quality: 85 })
  await sheet.close()
}
await browser.close()
console.log(`${numbered().length} stickers in ${FILE}; slowest first picture ${Math.max(...waits).toFixed(1)} s, mean ${(waits.reduce((a, b) => a + b, 0) / waits.length).toFixed(1)} s`)
