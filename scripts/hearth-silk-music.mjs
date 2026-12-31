// Plays a synthesized dance track into the real page and measures the real screen.
// node scripts/hearth-silk-music.mjs <url of a server running on this checkout> <scene> [--bpm 140,174,240] [--view 1280x720] [--tile 0] [--seconds 40] [--shot out.png] [--strobe 5]
import { firefox } from 'playwright'
import { mkdirSync, rmSync, writeFileSync } from 'fs'
import { worstFlashing } from './hearth-silk-swings.mjs'

const [base, scene, ...rest] = process.argv.slice(2)
const opt = (name, fallback) => { const i = rest.indexOf(`--${name}`); return i < 0 ? fallback : rest[i + 1] }
const [width, height] = opt('view', '1280x720').split('x').map(Number)
const seconds = Number(opt('seconds', 40))
const tile = Number(opt('tile', 0))
const strobe = Number(opt('strobe', 0))

// Quiet pad to 7 s, full to 18 s, break to 24 s, drop.
const track = (bpm) => {
    const rate = 44100
    const n = rate * (seconds + 8)
    const wav = Buffer.alloc(44 + n * 2)
    wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28)
    wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40)
    let noise = 1
    for (let i = 0; i < n; i++) {
        const t = i / rate
        const beat = (t * bpm / 60) % 1
        const half = (t * bpm / 30) % 1
        const full = (t > 7 && t < 18) || t > 24
        noise = (noise * 16807) % 2147483647
        const hiss = noise / 1073741823 - 1
        const pad = 0.06 * (Math.sin(t * 1382) + Math.sin(t * 1741) + Math.sin(t * 2073))
        const kick = 0.75 * Math.exp(-beat * 9) * Math.sin(2 * Math.PI * (48 * t + 3 * (1 - Math.exp(-beat * 12))))
        const hat = 0.25 * hiss * Math.exp(-half * 14)
        const bass = 0.22 * Math.sign(Math.sin(t * 345)) * beat
        wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pad + (full ? kick + hat + bass : 0))) * 30000), 44 + i * 2)
    }
    return wav
}

// Playwright's Chromium never loads the audio worklet, so real audio needs Firefox.
const browser = await firefox.launch({ firefoxUserPrefs: { 'media.autoplay.default': 0, 'media.volume_scale': '0' } })
for (const bpm of opt('bpm', '140,174,240').split(',').map(Number)) {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' })
    const page = await context.newPage()
    page.on('console', m => m.type() === 'error' && !/cloudflareinsights|ERR_FAILED/.test(m.text()) && console.log('page:', m.text().slice(0, 300)))
    page.on('pageerror', e => !/addEventListener/.test(e.message) && console.log('page:', e.message))
    const wav = track(bpm)
    mkdirSync('public/test-audio', { recursive: true })
    writeFileSync('public/test-audio/verify-hearth.wav', wav)
    await page.goto(`${base}/?shader=redaphid/wip/the-hearth/silk-${scene}&wavelet=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-silk-${scene}&grid=0${tile ? `&tile=${tile}` : ''}&audio_file=/test-audio/verify-hearth.wav`, { waitUntil: 'commit' })
    await page.waitForFunction(() => window.cranes?.controllerFeatures?.hs_time !== undefined && window.cranes.waveletProcessor && window.cranes.measuredAudioFeatures?.energy > 0, null, { timeout: 120000 }).catch(async e => { console.log(await page.evaluate(() => ({ keys: Object.keys(window.cranes?.controllerFeatures ?? {}).length, frames: window.cranes?.frameCount, error: window.cranes?.error, url: location.href }))); throw e })
    if (rest.includes('--probe')) {
        for (let i = 0; i < 7; i++) {
            await page.waitForTimeout(2000)
            console.log(await page.evaluate(() => {
                const { controllerFeatures: c, measuredAudioFeatures: m, waveletFeatures: v } = window.cranes
                const a = window.cranes.audioContext
                return JSON.stringify({ state: a?.state, now: a?.currentTime, buffer: window.cranes.audioBuffer?.duration, gain: !!window.cranes.inputGain, wavelet: !!window.cranes.waveletProcessor, gate: c.quietGate, spring: c.energySpring, energy: m.energy, energyN: m.energyNormalized, treble: m.trebleNormalized, bass: v.waveletBass, swell: c.hs_swell, spark: c.hs_spark, drop: c.drop, dance: c.dance, t: c.hs_time })
            }))
        }
        await browser.close()
        process.exit(0)
    }
    const run = await page.evaluate(async ({ seconds, strobe }) => {
        const [W, H] = [48, 48]
        const small = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })
        const source = document.querySelector('canvas')
        const linear = Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))
        const [frames, times, swell, spark, dance, drawn] = [[], [], [], [], [], window.cranes.frameCount]
        const start = performance.now()
        await new Promise(done => {
            const step = () => {
                const t = (performance.now() - start) / 1000
                small.drawImage(source, 0, 0, W, H)
                const px = small.getImageData(0, 0, W, H).data
                frames.push(Array.from({ length: W * H }, (_, i) => Math.round((0.2126 * linear[px[i * 4]] + 0.7152 * linear[px[i * 4 + 1]] + 0.0722 * linear[px[i * 4 + 2]]) * 1000) / 1000
                    + (strobe && i % W < 12 && Math.floor(t * strobe * 2) % 2 ? 0.12 : 0)))
                times.push(t)
                const f = window.cranes.controllerFeatures
                swell.push(f.hs_swell); spark.push(f.hs_spark); dance.push(f.hs_time)
                if (t < seconds) requestAnimationFrame(step)
                else done()
            }
            requestAnimationFrame(step)
        })
        return { frames, times, swell, spark, dance, drawn: window.cranes.frameCount - drawn, size: [source.width, source.height] }
    }, { seconds, strobe })
    if (opt('shot', '')) writeFileSync(opt('shot', ''), await page.screenshot())
    await context.close()
    if (Math.max(...run.spark) < 0.1) throw new Error('the music never reached the scene, so this run proves nothing')
    const mean = run.frames.map(f => f.reduce((a, b) => a + b) / f.length)
    const range = (v) => `${Math.min(...v).toFixed(2)}..${Math.max(...v).toFixed(2)}`
    const pace = run.dance.flatMap((d, i) => (i >= 60 ? [(d - run.dance[i - 60]) / (run.times[i] - run.times[i - 60])] : [])).filter(v => v > 0)
    const worst = worstFlashing(run.frames, run.times)
    const whole = worstFlashing(mean.map(m => [m]), run.times)
    console.log(`silk-${scene} ${width}x${height} tile ${tile} ${bpm} bpm: worst area above 3 flashes/s ${(worst.share * 100).toFixed(2)}% at ${worst.second.toFixed(1)} s, whole screen ${whole.share ? 'FLASHES' : 'steady'} | fps ${(run.drawn / seconds).toFixed(0)} at ${run.size.join('x')} | swell ${range(run.swell)} spark ${range(run.spark)} pace ${range(pace)} light ${range(mean)}`)
}
await browser.close()
rmSync('public/test-audio/verify-hearth.wav')
