/**
 * hearth-mosaic — which piece of the hearth this phone draws, and what time it is there.
 *
 * Load after wavelet-ease and before hearth-dance:
 *   ?shader=redaphid/wip/the-hearth/1&wavelet=true
 *     &controller=wavelet-ease&controller=hearth-mosaic&controller=hearth-dance
 *
 * URL settings
 *   tile=1..N   this phone's spot, counted left to right, top to bottom. Absent: whole scene plus the grid.
 *   cols, rows  mosaic size (3 x 3)
 *   gap         dead space between two screens, as a share of one screen's width (0.08)
 *   grid=0      whole scene without the "tap your spot" grid. On a landscape screen (a projector) the scene
 *               widens to fill it instead of standing in the middle.
 *   clock       hold the shared clock at this many seconds (tests and stills)
 *
 * There is no pairing. Every phone works out the same scene from the same clock, so nothing here may
 * depend on the microphone. The scene is 2 units tall, centred on 0,0; width follows cols and rows.
 */

const CELL_ASPECT = 0.45 // width / height of one spot: a tall phone in fullscreen
export const DAY = 86400

export const layoutOf = ({ cols, rows, gap }) => {
    const cellH = 2 / (rows + (rows - 1) * gap * CELL_ASPECT)
    const cellW = cellH * CELL_ASPECT
    const space = cellW * gap
    return { cols, rows, cellW, cellH, space, width: cols * cellW + (cols - 1) * space, height: 2 }
}

export const viewOf = (layout, tile) => {
    if (!tile) return [0, 0, layout.width, layout.height]
    const index = Math.min(layout.cols * layout.rows, Math.max(1, Math.round(tile))) - 1
    const col = index % layout.cols
    const row = Math.floor(index / layout.cols)
    return [
        -layout.width / 2 + layout.cellW / 2 + col * (layout.cellW + layout.space),
        layout.height / 2 - layout.cellH / 2 - row * (layout.cellH + layout.space),
        layout.cellW,
        layout.cellH,
    ]
}

// Every answer from the site carries the server's time in its Date header, cut down to whole seconds. One
// answer bounds this phone's error to a one-second window, so each request is timed to land where the
// second should tick over and halves what is left, down to about half a round trip.
// It must be a HEAD request: the site's service worker answers every GET from its cache, hours old at worst.
const readServerSecond = async () => {
    const sent = Date.now()
    const start = performance.now()
    const response = await fetch('/favicon.ico', { method: 'HEAD', cache: 'no-store' })
    const trip = performance.now() - start
    const second = Date.parse(response.headers.get('date') ?? '')
    if (!Number.isFinite(second) || Number(response.headers.get('age') ?? 0) > 0) throw new Error('no fresh server time')
    return { second, trip, local: sent + trip / 2 }
}

const SERVERS_DISAGREE_MS = 60 // two edge machines may differ by a little; more than this means a stale answer

const measureOnce = async (samples) => {
    let low = -Infinity
    let high = Infinity
    let trip = 0
    for (let i = 0; i < samples; i++) {
        if (i) {
            const wait = (2000 - ((Date.now() + trip / 2 + (low + high) / 2) % 1000)) % 1000
            await new Promise(resolve => setTimeout(resolve, wait))
        }
        const answer = await readServerSecond()
        trip = answer.trip
        low = Math.max(low, answer.second - answer.local - trip / 2)
        high = Math.min(high, answer.second + 1000 - answer.local + trip / 2)
        if (low - high > SERVERS_DISAGREE_MS) return null
        if (low >= high) break
    }
    return { offset: (low + high) / 2, spread: Math.abs(high - low), trip }
}

// A set of answers that contradict each other is thrown away whole. After three, the phone's own clock stands.
const measureOffset = async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
        const clock = await measureOnce(9)
        if (clock) return clock
    }
    throw new Error('server time kept contradicting itself')
}

const setInUrl = (tile) => {
    const url = new URL(location.href)
    if (tile) url.searchParams.set('tile', tile)
    else url.searchParams.delete('tile')
    history.replaceState(history.state, '', url)
}

const STYLE = `
.hearth-grid{position:fixed;inset:0;z-index:5;transition:opacity 1.2s;font:500 15px/1.2 Georgia,serif;color:#ffd58a}
.hearth-grid button{position:absolute;margin:0;padding:0;border:1px solid rgba(255,200,110,.5);border-radius:10px;background:none;color:inherit;font:inherit;
 display:grid;place-items:center;-webkit-tap-highlight-color:transparent;touch-action:manipulation;cursor:pointer}
.hearth-grid button:active{background:rgba(255,180,80,.25)}
.hearth-grid p{position:absolute;left:0;right:0;top:max(14px,env(safe-area-inset-top));margin:0;text-align:center;pointer-events:none;text-shadow:0 0 8px #000,0 0 3px #000}
.hearth-grid.quiet{opacity:.22}
.hearth-move{position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:5;padding:12px 20px;border-radius:24px;
 border:1px solid rgba(255,200,110,.6);background:rgba(8,12,34,.8);color:#ffd58a;font:500 15px Georgia,serif;opacity:0;pointer-events:none;transition:opacity .4s}
.hearth-move.on{opacity:1;pointer-events:auto}`

