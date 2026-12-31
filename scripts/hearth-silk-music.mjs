// Plays a dance track into the real page and measures the real screen.
// node scripts/hearth-silk-music.mjs <url of a server running on this checkout> <scene> [--bpm 140,174,240] [--view 1280x720]
//     [--tile 0,1,2] [--seconds 62] [--strobe 5] [--redstrobe 5] [--log results.jsonl] [--map prefix] [--keep folder for the raw colours] [--at 3] [--extra '&clock=5']
// The server must have public/test-audio/verify-drop<bpm>.wav when it starts. Runs --at pages side by side.
import { firefox } from 'playwright'
import { appendFileSync, readFileSync, writeFileSync } from 'fs'
import { gzipSync } from 'zlib'
import { execSync } from 'child_process'
import { connectedShare, worstFlashing, worstRedFlashing } from './hearth-silk-swings.mjs'

const [base, scene, ...rest] = process.argv.slice(2)
const opt = (name, fallback) => { const i = rest.indexOf(`--${name}`); return i < 0 ? fallback : rest[i + 1] }
const [width, height] = opt('view', '1280x720').split('x').map(Number)
const seconds = Number(opt('seconds', 62))
const SLOWEST = 30 // frames a second; a slower stretch can miss flashes, so the run does not count
const commit = execSync('git describe --always --dirty --exclude="*"').toString().trim()
const strobe = Number(opt('strobe', 0))
// Over a quarter of the screen, and too dim for the brightness count, so only the red count can catch it.
const redStrobe = Number(opt('redstrobe', 0))

// Playwright's Chromium never loads the audio worklet, so real audio needs Firefox.
const browser = await firefox.launch({ firefoxUserPrefs: { 'media.autoplay.default': 0, 'media.volume_scale': '0' } })
// A dev server can keep serving an old copy of an edited module, and then a run proves nothing about this checkout.
const plain = (code) => code.replace(/\/\/# source.*$/gm, '').replace(/^import .*$/gm, '').replace(/\s+/g, '')
const assertFresh = async () => {
    for (const name of ['hearth-mosaic', 'hearth-ears', 'hearth-silk-body', 'hearth-silk-cloth', `hearth-silk-${scene}`]) {
        const served = await (await fetch(`${base}/controllers/${name}.js`)).text()
        if (plain(served) !== plain(readFileSync(`controllers/${name}.js`, 'utf8'))) throw new Error(`the server sends an old ${name}.js`)
    }
}

const LINEAR = Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))

