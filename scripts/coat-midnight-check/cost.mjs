// Frame cost on the graphics card, the code on disk against a commit, side by side so both see the same clocks.
// node scripts/coat-midnight-check/cost.mjs <trace.json> <commit> <case>...   case: name[,at=20][,link parameter=value]
import { readFileSync } from 'node:fs'
import { launch, openVirtual, withParams, LINK } from './lib/page.mjs'
const [traceFile, sha, ...cases] = process.argv.slice(2), T = JSON.parse(readFileSync(traceFile, 'utf8'))
const FEED = (t) => { const r = A.rows[Math.round(t * 60) % A.rows.length], F = { audio: {}, wavelet: {} }; A.keys[0].forEach((k, i) => { F.audio[k] = r[0][i] }); A.keys[1].forEach((k, i) => { F.wavelet[k] = r[1][i] }); return F }
const TIMER = () => {
  const gl = document.getElementById('visualizer').getContext('webgl2'), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), P = WebGL2RenderingContext.prototype, open = []
  window.__ms = []
  for (const name of ['drawArrays', 'drawElements']) { const draw = P[name]; P[name] = function (...a) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); for (let i = 0; i < 8; i++) draw.apply(this, a); gl.endQuery(ext.TIME_ELAPSED_EXT); open.push(q) } }
  window.__drain = async () => { for (const q of open.splice(0)) { while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await new Promise((r) => setTimeout(r, 2)); window.__ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 8e6) } return window.__ms }
}
const browser = await launch(), mid = (x) => [...x].sort((a, b) => a - b)[x.length >> 1]
for (const text of cases) {
  const [name, ...more] = text.split(','), { at = '20', size = 'portrait', ...q } = Object.fromEntries(more.map((m) => m.split('='))), v = []
  for (const s of [sha, '']) { if (s) process.env.SHA = s; else delete process.env.SHA; v.push(await openVirtual(browser, withParams(LINK, q), { size, date: new Date(2026, 11, 31, 21, 30), feed: FEED, args: { keys: T.keys, rows: T.rows } })) }
  for (const x of v) { await x.step(at * 60); await x.page.evaluate(TIMER) }
  const ms = [[], []]
  for (let i = 0; i < 12; i++) for (const k of i % 2 ? [1, 0] : [0, 1]) { await v[k].step(10); ms[k] = await v[k].page.evaluate(() => window.__drain()) }
  const [a, b] = ms.map(mid)
  console.log(name.padEnd(12), sha.slice(0, 8), a.toFixed(3), 'ms  now', b.toFixed(3), 'ms ', `${b > a ? '+' : ''}${(100 * (b / a - 1)).toFixed(0)}%`)
  for (const x of v) await x.close()
}
await browser.close()
