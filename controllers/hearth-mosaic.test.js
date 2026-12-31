import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { make } from './hearth-mosaic.js'

// A site whose service worker answers GET from its cache, and a phone whose clock is wrong by 45 seconds.
const TRIP = 40
const PHONE_AHEAD = 45000
const phoneStart = Date.UTC(2026, 11, 31, 20, 0, 0, 370)
const serverNow = () => Date.now() - PHONE_AHEAD

const answer = (time, headers = {}) => new Promise(resolve => setTimeout(() => {
    const date = new Date(time()).toUTCString()
    setTimeout(() => resolve(new Response(null, { headers: { date, ...headers } })), TRIP / 2)
}, TRIP / 2))

const siteWith = (live) => {
    let cached
    return vi.fn((url, { method = 'GET' } = {}) => {
        if (method !== 'GET') return live()
        cached ??= serverNow()
        return answer(() => cached)
    })
}

const settle = async (site) => {
    vi.stubGlobal('fetch', site)
    const cranes = {}
    make(cranes)
    await vi.advanceTimersByTimeAsync(60000)
    return cranes.hearthClock
}

describe('hearth clock', () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: phoneStart })
        vi.stubGlobal('location', { search: '?grid=0' })
    })
    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    it('finds the true time past a service worker that caches every GET', async () => {
        const site = siteWith(() => answer(serverNow))
        const clock = await settle(site)
        expect(clock.fallback).toBeUndefined()
        expect(Math.abs(clock.offset + PHONE_AHEAD)).toBeLessThan(TRIP)
        expect(site.mock.calls.every(([, options]) => options.method === 'HEAD')).toBe(true)
    })

    it('keeps the phone clock when the second repeats past its end', async () => {
        const stuck = phoneStart - PHONE_AHEAD
        const clock = await settle(siteWith(() => answer(() => stuck)))
        expect(clock).toMatchObject({ offset: 0, fallback: expect.any(String) })
    })

    it('keeps the phone clock when time goes backwards', async () => {
        let asked = 0
        const clock = await settle(siteWith(() => answer(() => serverNow() - 3000 * asked++)))
        expect(clock).toMatchObject({ offset: 0, fallback: expect.any(String) })
    })

    it('keeps the phone clock when an answer came out of a cache', async () => {
        const clock = await settle(siteWith(() => answer(serverNow, { age: '12' })))
        expect(clock).toMatchObject({ offset: 0, fallback: expect.any(String) })
    })
})