const measure = async ({ bpm, tile }) => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' })
    const page = await context.newPage()
    page.on('console', m => m.type() === 'error' && !/cloudflareinsights|ERR_FAILED/.test(m.text()) && console.log('page:', m.text().slice(0, 300)))
    page.on('pageerror', e => !/addEventListener/.test(e.message) && console.log('page:', e.message))
    await page.goto(`${base}/?shader=redaphid/wip/the-hearth/silk-${scene}&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-silk-${scene}&grid=0${tile ? `&tile=${tile}` : ''}${opt('extra', '')}&audio_file=/test-audio/verify-drop${bpm}.wav`, { waitUntil: 'commit' })
    await page.waitForFunction(() => window.cranes?.controllerFeatures?.hs_time !== undefined && window.cranes.waveletProcessor && window.cranes.measuredAudioFeatures?.energy > 0, null, { timeout: 120000 }).catch(async e => { console.log(await page.evaluate(() => ({ keys: Object.keys(window.cranes?.controllerFeatures ?? {}).length, frames: window.cranes?.frameCount, error: window.cranes?.error, url: location.href }))); throw e })
    await assertFresh()
    const run = await page.evaluate(async ({ seconds, redStrobe }) => {
        const [W, H] = [48, 48]
        const small = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })
        const source = document.querySelector('canvas')
        const [frames, times, swell, spark, dance, energy, drawn] = [[], [], [], [], [], [], window.cranes.frameCount]
        const start = performance.now()
        await new Promise(done => {
            const step = () => {
                const t = (performance.now() - start) / 1000
                small.drawImage(source, 0, 0, W, H)
                if (redStrobe) { small.fillStyle = Math.floor(t * redStrobe * 2) % 2 ? 'rgb(170,0,0)' : '#000'; small.fillRect(0, 0, W / 4, H) }
                const px = small.getImageData(0, 0, W, H).data
                frames.push(Uint8Array.from({ length: W * H * 3 }, (_, i) => px[Math.floor(i / 3) * 4 + i % 3]))
                times.push(t)
                const f = window.cranes.controllerFeatures
                swell.push(f.hs_swell); spark.push(f.hs_spark); dance.push(f.hs_time); energy.push(window.cranes.measuredAudioFeatures.energy)
                if (t < seconds) requestAnimationFrame(step)
                else done()
            }
            requestAnimationFrame(step)
        })
        // As one packed string: Firefox hands over millions of separate numbers far too slowly.
        const packed = await new Promise(done => { const reader = new FileReader(); reader.onload = () => done(reader.result.split(',')[1]); reader.readAsDataURL(new Blob(frames)) })
        return { packed, spots: W * H, times, swell, spark, dance, energy, drawn: window.cranes.frameCount - drawn, size: [source.width, source.height] }
    }, { seconds, redStrobe })
    await context.close()
    const bytes = Buffer.from(run.packed, 'base64')
    if (opt('keep', '')) {
        writeFileSync(`${opt('keep', '')}/${scene}-${width}x${height}-${tile}-${bpm}.rgb.gz`, gzipSync(bytes, { level: 1 }))
        writeFileSync(`${opt('keep', '')}/${scene}-${width}x${height}-${tile}-${bpm}.times.json`, JSON.stringify(run.times))
    }
    const colours = run.times.map((_, f) => Float32Array.from(bytes.subarray(f * run.spots * 3, (f + 1) * run.spots * 3), v => LINEAR[v]))
    run.frames = colours.map((c, f) => Float64Array.from({ length: run.spots }, (_, i) => 0.2126 * c[i * 3] + 0.7152 * c[i * 3 + 1] + 0.0722 * c[i * 3 + 2]
        + (strobe && i % 48 < 12 && Math.floor(run.times[f] * strobe * 2) % 2 ? 0.12 : 0)))
    const mean = run.frames.map(f => f.reduce((a, b) => a + b) / f.length)
    const range = (v) => [Math.min(...v), Math.max(...v)].map(x => Number(x.toFixed(3)))
    const pace = run.dance.flatMap((d, i) => (i >= 60 ? [(d - run.dance[i - 60]) / (run.times[i] - run.times[i - 60])] : [])).filter(v => v > 0)
    const perSecond = Array.from({ length: Math.floor(seconds) }, (_, s) => run.times.filter(t => t >= s && t < s + 1).length)
    const worst = worstFlashing(run.frames, run.times)
    const reds = worstRedFlashing(colours, run.times)
    const near = worstRedFlashing(colours, run.times, 0.75)
    const percent = ({ share, spots }) => ({ total: Number((share * 100).toFixed(2)), connected: Number((connectedShare(spots, run.spots) * 100).toFixed(2)) })
    const result = {
        commit, scene, view: `${width}x${height}`, tile, bpm, seconds,
        flashing: Number((worst.share * 100).toFixed(2)), second: Number(worst.second.toFixed(1)),
        connected: percent(worst).connected, red: percent(reds.red), redOld: percent(reds.old), redNear: percent(near.red), redOldNear: percent(near.old), redTop: Number(reds.top.toFixed(3)),
        whole: worstFlashing(mean.map(m => [m]), run.times).share > 0,
        slowest: Math.min(...perSecond), fps: Math.round(run.drawn / seconds),
        energy: range(run.energy), swell: range(run.swell), spark: range(run.spark), pace: range(pace), light: range(mean),
    }
    const why = result.slowest < SLOWEST ? 'too slow to count' : result.spark[1] < 0.1 ? 'no music reached it' : ''
    console.log(why ? `DOES NOT COUNT (${why})` : 'ok', JSON.stringify(result))
    if (opt('log', '')) appendFileSync(opt('log', ''), JSON.stringify({ counts: !why, ...result }) + '\n')
    if (rest.includes('--trace')) {
        const spot = worst.spots[Math.floor(worst.spots.length / 2)]
        run.times.forEach((t, i) => t >= worst.second && t < worst.second + 0.7 && console.log(t.toFixed(3), 'light', run.frames[i][spot], 'swell', run.swell[i]?.toFixed(3), 'spark', run.spark[i]?.toFixed(3), 'time', run.dance[i]?.toFixed(3)))
    }
    if (opt('map', '')) {
        const flashing = new Set(worst.spots)
        const frame = run.frames[run.times.findIndex(t => t >= worst.second)]
        const pixels = Array.from(frame).flatMap((v, i) => { const g = Math.round(255 * Math.min(1, v * 2) ** 0.45); return flashing.has(i) ? [255, 0, 0] : [g, g, g] })
        writeFileSync(`${opt('map', '')}-${scene}-${tile}-${bpm}.ppm`, Buffer.concat([Buffer.from('P6 48 48 255\n'), Buffer.from(pixels)]))
    }
}

const jobs = opt('bpm', '140,174,240').split(',').flatMap(bpm => opt('tile', '0').split(',').map(tile => ({ bpm: Number(bpm), tile: Number(tile) })))
await Promise.all(Array.from({ length: Number(opt('at', 1)) }, async () => {
    while (jobs.length) {
        const job = jobs.shift()
        await measure(job).catch(error => console.log('DOES NOT COUNT', JSON.stringify(job), error.message.split('\n')[0]))
    }
}))
await browser.close()
