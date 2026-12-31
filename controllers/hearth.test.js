import { describe, it, expect } from 'vitest'
import { layoutOf, stageOf, viewOf } from './hearth-mosaic.js'
import { make } from './hearth-dance.js'

describe('hearth mosaic', () => {
    it('counts tiles left to right, top to bottom, and keeps the bezel gap between them', () => {
        const layout = layoutOf({ cols: 3, rows: 3, gap: 0.08 })
        const [one, two, five, nine] = [1, 2, 5, 9].map(tile => viewOf(layout, tile))
        expect(one[0]).toBeLessThan(0)
        expect(one[1]).toBeGreaterThan(0)
        expect(five[0]).toBeCloseTo(0)
        expect(five[1]).toBeCloseTo(0)
        expect(nine[0]).toBeCloseTo(-one[0])
        expect(two[0] - one[0] - one[2]).toBeCloseTo(one[2] * 0.08)
        expect(one[1] + one[3] / 2).toBeCloseTo(1)
    })

    it('widens the scene for a landscape projector but never for a tile', () => {
        const layout = layoutOf({ cols: 3, rows: 3, gap: 0.08 })
        expect(stageOf(layout, 0, true, 16 / 9)).toEqual({ view: [0, 0, 32 / 9, 2], half: 16 / 9 })
        expect(stageOf(layout, 5, true, 16 / 9)).toEqual({ view: viewOf(layout, 5), half: layout.width / 2 })
        expect(stageOf(layout, 0, true, 0.4).half).toBe(layout.width / 2)
    })
})

describe('hearth dance', () => {
    it('draws the same body on a phone that has just joined as on one that has watched all along', () => {
        const watching = make()
        let seen
        for (let frame = 0; frame <= 600; frame++) seen = watching({ h_time: 170 + frame / 60, h_scene: [0.46, 1], h_heat: 1 })
        const body = Array.from(seen.hs_node)
        const joined = make()({ h_time: 180, h_scene: [0.46, 1], h_heat: 0 })
        const worst = Math.max(...joined.hs_node.map((value, i) => Math.abs(value - body[i])))
        expect(worst).toBeLessThan(1e-5)
    })

    it('never makes a dancer jump, even while one dance hands over to the next', () => {
        const dance = make()
        let before, worst = 0
        for (let time = 189; time < 203; time += 1 / 60) {
            const { hs_node, h_cast } = dance({ h_time: time, h_scene: [0.46, 1] })
            const now = [0, 1, 2].map(who => {
                const slot = [0, 1, 2].find(s => h_cast[s * 4 + 1] === who)
                return Array.from(hs_node.slice(slot * 42 * 4, (slot + 1) * 42 * 4)).filter((_, i) => i % 4 < 2)
            })
            if (before) now.forEach((body, who) => body.forEach((v, i) => { worst = Math.max(worst, Math.abs(v - before[who][i])) }))
            before = now
        }
        expect(worst).toBeLessThan(0.03)
    })
})
