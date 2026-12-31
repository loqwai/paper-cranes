/**
 * hearth-dance — three dancers and an evening of five dances, worked out from the shared clock.
 *
 * Needs hearth-mosaic before it (h_time, h_scene). The figure is the series' shared body, hearth-silk-body;
 * this file decides who stands where and what each one does. Everything is a pure function of the clock, so
 * phones that never talk draw pieces of the same bodies. A scarf is the hand's own path a moment ago.
 */
import { dancerAt, framesOf, mix, clamp, smooth, PHRASE } from './hearth-silk-body.js'
import { dancerUniforms } from './hearth-silk-cloth.js'

const TAU = Math.PI * 2
const ACT_SECONDS = 48
const POSES_IN_ACT = 24
const POSE = ACT_SECONDS / POSES_IN_ACT
const ROWS = 8
const TURN = 0
export const DANCERS = 3
export const RIBBON = 12
const TALL = 1.7

// Poses in the layout of PHRASE:
// turn face | hipX dip lean arch tilt | right upper, fore, hand | left upper, fore, hand
const LAMP = [
    [0, -20, 0.080, 0.03, 6, 3, 6, 66, 110, 150, -20, -4, 26],
    [0, -52, -0.080, 0.05, -7, 4, -6, 58, 104, 146, -50, -112, -140],
    [0, 20, 0.085, 0.03, 7, 0, 5, 20, 42, 74, 42, 86, 124],
    [0, 58, -0.060, 0.06, -5, -8, 4, 8, -12, 24, 72, 108, 140],
    [0, 10, 0.095, 0.04, 8, 4, 8, -50, -112, -140, 62, 104, 146],
    [0, -30, -0.085, 0.03, -8, 3, -8, 12, 32, 64, 8, 30, 64],
    [150, 0, 0.000, 0.01, 0, 0, 0, 58, 104, 148, 58, 104, 148],
    [360, -10, 0.060, 0.05, 6, 6, 6, 64, 108, 148, 22, -8, 22],
]
const LINE = [
    [0, -22, 0.100, 0.02, 5, 0, 5, -4, 10, -14, -4, 10, -14],
    [0, 22, -0.100, 0.07, -5, 2, -5, -8, 14, -14, -8, 14, -14],
    [0, -22, 0.100, 0.02, 5, 0, 5, -4, 10, -14, -4, 10, -14],
    [0, 0, 0.000, 0.10, 0, -5, 0, -12, 18, -10, -12, 18, -10],
    [0, 22, -0.100, 0.02, -5, 0, -5, -4, 10, -14, -4, 10, -14],
    [0, -22, 0.100, 0.07, 5, 2, 5, -8, 14, -14, -8, 14, -14],
    [0, 22, -0.100, 0.02, -5, 0, -5, -4, 10, -14, -4, 10, -14],
    [0, 0, 0.000, 0.00, 0, 8, 0, 4, 6, -8, 4, 6, -8],
]
const WHIRL = [
    [0, 10, 0.030, 0.04, 6, 3, 10, 40, 58, 84, -16, -6, 20],
    [250, 10, 0.020, 0.02, 4, 4, 8, 52, 78, 110, -4, 6, 30],
    [530, 10, 0.000, 0.01, 0, 5, 6, 62, 100, 140, 62, 100, 140],
    [810, 0, 0.000, 0.01, 0, 5, 0, 68, 106, 146, 68, 106, 146],
    [1090, -10, -0.020, 0.02, -4, 4, -8, -4, 6, 30, 52, 78, 110],
    [1340, -10, -0.030, 0.04, -6, 3, -10, 8, 14, 30, 34, 52, 80],
    [1440, -30, -0.095, 0.08, -12, 4, -12, 12, -10, 30, 58, 104, 146],
    [1440, 24, 0.090, 0.04, 10, 6, 10, 58, 104, 146, 12, -10, 30],
]
const SWEEP = [
    [0, 30, 0.110, 0.07, 14, 6, 14, 26, 42, 66, 60, 116, 150],
    [0, -30, -0.110, 0.07, -14, 6, -14, 60, 116, 150, 26, 42, 66],
    [0, -12, 0.050, 0.01, 4, 10, 4, 74, 94, 116, 74, 94, 116],
    [0, 12, -0.050, 0.10, -4, -6, -4, -28, -16, 16, -28, -16, 16],
    [0, 40, 0.105, 0.05, 12, 4, 12, 18, 34, 60, -24, -10, 20],
    [180, 10, 0.000, 0.02, 0, 6, 0, 48, 66, 92, 48, 66, 92],
    [360, -10, -0.105, 0.05, -12, 4, -12, -24, -10, 20, 18, 34, 60],
    [360, 0, 0.060, 0.03, 6, 8, 6, 62, 100, 142, 40, 62, 90],
]
const mirrored = (phrase) => phrase.map(([turn, face, hip, dip, lean, arch, tilt, ...arms]) =>
    [turn, -face, -hip, dip, -lean, arch, -tilt, ...arms.slice(3), ...arms.slice(0, 3)])
