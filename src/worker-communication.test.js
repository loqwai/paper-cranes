import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const CODE = '// plasma.frag source'

let fetchMock
beforeEach(() => {
    fetchMock = vi.fn(async () => ({ text: async () => CODE }))
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('window', { addEventListener: () => {}, cranes: { messageParams: {} } })
})
afterEach(() => vi.unstubAllGlobals())

const load = async () => {
    vi.resetModules()
    return import('./worker-communication.js')
}

describe('receive (window update-params)', () => {
    it('loads a shader named by `shader` as code, not as its name', async () => {
        const { receive } = await load()
        await receive({ data: { type: 'update-params', data: { shader: 'plasma' } } })
        expect(fetchMock).toHaveBeenCalledWith('/shaders/plasma.frag', expect.anything())
        expect(window.cranes.shader).toBe(CODE)
    })

    // edit.js's pop-out posts { shaderCode, ...flattenFeatures() } every frame,
    // and flattenFeatures carries the page's ?shader= name. Each message used
    // to fetch the .frag from disk just to throw it away: 60 fetches a second.
    it('uses shaderCode when given and does not fetch', async () => {
        const { receive } = await load()
        await receive({ data: { type: 'update-params', data: { shader: 'plasma', shaderCode: 'live code' } } })
        expect(fetchMock).not.toHaveBeenCalled()
        expect(window.cranes.shader).toBe('live code')
    })

    // A static host answers a missing .frag with its index.html (#233). Compiling
    // that as GLSL is a black screen, so the shader on screen stays.
    it('keeps the current shader when the named one is missing', async () => {
        fetchMock.mockImplementation(async () => ({ text: async () => '<!doctype html><html></html>' }))
        vi.spyOn(console, 'error').mockImplementation(() => {})
        const { receive } = await load()
        window.cranes.shader = 'current code'
        await receive({ data: { type: 'update-params', data: { shader: 'no-such-shader' } } })
        expect(window.cranes.shader).toBe('current code')
    })
})

describe('a new version arriving', () => {
    const arrive = async (taprec) => {
        let onLoad, onMessage
        const reload = vi.fn()
        const serviceWorker = { addEventListener: (_, fn) => { onMessage = fn }, register: async () => ({ addEventListener: () => {} }) }
        vi.stubGlobal('window', { addEventListener: (type, fn) => { if (type === 'load') onLoad = fn }, location: { pathname: '/', reload }, stop: () => {} })
        vi.stubGlobal('navigator', { serviceWorker })
        vi.stubGlobal('document', { getElementById: () => null })
        vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {} })
        vi.stubGlobal('__decadenceTapRec', taprec)
        await load()
        return { onLoad, reload, message: () => onMessage?.({ data: 'reload' }) }
    }

    it.each([['on', 0], ['saving', 0], ['off', 1]])('with a recording %s, reloads %i times', async (state, times) => {
        const page = await arrive({ state })
        await page.onLoad()
        expect(import.meta.hot).toBeFalsy()
        page.message()
        await new Promise((r) => setTimeout(r, 150))
        expect(page.reload).toHaveBeenCalledTimes(times)
    })
})
