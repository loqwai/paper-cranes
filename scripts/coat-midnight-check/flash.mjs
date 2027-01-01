// The flash verdict, in real time with real sound. One page at a time.
// node scripts/coat-midnight-check/flash.mjs <out.jsonl> <seconds> <case>...
// A case is name=sound.wav[,start=30][,size=landscape][,any link parameter=value]. URL=<link> swaps the page.
import { readFileSync, appendFileSync } from 'node:fs'
import { launch, withParams, quiet, LINK, SIZES } from './lib/page.mjs'
import { PAGE } from './lib/count.mjs'
import { AUDIO } from './lib/audio.mjs'
const [out, secs, ...cases] = process.argv.slice(2)
const browser = await launch()
for (const text of cases) {
  const [head, ...more] = text.split(','), [name, sound] = head.split('='), extra = Object.fromEntries(more.map((m) => m.split('=')))
  const { start = '0', size = 'portrait', ...q } = extra
  const c = await browser.newContext({ viewport: SIZES[size], serviceWorkers: 'block' }), p = await c.newPage(), errors = []
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 100)))
  await quiet(p); await c.addInitScript(PAGE); await c.addInitScript(AUDIO)
  await c.route((u) => u.pathname === '/__track.wav', (r) => r.fulfill({ contentType: 'audio/wav', body: readFileSync(sound) }))
  try {
    await p.goto(withParams(process.env.URL ?? LINK, { ...q, audio_file: '/__track.wav', audio_time: start }), { waitUntil: 'domcontentloaded', timeout: 90000 })
    await p.waitForFunction(() => window.cranes?.error !== undefined && window.cranes.frameCount > 30, null, { timeout: 90000 })
    if (await p.evaluate(() => window.cranes.error)) throw new Error('shader ' + JSON.stringify(await p.evaluate(() => window.cranes.error)))
    await p.waitForTimeout(8000)
    const r = await p.evaluate(async (s) => {
      // the sound must be seen at the features during the same seconds that are counted
      const seen = { energy: [9, -9], waveletBand0: [9, -9], waveletBand4: [9, -9] }, hits = { Kick: 0, Snare: 0, Hat: 0 }, last = {}; let on = true
      const watch = () => { if (!on) return; requestAnimationFrame(watch); const a = window.cranes.measuredAudioFeatures, w = window.cranes.waveletFeatures ?? {}; for (const k in seen) { const v = a[k] ?? w[k] ?? 0; seen[k] = [Math.min(seen[k][0], v), Math.max(seen[k][1], v)] } for (const k in hits) { const v = a[`onset${k}Trigger`]; if (v && !last[k]) hits[k]++; last[k] = v } }
      watch(); const r = await window.__record(s); on = false
      const { T, F, W, H } = window.__rec, N = W * H
      let white = 0, black = 1, dim = 0
      for (const f of F) { let w = 0, b = 0; for (const v of f) { if (v > .7) w++; if (v < .004) b++ } white = Math.max(white, w / N); black = Math.min(black, b / N); dim = Math.max(dim, b / N) }
      const long = T.slice(1).map((t, i) => t - T[i]).filter((d) => d > 34).length
      return { ...r, size: [document.getElementById('visualizer').width, document.getElementById('visualizer').height], white: +(100 * white).toFixed(1), blackest: +(100 * dim).toFixed(1), longFrames: long, seen, hits: Object.fromEntries(Object.entries(hits).map(([k, n]) => [k, +(n / s).toFixed(1)])) }
    }, +secs)
    const sound_ok = r.seen.energy[1] > .01 && r.seen.waveletBand0[1] > 0 && r.hits.Kick > .3
    const worst = Math.max(r.connected, r.red.connected, r.redOld.connected), all = Math.max(r.total, r.red.total, r.redOld.total)
    const verdict = r.fps < 58 || !sound_ok ? 'NO COUNT' : worst < 10 && all < 25 && r.wholePerSec <= 3 && r.white < 60 && r.blackest < 97 ? 'pass' : 'FAIL'
    await p.screenshot({ path: out.replace('.jsonl', `-${name}.png`) })
    console.log(`${verdict.padEnd(8)} ${name.padEnd(18)} light ${r.connected}/${r.total}%  red ${r.red.connected}/${r.red.total}%  redOld ${r.redOld.connected}/${r.redOld.total}%  at ${r.atSec}s  whole ${r.wholePerSec}/s  mean light ${r.light}  white ${r.white}%  black ${r.blackest}%  fps ${r.fps}  ${r.size.join('x')}  hits/s ${Object.values(r.hits).join(' ')}  ${[...new Set(errors)].join('|')}`)
    appendFileSync(out, JSON.stringify({ verdict, name, text, ...r, errors }) + '\n')
  } catch (e) { console.log(`BROKEN   ${name}  ${e.message.split('\n')[0]}`) }
  await c.close()
}
await browser.close()
