/**
 * hearth-dance — the dancers of the hearth: a 3D skeleton per dancer, worked out from the shared clock.
 *
 * Needs hearth-mosaic before it (reads h_time and h_scene). Every value is a pure function of the clock,
 * with no memory of past frames, so nine phones that never talk draw nine pieces of the same body.
 * Silk works the same way: a point on a ribbon is where the hand was a moment ago, plus the fall since.
 *
 * Body units: 1 = standing height, feet at y 0, x to the dancer's side, z towards the viewer.
 * Output: h_body, one block of STRIDE vec4 per dancer, already in scene units. Layout in `pack`.
 */

const TAU = Math.PI * 2
const RIBBON = 14
export const STRIDE = 28 + RIBBON * 2
export const DANCERS = 3

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const len = (a) => Math.hypot(a[0], a[1], a[2])
const unit = (a) => mul(a, 1 / (len(a) || 1e-6))
const mix = (a, b, k) => a + (b - a) * k
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const ease = (x) => { const c = clamp(x); return c * c * c * (c * (c * 6 - 15) + 10) }
const turn = (v, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw)
    return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]
}
const lean = (v, roll) => {
    const c = Math.cos(roll), s = Math.sin(roll)
    return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]
}

// A limb slows into full stretch and never quite gets there, so the joint cannot snap straight.
const softReach = (d, full) => {
    const from = full * 0.86, room = full * 0.125
    return d < from ? d : from + room * (1 - Math.exp(-(d - from) / room))
}

// Elbow or knee of a two-bone limb. `pole` is the way the joint points.
const joint = (root, tip, upper, lower, pole) => {
    const reach = sub(tip, root)
    const d = softReach(Math.max(len(reach), 0.04), upper + lower)
    const dir = unit(reach)
    const along = (upper * upper - lower * lower + d * d) / (2 * d)
    const out = Math.sqrt(Math.max(0, upper * upper - along * along))
    const side = unit(sub(pole, mul(dir, dot(pole, dir))))
    return { mid: add(root, add(mul(dir, along), mul(side, out))), tip: add(root, mul(dir, d)) }
}

const UPPER_ARM = 0.158, FOREARM = 0.138, HAND = 0.082, THIGH = 0.234, SHIN = 0.23

// Wrist targets from the shoulder, written for the dancer's left arm (x outwards). The right arm mirrors x.
const HIGH = [-0.035, 0.262, 0.05]
const CROWN = [0.045, 0.245, 0.06]
const WIDE = [0.268, 0.035, 0.06]
const LOW = [0.2, -0.165, 0.08]
const HIP = [0.085, -0.225, 0.095]
const HEART = [-0.09, -0.045, 0.2]
const ACROSS = [-0.15, 0.13, 0.17]
const SHOULDERS = [0.225, 0.0, -0.05]
const DIAGONAL = [0.17, 0.225, 0.02]

const ACT_SECONDS = 48
let TEMPO = 1.7 // beats a second; ?bpm= sets it, and every phone must carry the same one
const HOLD = 4
const PHRASE = 24

const DANCES = {
    line: [[SHOULDERS, SHOULDERS]],
    whirl: [[DIAGONAL, LOW], [CROWN, CROWN], [WIDE, HIGH], [WIDE, WIDE], [HIGH, WIDE], [LOW, DIAGONAL]],
    veil: [[CROWN, CROWN], [HIGH, WIDE], [WIDE, WIDE], [WIDE, HIGH], [HIGH, HIP], [DIAGONAL, LOW], [HIGH, HIGH], [LOW, DIAGONAL]],
    lamp: [[HEART, HIGH], [WIDE, HIGH], [WIDE, WIDE], [HIGH, HEART], [HIGH, WIDE], [CROWN, CROWN], [HIP, HIGH], [ACROSS, DIAGONAL]],
    ribbon: [[DIAGONAL, LOW], [ACROSS, DIAGONAL], [WIDE, HIGH], [LOW, DIAGONAL], [DIAGONAL, ACROSS], [HIGH, WIDE], [CROWN, CROWN], [WIDE, WIDE]],
}

