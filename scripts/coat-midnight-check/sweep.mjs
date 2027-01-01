// Flash counts on the virtual clock: a recorded trace replayed 60 frames a second, as fast as the card allows.
// Good for looking through many acts, seeds and start times. The verdict itself comes from flash.mjs in real time.
// node scripts/coat-midnight-check/sweep.mjs <trace.json> <seconds> <case>...   case: name[,from=10][,size=landscape][,date=2026-12-31T23:30][,link parameter=value]
import { readFileSync } from 'node:fs'
import { launch, openVirtual, withParams, LINK } from './lib/page.mjs'
const [traceFile, secs, ...cases] = process.argv.slice(2), T = JSON.parse(readFileSync(traceFile, 'utf8'))
const FEED = (t) => { const r = A.rows[Math.round(t * 60) % A.rows.length], F = { audio: {}, wavelet: {} }; A.keys[0].forEach((k, i) => { F.audio[k] = r[0][i] }); A.keys[1].forEach((k, i) => { F.wavelet[k] = r[1][i] }); return F }
const browser = await launch()
for (const text of cases) {
  const [name, ...more] = text.split(','), { from = '0', size = 'portrait', date = '2026-07-10T21:00', ...q } = Object.fromEntries(more.map((m) => m.split('=')))
  const rows = [...T.rows.slice(+from * 60), ...T.rows.slice(0, +from * 60)]
  try {
    const v = await openVirtual(browser, withParams(process.env.URL ?? LINK, q), { size, date: new Date(date), feed: FEED, args: { keys: T.keys, rows } })
    await v.step(300)
    const r = await v.page.evaluate(async (s) => { let r; window.__record(s).then((x) => { r = x }); const end = window.__now() + s * 1000 + 200; while (!r && window.__now() < end + 500) { await window.__step(1); await null } return r }, +secs)
    const worst = Math.max(r.connected, r.red.connected, r.redOld.connected), all = Math.max(r.total, r.red.total, r.redOld.total)
    console.log(`${worst < 10 && all < 25 && r.wholePerSec <= 3 ? 'ok  ' : 'OVER'} ${name.padEnd(20)} light ${r.connected}/${r.total}%  red ${r.red.connected}/${r.red.total}%  redOld ${r.redOld.connected}/${r.redOld.total}%  at ${r.atSec}s  whole ${r.wholePerSec}/s  mean light ${r.light} ${v.errors.slice(0, 1)}`)
    await v.close()
  } catch (e) { console.log('BROKEN', name, e.message.split('\n')[0]) }
}
await browser.close()
