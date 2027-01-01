// How much of the picture does each part of the music move, and where?
// node scripts/coat-midnight-check/react.mjs <trace.json> <out-folder> [--act 1] [--size portrait] [--only kick,snare] [--date 2026-12-31T21:00] [--url <link>]
// Every row is two runs of the same seconds on a virtual clock, same seeds: one at rest, one with a single
// thing moving. A pixel has changed when its OKLab distance between the runs passes 0.05 (a clear difference).
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { launch, openVirtual, withParams, LINK } from './lib/page.mjs'

const [traceFile, out, ...rest] = process.argv.slice(2)
const opt = Object.fromEntries(rest.flatMap((a, i) => a.startsWith('--') ? [[a.slice(2), rest[i + 1]]] : []))
const size = opt.size ?? 'portrait', GRAB = size === 'portrait' ? [130, 281] : [256, 144]
const WARM = 6 * 60, TEST = 5 * 60, EVERY = 3, VISIBLE = 0.05
const act = opt.act
const url = withParams(opt.url ?? LINK, act === undefined ? {} : { knob_5: ((+act + 0.5) / 6).toFixed(3) })
mkdirSync(out, { recursive: true })

const T = JSON.parse(readFileSync(traceFile, 'utf8'))
const sorted = (g, k) => { const i = T.keys[g].indexOf(k); return T.rows.map((r) => r[g][i]).filter(Number.isFinite).sort((a, b) => a - b) }
const q = (v, p) => v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : 0
// Rest: every feature at the middle of what this track gave, no hits.
const restOf = (g) => Object.fromEntries(T.keys[g].map((k) => [k, k.startsWith('onset') || k.startsWith('wavelet_') ? (k.endsWith('Age') ? 10 : 0) : k.endsWith('ZScore') || k.endsWith('Slope') || k.endsWith('RSquared') ? 0 : q(sorted(g, k), 0.5)]))
const REST = { audio: { ...restOf(0), beat: 0 }, wavelet: restOf(1) }
const lift = (g, base, hi = true) => ({ [base]: q(sorted(g, base), hi ? 0.97 : 0.03), [base + 'Normalized']: hi ? 0.95 : 0.05, [base + 'ZScore']: hi ? 0.9 : -0.6 })

// One moving part each. `hit`: band, period, offset. `swell`: these values, 1.2 s up, 1.2 s down.
const hit = (band, period, offset = 0, tail) => ({ kind: 'hit', band, period, offset, tail })
const swell = (audio, wavelet = {}) => ({ kind: 'swell', audio, wavelet })
// A track can sit near the top of a feature's range, so a swing goes from its low end to its high end, not from the middle.
const swing = (name) => ({ ...swell(lift(0, name)), from: lift(0, name, false) })
const JOBS = {
  kick: hit('Kick', 60 / 140, 0, 0.22), snare: hit('Snare', 120 / 140, 60 / 140, 0.15), hats: hit('Hat', 30 / 140, 0, 0.09),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`band${i}`, swell({}, lift(1, `waveletBand${i}`))])),
  heldBass: swell(lift(0, 'bass'), { ...lift(1, 'waveletBass'), ...lift(1, 'waveletBand0'), ...lift(1, 'waveletBand1') }),
  bassOnly: swell(lift(0, 'bass'), lift(1, 'waveletBass')), mids: swing('mids'), treble: swing('treble'), energy: swing('energy'),
  melody: { kind: 'melody' },
  ...Object.fromEntries(['Centroid', 'Flux', 'Entropy', 'Roughness', 'Crest', 'Kurtosis', 'Skew', 'Rolloff', 'Spread'].map((n) => [n.toLowerCase(), swing('spectral' + n)])),
  build: { kind: 'build' }, drop: { kind: 'drop' }, track: { kind: 'track' }, silence: { kind: 'silence' }, again: swell({}),
}

// Runs in the page. t counts from the start of the run; the test window opens at A.warm.
const FEED = (t) => {
  const { rest, job, trace, warm } = A, x = t - warm
  const F = { audio: { ...rest.audio }, wavelet: { ...rest.wavelet } }
  if (job.kind === 'track') { const r = trace.rows[Math.min(trace.rows.length - 1, Math.round(t * 60))]; trace.keys[0].forEach((k, i) => { F.audio[k] = r[0][i] }); trace.keys[1].forEach((k, i) => { F.wavelet[k] = r[1][i] }); return F }
  if (job.kind === 'silence') { for (const g of ['audio', 'wavelet']) for (const k in F[g]) F[g][k] = k.endsWith('Age') ? 10 : k.endsWith('Normalized') ? 0 : 0; return F }
  if (x < 0) return F
  if (job.kind === 'hit') {
    const u = x - job.offset; if (u < 0) return F
    const age = u % job.period, b = 'onset' + job.band
    Object.assign(F.audio, { [b]: age < .012 ? age / .012 : Math.exp(-(age - .012) * 3 / job.tail), [b + 'Trigger']: age < 1 / 60 ? 1 : 0, [b + 'Strength']: .9, [b + 'Age']: age })
  }
  if (job.kind === 'swell') {
    const p = (x % 2.4) / 1.2, k = p < 1 ? Math.min(1, p * 4) : Math.max(0, 1 - (p - 1) * 4)
    for (const g of ['audio', 'wavelet']) for (const n in job[g]) { const a = job.from?.[n] ?? rest[g][n]; F[g][n] = a + (job[g][n] - a) * k }
  }
  if (job.kind === 'melody') { const note = [0, 7, 3, 10, 5][Math.floor(x) % 5] / 12; Object.assign(F.audio, { pitchClass: note, pitchClassNormalized: note, spectralCrest: .6, spectralCrestNormalized: rest.audio.spectralCrestNormalized }) }
  if (job.kind === 'build') for (const n of ['energy', 'bass', 'spectralCentroid', 'spectralFlux']) { F.audio[n + 'Slope'] = .002; F.audio[n + 'RSquared'] = .9 }
  if (job.kind === 'drop') { const out = x < 2.5; const k = out ? 0 : Math.exp(-(x - 2.5) / 3)
    for (const n of ['bass', 'energy']) Object.assign(F.audio, { [n]: out ? 0.01 : rest.audio[n] * 1.6, [n + 'Normalized']: out ? .05 : .98, [n + 'ZScore']: out ? -.6 : k })
    for (const n of ['waveletBass', 'waveletBand0', 'waveletBand1']) Object.assign(F.wavelet, { [n]: out ? 0 : rest.wavelet[n] * 1.8, [n + 'Normalized']: out ? .05 : .98, [n + 'ZScore']: out ? -.6 : k })
    if (!out) Object.assign(F.wavelet, { wavelet_bassHit: x < 2.6 ? 1 : 0, wavelet_confirmedDrop: x < 2.6 ? 1 : 0, wavelet_punch: k }) }
  return F
}

