/**
 * decadence-taprec: four quick taps record, four more save. Chain it LAST:
 *   ?wavelet=true&controller=wavelet-ease&controller=decadence-hourglass&controller=decadence-roomlight&controller=decadence-taprec
 *
 * No button. Four quick taps anywhere start a recording of the picture and the sound; four more
 * stop it and hand the file to the browser's downloads. A tiny red dot sits in the corner while it
 * runs. The dot and the messages are page elements above the canvas, so the video never has them,
 * and neither does it have the camera.
 *
 * SAFE FOOTAGE. Every two seconds of video go into this site's storage on the phone (IndexedDB) as
 * they are made. A locked phone or another app pauses the take and coming back carries it on. If
 * the page dies, the next visit finds the take and downloads it. Nothing is ever uploaded. A take is
 * kept for a day after its download; &recover=1 downloads the kept ones again.
 *
 * TAPS. Extra taps in a burst are ignored, so 7 taps are one start. A second finger, a long press or
 * a drag is not a tap. index.html sends the page away on 9 quick taps, which would end a recording,
 * so taps after the first of a burst stop here. (Install from Chrome's menu instead.)
 *
 * Adds no uniforms.
 */

const TAPS = 4
const TAP_GAP = 550, TAP_LONG = 400, TAP_SLOP = 40     // ms between taps, ms held, px moved
const FPS = 30, BITRATE = 6_000_000, SLICE = 2000
const SPARE = 300e6                                     // stop while there is still room to save a copy
const KEEP = 24 * 3600e3

// H.264 first: phones encode it in hardware
const MIMES = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.42E033,mp4a.40.2', 'video/mp4;codecs=avc1.42E033,opus',
  'video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus', 'video/mp4', 'video/webm']

// ── storage: one row per take, one row per slice of it ──
const asked = (request) => new Promise((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error) })
const openDb = () => {
  const r = indexedDB.open('decadence-taprec', 1)
  r.onupgradeneeded = () => {
    r.result.createObjectStore('takes', { keyPath: 'id' })
    r.result.createObjectStore('slices')
  }
  return asked(r)
}
const slicesOf = (id) => IDBKeyRange.bound([id, 0], [id, Infinity])
const write = (db, stores, work) => new Promise((ok, no) => {
  const t = db.transaction(stores, 'readwrite', { durability: 'strict' })
  t.oncomplete = ok
  t.onerror = t.onabort = () => no(t.error)
  work(t)
})
const read = (db, store, range) => asked(db.transaction(store).objectStore(store).getAll(range))
const forget = (db, id) => write(db, ['takes', 'slices'], (t) => {
  t.objectStore('takes').delete(id)
  t.objectStore('slices').delete(slicesOf(id))
})

// ── what he sees ──
const overlay = (style) => {
  const el = document.createElement('div')
  Object.assign(el.style, { position: 'fixed', zIndex: '2147483647', pointerEvents: 'none', opacity: '0', transition: 'opacity .5s', ...style })
  document.body.appendChild(el)
  return el
}
const say = (R, text, ms = 2200) => {
  R.toast ??= overlay({ left: '50%', bottom: '18%', transform: 'translateX(-50%)', padding: '10px 18px', borderRadius: '20px',
    background: 'rgba(0,0,0,.6)', color: '#fff', font: '600 16px system-ui, sans-serif', textAlign: 'center', maxWidth: '80vw' })
  R.toast.textContent = text
  R.toast.style.opacity = '1'
  clearTimeout(R.toastEnd)
  R.toastEnd = setTimeout(() => { R.toast.style.opacity = '0' }, ms)
}
const showDot = (R, on) => {
  R.dot ??= overlay({ left: '12px', top: '12px', width: '8px', height: '8px', borderRadius: '50%', background: '#f33' })
  R.dot.style.opacity = on ? '.8' : '0'
}
const buzz = (pattern) => { try { navigator.vibrate?.(pattern) } catch { /* not on this device */ } }

