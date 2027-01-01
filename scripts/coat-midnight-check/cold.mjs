// Cold first load beside a reference visual: a new browser each time, and a source no driver has seen before.
// node scripts/coat-midnight-check/cold.mjs <gl|d3d11> <rounds> <name=shader path@commit or @file on disk>...   the order turns round every round
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { quiet, BASE } from './lib/page.mjs'
const [angle, rounds, ...items] = process.argv.slice(2), got = {}
const source = (path, at) => at.endsWith('.frag') ? readFileSync(at, 'utf8') : execFileSync('git', ['show', `${at}:shaders/${path}.frag`], { encoding: 'utf8' })
// A branch on a new uniform with new numbers: the compiler cannot drop it, and no cache can know it.
const unseen = (code) => { const n = Math.floor(Math.random() * 1e9); return code.replace(/void\s+mainImage\s*\(\s*out\s+vec4\s+(\w+)[^)]*\)\s*\{/, (m, out) => `uniform float fresh${n};\n${m}\n if (fresh${n} > ${n}.5) { ${out} = vec4(.${n}); return; }\n`) }
for (let i = 0; i < +rounds; i++) for (const item of i % 2 ? [...items].reverse() : items) {
  const [, name, path, at] = item.match(/^(\w+)=([^@]+)@(.+)$/), plain = source(path, at), code = unseen(plain)
  if (code === plain) throw new Error(`${name}: no mainImage to mark`)
  const b = await chromium.launch({ args: [`--use-angle=${angle}`, '--ignore-gpu-blocklist', '--disable-gpu-shader-disk-cache', '--disable-gpu-program-cache'] }), p = await b.newPage({ viewport: { width: 390, height: 844 } })
  await quiet(p); let served = 0
  await p.route((u) => u.pathname === `/shaders/${path}.frag`, (r) => { served++; return r.fulfill({ contentType: 'text/plain', body: code }) })
  await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, L = P.linkProgram; window.__links = []; P.linkProgram = function (q) { const t = performance.now(); L.call(this, q); const ok = this.getProgramParameter(q, this.LINK_STATUS); window.__links.push({ ms: performance.now() - t, ok }) } })
  await p.goto(`${BASE}/?shader=${path}&wavelet=true&fullscreen=true&noaudio=true`, { waitUntil: 'domcontentloaded' })
  const r = await p.waitForFunction(() => window.cranes?.error !== undefined && window.__links.length && { links: window.__links, error: window.cranes.error, gpu: (() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL) })() }, null, { timeout: 100000 }).then((h) => h.jsonValue())
  if (r.error || !served) console.log(`${name} BROKEN`, JSON.stringify(r.error), 'served', served)
  ;(got[name] ??= []).push(r.links.at(-1).ms / 1000); got.gpu = r.gpu; await b.close()
}
console.log(got.gpu); delete got.gpu
for (const [name, s] of Object.entries(got)) console.log(`${angle.padEnd(6)} ${name.padEnd(10)} ${s.map((x) => x.toFixed(1)).join(' ')}  middle ${[...s].sort((a, b) => a - b)[s.length >> 1].toFixed(1)} s`)
