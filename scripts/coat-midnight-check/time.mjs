// The countdown and the calendar: what the controller says and a picture, at set moments, on the virtual clock.
// node scripts/coat-midnight-check/time.mjs <trace.json> <out-folder> [--size portrait] [--only 20s,9s]
import { readFileSync, mkdirSync } from 'node:fs'
import { launch, openVirtual, withParams, LINK } from './lib/page.mjs'
const [traceFile, out, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.flatMap((a, i) => a.startsWith('--') ? [[a.slice(2), rest[i + 1]]] : []))
mkdirSync(out, { recursive: true })
const T = JSON.parse(readFileSync(traceFile, 'utf8')), size = opt.size ?? 'portrait', RUN = 8
const FEED = (t) => { const r = A.rows[Math.round(t * 60) % A.rows.length], F = { audio: {}, wavelet: {} }; A.keys[0].forEach((k, i) => { F.audio[k] = r[0][i] }); A.keys[1].forEach((k, i) => { F.wavelet[k] = r[1][i] }); return F }
// `left` seconds at the moment of the picture. With a date the device clock is set; without one, &midnight= is used on an ordinary evening.
const CASES = [['3600s', 3600], ['300s', 300], ['20s', 20], ['9s', 8.5], ['1s', 0.5], ['after3s', -3], ['after8s', -8], ['after60s', -60],
  ['real-18h', '2026-12-31T18:00:00', 0.12], ['real-21h', '2026-12-31T21:00:00', 0.3], ['real-23h', '2026-12-31T23:00:00', 0.6], ['real-2355', '2026-12-31T23:55:00', 0.9], ['real-235951', '2026-12-31T23:59:51.500', 1],
  ['real-0000-08', '2027-01-01T00:00:08', 1], ['real-0100', '2027-01-01T01:00:00', 0.5], ['real-0500', '2027-01-01T05:00:00', 0.15], ['ordinary-jul10', '2026-07-10T21:00:00', 0], ['ordinary-dec30', '2026-12-30T23:59:55', 0], ['ordinary-jan2', '2027-01-02T00:00:05', 0]]
const browser = await launch(), only = opt.only?.split(',')
for (const [name, at, want] of CASES) {
  if (only && !only.includes(name)) continue
  const real = typeof at === 'string', date = real ? new Date(+new Date(at) - RUN * 1000) : new Date(2026, 6, 10, 21)
  const v = await openVirtual(browser, withParams(LINK, real ? {} : { midnight: at + RUN }), { size, date, feed: FEED, args: { keys: T.keys, rows: T.rows.slice(0, 700) } })
  const ready = Date.now()
  await v.step(RUN * 60); await v.shot(`${out}/time-${name}-${size}.png`)
  const c = await v.page.evaluate(() => window.cranes.controllerFeatures), f = (k) => (c[k] ?? NaN).toFixed(2)
  const d = new Date(at), hands = real ? [(d.getHours() % 12 + d.getMinutes() / 60) / 12, d.getMinutes() / 60] : [(1 - at / 43200) % 1, (1 - at / 3600) % 1]
  const near = (a, b) => Math.abs(((a - b + 1.5) % 1) - .5) < .02
  const notes = []; if (real && Math.abs(c.cm_nye - want) > .03) notes.push(`nye want ${want}`); if (!near(c.cm_hh, hands[0])) notes.push(`hour hand want ${hands[0].toFixed(2)}`); if (!near(c.cm_mm, hands[1])) notes.push(`minute hand want ${hands[1].toFixed(2)}`)
  if (!real && at > 0 && at < 3500 && Math.abs(c.cm_fill - at / 3600) > .01) notes.push(`glass want ${(at / 3600).toFixed(2)}`)
  console.log(`${notes.length ? 'WRONG' : 'ok   '} ${name.padEnd(15)} nye ${f('cm_nye')} count ${f('cm_count')} hands ${f('cm_hh')} ${f('cm_mm')} glass ${f('cm_fill')} gold ${f('cm_gold')} ready ${(v.compileMs / 1000).toFixed(0)}s ran ${((Date.now() - ready) / 1000).toFixed(0)}s year ${c.cm_year} seen ${f('cm_yearW')} ${notes.join(', ')} ${v.errors.slice(0, 1)}`)
  await v.close()
}
await browser.close()
