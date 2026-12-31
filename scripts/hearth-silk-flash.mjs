// Flash check for one hearth silk scene: draws a stretch small at 30 fps with the light signals pushed to
// their worst case, then counts opposing brightness swings of 10% or more per spot in any second.
// node scripts/hearth-silk-flash.mjs <n> [--from 0] [--seconds 26] [--tile 0] [--strobe 5: self test, must report a large area]
import { chromium } from 'playwright'
import { readFileSync } from 'fs'
import { shaderWrapper } from '../src/shader-transformers/shader-wrapper.js'
import { layoutOf, viewOf } from '../controllers/hearth-mosaic.js'

const [n, ...rest] = process.argv.slice(2)
const opt = (name, fallback) => { const i = rest.indexOf(`--${name}`); return i < 0 ? fallback : Number(rest[i + 1]) }
const [from, seconds, tile] = [opt('from', 0), opt('seconds', 26), opt('tile', 0)]
const FPS = 30
const strobe = opt('strobe', 0)
const { make } = await import(`../controllers/hearth-silk-${n}.js`)
const source = shaderWrapper(readFileSync(`shaders/redaphid/wip/the-hearth/silk-${n}.frag`, 'utf8'))
const layout = layoutOf({ cols: 3, rows: 3, gap: 0.08 })
const mosaic = { h_view: viewOf(layout, tile), h_scene: [layout.width / 2, tile ? 1 : 0] }
const controller = make({})
const frames = Array.from({ length: seconds * FPS }, (_, i) => {
    const t = from + i / FPS
    const kick = Math.exp(-((t * 140 / 60) % 1) * 4)
    return { ...controller({ h_time: t, ...mosaic }), ...mosaic, hs_swell: 0.5 + 0.5 * Math.sin(t * 2), hs_spark: kick }
})
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
const W = 36
const H = 80
const lum = await page.evaluate(({ source, frames, W, H }) => {
    const gl = new OffscreenCanvas(W, H).getContext('webgl2')
    const program = gl.createProgram()
    for (const [type, code] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'], [gl.FRAGMENT_SHADER, source]]) {
        const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s)
    }
    gl.linkProgram(program); gl.useProgram(program)
    const px = new Uint8Array(W * H * 4)
    const linear = Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))
    return frames.map(uniforms => {
        for (const [name, value] of Object.entries({ ...uniforms, iResolution: [W, H, 0] })) {
            const at = gl.getUniformLocation(program, name)
            if (!at) continue
            if (!Array.isArray(value)) gl.uniform1f(at, value)
            else gl[`uniform${value.length < 4 ? value.length : 4}fv`](at, value)
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px)
        const out = new Array(W * H)
        for (let i = 0; i < W * H; i++) out[i] = Math.round((0.2126 * linear[px[i * 4]] + 0.7152 * linear[px[i * 4 + 1]] + 0.0722 * linear[px[i * 4 + 2]]) * 1000) / 1000
        return out
    })
}, { source, frames, W, H })
await browser.close()
if (strobe) lum.forEach((frame, f) => frame.forEach((v, p) => { if (p % W < W / 4 && Math.floor(f / FPS * strobe * 2) % 2) frame[p] = v + 0.12 }))

const swings = Array.from({ length: W * H }, (_, p) => {
    const at = []
    let [low, high] = [lum[0][p], lum[0][p]]
    let direction = 0
    for (let f = 1; f < lum.length; f++) {
        const v = lum[f][p]
        low = Math.min(low, v)
        high = Math.max(high, v)
        const rose = direction !== 1 && v - low >= 0.1 && low < 0.8
        const fell = direction !== -1 && high - v >= 0.1 && v < 0.8
        if (!rose && !fell) continue
        at.push(f)
        direction = rose ? 1 : -1
        low = high = v
    }
    return at
})
let worst = { share: 0, second: 0 }
for (let f = 0; f < lum.length; f += 5) {
    const flashing = swings.filter(at => at.filter(x => x >= f && x < f + FPS).length > 6).length / (W * H)
    if (flashing > worst.share) worst = { share: flashing, second: from + f / FPS }
}
const mean = lum.map(frame => frame.reduce((a, b) => a + b) / frame.length)
const white = Math.max(...lum.map(frame => frame.filter(v => v > 0.85).length / frame.length))
const jump = Math.max(...mean.slice(1).map((m, i) => Math.abs(m - mean[i])))
console.log(`silk-${n} tile ${tile}: worst area above 3 flashes/s ${(worst.share * 100).toFixed(2)}% at ${worst.second.toFixed(1)} s | mean light ${Math.min(...mean).toFixed(3)}..${Math.max(...mean).toFixed(3)}, biggest step in one frame ${jump.toFixed(4)} | near white ${(white * 100).toFixed(2)}%`)
