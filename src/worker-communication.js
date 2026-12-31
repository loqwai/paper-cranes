import { looksLikeWebPage } from './utils.js'

// Service worker registration
// In dev mode (Vite HMR available), skip the SW entirely — it detects file
// changes and force-reloads all clients, which conflicts with HMR.
const isDev = !!import.meta.hot
window.addEventListener('load', async () => {
  const { serviceWorker } = navigator
  if (!serviceWorker) return

  if (isDev) {
      // Unregister any leftover SW from production or previous sessions
      const regs = await serviceWorker.getRegistrations()
      for (const r of regs) await r.unregister()
      return
  }

  serviceWorker.addEventListener('message', processServiceWorkerMessage)
  const registration = await serviceWorker.register(`/service-worker.js`)
  registration.addEventListener('message', processServiceWorkerMessage)
})

/**
 * Process messages from the service worker
 * @param {MessageEvent} event
 */
let reloadTimeout = null
const RELOAD_GRACE = 5000

const processServiceWorkerMessage = (event) => {
  if (event.data === 'reload') {
      // The editor and jam pages handle shader updates via HMR — don't full-reload
      // when the service worker detects a .frag file changed on disk.
      if (window.location.pathname.includes('edit')) return
      if (window.location.pathname.includes('jam')) return
      // Show mode (show.html, or a show repo's index.html): a deploy must never blank the wall
      // mid-set. The new build is picked up on the next manual refresh.
      if (document.getElementById('show-config')) return
      // A recording being made or saved (controllers/decadence-taprec.js) outranks a new version.
      if ((globalThis.__decadenceTapRec?.state ?? 'off') !== 'off') return
      if (reloadTimeout) return
      const lastReload = parseInt(sessionStorage.getItem('sw-last-reload') || '0')
      if (Date.now() - lastReload < RELOAD_GRACE) return
      reloadTimeout = setTimeout(() => {
          sessionStorage.setItem('sw-last-reload', String(Date.now()))
          window.stop()
          window.location.reload()
      }, 100)
  }
}

export const receive = async (event) => {
  if(!window.cranes) return
  const {data, type} = event.data ?? {}
  if (!data || type !== 'update-params') {
      // console.log('Ignoring message: Invalid structure or type not update-params', event.data)
      return
  }
  // Code wins over a name: edit.js's pop-out sends both every frame, and
  // fetching the named .frag just to discard it costs a request per frame.
  const { shader, shaderCode } = data
  if (shaderCode) window.cranes.shader = shaderCode
  else if (shader) {
    const code = await fetch(`/shaders/${shader}.frag`, {mode: 'no-cors'}).then(res => res.text())
    // A missing .frag comes back as the site's index.html (#233): keep the shader on screen.
    if (looksLikeWebPage(code)) console.error(`[cranes] shader ${shader} not found; keeping the current one`)
    else window.cranes.shader = code
  }

  // Store all params
  Object.entries(data).forEach(([key, value]) => {
    window.cranes.messageParams[key] = value
  })
}
// Add listener for messages from parent window
window.addEventListener('message', receive)
