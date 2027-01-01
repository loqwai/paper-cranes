// A row of pictures per case, a few frames apart, on the virtual clock: to see that it travels, and where to.
// node scripts/coat-midnight-check/film.mjs <trace.json> <out-folder> <case>...   case: name[,at=6][,gap=0.2][,n=8][,size=landscape][,date=...][,link parameter=value]
import { readFileSync, mkdirSync } from 'node:fs'
import { launch, openVirtual, withParams, LINK } from './lib/page.mjs'
const [traceFile, out, ...cases] = process.argv.slice(2), T = JSON.parse(readFileSync(traceFile, 'utf8'))
mkdirSync(out, { recursive: true })
const FEED = (t) => { const r = A.rows[Math.round(t * 60) % A.rows.length], F = { audio: {}, wavelet: {} }; A.keys[0].forEach((k, i) => { F.audio[k] = r[0][i] }); A.keys[1].forEach((k, i) => { F.wavelet[k] = r[1][i] }); return F }
const browser = await launch()
for (const text of cases) {
  const [name, ...more] = text.split(','), { at = '6', gap = '0.2', n = '8', size = 'portrait', date = '2026-12-31T21:30', ...q } = Object.fromEntries(more.map((m) => m.split('=')))
  try {
    const v = await openVirtual(browser, withParams(LINK, q), { size, date: new Date(date), feed: FEED, args: { keys: T.keys, rows: T.rows } }), says = []
    await v.step(Math.round(at * 60))
    for (let i = 0; i < +n; i++) {
      await v.shot(`${out}/${name}-${String(i).padStart(2, '0')}.png`)
      says.push(await v.page.evaluate(() => { const c = window.cranes.controllerFeatures, f = (k) => (c[k] ?? NaN).toFixed(2); return `act ${f('cm_act')} fly ${f('cm_pFly')} rush ${f('cm_rush')} wub ${f('cm_wub')} bend ${f('cm_bend')} bass ${f('cm_bass')}` }))
      await v.step(Math.round(gap * 60))
    }
    console.log(name, v.errors.slice(0, 1).join(''), '\n  ' + says.join('\n  '))
    await v.close()
  } catch (e) { console.log('BROKEN', name, e.message.slice(0, 1500)) }
}
await browser.close()