const TURNS = { LAMP: 360, LINE: 0, WHIRL: 1440, SWEEP: 360, SOLO: 360 }
const dance = (rows, turns, start = 0) => ({ rows, turns, start })

// The evening. moves[i] is what dancer i does, starting from row `start`, which must face front.
// spots puts dancer i on the court: x across, depth from -1 (behind the fire) to 1 (in front of it).
const ACTS = [
    {
        name: 'solo', silk: [1.2, 0.8, 1.0],
        moves: [dance(PHRASE, TURNS.SOLO), dance(LAMP, TURNS.LAMP, 2), dance(mirrored(LAMP), TURNS.LAMP, 5)],
        spots: (i, t, w) => [{ x: 0, depth: 1 }, { x: -w, depth: -0.1 }, { x: w, depth: -0.1 }][i],
    },
    {
        name: 'circle', silk: [1.4, 1.4, 1.4],
        moves: [dance(LAMP, TURNS.LAMP), dance(PHRASE, TURNS.SOLO, 2), dance(mirrored(PHRASE), TURNS.SOLO, 4)],
        spots: (i, t, w) => {
            const round = t * TAU / 26 + i * TAU / 3
            return { x: 1.02 * w * Math.sin(round), depth: 0.95 * Math.cos(round) }
        },
    },
    {
        name: 'line', silk: [0, 0, 0],
        moves: [dance(LINE, TURNS.LINE), dance(LINE, TURNS.LINE), dance(LINE, TURNS.LINE)],
        spots: (i, t, w) => ({ x: [0, -1, 1][i] * mix(Math.min(w, 0.36) * 0.92, 0.56, smooth(0.45, 0.62, w)), depth: [0.4, 0.2, 0.2][i] }),
    },
    {
        name: 'whirl', silk: [1, 1, 1],
        moves: [dance(WHIRL, TURNS.WHIRL), dance(mirrored(WHIRL), TURNS.WHIRL), dance(WHIRL, TURNS.WHIRL)],
        spots: (i, t, w) => {
            const round = t * TAU / 40 + i * TAU / 3
            return { x: w * Math.sin(round), depth: 0.3 + 0.6 * Math.cos(round) }
        },
    },
    {
        name: 'silks', silk: [1.8, 1.4, 1.4],
        moves: [dance(SWEEP, TURNS.SWEEP), dance(mirrored(SWEEP), TURNS.SWEEP), dance(SWEEP, TURNS.SWEEP)],
        spots: (i, t, w) => [{ x: 0.05 * Math.sin(t * 0.4), depth: 0.9 }, { x: -w, depth: 0.1 }, { x: w, depth: 0.1 }][i],
    },
]
const wrap = (k, n) => ((k % n) + n) % n
const actAt = (time) => ACTS[wrap(Math.floor(time / ACT_SECONDS), ACTS.length)]

// How far a dancer has turned when an act begins. Always whole turns, so acts join without a jerk.
const LOOPS = POSES_IN_ACT / ROWS
const turnedBefore = (dancer, act) => {
    const evening = ACTS.reduce((sum, a) => sum + a.moves[dancer].turns * LOOPS, 0)
    const tonight = ACTS.slice(0, wrap(act, ACTS.length)).reduce((sum, a) => sum + a.moves[dancer].turns * LOOPS, 0)
    return evening * Math.floor(act / ACTS.length) + tonight
}
const keysOf = (dancer) => (k, column) => {
    const act = Math.floor(k / POSES_IN_ACT)
    const { rows, turns, start } = ACTS[wrap(act, ACTS.length)].moves[dancer]
    const step = k - act * POSES_IN_ACT + start
    const value = rows[step % ROWS][column]
    return column === TURN ? value + turns * Math.floor(step / ROWS) + turnedBefore(dancer, act) : value
}

const between = (time, read) => {
    const into = smooth(0, 9, time - Math.floor(time / ACT_SECONDS) * ACT_SECONDS)
    const next = read(actAt(time))
    return into >= 1 ? next : mix(read(actAt(time - ACT_SECONDS)), next, into)
}
const near = (depth) => (depth + 1) / 2
const placeAt = (time, i, w) => {
    const depth = between(time, act => act.spots(i, time, w).depth)
    return {
        depth,
        x: between(time, act => act.spots(i, time, w).x),
        y: mix(-0.505, -0.665, near(depth)),
        size: mix(0.31, 0.565, near(depth)) * (1 + 0.16 * smooth(0.45, 0.62, w)),
    }
}

