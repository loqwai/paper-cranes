/**
 * decadence-rec — a record button for the show. Chain it LAST:
 *   …&controller=decadence-hourglass&controller=decadence-roomlight&controller=decadence-rec
 *
 * A round button top-left: tap to start (it turns into a pulsing red dot and a timer), tap again
 * to stop and the video downloads to the phone. It records what is on screen: the visuals canvas
 * with the camera layers composited the way the page shows them, plus the mic audio, through
 * MediaRecorder (mp4 where the browser can, else webm). Capped at 1280 px wide to spare the phone.
 * Adds no uniforms.
 */

const pickMime = () => {
  const options = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
  return options.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || ''
}

const stamp = () => new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)

const makeButton = (R) => {
  const b = document.createElement('button')
  Object.assign(b.style, { position: 'fixed', left: '12px', top: '12px', zIndex: '2147483647', height: '48px', minWidth: '48px',
    padding: '0 14px', borderRadius: '24px', border: '2px solid #fff', background: 'rgba(0,0,0,0.55)', color: '#fff',
    font: '700 15px system-ui, sans-serif', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' })
  const dot = document.createElement('span')
  Object.assign(dot.style, { width: '16px', height: '16px', borderRadius: '50%', background: '#f22', display: 'inline-block' })
  const label = document.createElement('span')
  label.textContent = 'REC'
  b.append(dot, label)
  b.addEventListener('pointerdown', (e) => e.stopPropagation(), true)
  b.addEventListener('click', (e) => { e.stopPropagation(); R.on ? stop(R) : start(R) })
  document.body.appendChild(b)
  const style = document.createElement('style')
  style.textContent = '@keyframes decRecPulse{0%,100%{opacity:1}50%{opacity:.25}}'
  document.head.appendChild(style)
  R.btn = b; R.dot = dot; R.label = label
}

const show = (R, text, recording) => {
  R.label.textContent = text
  R.dot.style.animation = recording ? 'decRecPulse 1s infinite' : 'none'
  R.dot.style.borderRadius = recording ? '50%' : '50%'
  R.btn.style.borderColor = recording ? '#f22' : '#fff'
}

const start = (R) => {
  const src = [...document.querySelectorAll('canvas')].find((c) => c.width > 100 && c.isConnected)
  if (!src || !window.MediaRecorder) { show(R, 'REC not supported', false); return }
  const scale = Math.min(1, 1280 / src.width)
  const out = document.createElement('canvas')
  out.width = Math.round(src.width * scale / 2) * 2
  out.height = Math.round(src.height * scale / 2) * 2
  const ctx = out.getContext('2d')
  // composite every frame: the visuals, then any camera layers at the opacity and blend they show
  const draw = () => {
    if (!R.on) return
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    ctx.drawImage(src, 0, 0, out.width, out.height)
    for (const v of document.querySelectorAll('video')) {
      const cs = getComputedStyle(v)
      const a = parseFloat(cs.opacity)
      if (!(a > 0.01) || v.readyState < 2 || parseFloat(cs.width) < 100) continue
      ctx.globalAlpha = a
      ctx.globalCompositeOperation = cs.mixBlendMode === 'screen' ? 'screen' : 'source-over'
      // object-fit: cover
      const vr = v.videoWidth / v.videoHeight, cr = out.width / out.height
      let sw = v.videoWidth, sh = v.videoHeight, sx = 0, sy = 0
      if (vr > cr) { sw = sh * cr; sx = (v.videoWidth - sw) / 2 } else { sh = sw / cr; sy = (v.videoHeight - sh) / 2 }
      ctx.drawImage(v, sx, sy, sw, sh, 0, 0, out.width, out.height)
    }
    requestAnimationFrame(draw)
  }
  const stream = out.captureStream(30)
  const mic = window.cranes?.audioSource?.mediaStream
  mic?.getAudioTracks?.().forEach((t) => stream.addTrack(t))
  const mimeType = pickMime()
  let rec
  try { rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 }) }
  catch { rec = new MediaRecorder(stream) }
  R.chunks = []
  rec.ondataavailable = (e) => { if (e.data?.size) R.chunks.push(e.data) }
  rec.onstop = () => {
    const type = rec.mimeType || mimeType || 'video/webm'
    const blob = new Blob(R.chunks, { type })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `decadence-${stamp()}.${type.includes('mp4') ? 'mp4' : 'webm'}`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
    show(R, `saved ${(blob.size / 1e6).toFixed(0)} MB · REC`, false)
  }
  R.rec = rec; R.on = true; R.t0 = performance.now()
  rec.start(1000)
  requestAnimationFrame(draw)
  R.timer = setInterval(() => {
    const s = Math.floor((performance.now() - R.t0) / 1000)
    show(R, `● ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · tap to stop`, true)
  }, 500)
  show(R, '● 0:00 · tap to stop', true)
}

const stop = (R) => {
  R.on = false
  clearInterval(R.timer)
  try { R.rec?.state !== 'inactive' && R.rec.stop() } catch {}
  show(R, 'saving…', false)
}

export function make() {
  const R = (globalThis.__decadenceRec ??= { on: false })
  if (!R.btn) makeButton(R)
  return () => ({})
}
