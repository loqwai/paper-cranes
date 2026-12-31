// Make the Sands of Eternity stickers: shaders/wip/decadence-show/nfc-variants.json, one entry per sticker.
//
//   npm run dev, then:  node scripts/nfc/decadence-variants.mjs <count> <outDir> [port=6969]
//
// APPEND ONLY. Entries already in the file are kept as they are, because stickers may carry them. A run
// adds new ones until there are <count>, or until nothing distinct enough is left to add.
//
// Each candidate is a palette plus one choice from each list in TRAITS. It must differ from every accepted
// one in several of the things you see beside the hourglass, then it is rendered in every act and measured:
// rejected if near-black, white, grey, pink, mostly red, muddy, or if its pictures sit too close to an accepted one's.
// Writes <outDir>/measured.json and <outDir>/sheet-<act>.png. The gate shows the resting look, with no sound.
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const { chromium } = createRequire(resolve(import.meta.dirname, '../../package.json'))('playwright')
const [count = '12', outDir = 'out', port = '6969'] = process.argv.slice(2)
const FILE = resolve(import.meta.dirname, '../../shaders/wip/decadence-show/nfc-variants.json')
// The branch preview, which works before a merge. short-links.mjs --origin moves the short links to production.
const LINK = 'https://decadence-show.paper-cranes-visuals.pages.dev/?shader=wip/decadence-show/2&wavelet=true&controller=wavelet-ease&controller=decadence-tag&fullscreen=true'
mkdirSync(outDir, { recursive: true })

// night, neon, sand: Oklch hues in radians. A gold neon turns the skies olive, so neon stays teal to violet,
// and no sand is green.
const PALETTES = {
  Saffron: [0, 0, 0], Lagoon: [4.05, 3.35, 1.55], Opal: [4.75, 4.0, 1.62], Copper: [3.75, 3.4, 1.05],
  Turquoise: [5.15, 4.5, 3.35], Sapphire: [3.6, 3.4, 4.4], Amethyst: [3.7, 3.4, 5.0],
  Citrine: [4.9, 3.3, 1.82], Ember: [4.4, 3.7, 1.0], Twilight: [5.2, 4.6, 4.0], Verdigris: [3.45, 3.9, 1.12],
  Cobalt: [4.45, 4.5, 1.42], Royal: [5.2, 4.95, 1.55], Reef: [3.55, 3.35, 1.35], Bronze: [5.1, 4.2, 1.15],
}
const TRAITS = {
  sky: ['', 'Crescent', 'Moonrise', 'Saturn', 'Aurora', 'Galaxy', 'Eclipse', 'Starfall'],
  land: ['', 'Pyramids', 'Garden', 'Summit', 'Canyon', 'Tide'],
  glass: ['', 'Prism', 'Orbs', 'Chalice', 'Ziggurat', 'Genie'],
  sand: ['', 'Bazaar', 'Marble', 'Honeycomb', 'Chevron'],
  frame: ['', 'Halo', 'Temple', 'Orbit', 'Pillars'],
  flow: ['', 'Mirror', 'Mandala', 'Vortex', 'Falls', 'Contour'],
  glyph: ['', 'Cipher', 'Runes', 'Phases', 'Waves'],
  rings: ['', 'Disc', 'Atom'],
  rays: ['', '', '', '', ''],
  break: ['', 'Sliver', 'Mosaic', 'Spiral'],
  loop: ['', 'Clover'],
}
const RAYS = [0, -6, -4, 4, 12]
const STARTS = [1.15, 0.85, 1.5, 1.15, 2.1, 0.85, 3.05, 1.3, 5.1, 0.85]
const SEEN = ['sky', 'land', 'glass', 'sand', 'frame']     // what stands beside the hourglass itself

