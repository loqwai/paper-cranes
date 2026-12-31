/**
 * hearth-silk-body — one clothed dancer, solved from a clock and nothing else.
 *
 * Imported by the hearth-silk-* controllers. dancerAt(seconds) is pure: every phone gets the same body
 * for the same second. Cloth lags because it reads the same body a little earlier in time.
 *
 * Dancer space: feet at y = 0, about 1.7 tall, x to the viewer's right, z towards the viewer.
 */

const RAD = Math.PI / 180
export const mix = (a, b, t) => a + (b - a) * t
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const smooth = (lo, hi, x) => { const t = clamp((x - lo) / (hi - lo)); return t * t * (3 - 2 * t) }
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

export const POSE_SECONDS = 2.25

// One phrase. Arm angles are drawn as the viewer sees them: 0 straight out, 90 up, -90 down, past 90 crosses over the head.
// Columns: turn face | hipX dip lean arch tilt | right upper, fore, hand | left upper, fore, hand
export const PHRASE = [
    [0, 15, 0.095, 0.03, 8, 4, 10, 52, 98, 140, -28, 8, 48],
    [0, -30, -0.108, 0.05, -10, 6, -12, 12, -14, 38, 50, 96, 142],
    [0, -72, -0.041, 0.03, -4, -11, 3, 62, 84, 60, 26, 48, 84],
    [0, -20, 0.108, 0.07, 14, 2, 14, -34, 14, 62, 58, 118, 150],
    [0, 30, -0.095, 0.03, -12, 4, -10, 56, 112, 150, 54, 108, 146],
    [150, 20, 0.000, 0.0, 0, 0, 0, 22, 34, 58, 18, 30, 54],
    [360, 40, 0.081, 0.06, 10, 8, 10, 6, -20, 30, 8, 40, 80],
    [360, 76, 0.041, 0.03, 4, -13, 4, 30, 52, 88, 66, 88, 62],
]
const TURN = 0

const phraseKey = (k, c) => {
    const n = PHRASE.length
    return PHRASE[((k % n) + n) % n][c] + (c === TURN ? 360 * Math.floor(k / n) : 0)
}

const channelsAt = (seconds, key, poseSeconds) => {
    const p = seconds / poseSeconds
    const i = Math.floor(p)
    const f = p - i
    return PHRASE[0].map((_, c) => {
        const [a, b, d, e] = [key(i - 1, c), key(i, c), key(i + 1, c), key(i + 2, c)]
        const m0 = (d - a) * 0.5
        const m1 = (e - b) * 0.5
        const f2 = f * f
        const f3 = f2 * f
        return (2 * f3 - 3 * f2 + 1) * b + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * d + (f3 - f2) * m1
    })
}

const spin = ([x, y, z], turn) => {
    const c = Math.cos(turn)
    const s = Math.sin(turn)
    return [x * c + z * s, y, -x * s + z * c]
}

const solveFrame = (seconds, key, poseSeconds) => {
    const now = channelsAt(seconds, key, poseSeconds)
    const fore = channelsAt(seconds - 0.14, key, poseSeconds)
    const hand = channelsAt(seconds - 0.3, key, poseSeconds)
    const [turnDeg, faceDeg, hipX, dip, lean, arch, tilt] = now
    const turn = turnDeg * RAD
    const face = faceDeg * RAD
    const front = [Math.sin(face), 0, Math.cos(face)]
    const side = [Math.cos(face), 0, -Math.sin(face)]
    const breathe = Math.sin(seconds * 1.7) * 0.004

    const up = (leanDeg, archDeg) => {
        const l = Math.sin(leanDeg * RAD)
        const a = Math.sin(archDeg * RAD)
        const v = [l + front[0] * a, Math.sqrt(Math.max(0.05, 1 - l * l - a * a)), front[2] * a]
        return v
    }
    const pelvis = [hipX * 0.62, 0.97 - dip, 0]
    const waist = add(pelvis, up(-lean * 0.7, arch * 0.15), 0.13)
    const chest = add(waist, up(lean * 0.4, arch * 0.75), 0.2)
    const neck = add(chest, up(lean, arch), 0.175 + breathe)
    const headUp = up(lean + tilt, arch * 1.25)
    const head = add(neck, headUp, 0.162)

    const arm = (sign, c) => {
        const lift = Math.max(0, Math.sin(now[c] * RAD))
        const shoulder = add(add(neck, side, sign * 0.148), [0, -0.035 + lift * 0.035, 0])
        const reach = (deg, length, depth) => [sign * Math.cos(deg * RAD) * length, Math.sin(deg * RAD) * length, depth * length]
        const elbow = add(shoulder, reach(now[c], 0.24, 0.12))
        const wrist = add(elbow, reach(fore[c + 1], 0.222, 0.2))
        const palm = add(wrist, reach(mix(fore[c + 1], hand[c + 2], 0.5), 0.066, 0.1))
        const tip = add(palm, reach(hand[c + 2], 0.09, 0))
        return { shoulder, elbow, wrist, palm, tip }
    }
    const right = arm(1, 7)
    const left = arm(-1, 10)
    const turned = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, spin(v, turn)]))
    return {
        turn, face, front: spin(front, turn), side: spin(side, turn), headUp: spin(headUp, turn),
        ...turned({ pelvis, waist, chest, neck, head }), right: turned(right), left: turned(left),
    }
}