const makeGrid = ({ layout, isWhole, claim, release }) => {
    const style = document.createElement('style')
    style.textContent = STYLE
    document.head.append(style)

    const grid = document.createElement('div')
    grid.className = 'hearth-grid'
    const hint = document.createElement('p')
    hint.textContent = 'tap your spot'
    grid.append(hint)
    const spots = Array.from({ length: layout.cols * layout.rows }, (_, i) => {
        const spot = document.createElement('button')
        spot.textContent = i + 1
        spot.setAttribute('aria-label', `spot ${i + 1}`)
        spot.onclick = () => claim(i + 1)
        grid.append(spot)
        return spot
    })

    const place = () => {
        const scale = Math.min(innerWidth / layout.width, innerHeight / layout.height)
        spots.forEach((spot, i) => {
            const [x, y, w, h] = viewOf(layout, i + 1)
            Object.assign(spot.style, {
                left: `${innerWidth / 2 + (x - w / 2) * scale}px`, top: `${innerHeight / 2 - (y + h / 2) * scale}px`,
                width: `${w * scale}px`, height: `${h * scale}px`,
            })
        })
    }

    const move = document.createElement('button')
    move.className = 'hearth-move'
    move.textContent = 'change spot'
    move.onclick = () => release()

    let timer
    const show = () => {
        clearTimeout(timer)
        grid.style.display = isWhole() ? '' : 'none'
        grid.classList.remove('quiet')
        move.classList.remove('on')
        if (isWhole()) timer = setTimeout(() => grid.classList.add('quiet'), 5000)
    }
    document.getElementById('visualizer')?.addEventListener('click', () => {
        if (isWhole()) return
        clearTimeout(timer)
        move.classList.add('on')
        timer = setTimeout(() => move.classList.remove('on'), 3000)
    })
    addEventListener('resize', place)
    place()
    document.body.append(grid, move)
    show()
    return show
}

// What the shader needs to place itself: the view, and half the width of the whole scene.
export const stageOf = (layout, tile, projector, aspect) => {
    if (tile) return { view: viewOf(layout, tile), half: layout.width / 2 }
    if (!projector || aspect * 2 <= layout.width) return { view: viewOf(layout, 0), half: layout.width / 2 }
    return { view: [0, 0, aspect * 2, 2], half: aspect }
}

export function make(cranes) {
    const params = new URLSearchParams(location.search)
    const number = (name, fallback) => {
        const value = parseFloat(params.get(name))
        return Number.isFinite(value) ? value : fallback
    }
    const layout = layoutOf({ cols: Math.max(1, number('cols', 3)), rows: Math.max(1, number('rows', 3)), gap: number('gap', 0.08) })
    const held = number('clock', null)
    let tile = number('tile', 0)

    let offset = 0
    let measured = 0
    let lastFrame = performance.now()
    if (held === null) {
        measureOffset().then(clock => {
            measured = clock.offset
            cranes.hearthClock = clock
            if (Math.abs(measured) > 1000) offset = measured
        }).catch(error => { cranes.hearthClock = { offset: 0, fallback: error.message } })
    }
    // Small corrections glide in at a tenth of real speed, so nobody sees a dancer jump.
    const sharedSeconds = () => {
        const now = performance.now()
        const step = (now - lastFrame) * 0.1
        lastFrame = now
        offset += Math.max(-step, Math.min(step, measured - offset))
        return ((Date.now() + offset) / 1000) % DAY
    }

    const projector = params.get('grid') === '0' || params.get('embed') === 'true'
    if (!projector) {
        let show
        const choose = (next) => {
            tile = next
            setInUrl(next)
            show()
        }
        show = makeGrid({
            layout,
            isWhole: () => !tile,
            claim: (next) => {
                choose(next)
                document.documentElement.requestFullscreen?.().catch(() => { /* iPhone has no page fullscreen */ })
                cranes.audioContext?.resume()
            },
            release: () => choose(0),
        })
    }

    // Scroll positions are wrapped here, in doubles: a day of seconds times a rate is too coarse for a phone's floats.
    return () => {
        const time = held ?? sharedSeconds()
        const { view, half } = stageOf(layout, tile, projector, innerWidth / innerHeight)
        return {
            h_time: time,
            h_scroll: [(time * 1.15) % 256, (time * 0.35) % 256, (time * 0.11) % 256, time % (Math.PI * 64)],
            h_view: view,
            h_scene: [half, tile ? 1 : 0],
        }
    }
}