// The evening, one act after another, the same on every phone. `spots` puts dancer i on the court at a
// moment: x across the picture, depth from -1 (behind the fire) to 1 (in front of it), yaw.
const ACTS = [
    {
        name: 'solo', dances: ['veil', 'lamp', 'ribbon'], turns: 1, silk: [1.2, 0.8, 1.2],
        spots: (i, t, w) => [{ x: 0, depth: 1, yaw: 0 }, { x: -w, depth: -0.1, yaw: 0.35 }, { x: w, depth: -0.1, yaw: -0.35 }][i],
    },
    {
        name: 'circle', dances: ['lamp', 'veil', 'ribbon'], turns: 1, silk: [1.4, 1.4, 1.4],
        spots: (i, t, w) => {
            const round = t * TAU / 26 + i * TAU / 3
            return { x: 1.06 * w * Math.sin(round), depth: 0.95 * Math.cos(round), yaw: 0.9 * Math.cos(round) }
        },
    },
    {
        name: 'line', dances: ['line', 'line', 'line'], turns: 0, silk: [0, 0, 0],
        spots: (i, t, w) => ({ x: [0, -1, 1][i] * w * 0.9 + 0.06 * Math.sin(t * TEMPO * Math.PI / 4), depth: 0.12, yaw: 0 }),
    },
    {
        name: 'whirl', dances: ['whirl', 'whirl', 'whirl'], turns: 3, silk: [1, 1, 1],
        spots: (i, t, w) => {
            const round = t * TAU / 40 + i * TAU / 3
            return { x: w * Math.sin(round), depth: 0.3 + 0.6 * Math.cos(round), yaw: 0 }
        },
    },
    {
        name: 'silks', dances: ['ribbon', 'veil', 'veil'], turns: 1, silk: [1.8, 1.4, 1.4],
        spots: (i, t, w) => [{ x: 0.05 * Math.sin(t * 0.4), depth: 0.85, yaw: 0 }, { x: -w, depth: 0.25, yaw: 0.5 }, { x: w, depth: 0.25, yaw: -0.5 }][i],
    },
]
const actAt = (time) => ACTS[((Math.floor(time / ACT_SECONDS) % ACTS.length) + ACTS.length) % ACTS.length]

const between = (time, read) => {
    const into = ease((time / ACT_SECONDS - Math.floor(time / ACT_SECONDS)) * ACT_SECONDS / 8)
    const next = read(actAt(time))
    return into >= 1 ? next : mix(read(actAt(time - ACT_SECONDS)), next, into)
}
const spotAt = (time, i, w) => ({
    x: between(time, act => act.spots(i, time, w).x),
    depth: between(time, act => act.spots(i, time, w).depth),
    yaw: between(time, act => act.spots(i, time, w).yaw),
})

const armTarget = (d, beat, side) => {
    const step = beat / HOLD
    const i = Math.floor(step)
    const k = ease((step - i) * 1.55 - 0.25 - (side > 0 ? 0 : 0.12))
    const at = (n) => {
        const poses = DANCES[actAt((n * HOLD - d.beat) / TEMPO).dances[d.index]]
        return poses[((n % poses.length) + poses.length) % poses.length][side > 0 ? 0 : 1]
    }
    const a = at(i), b = at(i + 1)
    return mul(unit(mix3(a, b, k)), mix(len(a), len(b), k))
}

