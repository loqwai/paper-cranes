// Does the coat look the same on the engine from before @fixed? A phone can hold the old site code in its cache.
// node scripts/coat-midnight-check/old-engine.mjs <trace.json> <out-folder>
import { readFileSync } from 'node:fs'
import { launch, openVirtual, withParams, LINK } from './lib/page.mjs'
const [traceFile, out] = process.argv.slice(2), T = JSON.parse(readFileSync(traceFile, 'utf8'))
const FEED = (t) => { const r = A.rows[Math.round(t * 60) % A.rows.length], F = { audio: {}, wavelet: {} }; A.keys[0].forEach((k, i) => { F.audio[k] = r[0][i] }); A.keys[1].forEach((k, i) => { F.wavelet[k] = r[1][i] }); return F }
const stickers = JSON.parse(readFileSync('shaders/coat-midnight/nfc-variants.json', 'utf8'))
const links = [['flagship', LINK], ...[2, 10].map((n) => [`sticker${n}`, withParams(LINK, stickers.find((s) => s.n === n).params)])]
for (const [name, url] of links) {
  const runs = []
  for (const engine of ['new', 'old']) {
    const browser = await launch(), make = browser.newContext.bind(browser); let swapped = 0
    browser.newContext = async (o) => { const c = await make(o); if (engine === 'old') await c.route((u) => u.pathname.endsWith('/shader-wrapper.js'), async (r) => { const res = await r.fetch(), body = await res.text(), plain = body.replace('${compileInFixed(shader)}', '${shader}'); if (plain !== body) swapped++; await r.fulfill({ response: res, body: plain }) }); return c }
    const v = await openVirtual(browser, url, { feed: FEED, args: { keys: T.keys, rows: T.rows.slice(0, 600) } })
    const frames = await v.step(480, 60, [195, 422]); await v.shot(`${out}/engine-${engine}-${name}.png`)
    runs.push({ frames, ms: v.compileMs, errors: v.errors, swapped }); await browser.close()
  }
  const [a, b] = runs; let worst = 0, off = 0, n = 0
  a.frames.forEach((s, i) => { const x = Buffer.from(s, 'base64'), y = Buffer.from(b.frames[i], 'base64'); for (let j = 0; j < x.length; j++) { const d = Math.abs(x[j] - y[j]); worst = Math.max(worst, d); if (d > 8) off++; n++ } })
  console.log(`${name.padEnd(10)} old engine served ${b.swapped ? 'yes' : 'NO'}; values off by more than 8 of 255: ${(100 * off / n).toFixed(3)}%, worst ${worst}; ready new ${(a.ms / 1000).toFixed(1)} s, old ${(b.ms / 1000).toFixed(1)} s; errors ${[...a.errors, ...b.errors].length}`)
}
