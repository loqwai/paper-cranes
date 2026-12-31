/**
 * decadence-live: lets the DJ page (decadence-dj.html) lead every phone that shows a Decadence sticker.
 *
 *   import('./decadence-live.js').then((m) => m.connect()).catch(() => {})
 *
 * It writes these into window.cranes.messageParams, where every controller reads them as features. They stay at
 * the resting values, which change nothing, until he leads. decadence-dj.js turns them into a picture.
 *
 *   dj_on                        1 while he leads, else 0
 *   dj_act                       0 auto, 1..6 an act
 *   dj_drop                      starts at 0, goes up by 1 for each drop
 *   dj_energy dj_hue dj_speed    0..1, 0.5 is neutral
 *
 * SAFE FOR STRANGERS' PHONES. The page only listens, on the relay's read-only /view/ sockets
 * (docs/board-mirror.md): the relay drops anything a viewer sends, and this file sends nothing. A view
 * id cannot be turned back into the room name that lets a page send. Only the numbers above are taken
 * from a message, each clamped, so a message can never carry code, a link or text into the page. The
 * glides and gaps below keep the picture from flashing, whatever arrives.
 *
 * With no signal, no free slot or no DJ, nothing here changes the sticker.
 */

const RELAY = 'wss://relay.beadfamous.com/view/'

// One id per relay room, 32 phones a room. Public. Made by scripts/nfc/dj-key.mjs.
export const VIEWS = [
  '60b57bfd1bb9568eb81590fb45686261b5c138544386b27a21890c009dd450a2',
  '8b3e6764df2d77fe52af2f61a36e69ccce50a39bd2cdaa0527fd8f506e130254',
  'ceefe5ba1fa43f00594044ccb49c207d801f2c4a23dc3823f0aa6e2fe3781381',
  '54aa68d80479044ce93f44174ac983577f46b62c0018af3bcedd2615fcaf4f35',
  '7cda31bc781022a691df5046cf6da9c15241f053312e1edaba635a591be237c7',
  '600acb7e4cc318131749386512e8d5f2a979ea30e8727f3b8452f762fc091e2d',
  '85a0b19ef5cbdd27e2c8952769e2308824248add17951f507c735d8d82771ca6',
  'f7c8f8a74a1d264b98a0c532a35a543bf415c0657297aa583247b1c367a65ad4',
  'e8d3bccd6f6f860b6dfc0ce2997c04f6959a41c66c45194d17027b39c80d8bab',
  '8de9071f944259e3765d10e2f2db260cd3b10c03d96f184808af1ea6b3d84ea2',
  '0fa470e6e6babc6f5b53b0b091e67c3e9fd2349c6df261e9e363cb1e3395b2f6',
  '033eec8da231fa9469405102f378425959f9f44c66bcc7cb73dcc92ab741de0a',
  '49daaab548c03b107cf10f886bb915fd11e2ecbcfeeb7283d6085e597e9ccb92',
  '7af4b0971e041bf6068d95cd0e521f759343da251b24adae57bc9fb1eff428e2',
  '21bcd4a0bb6fb8e5976bd821434734621f7fb483396f902a3ef8271a3fe3b2b8',
  'e09216844d1a1728631f0ec43feb6c723330ff4a4703aca5921fd2317174ad81',
]

const SILENCE = 8000        // ms without a message before the phone goes back to its own story
const DROP_GAP = 2000       // ms between drops, however fast they are sent
const DROP_FRESH = 1500     // ms: an older drop, heard after a reconnect, is not replayed
const ACT_GAP = 700         // ms between changes of act
const GLIDE = 0.35          // s for a slider's value to reach the picture
const SLEW = 1              // the most a value moves in a second
const IDLE = 4 * 60000      // ms: a silent socket may be dead, and only a new one can tell

const RANGES = { s: [0, 1e14], on: [0, 1], act: [0, 6], drop: [0, 1e14], ago: [0, 1e14], energy: [0, 1], hue: [0, 1], speed: [0, 1] }
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))

/** The numbers in one relay message, clamped, or null when it is not a complete DJ frame. */
export const readFrame = (text) => {
  if (typeof text !== 'string' || text.length > 600) return null
  let message
  try { message = JSON.parse(text) } catch { return null }
  if (message?.type !== 'mirror-frame' || message.data?.dj !== 1) return null
  const frame = {}
  for (const [key, [lo, hi]] of Object.entries(RANGES)) {
    const value = message.data[key]
    if (typeof value !== 'number' || !Number.isFinite(value)) return null
    frame[key] = clamp(value, lo, hi)
  }
  return { ...frame, on: Math.round(frame.on), act: Math.round(frame.act) }
}

