// Seconds from opening the page to the first picture that is not black, each from a cold browser.
// node scripts/hearth-silk-first-picture.mjs <base url> 1 2 '3&tile=8'
import { chromium } from 'playwright'
const [base, ...scenes] = process.argv.slice(2)
for (const n of scenes) {
    const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' })
    const [scene, ...extra] = n.split('&')
    const start = Date.now()
    await page.goto(`${base}/?shader=redaphid/wip/the-hearth/silk-${scene}&noaudio=true&controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-silk-${scene}&grid=0${extra.map(e => `&${e}`).join('')}`, { waitUntil: 'commit' })
    while ((await page.screenshot()).length < 40000 && Date.now() - start < 40000) await page.waitForTimeout(100)
    console.log(n, ((Date.now() - start) / 1000).toFixed(1), 's')
    await browser.close()
}