// Where every joint is at one instant.
const pose = (time, d) => {
    const beat = time * TEMPO + d.beat
    const spot = spotAt(time, d.index, d.width)
    const sway = Math.sin(Math.PI * beat * 0.5)
    const swayNext = Math.cos(Math.PI * beat * 0.5)
    const pulse = Math.sin(Math.PI * beat)

    const phrase = Math.floor(beat / PHRASE)
    const turns = actAt(((phrase + 0.9) * PHRASE - d.beat) / TEMPO).turns
    const window = 2 + 3.4 * turns
    const spin = ease((beat - (phrase + 1) * PHRASE + window + 0.4) / window)
    const spinning = turns ? Math.sin(Math.PI * spin) : 0
    const yaw = spot.yaw + 0.5 * Math.sin(time * 0.31 + d.beat) + (phrase % 2 ? -1 : 1) * TAU * turns * spin

    const calm = 1 - 0.65 * spinning
    const base = [0.05 * Math.sin(time * 0.23 + d.beat * 1.7), 0, 0]

    const hipX = 0.042 * sway * calm
    const dip = 0.018 + 0.012 * pulse * calm + 0.02 * spinning
    const hip = [hipX, 0.535 - dip, 0.02 * pulse * calm]
    const hipRoll = 0.19 * swayNext * calm
    const hipYaw = 0.28 * swayNext * calm
    const waist = [hipX * 0.35, 0.632 - dip, 0.012]
    const chest = [-0.018 * sway * calm, 0.742 - dip * 0.9 + 0.006 * pulse, 0.018 + 0.014 * swayNext]
    const chestRoll = -0.1 * sway * calm + 0.12 * Math.sin(time * 0.4 + d.beat)
    const chestYaw = -0.2 * swayNext * calm

    const inBody = (v) => add(base, turn(v, yaw))
    const onHips = (v) => add(hip, turn(lean(v, hipRoll), hipYaw))
    const onChest = (v) => add(chest, turn(lean(v, chestRoll), chestYaw))

    const neck = onChest([0, 0.092, -0.008])
    const headTilt = -0.55 * chestRoll + 0.1 * Math.sin(time * 0.7 + 1)
    const gaze = 0.35 * Math.sin(time * 0.43 + d.beat) - chestYaw * 0.5
    const head = add(neck, lean([0, 0.106, 0.008], headTilt))
    const face = add(head, turn(lean([0, -0.034, 0.024], headTilt), gaze))

    const arm = (side) => {
        const shoulder = onChest([0.076 * side, 0.058, 0])
        const wave = Math.PI * beat * 0.5 + (side > 0 ? 0 : Math.PI * 0.8)
        const t = armTarget(d, beat, side)
        const ripple = 0.032 * Math.sin(wave)
        const wrist = add(shoulder, turn(lean([t[0] * side, t[1] + ripple, t[2]], chestRoll * 0.6), chestYaw * 0.6))
        const high = clamp((t[1] + 0.05) / 0.25)
        const pole = [side * mix(0.55, 1, high), mix(-0.75, 0.05, high) + 0.35 * Math.sin(wave + 0.9), mix(-0.35, -0.1, high)]
        const { mid, tip } = joint(shoulder, wrist, UPPER_ARM, FOREARM, pole)
        const fore = unit(sub(tip, mid))
        const bend = 0.75 * Math.cos(wave - 0.7)
        const inward = high * 0.45
        const hand = add(tip, mul(unit(add(fore, [-side * inward, bend * (1 - 0.6 * high), 0.1])), HAND))
        return { shoulder, elbow: mid, wrist: tip, hand }
    }

    const leg = (side) => {
        const socket = onHips([0.036 * side, -0.02, 0])
        const free = ease(clamp(-side * sway * 1.05)) * calm
        const reachOut = d.stride * free
        const rise = 0.028 + 0.02 * spinning
        const ankle = [side * (0.05 + reachOut * 0.85) + hipX * 0.25, 0.045 + rise + 0.012 * free, 0.03 + reachOut * 0.8]
        const { mid, tip } = joint(socket, ankle, THIGH, SHIN, [side * 0.35, 0, 1])
        const toe = add(tip, [side * 0.03, -0.045 - rise * 0.6, 0.062])
        return { hip: socket, knee: mid, ankle: tip, toe }
    }

    const L = arm(1), R = arm(-1), LL = leg(1), RL = leg(-1)
    const all = { hip, waist, chest, neck, head, face }
    for (const k in all) all[k] = inBody(all[k])
    for (const [name, limb] of [['armL', L], ['armR', R], ['legL', LL], ['legR', RL]]) {
        all[name] = {}
        for (const k in limb) all[name][k] = inBody(limb[k])
    }
    return { ...all, spot, yaw, hipRoll, hipYaw, chestYaw, base }
}