// Cloth, hair and silk read the body at some eighty past moments per drawn frame. Moments on a fixed
// 50 ms grid are solved once and kept; anything between two of them is a straight blend.
const GRID = 0.05
const KEPT = 400
const blend = (a, b, t) => {
    if (typeof a === 'number') return mix(a, b, t)
    if (Array.isArray(a)) return mix3(a, b, t)
    const out = {}
    for (const key in a) out[key] = blend(a[key], b[key], t)
    return out
}

/**
 * A dancer with moves of their own. key(k, column) gives column `column` of pose number k, in the layout of
 * PHRASE; it must be pure. Returns a function from seconds to every joint, to use alone or as dancerAt's frame.
 * Pass it a second function to read, and pay for, only one part: frame(t, b => b.right.palm).
 */
export const framesOf = (key, poseSeconds = POSE_SECONDS) => {
    const solved = new Map()
    const gridFrame = (k) => {
        let frame = solved.get(k)
        if (frame) return frame
        frame = solveFrame(k * GRID, key, poseSeconds)
        solved.set(k, frame)
        if (solved.size > KEPT) solved.delete(solved.keys().next().value)
        return frame
    }
    return (seconds, part = (joints) => joints) => {
        const k = Math.floor(seconds / GRID)
        return blend(part(gridFrame(k)), part(gridFrame(k + 1)), seconds / GRID - k)
    }
}

/** Every joint at one moment. */
export const frameAt = framesOf(phraseKey)

export const NODES = 42
export const ROWS = 9

const [START, PLAIN, SLEEVE, CUFF, COAT] = [0, 1, 2, 3, 4]

/** @returns nodes [x, y, radius, how it joins the node before it], skirt rows [x, y, halfWidth, turn] */
export const dancerAt = (seconds, frame = frameAt) => {
    const b = frame(seconds)
    const nodes = []
    const put = (p, r, joined) => nodes.push([p[0], p[1], r, joined])
    const { front, side, headUp } = b

    for (const s of [1, -1]) {
        put(add(add(b.neck, side, s * 0.085), headUp, -0.075), 0.062, START)
        put(add(add(b.chest, side, s * 0.056), front, 0.014), 0.082, COAT)
        put(add(b.waist, side, s * 0.032), 0.071, COAT)
        put(add(b.pelvis, side, s * 0.066), 0.093, COAT)
    }
    put(b.right.shoulder, 0.05, START)
    put(add(b.neck, headUp, 0.004), 0.046, COAT)
    put(b.left.shoulder, 0.05, COAT)
    put(add(b.chest, front, 0.008), 0.092, START)
    put(add(b.neck, headUp, -0.03), 0.052, COAT)
    put(add(b.neck, headUp, 0.02), 0.037, PLAIN)
    put(add(b.head, headUp, -0.045), 0.036, PLAIN)

    const skull = add(b.head, headUp, 0.022)
    put(add(skull, front, -0.012), 0.084, START)
    put(add(add(b.head, headUp, -0.04), front, 0.02), 0.056, PLAIN)
    put(add(add(b.head, headUp, -0.078), front, 0.042), 0.021, PLAIN)
    put(add(add(b.head, headUp, -0.004), front, 0.066), 0.022, START)
    put(add(add(b.head, headUp, -0.02), front, 0.094), 0.008, PLAIN)
    put(add(add(skull, headUp, 0.052), front, -0.07), 0.034, START)
    put(add(add(skull, headUp, 0.07), front, -0.095), 0.042, PLAIN)

    for (const a of [b.right, b.left]) {
        put(a.shoulder, 0.056, START)
        put(mix3(a.shoulder, a.elbow, 0.5), 0.050, SLEEVE)
        put(a.elbow, 0.042, SLEEVE)
        put(mix3(a.elbow, a.wrist, 0.45), 0.045, SLEEVE)
        put(mix3(a.elbow, a.wrist, 0.93), 0.066, CUFF)
        put(mix3(a.elbow, a.wrist, 0.75), 0.022, START)
        put(a.wrist, 0.0185, PLAIN)
        put(a.palm, 0.021, PLAIN)
        put(mix3(a.palm, a.tip, 0.5), 0.0125, PLAIN)
        put(a.tip, 0.005, PLAIN)
    }

    const skirt = Array.from({ length: ROWS }, (_, i) => {
        const v = i / (ROWS - 1)
        const past = i ? frame(seconds - v * 0.5) : b
        const later = frame(seconds - v * 0.5 - 0.1)
        const whirl = clamp((past.turn - later.turn) / 0.1 / 7)
        const hip = smooth(0, 0.2, v)
        const flare = mix(0.094, 0.166, hip) + 0.012 * smooth(0.2, 0.55, v) + smooth(0.35, 1.05, v) ** 1.4 * 0.24 + v ** 1.4 * 0.40 * whirl
        const knee = Math.sin(Math.PI * clamp((v - 0.1) / 0.8)) * past.pelvis[0] * 0.8
        return [
            mix(b.waist[0], past.pelvis[0], smooth(0, 0.25, v)) * mix(1, 0.35, smooth(0.35, 1, v)) + knee,
            mix(b.waist[1] - 0.015, 0.05 + 0.26 * whirl, v),
            flare,
            past.turn + past.face,
        ]
    })
    return { ...b, nodes, skirt }
}