// Seeded, so a run from the same file makes the same stickers
let rng = 0
const random = () => { rng = (rng + 0x6D2B79F5) | 0; let t = Math.imul(rng ^ (rng >>> 15), 1 | rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = (list) => list[Math.floor(random() * list.length)]
const r3 = (x) => Math.round(x * 1000) / 1000

const variants = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : []
const differ = (a, b, keys) => keys.filter((k) => a[k] !== b[k]).length
const farEnough = (t, others) => others.every((o) => differ(t, o, SEEN) >= (t.palette === o.palette ? 4 : 2))

const nameFor = (t, taken) => {
  const words = [...SEEN, 'flow', 'glyph', 'rings', 'break', 'loop'].map((k) => TRAITS[k][t[k]]).filter(Boolean)
  return words.map((w) => `${t.palette} ${w}`).find((n) => !taken.has(n))
}
const paramsOf = (t, n) => {
  const [a, b, s] = PALETTES[t.palette]
  const p = { a, b, s, start: STARTS[n % STARTS.length], seed: r3(((n * 0.618034) % 1) * 0.98 + 0.01), rays: RAYS[t.rays] }
  for (const k of Object.keys(TRAITS)) if (k !== 'rays') p[k] = t[k]
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== 0).map(([k, v]) => [`dv_${k}`, v]))
}

// ── rendering: one page, the story held still at each pose ──
const POSES = { hourglass: 1.15, storm: 2.05, temple: 3.05, shatter: 4.05, eternity: 5.1 }
const DIALS = ['a', 'b', 's', 'start', 'seed', ...Object.keys(TRAITS)].map((k) => `dv_${k}`)
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-frame-rate-limit'] })
const page = await browser.newPage({ viewport: { width: 360, height: 780 } })
await page.goto(`http://localhost:${port}/${new URL(LINK).search}&noaudio=true`)
await page.waitForFunction(() => window.cranes?.frameCount > 100, null, { timeout: 60000 })
await page.waitForTimeout(8000)                         // Windows compiles this shader slowly; phones do not

// Runs in the page. Oklab of the canvas: shares of bad pixels, and a small picture to compare.
const shoot = async ([dials, pos]) => {
  const S = globalThis.__decadenceStory
  Object.assign(window.cranes.manualFeatures, dials)
  const until = performance.now() + 450
  while (performance.now() < until) {
    Object.assign(S, { pos, time: 12 })
    Object.assign(S.ph, { wind: 6, fall: 5, swirl: 4, spin: 3, blow: 5, loop: 4 })
    await new Promise(requestAnimationFrame)
  }
  const canvas = document.querySelector('canvas'), g = canvas.getContext('webgl2')
  const { width: w, height: h } = canvas, px = new Uint8Array(w * h * 4)
  g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px)
  const lin = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  const TW = 18, TH = 39, thumb = new Float32Array(TW * TH * 3), m = { L: 0, black: 0, white: 0, grey: 0, pink: 0, red: 0, mud: 0 }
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
    if (L > 0.22 && L < 0.55 && C > 0.03 && C < 0.09 && H > 0.5 && H < 2) m.mud++
    const at = 3 * (Math.floor((i % w) / w * TW) + TW * Math.floor(Math.floor(i / w) / h * TH))
    thumb[at] += L; thumb[at + 1] += A; thumb[at + 2] += B
  }
  for (const k in m) m[k] = +(m[k] / n).toFixed(4)
  return { m, thumb: Array.from(thumb, (v) => +(v / (n / TW / TH)).toFixed(3)), png: canvas.toDataURL('image/jpeg', 0.85) }
}
const render = async (params) => {
  const dials = { ds_dt: 1, ...Object.fromEntries(DIALS.map((k) => [k, 0])), ...params }
  const shots = {}
  for (const [act, pos] of Object.entries(POSES)) shots[act] = await page.evaluate(shoot, [dials, pos])
  return shots
}