// ── a take, out of storage and into the downloads ──
const fileName = (take) => {
  const d = new Date(take.id), two = (n) => String(n).padStart(2, '0')
  return `decadence-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${take.type.includes('mp4') ? 'mp4' : 'webm'}`
}
const download = async (R, take) => {
  const blob = new Blob(await read(R.db, 'slices', slicesOf(take.id)), { type: take.type.split(';')[0] })
  if (!blob.size) { await forget(R.db, take.id); return 0 }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName(take)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 600_000)
  await write(R.db, ['takes'], (t) => t.objectStore('takes').put({ ...take, saved: Date.now() }))
  return blob.size
}
const megabytes = (bytes) => `${Math.max(1, Math.round(bytes / 1e6))} MB`

// Takes nobody finished. A take still recording in another tab holds its lock and is left alone.
const recover = async (R) => {
  const again = new URLSearchParams(location.search).get('recover') === '1'
  for (const take of await read(R.db, 'takes')) {
    await navigator.locks.request(`taprec-${take.id}`, { ifAvailable: true }, async (lock) => {
      if (!lock) return
      if (take.saved && !again) { if (Date.now() - take.saved > KEEP) await forget(R.db, take.id); return }
      const size = await download(R, take)
      if (size) say(R, `Saved your last recording (${megabytes(size)})`, 4000)
    })
  }
}

// ── recording ──
const lowOnSpace = async (bytes) => {
  const { quota, usage } = await navigator.storage?.estimate?.() ?? {}
  return Number.isFinite(quota) && quota - usage < bytes + SPARE
}

const makeRecorder = (stream) => {
  for (const mimeType of MIMES) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue
    try { return new MediaRecorder(stream, { mimeType, videoBitsPerSecond: BITRATE, audioBitsPerSecond: 160_000 }) } catch { /* next */ }
  }
  return new MediaRecorder(stream)
}

// The sound the visual hears, taken after the mic so that a mic that drops out and comes back stays in the take
const soundTrack = (R) => {
  const { audioContext, inputGain } = window.cranes ?? {}
  if (!audioContext || !inputGain) return null
  R.ear = new MediaStreamAudioDestinationNode(audioContext)
  inputGain.connect(R.ear)
  return R.ear.stream.getAudioTracks()[0]
}

const start = async (R) => {
  const src = document.getElementById('visualizer') ?? document.querySelector('canvas')
  if (!src || !window.MediaRecorder || !R.db) return say(R, 'This browser cannot record')
  if (await lowOnSpace(0)) return say(R, 'Not enough free space to record')

  const id = Date.now()
  R.state = 'on'
  R.bytes = 0
  R.slice = 0
  R.queue = Promise.resolve()
  R.failed = null
  navigator.locks.request(`taprec-${id}`, () => new Promise((free) => { R.unlock = free }))
  navigator.storage?.persist?.()

  // A video has one size, so folding the phone mid-take fits the new shape inside the first one
  const scale = Math.max(1, Math.min(2, 720 / Math.min(src.width, src.height)))
  const out = document.createElement('canvas')
  out.width = Math.round(src.width * scale / 2) * 2
  out.height = Math.round(src.height * scale / 2) * 2
  const ctx = out.getContext('2d', { alpha: false })
  const stream = out.captureStream(0)
  const [film] = stream.getVideoTracks()
  const sound = soundTrack(R)
  if (sound) stream.addTrack(sound)

  const rec = makeRecorder(stream)
  R.take = { id, type: rec.mimeType || 'video/webm' }
  R.rec = rec
  rec.ondataavailable = ({ data }) => {
    if (!data?.size) return
    const key = [id, R.slice++]
    R.bytes += data.size
    R.queue = R.queue.then(() => write(R.db, ['slices'], (t) => t.objectStore('slices').put(data, key)))
      .catch((e) => { R.failed ??= e; stop(R, 'Phone storage is full') })
  }
  rec.onerror = () => stop(R, 'Recording stopped')
  rec.onstop = () => finish(R)

  let last = 0
  const draw = (now) => {
    if (R.rec !== rec) return
    requestAnimationFrame(draw)
    if (rec.state !== 'recording' || now - last < 1000 / FPS - 4) return
    last = now
    const s = Math.min(out.width / src.width, out.height / src.height), w = src.width * s, h = src.height * s
    if (w < out.width - 1 || h < out.height - 1) ctx.fillRect(0, 0, out.width, out.height)
    ctx.drawImage(src, (out.width - w) / 2, (out.height - h) / 2, w, h)
    film.requestFrame()
  }

  try {
    await write(R.db, ['takes'], (t) => t.objectStore('takes').put(R.take))
    rec.start(SLICE)
  } catch (e) {
    console.warn('[decadence-taprec] could not start:', e)
    release(R)
    return say(R, 'Could not start recording')
  }
  requestAnimationFrame(draw)
  R.watch = setInterval(async () => { if (await lowOnSpace(R.bytes)) stop(R, 'Phone storage is nearly full') }, 10_000)
  showDot(R, true)
  say(R, 'Recording. 4 taps to save')
  buzz(60)
}

