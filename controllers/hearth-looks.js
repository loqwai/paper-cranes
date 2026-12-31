/**
 * hearth-looks — step through the plasma looks without leaving the page.
 *
 * Tap the left or right edge of the screen, or press the arrow keys. The shader is swapped in place, so
 * fullscreen, the microphone and the knobs stay as they were, and the address follows for a refresh.
 * Off while this phone is a mosaic tile or shows the "tap your spot" grid: nine phones must show one look.
 */
const FOLDER = 'redaphid/wip/the-hearth/'
export const LOOKS = [
    ['plasma-9', 'fireside fur'], ['plasma-7', 'winter poster'], ['plasma-6', 'silk drift'], ['plasma-5', 'event horizon'],
    ['plasma-8', 'living marble'], ['plasma-3', 'marble'], ['plasma-2', 'coal'], ['plasma-4', 'aurora'], ['plasma-1', 'ember'],
]

const STYLE = `
.look-edge{position:fixed;top:22%;height:56%;width:min(11vw,64px);z-index:4;border:0;padding:0;background:none;color:#ffd58a;font:300 34px/1 Georgia,serif;
 opacity:0;transition:opacity .5s;touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer}
.look-edge.on{opacity:.55}
.look-name{position:fixed;left:0;right:0;bottom:max(20px,env(safe-area-inset-bottom));z-index:4;text-align:center;pointer-events:none;
 color:#ffd58a;font:500 15px Georgia,serif;text-shadow:0 0 8px #000,0 0 3px #000;opacity:0;transition:opacity .5s}
.look-name.on{opacity:.9}`

export function make(cranes) {
    const params = new URLSearchParams(location.search)
    if (params.get('grid') !== '0' || params.has('tile') || params.get('embed') === 'true') return () => ({})

    const style = document.createElement('style')
    style.textContent = STYLE
    const name = document.createElement('div')
    name.className = 'look-name'
    const edges = [[-1, 'left', '‹', 'previous look'], [1, 'right', '›', 'next look']].map(([step, side, mark, label]) => {
        const edge = document.createElement('button')
        edge.className = 'look-edge'
        edge.style[side] = 0
        edge.textContent = mark
        edge.setAttribute('aria-label', label)
        edge.addEventListener('click', event => { event.stopPropagation(); go(step) })
        // The page counts quick taps anywhere to offer installing the app.
        edge.addEventListener('touchend', event => event.stopPropagation())
        return edge
    })
    document.head.append(style)
    document.body.append(...edges, name)

    let timer
    const hint = () => {
        clearTimeout(timer)
        const parts = [...edges, name]
        parts.forEach(part => part.classList.add('on'))
        timer = setTimeout(() => parts.forEach(part => part.classList.remove('on')), 2200)
    }

    const current = () => new URLSearchParams(location.search).get('shader')?.replace(FOLDER, '')
    let at = Math.max(0, LOOKS.findIndex(([file]) => file === current()))
    let asked = 0
    const go = async (step) => {
        at = (at + step + LOOKS.length) % LOOKS.length
        const [file, title] = LOOKS[at]
        const mine = ++asked
        name.textContent = title
        hint()
        const response = await fetch(`/shaders/${FOLDER}${file}.frag`)
        const code = await response.text()
        if (mine !== asked || !response.ok || !code.includes('void main')) return
        cranes.shader = code
        const url = new URL(location.href)
        url.searchParams.set('shader', FOLDER + file)
        // A preset in the link belongs to the look it was made for. The page reads the link once, so its knobs
        // are let go here too. A knob moved by hand since then stays.
        for (const key of [...url.searchParams.keys()].filter(key => /^knob_\d+$/.test(key))) {
            url.searchParams.delete(key)
            if (!(key in cranes.manualFeatures)) cranes.manualFeatures[key] = undefined
        }
        history.replaceState(history.state, '', url)
    }
    addEventListener('keydown', event => {
        if (event.key === 'ArrowRight') go(1)
        if (event.key === 'ArrowLeft') go(-1)
    })
    name.textContent = LOOKS[at][1]
    hint()
    return () => ({})
}