// Hair, skirt and silk only need where the body was. Those poses are worked out once on a fixed grid of
// moments and blended between, so the cost per frame is about one new pose. The grid is part of the clock,
// so a phone that joins late remembers exactly what the others do.
const GRID = 30
const memories = new Map()
const remembered = (tick, d) => {
    const key = tick * 4 + d.index
    let kept = memories.get(key)
    if (!kept) {
        if (memories.size > 600) memories.clear()
        const { spot, yaw, hip, head, armL, armR } = pose(tick / GRID, d)
        kept = { x: spot.x, yaw, hip, head, armL: armL.hand, armR: armR.hand }
        memories.set(key, kept)
    }
    return kept
}
const recall = (time, d) => {
    const tick = Math.floor(time * GRID)
    const k = time * GRID - tick
    const a = remembered(tick, d), b = remembered(tick + 1, d)
    return {
        x: mix(a.x, b.x, k),
        yaw: Math.abs(b.yaw - a.yaw) > Math.PI ? b.yaw : mix(a.yaw, b.yaw, k),
        hip: mix3(a.hip, b.hip, k), head: mix3(a.head, b.head, k),
        armL: mix3(a.armL, b.armL, k), armR: mix3(a.armR, b.armR, k),
    }
}

// Half-width of an elliptical trunk seen after a turn.
const girth = (wide, deep, yaw) => Math.hypot(wide * Math.cos(yaw), deep * Math.sin(yaw))

const TILT = 0.13
const near = (depth) => (depth + 1) / 2
const pack = (out, slot, d, now, time) => {
    const size = d.size * mix(0.5, 0.94, near(now.spot.depth))
    const ground = mix(-0.488, -0.632, near(now.spot.depth))
    const cosT = Math.cos(TILT), sinT = Math.sin(TILT)
    const flat = (v, x) => [x + v[0] * size, ground + (v[1] * cosT - v[2] * sinT) * size]
    let at = slot * STRIDE * 4
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    const put = (v, r, w = v[2], x0 = now.spot.x) => {
        const [x, y] = flat(v, x0)
        const reach = r * size
        box[0] = Math.min(box[0], x - reach); box[1] = Math.min(box[1], y - reach)
        box[2] = Math.max(box[2], x + reach); box[3] = Math.max(box[3], y + reach)
        out[at++] = x; out[at++] = y; out[at++] = reach; out[at++] = w
    }
    const chestTurn = now.yaw + now.chestYaw, hipTurn = now.yaw + now.hipYaw

    put(now.head, 0.0365)                                    // 0
    put(now.face, 0.0168)                                    // 1
    put(now.neck, 0.0175)                                    // 2
    put(now.chest, girth(0.059, 0.046, chestTurn))          // 3
    put(now.waist, girth(0.041, 0.035, now.yaw))             // 4
    put(now.hip, girth(0.066, 0.057, hipTurn))              // 5
    for (const a of [now.armL, now.armR]) {                 // 6..9, 10..13
        put(a.shoulder, 0.0215); put(a.elbow, 0.0148); put(a.wrist, 0.0092); put(a.hand, 0.0045)
    }
    for (const l of [now.legL, now.legR]) {                 // 14..17, 18..21
        put(l.hip, 0.042); put(l.knee, 0.034); put(l.ankle, 0.0165); put(l.toe, 0.0085)
    }
    for (let i = 0; i < 3; i++) {                           // 22..24 hair, falling behind the head
        const then = recall(time - 0.02 - 0.13 * i, d)
        const back = turn([0, 0.012 - 0.1 * i, -0.03 - 0.022 * i], then.yaw)
        put(add(then.head, back), [0.03, 0.021, 0.005][i], undefined, then.x)
    }
    const lag = recall(time - 0.16, d), lagMore = recall(time - 0.3, d)
    const turned = now.yaw - lagMore.yaw
    const whirl = Math.abs(turned - TAU * Math.round(turned / TAU)) / 0.3
    const flare = clamp(whirl / 5) * d.flare
    const hem = [mix(lag.hip[0], lagMore.hip[0], 0.6), d.hemY + 0.12 * flare, 0]
    put(hem, d.hem * (1 + 0.75 * flare), flare)             // 25 skirt hem
    out[at++] = now.yaw % TAU; out[at++] = now.hipRoll; out[at++] = d.costume; out[at++] = size // 26
    const boxAt = at
    at += 4                                                 // 27 bounds of the body, then two ribbons
    const bounds = [...box]

    const silk = between(time, act => act.silk[d.index])
    const past = Array.from({ length: RIBBON + 1 }, (_, i) => recall(time - silk * i / (RIBBON - 1), d))
    for (const [side, name] of [[1, 'armL'], [-1, 'armR']]) {
        for (let i = 0; i < RIBBON; i++) {
            const k = i / (RIBBON - 1)
            const age = k * silk
            const then = past[i]
            const neighbours = mul(add(past[Math.max(0, i - 1)][name], past[i + 1][name]), 0.5)
            const hand = i ? mix3(then[name], neighbours, 0.6) : now[name].hand
            const drift = [
                side * 0.1 * age + 0.03 * k * Math.sin(time * 2.1 - i * 0.75 + side),
                -0.2 * age - 0.12 * age * age + 0.022 * k * Math.sin(time * 1.7 - i * 0.9 + side * 2),
                0,
            ]
            const twist = Math.abs(Math.cos(i * 0.42 - time * 1.3 + side))
            put(add(hand, drift), d.silkWidth * Math.min(1, silk / 0.5) * (0.16 + 0.84 * twist) * (0.12 + 0.88 * ease(k * 2.6)) * Math.sqrt(1 - 0.93 * k), twist, then.x)
        }
    }
    out[boxAt] = bounds[0]; out[boxAt + 1] = bounds[1]; out[boxAt + 2] = bounds[2]; out[boxAt + 3] = bounds[3]
    return box
}

