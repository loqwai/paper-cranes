/**
 * A dim ember glow over the black page while the shader compiles, which can take several seconds the first time.
 * It lies above the canvas, lets taps through, and fades once the canvas shows a picture.
 */
const GIVE_UP_SECONDS = 40

export const glowUntilPicture = (cranes) => {
    const canvas = globalThis.document?.getElementById('visualizer')
    if (!canvas) return
    const glow = document.createElement('div')
    glow.style.cssText = 'position:fixed;inset:0;z-index:5;pointer-events:none;transition:opacity 1.2s ease-out;'
        + 'background:radial-gradient(ellipse 60vmax 42vmax at 50% 88%,#6b2a0c 0%,#3a1508 28%,#140a10 62%,#070912 100%)'
    document.body.append(glow)
    const sample = Object.assign(document.createElement('canvas'), { width: 4, height: 4 }).getContext('2d', { willReadFrequently: true })
    const start = performance.now()
    const drawn = () => {
        sample.drawImage(canvas, 0, 0, 4, 4)
        return sample.getImageData(0, 0, 4, 4).data.some((v, i) => i % 4 < 3 && v > 12)
    }
    const look = () => {
        if (!drawn() && !cranes?.error && performance.now() - start < GIVE_UP_SECONDS * 1000) return void setTimeout(look, 150)
        glow.style.opacity = '0'
        setTimeout(() => glow.remove(), 1300)
    }
    look()
}