// Two edges are enough for a scarf this narrow: a centre line, a width and how far it has turned over.
const scarf = (time, dancer, hand, length, width, place, frame, w) => {
    const points = []
    const past = Array.from({ length: RIBBON + 1 }, (_, i) => {
        const then = time - length * i / (RIBBON - 1)
        return { hand: frame(then, joints => joints[hand].palm), x: i ? placeAt(then, dancer, w).x : place.x }
    })
    const side = hand === 'right' ? 1 : -1
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < RIBBON; i++) {
        const k = i / (RIBBON - 1)
        const age = k * length
        const before = past[Math.max(0, i - 1)].hand, after = past[i + 1].hand, here = past[i].hand
        const soft = i ? 0.6 : 0
        const at = (axis) => mix(here[axis], (before[axis] + after[axis]) / 2, soft)
        const x = past[i].x + (at(0) + side * 0.17 * age + 0.05 * k * Math.sin(time * 2.1 - i * 0.9 + side)) * place.size
        const y = place.y + (at(1) - 0.34 * age - 0.2 * age * age + 0.04 * k * Math.sin(time * 1.7 - i * 1.05 + side * 2)) * place.size
        const twist = Math.abs(Math.cos(i * 0.5 - time * 1.3 + side))
        const r = width * TALL * place.size * Math.min(1, length / 0.5) * (0.22 + 0.78 * twist) * (0.12 + 0.88 * smooth(0, 0.4, k)) * Math.sqrt(1 - 0.93 * k)
        points.push(x, y, r, twist)
        box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r)
        box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r)
    }
    return { points, box }
}

const FIRE_DEPTH = -0.3

// The skirt trails the body by up to 0.6 s, so it is as fast as the fastest turn in that time.
const blurOf = (time, frame) => {
    const turns = [0, 0.2, 0.4, 0.6].map(ago => frame(time - ago, joints => joints.turn))
    const fastest = Math.max(...turns.slice(1).map((turn, i) => Math.abs(turns[i] - turn) / 0.2))
    return smooth(0.4, 1.1, fastest)
}

// Corners of the torso, head and each arm, so the shader only measures the parts near a pixel. The margin is
// wider than any blend between parts, so leaving a part out never shows.
const PARTS = [[0, 15], [15, 22], [22, 32], [32, 42]]
const partsOf = (nodes, slot, size) => PARTS.flatMap(([from, to]) => {
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = slot * 42 + from; i < slot * 42 + to; i++) {
        const [x, y, r] = [nodes[i * 4], nodes[i * 4 + 1], nodes[i * 4 + 2] + 0.05 * size]
        box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r)
        box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r)
    }
    return box
})

export function make() {
    const frames = Array.from({ length: DANCERS }, (_, i) => framesOf(keysOf(i), POSE))
    let ahead = 0
    let last = performance.now()
    return (features) => {
        // A screen showing the whole picture answers to nobody, so the dance quickens with loud music and
        // gathers itself on a drop. A tile stays on the shared clock: any head start melts away there.
        const now = performance.now()
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        const [half = 0.46, isTile = 0] = features.h_scene ?? []
        if (isTile) ahead *= Math.exp(-dt * 1.5)
        else ahead += dt * (0.7 * clamp(((features.h_heat ?? 0) - 0.42) / 0.4) + 0.5 * (features.h_swell ?? 0))
        const time = (features.h_time ?? 0) + ahead
        const w = Math.min(0.68, Math.max(0.31, half * 0.7))

        const cast = frames
            .map((frame, i) => ({ i, frame, place: placeAt(time, i, w) }))
            .sort((a, b) => a.place.depth - b.place.depth)
        const scarves = cast.map(({ i, frame, place }) => scarf(time, i, 'right', between(time, act => act.silk[i]), i ? 0.042 : 0.052, place, frame, w))
        const hero = cast.find(({ i }) => i === 0)
        scarves.push(scarf(time, 0, 'left', between(time, act => act.silk[0]), 0.052, hero.place, hero.frame, w))
        const bodies = dancerUniforms(cast.map(({ frame, place }) => ({ ...place, body: dancerAt(time, frame) })))
        return {
            ...bodies,
            h_part: cast.flatMap(({ place }, slot) => partsOf(bodies.hs_node, slot, place.size)),
            h_cast: cast.flatMap(({ i, place }) => [place.size, i, place.x, place.y]),
            h_scarf: scarves.flatMap(s => s.points),
            h_scarfBox: scarves.flatMap(s => s.box),
            h_blur: cast.map(({ frame }) => blurOf(time, frame)).concat(0),
            h_behind: cast.filter(({ place }) => place.depth < FIRE_DEPTH).length,
            h_hour: time % 3600,
        }
    }
}