/** Frames in, values for the story out. Times are in ms from any one clock. */
export const createFollower = () => {
  let last = null, heardAt = -Infinity, led = false
  let drops = 0, seenDrop = 0, dropAt = -Infinity
  let act = 0, actAt = -Infinity
  const values = { energy: 0.5, hue: 0.5, speed: 0.5 }

  const take = (frame, now) => {
    if (last && frame.s < last.s && now - heardAt < SILENCE) return   // another DJ page, touched less recently
    if (frame.on && frame.drop !== seenDrop) {
      seenDrop = frame.drop
      if (frame.drop > 0 && frame.ago < DROP_FRESH && now - dropAt >= DROP_GAP) { drops++; dropAt = now }
    }
    last = frame
    heardAt = now
  }

  const step = (dt, now) => {
    const on = Boolean(last?.on) && now - heardAt < SILENCE
    led ||= on
    if (!led) return null
    const wanted = on ? last.act : 0
    if (wanted !== act && now - actAt >= ACT_GAP) { act = wanted; actAt = now }
    for (const key of Object.keys(values)) {
      const gap = (on ? last[key] : 0.5) - values[key]
      values[key] += clamp(gap * (1 - Math.exp(-dt / GLIDE)), -SLEW * dt, SLEW * dt)
    }
    return { dj_on: on ? 1 : 0, dj_act: act, dj_drop: drops, dj_energy: values.energy, dj_hue: values.hue, dj_speed: values.speed }
  }

  return { take, step }
}

// One socket, in a room picked at random. A full room or a lost connection means another try, slower each
// time. A hidden page (a locked phone) lets its slot go and comes back when it is looked at again.
const listen = (follower, views) => {
  let socket = null, timer = 0, fails = 0, heardAt = 0, following = false
  let room = Math.floor(Math.random() * views.length)

  const drop = () => {
    clearTimeout(timer)
    const old = socket
    socket = null
    old?.close()
  }
  const retry = () => {
    clearTimeout(timer)
    timer = setTimeout(open, Math.min(8000, 500 * 2 ** Math.min(fails, 5)) * (0.5 + Math.random()))
  }
  const open = () => {
    if (socket || document.hidden) return
    const ws = new WebSocket(RELAY + views[room])
    let opened = false
    socket = ws
    ws.onopen = () => { opened = true; fails = 0; heardAt = performance.now() }
    ws.onmessage = ({ data }) => {
      if (socket !== ws) return
      heardAt = performance.now()
      const frame = readFrame(data)
      if (!frame) return
      following = frame.on === 1
      follower.take(frame, heardAt)
    }
    ws.onclose = () => {
      if (socket !== ws) return
      socket = null
      if (!opened) { fails++; room = (room + 1) % views.length }
      retry()
    }
  }
  const again = () => { drop(); fails = 0; open() }

  setInterval(() => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return
    const quiet = performance.now() - heardAt
    if (quiet < (following ? SILENCE : IDLE)) return
    following = false
    again()
  }, 2000)
  document.addEventListener('visibilitychange', () => (document.hidden ? drop() : again()))
  window.addEventListener('online', again)
  open()
}

const RESTING = { dj_on: 0, dj_act: 0, dj_drop: 0, dj_energy: 0.5, dj_hue: 0.5, dj_speed: 0.5 }

/** Start listening, once per page, and keep the page's dj_ features up to date. */
export const connect = () => {
  if (globalThis.__decadenceLive) return
  const follower = globalThis.__decadenceLive = createFollower()
  const views = globalThis.__decadenceViews ?? VIEWS      // tests listen to rooms of their own
  if (!views.length || new URLSearchParams(location.search).has('embed')) return
  // the first drop is a rise from 0, so 0 has to be seen before it
  Object.assign(window.cranes.messageParams, RESTING)
  listen(follower, views)
  let last = performance.now()
  const tick = (now) => {
    const values = follower.step(Math.min(0.1, Math.max(0, now - last) / 1000), now)
    last = now
    if (values) Object.assign(window.cranes.messageParams, values)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
