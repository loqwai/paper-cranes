// Opens deployed scenes as a phone would and reports errors, missing uniforms and frame rate.
// [VIEW=1920x1080] node scripts/hearth-silk-live.mjs <base url> <out dir> 1 2 3
import { chromium } from 'playwright'
const [base, out, ...scenes] = process.argv.slice(2)
const [width, height] = (process.env.VIEW ?? '412x915').split('x').map(Number)
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const n of scenes) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width > height ? 1 : 2, serviceWorkers: 'block' })
    const errors = []
    page.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 200)))
    page.on('pageerror', e => errors.push(e.message))
    const [scene, extra = ''] = n.split('&tile')
    await page.goto(`${base}/?shader=redaphid/wip/the-hearth/silk-${scene}&noaudio=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-silk-${scene}&grid=0${extra && `&tile${extra}`}`)
    // Frames are counted even while the shader compiles behind a black screen, so wait for a real picture.
    const opened = Date.now()
    while ((await page.screenshot()).length < 40000 && Date.now() - opened < 30000) await page.waitForTimeout(200)
    await page.waitForTimeout(1500)
    const seen = await page.evaluate(async () => {
        const before = window.cranes.frameCount
        await new Promise(r => setTimeout(r, 1000))
        return { frames: window.cranes.frameCount - before, error: window.cranes.error?.message, time: window.cranes.controllerFeatures.hs_time, canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height] }
    })
    await page.screenshot({ path: `${out}/live-${scene}-${width}.png` })
    console.log(n, JSON.stringify(seen), errors)
    await page.close()
}
await browser.close()