const lab = new Float32Array(3)
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const x = i / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 })
const oklab = (r, g, b) => { r = LIN[r]; g = LIN[g]; b = LIN[b]; const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); lab[0] = .2104542553 * l + .793617785 * m - .0040720468 * s; lab[1] = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s; lab[2] = .0259040371 * l + .7827717662 * m - .808675766 * s; return lab }
const ROWS = ['top', 'upper', 'middle', 'lower', 'bottom'], COLS = ['left', 'centre', 'right']

const compare = (A, B) => {
  const [w, h] = GRAB, N = w * h, ever = new Float32Array(N); let best = { share: 0, size: 0, at: 0 }, sum = 0
  A.forEach((a, f) => { const b = B[f]; let n = 0, s = 0
    for (let c = 0; c < N; c++) { const j = c * 3; if (a[j] === b[j] && a[j + 1] === b[j + 1] && a[j + 2] === b[j + 2]) continue; const [x, y, z] = oklab(a[j], a[j + 1], a[j + 2]), o = oklab(b[j], b[j + 1], b[j + 2]), d = Math.hypot(x - o[0], y - o[1], z - o[2]); ever[c] = Math.max(ever[c], d); if (d > VISIBLE) { n++; s += d } }
    sum += n / N; if (n / N > best.share) best = { share: n / N, size: s / n, at: f * EVERY / 60 } })
  const zone = new Float64Array(15); let e = 0
  for (let c = 0; c < N; c++) if (ever[c] > VISIBLE) { e++; zone[Math.floor(Math.floor(c / w) * 5 / h) * 3 + Math.floor((c % w) * 3 / w)]++ }
  const where = [...zone].map((v, i) => [v / Math.max(1, e), `${ROWS[Math.floor(i / 3)]} ${COLS[i % 3]}`]).sort((a, b) => b[0] - a[0]).slice(0, 3).filter(([v]) => v > .04).map(([v, n]) => `${n} ${Math.round(v * 100)}%`).join(', ')
  return { peak: 100 * best.share, mean: 100 * sum / A.length, ever: 100 * e / N, size: best.size, at: best.at, where, map: ever }
}

const browser = await launch()
const run = async (name, job) => {
  const v = await openVirtual(browser, url, { size, date: new Date(opt.date ?? '2026-07-10T21:00'), feed: FEED, args: { rest: REST, job, warm: WARM / 60, trace: job.kind === 'track' ? { keys: T.keys, rows: T.rows.slice(0, WARM + TEST + 60) } : null } })
  await v.step(WARM)
  const frames = (await v.step(TEST, EVERY, GRAB)).map((s) => Buffer.from(s, 'base64'))
  await v.shot(`${out}/${name}-a${act ?? 'auto'}-${size}.png`)
  const errors = v.errors; await v.close(); return { frames, errors, ms: v.compileMs }
}
const only = opt.only?.split(',') ?? Object.keys(JOBS)
const rest0 = await run('rest', swell({})), silent = only.includes('track') ? await run('silence', JOBS.silence) : null
if (rest0.errors.length) console.log('page errors:', [...new Set(rest0.errors)].slice(0, 4).join(' | '))
console.log(`act ${act ?? 'auto'}, ${size}, ready in ${(rest0.ms / 1000).toFixed(1)} s. change > ${VISIBLE} OKLab`)
console.log('feature'.padEnd(11), 'most at once', ' average', '  ever', ' size', '  at s', ' where')
for (const name of only) {
  if (name === 'silence') continue
  const r = await run(name, JOBS[name]), d = compare(r.frames, name === 'track' ? silent.frames : rest0.frames)
  const [w, h] = GRAB; writeFileSync(`${out}/${name}-a${act ?? 'auto'}-${size}.pgm`, Buffer.concat([Buffer.from(`P5 ${w} ${h} 255\n`), Buffer.from(d.map.map((x) => Math.min(255, x * 1000)))]))
  console.log(name.padEnd(11), `${d.peak.toFixed(1)}%`.padStart(12), `${d.mean.toFixed(1)}%`.padStart(8), `${d.ever.toFixed(1)}%`.padStart(6), d.size.toFixed(2).padStart(5), d.at.toFixed(1).padStart(6), '', d.where, r.errors.length ? `ERR ${r.errors[0]}` : '')
}
await browser.close()
