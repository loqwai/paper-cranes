/**
 * btsm-cam — the phone's camera picks the Tiger's Eye palette.
 *
 * Chain it AFTER btsm-show:
 *   ?wavelet=true&controller=wavelet-ease&controller=btsm-show&controller=btsm-cam
 *
 * Opens the back camera (front if there is none), samples a tiny frame a few times a second,
 * finds the room's two strongest colours (an Oklab hue histogram weighted by chroma) and its
 * brightness, and pulls the story's palette toward them. The story keeps flowing and the audio
 * keeps driving it; only the colours (and a little of the mood) come from the room.
 *
 *   in:  bt_hueA, bt_hueB, bt_neon, bt_dark, bt_fire from btsm-show
 *   out: the same keys, matched to the room, plus
 *        bt_cam      0..1 how much the camera is steering (0 until it sees colour)
 *        bt_camL     the room's brightness (Oklab L, smoothed)
 *
 * knob_6 CAM: how strongly the room wins (default 0.85 when unset; 0.01 ≈ off).
 */

const TAU = Math.PI * 2
const W = 48, H = 27, BINS = 24
const clamp01 = (x) => Math.max(0, Math.min(1, x))
const num = (x, d = 0) => (Number.isFinite(x) ? x : d)
const angD = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d }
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

const openCamera = (S) => {
  if (S.camStarted || !navigator.mediaDevices?.getUserMedia) return
  S.camStarted = true
  const video = document.createElement('video')
  video.muted = true; video.playsInline = true; video.autoplay = true
  video.setAttribute('playsinline', '')
  Object.assign(video.style, { position: 'fixed', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none', left: '0', top: '0' })
  document.body.appendChild(video)
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  S.video = video
  S.ctx = canvas.getContext('2d', { willReadFrequently: true })
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 320 }, height: { ideal: 180 } }, audio: false })
    .then((stream) => { video.srcObject = stream; return video.play() })
    .catch((e) => { S.camError = String(e?.name || e); console.warn('[btsm-cam] camera unavailable:', e) })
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
  const S = (globalThis.__btsmCam ??= { camStarted: false, lastT: null, lastSample: 0, cam: null, hA: null, sp: null, w: 0, L: 0.3, Lprev: 0.3, flash: 0 })
  openCamera(S)

  return (f) => {
    const now = performance.now() / 1000
    const dt = S.lastT == null ? 1 / 60 : Math.min(0.1, Math.max(0, now - S.lastT))
    S.lastT = now
    if (now - S.lastSample > 0.15) { S.lastSample = now; try { sample(S) } catch (e) { S.camError = String(e) } }

    const sHA = num(f.bt_hueA), sHB = num(f.bt_hueB)
    const k6 = num(f.knob_6)
    const strength = k6 > 0 ? k6 : 0.85
    const c = S.cam
    const target = c ? c.conf * strength : 0
    S.w += (target - S.w) * (1 - Math.exp(-dt / 2))

    if (c) {
      // follow the room's colours slowly (rate limited) so a light change sweeps, never snaps
      const tA = c.hA, tSp = angD(c.hA, c.hB)
      S.hA = S.hA == null ? tA : S.hA + Math.max(-dt * 0.9, Math.min(dt * 0.9, angD(S.hA, tA)))
      S.sp = S.sp == null ? tSp : S.sp + (tSp - S.sp) * (1 - Math.exp(-dt / 2))
      S.L += (c.L - S.L) * (1 - Math.exp(-dt / 1.5))
      // a sudden brightening of the room (a strobe, a light hit) flares the fire a little
      S.flash = Math.max(S.flash * Math.exp(-dt / 0.4), clamp01((c.L - S.Lprev) * 6))
      S.Lprev = c.L
    }
    if (S.hA == null || S.w < 0.001) return { bt_cam: S.w, bt_camL: S.L }

    // pull the story's palette toward the room, keeping hueB = hueA + span continuous
    // the blend target can flip sides of the wheel, so follow it (rate limited) rather than use it raw
    const tgt = sHA + angD(sHA, S.hA) * S.w
    S.outA = S.outA == null ? tgt : S.outA + Math.max(-dt * 1.2, Math.min(dt * 1.2, angD(S.outA, tgt)))
    if (S.outA > 2 * TAU) S.outA -= TAU
    if (S.outA < 0) S.outA += TAU
    const hA = S.outA
    const span = (sHB - sHA) + (S.sp - (sHB - sHA)) * S.w
    const roomVivid = c ? clamp01(c.C * 8) : 0
    return {
      bt_hueA: hA,
      bt_hueB: hA + span,
      bt_neon: clamp01(num(f.bt_neon) + 0.4 * S.w * roomVivid),
      bt_dark: clamp01(num(f.bt_dark) + 0.25 * S.w * clamp01(0.35 - S.L) * 3),
      bt_fire: clamp01(num(f.bt_fire) + 0.5 * S.flash * S.w),
      bt_cam: S.w,
      bt_camL: S.L,
    }
  }
}
