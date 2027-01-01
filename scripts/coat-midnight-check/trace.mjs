// Plays a sound into the page in real time and saves what the analysis published, 60 rows a second.
// node scripts/coat-midnight-check/trace.mjs <sound.wav> <out.json> [seconds=50] [start=0] [gain=1]
import { readFileSync, writeFileSync } from 'node:fs'
import { launch, BASE, quiet } from './lib/page.mjs'
import { AUDIO } from './lib/audio.mjs'
const [sound, out, secs = 50, start = 0, gain = 1] = process.argv.slice(2)
const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage()
await quiet(p)
await c.addInitScript(AUDIO)
await c.route((u) => u.pathname === '/__track.wav', (r) => r.fulfill({ contentType: 'audio/wav', body: readFileSync(sound) }))
await p.goto(`${BASE}/?shader=plasma&wavelet=true&audio_file=/__track.wav&audio_time=${start}&audio_gain=${gain}`, { waitUntil: 'domcontentloaded' })
await p.waitForFunction(() => window.cranes?.frameCount > 30 && window.cranes.measuredAudioFeatures?.energy > 0, null, { timeout: 60000 })
await p.waitForTimeout(9000)
const r = await p.evaluate(async (secs) => {
  const keys = ['audio', 'wavelet'].map((g) => Object.keys(g === 'audio' ? window.cranes.measuredAudioFeatures : window.cranes.waveletFeatures))
  const rows = [], t0 = performance.now(); let n = 0
  while (performance.now() - t0 < secs * 1000) {
    await new Promise(requestAnimationFrame); n++
    const due = Math.floor((performance.now() - t0) * 60 / 1000)
    const a = window.cranes.measuredAudioFeatures, w = window.cranes.waveletFeatures
    const row = [keys[0].map((k) => +(+a[k]).toPrecision(4)), keys[1].map((k) => +(+w[k]).toPrecision(4))]
    while (rows.length <= due) rows.push(row)
  }
  return { keys, rows, fps: n / secs }
}, +secs)
writeFileSync(out, JSON.stringify(r)); await b.close()
const col = (g, k) => r.rows.map((x) => x[g][r.keys[g].indexOf(k)])
const span = (v) => `${Math.min(...v).toFixed(3)}..${Math.max(...v).toFixed(3)}`
console.log(`${out}: ${r.rows.length} rows, ${r.fps.toFixed(0)} fps, ${r.keys[0].length}+${r.keys[1].length} features`)
for (const k of ['energy', 'bassNormalized', 'onsetKick', 'onsetSnare', 'onsetHat']) console.log(' ', k, span(col(0, k)))
for (const k of ['waveletBand0', 'waveletBand5', 'waveletBand0Normalized']) console.log(' ', k, span(col(1, k)))
for (const k of ['onsetKickTrigger', 'onsetSnareTrigger', 'onsetHatTrigger']) console.log(' ', k, 'per second', (col(0, k).filter((v, i, a) => v && !a[i - 1]).length / secs).toFixed(2))