const release = (R) => {
  clearInterval(R.watch)
  showDot(R, false)
  if (R.ear) { try { window.cranes.inputGain.disconnect(R.ear) } catch { /* the page rebuilt its audio */ } }
  R.ear = null
  R.rec = null
  R.unlock?.()
  R.state = 'off'
}

const stop = (R, why = '') => {
  if (R.state !== 'on') return
  R.state = 'saving'
  R.why = why
  R.rec.state === 'inactive' ? finish(R) : R.rec.stop()
}

const finish = async (R) => {
  if (R.state === 'done' || R.state === 'off') return
  const why = R.why || (R.state === 'on' ? 'Recording stopped' : '')
  R.state = 'done'
  const { take } = R
  await R.queue
  try {
    const size = await download(R, take)
    say(R, `${why ? why + '. ' : ''}${size ? `Saved to Downloads (${megabytes(size)})` : 'Nothing was recorded'}`, 3500)
    buzz([40, 60, 40])
  } catch (e) {
    console.warn('[decadence-taprec] save failed:', e)
    say(R, 'Could not save now. Open this page again to get it', 5000)
  }
  R.why = ''
  release(R)
}

const toggle = (R) => {
  if (R.state === 'off') return start(R)
  if (R.state === 'on') stop(R)
}

// ── taps ──
const listen = (R) => {
  const down = new Map()
  let taps = 0, lastTap = -1e9, fired = false, spoiled = false
  const fresh = (now) => { if (now - lastTap > TAP_GAP) { taps = 0; fired = false } }
  const on = (type, fn) => window.addEventListener(type, fn, { capture: true, passive: true })

  on('pointerdown', (e) => {
    if (down.size === 0) spoiled = false
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp })
    if (down.size > 1) { spoiled = true; taps = 0 }
    fresh(e.timeStamp)
  })
  on('pointercancel', (e) => { down.delete(e.pointerId); taps = 0 })
  on('pointerup', (e) => {
    const p = down.get(e.pointerId)
    down.delete(e.pointerId)
    if (!p || spoiled) return
    if (e.timeStamp - p.t > TAP_LONG || Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP) { taps = 0; return }
    lastTap = e.timeStamp
    taps += 1
    if (taps < TAPS || fired) return
    fired = true
    toggle(R)
  })
  // only a burst's first tap reaches the 9-tap handler on the document
  const guard = (e) => { if (taps > 1) e.stopPropagation() }
  on('touchend', guard)
  on('click', guard)
  document.documentElement.style.touchAction = 'none'   // quick taps must not zoom or pan the page
}

// A hidden page draws nothing, so the take waits; what it has is already stored
const followVisibility = (R) => document.addEventListener('visibilitychange', () => {
  if (R.state !== 'on') return
  if (document.hidden) { if (R.rec.state === 'recording') { R.rec.requestData(); R.rec.pause() } return }
  if (R.rec.state === 'paused') { R.rec.resume(); say(R, 'Still recording. 4 taps to save') }
})

export function make() {
  if (globalThis.__decadenceTapRec) return () => ({})
  const R = (globalThis.__decadenceTapRec = { state: 'off', db: null })
  listen(R)
  followVisibility(R)
  openDb().then((db) => { R.db = db; return recover(R) }).catch((e) => console.warn('[decadence-taprec] storage:', e))
  return () => ({})
}