const LIMITS = { white: 0.01, grey: 0.35, pink: 0.012, red: 0.3, mud: 0.3, black: 0.35 }
const faults = (shots) => Object.entries(shots).flatMap(([act, { m }]) => [
  ...Object.keys(LIMITS).filter((k) => m[k] > LIMITS[k]).map((k) => `${act} ${k} ${m[k]}`),
  ...(m.L < 0.2 ? [`${act} dark ${m.L}`] : []), ...(m.L > 0.75 ? [`${act} bright ${m.L}`] : []),
])
const apart = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i += 3) sum += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]); return sum / (a.length / 3) }
const NEAR = Number(process.env.NEAR ?? 0.05)          // mean Oklab distance of the hourglass pictures; 0.02 is a just visible difference

const done = []
for (const v of variants) done.push({ v, shots: await render(v.params) })
const nearest = (shots) => done.reduce((best, d) => { const x = apart(shots.hourglass.thumb, d.shots.hourglass.thumb); return x < best.x ? { x, n: d.v.n } : best }, { x: 9, n: 0 })

const used = (k, i) => variants.filter((v) => v.traits[k] === i).length
let misses = 0
while (variants.length < Number(count) && misses < 60) {
  const n = variants.length + 1
  rng = n * 7919 + misses * 104729
  const taken = new Set(variants.map((v) => v.title))
  const names = Object.keys(PALETTES)
  let best = null
  for (let i = 0; i < 3000; i++) {
    const t = { palette: pick(names) }
    for (const k of Object.keys(TRAITS)) t[k] = Math.floor(random() * TRAITS[k].length)
    if (!farEnough(t, variants.map((v) => v.traits)) || !nameFor(t, taken)) continue
    // spread every choice evenly, and keep the latest stickers unlike each other
    let cost = 3 * used('palette', t.palette)
    for (const k of Object.keys(TRAITS)) cost += used(k, t[k]) * TRAITS[k].length / 8
    for (const v of variants.slice(-8)) cost += (v.traits.palette === t.palette ? 6 : 0) + (6 - differ(t, v.traits, SEEN)) * 0.4
    if (!best || cost < best.cost) best = { t, cost }
  }
  if (!best) { console.log('nothing distinct left to try'); break }
  const { t } = best, params = paramsOf(t, n), shots = await render(params), why = faults(shots), near = nearest(shots)
  if (near.x < NEAR) why.push(`too like ${near.n}: ${near.x.toFixed(3)}`)
  if (why.length) { misses++; console.log('reject', t.palette, why.join('; ')); continue }
  misses = 0
  const title = nameFor(t, taken)
  const v = { n, name: `sands-${n}`, title, shader: 'wip/decadence-show/2', color: 'decadence', traits: t, params, short: `https://2cb.pw/sands/${n}`, full: LINK + Object.entries(params).map(([k, x]) => `&${k}=${x}`).join('') }
  variants.push(v)
  done.push({ v, shots })
  console.log(n, title, 'nearest', near.x.toFixed(3))
}
writeFileSync(FILE, JSON.stringify(variants, null, 1) + '\n')
writeFileSync(`${outDir}/measured.json`, JSON.stringify(done.map(({ v, shots }) => ({ n: v.n, title: v.title, faults: faults(shots), ...Object.fromEntries(Object.entries(shots).map(([k, s]) => [k, s.m])) })), null, 1))

const COLS = Math.min(20, done.length)
for (const act of Object.keys(POSES)) {
  const sheet = await browser.newPage({ viewport: { width: COLS * 96 + 4, height: 300 } })
  await sheet.setContent(`<style>body{margin:2px;background:#fff;font:9px sans-serif;color:#000}div{display:grid;grid-template-columns:repeat(${COLS},92px);gap:4px}img{width:92px;height:200px;display:block}</style><div>${done.map(({ v, shots }) => `<p style="margin:0"><img src="${shots[act].png}">${v.n} ${v.title}</p>`).join('')}</div>`)
  await sheet.waitForTimeout(400)
  await sheet.locator('div').screenshot({ path: `${outDir}/sheet-${act}.png` })
  await sheet.close()
}
await browser.close()
console.log(`${variants.length} stickers in ${FILE}`)
