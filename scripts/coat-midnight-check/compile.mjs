// How long a first visitor waits: a fresh browser each time, so no shader cache.
// node scripts/coat-midnight-check/compile.mjs [times=2] [link]
import { launch, quiet, withParams, LINK } from './lib/page.mjs'
const [times = 2, url = LINK] = process.argv.slice(2)
for (let i = 0; i < +times; i++) {
  const b = await launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }); await quiet(p)
  // asking for the link status waits for the compile, without the page's own polling in the way
  await p.addInitScript(() => { const L = WebGL2RenderingContext.prototype.linkProgram; window.__links = []; WebGL2RenderingContext.prototype.linkProgram = function (q) { const t = performance.now(); L.call(this, q); const ok = this.getProgramParameter(q, this.LINK_STATUS); window.__links.push({ ms: Math.round(performance.now() - t), ok }) } })
  await p.goto(withParams(url, { noaudio: 'true' }), { waitUntil: 'domcontentloaded' })
  const links = await p.waitForFunction(() => window.cranes?.error !== undefined && window.__links.length && window.__links, null, { timeout: 110000 }).then((h) => h.jsonValue())
  console.log(`compile and link ${links.map((l) => `${(l.ms / 1000).toFixed(1)} s${l.ok ? '' : ' FAILED'}`).join(', ')}; first picture ${((await p.evaluate(() => performance.now())) / 1000).toFixed(1)} s`)
  await b.close()
}
