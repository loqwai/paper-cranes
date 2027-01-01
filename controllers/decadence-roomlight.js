/**
 * decadence-roomlight (was decadence-roomcam): the room colours the night around the sand.
 *
 * Chain it AFTER decadence-hourglass:
 *   ?wavelet=true&controller=wavelet-ease&controller=decadence-hourglass&controller=decadence-roomlight
 *
 * Opens the back camera (front if there is none), samples a tiny frame a few times a second, finds
 * the room's two strongest colours (an Oklab hue histogram weighted by chroma) and pulls the
 * story's two night hues toward them. The sand stays gold. Both hues live on one arc, from red
 * round through gold, green, teal and blue to violet, and never cross the magenta between its
 * ends: a pink room reads as violet or red. The camera is never shown: a small badge bottom-right
 * says when it comes on and fades away, and a slim bar asks for a tap if the browser wants one.
 * (btsm-roomcam is the same sampler for the BTSM story.)
 *
 *   in/out: ds_hueA, ds_hueB     out: ds_cam 0..1, how much the camera is steering
 *           ds_e                 a brightening room swells the glow over about a second; a strobe averages out
 *
 * knob_6 CAM: how strongly the room wins (default 0.75 when unset; 0.01 is about off).
 */

const TAU = Math.PI * 2
const W = 48, H = 27, BINS = 24
const clamp01 = (x) => Math.max(0, Math.min(1, x))
const num = (x, d = 0) => (Number.isFinite(x) ? x : d)
const angD = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d }
const RED = 0.35, VIOLET = 5.2
const offPink = (h) => (h >= RED && h <= VIOLET ? h : Math.abs(angD(h, RED)) < Math.abs(angD(h, VIOLET)) ? RED : VIOLET)
const toward = (x, target, step) => (x == null ? target : x + Math.max(-step, Math.min(step, target - x)))
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))

