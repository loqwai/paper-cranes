// Contact sheet for the hearth silk scenes, drawn with the real controllers and the real wrapper.
// node scripts/hearth-silk-sheet.mjs <n> <out.png> [--times 3,8,13] [--size 412x915] [--mosaic 3x3@8] [--audio 0.6] [--scale 0.5]
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'fs'
import { shaderWrapper } from '../src/shader-transformers/shader-wrapper.js'
import { layoutOf, viewOf } from '../controllers/hearth-mosaic.js'

const [n, out, ...rest] = process.argv.slice(2)
const opt = (name, fallback) => { const i = rest.indexOf(`--${name}`); return i < 0 ? fallback : rest[i + 1] }
const [w, h] = opt('size', '412x915').split('x').map(Number)
globalThis.innerWidth = w
globalThis.innerHeight = h
const audio = Number(opt('audio', 0.4))
const times = opt('times', '1,3.2,5.4,7.6,9.8,11.6').split(',').map(Number)
const mosaic = opt('mosaic', '')
const { make } = await import(`../controllers/hearth-silk-${n}.js`)
const source = shaderWrapper(readFileSync(`shaders/redaphid/wip/the-hearth/silk-${n}.frag`, 'utf8'))

const whole = layoutOf({ cols: 3, rows: 3, gap: 0.08 })
const shots = []
const shoot = (time, layout, tile, x, y) => {
    const controller = make({})
    const uniforms = { ...controller({ h_time: time, h_view: viewOf(layout, tile), h_scene: [layout.width / 2, tile ? 1 : 0] }), h_view: viewOf(layout, tile), h_scene: [layout.width / 2, tile ? 1 : 0], hs_swell: audio, hs_spark: audio }
    shots.push({ uniforms, time, x, y })
}
let sheet
if (mosaic) {
    const [grid, at] = mosaic.split('@')
    const [cols, rows] = grid.split('x').map(Number)
    const layout = layoutOf({ cols, rows, gap: 0.08 })
    const gap = Math.round(w * 0.08)
    for (let i = 0; i < cols * rows; i++) shoot(Number(at), layout, i + 1, (i % cols) * (w + gap), Math.floor(i / cols) * (h + gap))
    sheet = [cols * w + (cols - 1) * gap, rows * h + (rows - 1) * gap]
} else {
    const cols = Number(opt('cols', times.length))
    times.forEach((t, i) => shoot(t, whole, 0, (i % cols) * (w + 8), Math.floor(i / cols) * (h + 8)))
    sheet = [cols * (w + 8) - 8, Math.ceil(times.length / cols) * (h + 8) - 8]
}

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
const result = await page.evaluate(async ({ source, shots, w, h, sheet, scale }) => {
    const gl = new OffscreenCanvas(w, h).getContext('webgl2', { preserveDrawingBuffer: true })
    const build = (type, code) => {
        const s = gl.createShader(type)
        gl.shaderSource(s, code)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
        return s
    }
    const program = gl.createProgram()
    gl.attachShader(program, build(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'))
    gl.attachShader(program, build(gl.FRAGMENT_SHADER, source))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const canvas = new OffscreenCanvas(Math.round(sheet[0] * scale), Math.round(sheet[1] * scale))
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.scale(scale, scale)
    const missing = new Set()
    const cost = []
    for (const { uniforms, time, x, y } of shots) {
        const all = { ...uniforms, iTime: time, time, iResolution: [w, h, 0] }
        for (const [name, value] of Object.entries(all)) {
            const at = gl.getUniformLocation(program, name)
            if (!at) { missing.add(name); continue }
            if (!Array.isArray(value)) gl.uniform1f(at, value)
            else if (value.length === 2) gl.uniform2fv(at, value)
            else if (value.length === 3) gl.uniform3fv(at, value)
            else gl.uniform4fv(at, value)
        }
        const started = performance.now()
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
        cost.push(performance.now() - started)
        ctx.drawImage(gl.canvas, x, y, w, h)
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer())
    let s = ''
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768))
    return { png: btoa(s), missing: [...missing], cost, gpu: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL), error: gl.getError(), units: gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) }
}, { source, shots, w, h, sheet, scale: Number(opt('scale', 0.6)) }).catch(e => ({ failed: e.message }))
await browser.close()
if (result.failed) { console.error(result.failed); process.exit(1) }
writeFileSync(out, Buffer.from(result.png, 'base64'))
console.log({ ...result, png: out, cost: result.cost.map(c => +c.toFixed(1)).join(' ') })