// One size of dancer whatever the mosaic; a wider picture only spreads them out.
const TROUPE = [
    { beat: 0, stride: 0.04, flare: 1, hem: 0.19, hemY: 0.075, silkWidth: 0.05, costume: 0, size: 1 },
    { beat: 8, stride: 0.03, flare: 1, hem: 0.18, hemY: 0.075, silkWidth: 0.045, costume: 1, size: 0.96 },
    { beat: 16, stride: 0.1, flare: 0.4, hem: 0.115, hemY: 0.36, silkWidth: 0.036, costume: 2, size: 1.03 },
].map((dancer, index) => ({ ...dancer, index }))

const FIRE_DEPTH = -0.3

export function make() {
    const body = new Float32Array(DANCERS * STRIDE * 4)
    const reach = new Float32Array(DANCERS * 4)
    const bpm = parseFloat(new URLSearchParams(globalThis.location?.search ?? '').get('bpm'))
    if (bpm > 0) TEMPO = bpm / 60 / 2 ** Math.round(Math.log2(bpm / 60 / 1.7))
    let ahead = 0
    let last = performance.now()
    return (features) => {
        // A phone showing the whole picture answers to nobody, so loud music hurries its dancers along.
        // A tile must stay on the shared clock: any head start melts away once a spot is claimed.
        const now = performance.now()
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        const alone = !features.h_scene?.[1]
        if (alone) ahead += dt * 0.9 * clamp(((features.h_heat ?? 0) - 0.48) / 0.4)
        else ahead *= Math.exp(-dt * 1.5)
        const time = (features.h_time ?? 0) + ahead
        const width = Math.min(0.95, Math.max(0.31, (features.h_scene?.[0] ?? 0.46) * 0.7))
        const cast = TROUPE
            .map(dancer => ({ ...dancer, width }))
            .map(d => ({ d, now: pose(time, d) }))
            .sort((a, b) => a.now.spot.depth - b.now.spot.depth)
        cast.forEach(({ d, now }, slot) => reach.set(pack(body, slot, d, now, time), slot * 4))
        const behind = cast.filter(({ now }) => now.spot.depth < FIRE_DEPTH).length
        return { h_body: body, h_reach: reach, h_behind: behind }
    }
}