// sRGB 0..255 → Oklab
const oklab = (r, g, b) => {
  r = lin(r / 255); g = lin(g / 255); b = lin(b / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

// ── camera start: try on load, AND put up a big tap-to-start overlay (Android Chrome often wants a
// gesture), retry with looser constraints, and keep a small status badge on screen.
const ATTEMPTS = [
  { video: { facingMode: { exact: 'environment' }, width: { ideal: 320 }, height: { ideal: 180 } } },
  { video: { facingMode: { ideal: 'environment' } } },
  { video: { facingMode: 'user' } },
  { video: true },
]

const badge = (S, text, color) => {
  if (!S.badge) {
    const el = document.createElement('div')
    Object.assign(el.style, { position: 'fixed', right: '10px', bottom: '10px', zIndex: '2147483647', padding: '6px 10px',
      borderRadius: '14px', font: '600 13px system-ui, sans-serif', color: '#fff', background: 'rgba(0,0,0,0.6)',
      pointerEvents: 'auto', cursor: 'pointer', maxWidth: '80vw' })
    el.addEventListener('click', (e) => { e.stopPropagation(); startCamera(S, true) })
    document.body.appendChild(el)
    S.badge = el
  }
  S.badge.textContent = text
  S.badge.style.border = `2px solid ${color}`
  // once the camera is happily running, fade the badge out of the way
  clearTimeout(S.badgeFade)
  S.badge.style.opacity = '1'
  if (S.camOn) S.badgeFade = setTimeout(() => { if (S.badge) S.badge.style.opacity = '0' }, 4000)
}

const overlay = (S, show, msg) => {
  if (!show) { S.overlay?.remove(); S.overlay = null; return }
  if (!S.overlay) {
    const el = document.createElement('div')
    Object.assign(el.style, { position: 'fixed', left: '50%', bottom: '14px', transform: 'translateX(-50%)', zIndex: '2147483646',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'rgba(0,0,0,0.6)', color: '#fff',
      font: '700 18px system-ui, sans-serif', textAlign: 'center', padding: '10px 18px', borderRadius: '18px', cursor: 'pointer',
      maxWidth: '70vw' })
    el.addEventListener('click', () => {
      try { window.cranes?.audioContext?.resume?.() } catch {}
      startCamera(S, true)
    })
    document.body.appendChild(el)
    S.overlay = el
  }
  S.overlay.innerHTML = ''
  const big = document.createElement('div'); big.textContent = 'Tap to start camera + sound'
  const small = document.createElement('div'); small.textContent = msg || 'The camera picks the colours from the room.'
  small.style.font = '500 13px system-ui, sans-serif'; small.style.opacity = '0.85'
  S.overlay.append(big, small)
}

const startCamera = async (S, fromTap = false) => {
  if (S.camOn || (S.camBusy && !fromTap)) return   // a tap may retry over a load-time ask that never showed a prompt
  if (!navigator.mediaDevices?.getUserMedia) {
    badge(S, window.isSecureContext ? 'camera: not supported here' : 'camera: needs https', '#f44')
    overlay(S, false)
    return
  }
  S.camBusy = true
  badge(S, 'camera: asking…', '#fc3')
  let lastErr = null
  for (const c of ATTEMPTS) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ ...c, audio: false })
      if (S.camOn) { stream.getTracks().forEach((t) => t.stop()); return }   // another attempt won the race
      S.stream = stream
      S.video.srcObject = stream
      try { await S.video.play() } catch (e) { if (!fromTap) throw e }
      S.camOn = true
      S.camBusy = false
      S.camError = null
      const track = stream.getVideoTracks()[0]
      const facing = track?.getSettings?.().facingMode
      badge(S, `camera: on${facing ? ` (${facing === 'environment' ? 'back' : facing === 'user' ? 'front' : facing})` : ''}`, '#3f6')
      overlay(S, false)
      track?.addEventListener('ended', () => { S.camOn = false; badge(S, 'camera: off · tap to restart', '#f44'); overlay(S, true, 'The camera stopped. Tap to start it again.') })
      return
    } catch (e) {
      lastErr = e
      S.stream?.getTracks?.().forEach((t) => t.stop())
      // a denial won't change with looser constraints; stop trying
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') break
    }
  }
  S.camBusy = false
  S.camError = String(lastErr?.name || lastErr)
  console.warn('[decadence-roomcam] camera unavailable:', lastErr)
  if (lastErr?.name === 'NotAllowedError') {
    badge(S, 'camera: denied', '#f44')
    overlay(S, true, fromTap
      ? 'Camera is blocked. In Chrome tap the icon left of the address, then Permissions → Camera → Allow, and reload.'
      : 'Tap to allow the camera.')
  } else {
    badge(S, `camera: off (${S.camError}) · tap to retry`, '#f44')
    overlay(S, true, `Camera did not start (${S.camError}). Tap to try again.`)
  }
}

const openCamera = (S) => {
  if (S.video) return
  const video = document.createElement('video')
  video.muted = true; video.playsInline = true; video.autoplay = true
  video.setAttribute('playsinline', ''); video.setAttribute('muted', '')
  Object.assign(video.style, { position: 'fixed', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none', left: '0', top: '0' })
  document.body.appendChild(video)
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  S.video = video
  S.ctx = canvas.getContext('2d', { willReadFrequently: true })
  overlay(S, true)           // shown at once; it vanishes the moment the camera is running
  startCamera(S, false)      // and try straight away too: if the permission is already granted, no tap needed
  // any tap anywhere also (re)starts it
  window.addEventListener('pointerdown', () => { if (!S.camOn) startCamera(S, true) }, { capture: true })
}

const sample = (S) => {
  const v = S.video
  if (!v || v.readyState < 2) return
  S.ctx.drawImage(v, 0, 0, W, H)
  const px = S.ctx.getImageData(0, 0, W, H).data
  const hist = new Float32Array(BINS)
  let Lsum = 0, Csum = 0
  for (let i = 0; i < px.length; i += 4) {
    const [L, a, b] = oklab(px[i], px[i + 1], px[i + 2])
    const C = Math.hypot(a, b)
    Lsum += L
    Csum += C
    if (C < 0.03 || L < 0.08) continue          // greys and black carry no colour
    let h = Math.atan2(b, a); if (h < 0) h += TAU
    const w = C * C * (0.3 + L)                 // vivid, lit pixels win (stage lights, screens)
    const f = (h / TAU) * BINS, i0 = Math.floor(f) % BINS, fr = f - Math.floor(f)
    hist[i0] += w * (1 - fr); hist[(i0 + 1) % BINS] += w * fr
  }
  const n = px.length / 4
  // smooth the histogram round the wheel, then the peak and the best peak well away from it
  const sm = hist.map((_, i) => hist[(i + BINS - 1) % BINS] * 0.25 + hist[i] * 0.5 + hist[(i + 1) % BINS] * 0.25)
  let p1 = 0
  for (let i = 1; i < BINS; i++) if (sm[i] > sm[p1]) p1 = i
  let p2 = -1
  for (let i = 0; i < BINS; i++) {
    const d = Math.min(Math.abs(i - p1), BINS - Math.abs(i - p1))
    if (d >= 4 && (p2 < 0 || sm[i] > sm[p2])) p2 = i
  }
  const total = sm.reduce((s, x) => s + x, 0)
  const second = p2 >= 0 ? sm[p2] / Math.max(1e-6, sm[p1]) : 0
  S.cam = {
    hA: (p1 + 0.5) / BINS * TAU,
    hB: p2 >= 0 && second > 0.15 ? (p2 + 0.5) / BINS * TAU : (p1 + 0.5) / BINS * TAU + 2.2,  // one colour → add a complementary-ish partner
    L: Lsum / n,
    C: Csum / n,
    conf: clamp01(total / n * 400),          // ~1 once the room has real colour in it
  }
}

export function make() {
  const S = (globalThis.__decadenceCam ??= { lastT: null, lastSample: 0, cam: null, outA: null, outB: null, w: 0, L: 0.3, Lslow: 0.3, swell: 0 })
  openCamera(S)

  return (f) => {
    const now = performance.now() / 1000
    const dt = S.lastT == null ? 1 / 60 : Math.min(0.1, Math.max(0, now - S.lastT))
    S.lastT = now
    if (now - S.lastSample > 0.15) { S.lastSample = now; try { sample(S) } catch (e) { S.camError = String(e) } }

    const sHA = num(f.ds_hueA), sHB = num(f.ds_hueB)
    const k6 = num(f.knob_6)
    const strength = k6 > 0 ? k6 : 0.75
    const c = S.cam
    const target = c ? c.conf * strength : 0
    S.w += (target - S.w) * (1 - Math.exp(-dt / 2))

    if (c) {
      S.L += (c.L - S.L) * (1 - Math.exp(-dt / 1.5))
      // the room against its own last ten seconds, averaged over one, so a strobe in the room cannot flash the picture
      S.Lslow += (c.L - S.Lslow) * (1 - Math.exp(-dt / 10))
      S.swell += (clamp01((c.L - S.Lslow) * 3) - S.swell) * (1 - Math.exp(-dt))
    }
    if (!c || S.w < 0.001) return { ds_cam: S.w }

    // pull the story's palette toward the room, slowly, so a light change sweeps and never snaps
    const roomA = offPink(c.hA)
    const other = offPink(((c.hB % TAU) + TAU) % TAU)
    const roomB = Math.abs(other - roomA) > 0.9 ? other : roomA + (roomA > 2.8 ? -1.4 : 1.4)
    S.outA = toward(S.outA, sHA + (roomA - sHA) * S.w, dt * 0.9)
    S.outB = toward(S.outB, sHB + (roomB - sHB) * S.w, dt * 0.9)
    return {
      ds_hueA: S.outA,
      ds_hueB: S.outB,
      ds_e: clamp01(num(f.ds_e) + 0.3 * S.swell * S.w),
      dr_e: clamp01(num(f.dr_e) + 0.3 * S.swell * S.w),
      ds_cam: S.w,
    }
  }
}
