// The DJ page's connection: one sending socket per relay room, and one listening socket that hears what
// the phones hear, so "connected" means a message really came back (docs/decadence-dj.md).
// When phones have taken every place, that one is refused; viewers in the key's own room then show that the
// link is right.
import { ROOM_HOLDS, roomName } from './rooms.js'
import { VIEWS, readFrame } from '../../controllers/decadence-live.js'

const RELAY = 'wss://relay.beadfamous.com'
const SEND_GAP = 100        // ms between messages while a slider moves
const BEAT = 2000           // ms between repeats while leading, so a phone that joins late catches up
const ECHO_LATE = 6000      // ms without hearing ourselves before the page says so
const STUCK = 4000          // ms a message may wait in the phone before the socket counts as dead

// Keeps one socket open. onopen(ws) runs on every new connection.
const keepOpen = (url, { onopen, onmessage, onchange }) => {
  let ws = null, timer = 0, fails = 0
  const open = () => {
    clearTimeout(timer)
    const mine = ws = new WebSocket(url)
    mine.onopen = () => { fails = 0; onopen?.(mine); onchange() }
    mine.onmessage = ({ data }) => { if (ws === mine) onmessage(data) }
    mine.onclose = () => {
      if (ws !== mine) return
      ws = null
      timer = setTimeout(open, Math.min(8000, 400 * 2 ** Math.min(fails++, 5)))
      onchange()
    }
  }
  const again = () => { const old = ws; ws = null; old?.close(); fails = 0; open() }
  open()
  return { again, get socket() { return ws } }
}

/**
 * key    from the page's link
 * read   () => what to send: { on, act, drop, dropAt, energy, hue, speed, touched }
 *        touched is when he last pressed anything on this page, 0 for never. Phones follow the page touched last.
 * tell   ({ link, phones, full, delay }) => void, whenever one of them changes
 *        link: 'joining' | 'on' | 'lost' | 'badkey'
 * other  (touched) => void, when another DJ page is heard leading
 */
export const openBooth = ({ key, read, tell, other, views = VIEWS }) => {
  const me = Math.random()
  const rooms = Array.from({ length: views.length }, () => ({ ready: false, viewers: 0, stuckSince: 0 }))
  let echoAt = 0, sentAt = 0, claimedAt = 0, delay = null, pending = 0, startedAt = performance.now()

  const report = () => {
    const now = performance.now()
    const heard = echoAt > 0 && now - echoAt < ECHO_LATE
    const ready = rooms.filter((r) => r.ready).length
    const listening = echo.socket?.readyState === WebSocket.OPEN
    const viewers = rooms.reduce((n, r) => n + r.viewers, 0)
    const link = ready && (heard || (!listening && viewers > 0)) ? 'on' : now - startedAt < ECHO_LATE ? 'joining' : ready === views.length && listening && !echoAt ? 'badkey' : 'lost'
    // the page's own listener is one of the viewers
    const phones = Math.max(0, viewers - (listening ? 1 : 0))
    tell({ link, phones, full: viewers >= views.length * ROOM_HOLDS, delay })
  }

  const frame = () => {
    const { on, act, drop, dropAt, energy, hue, speed, touched } = read()
    return JSON.stringify({ type: 'mirror-frame', data: { dj: 1, s: touched, from: me, on: on ? 1 : 0, act, drop, ago: drop ? Math.max(0, Date.now() - dropAt) : 0, energy, hue, speed, sent: Date.now() } })
  }
  const sendTo = (i, text) => {
    const { socket } = rooms[i].link
    if (rooms[i].ready && socket?.readyState === WebSocket.OPEN) socket.send(text)
  }
  const sendAll = (urgent = false) => {
    clearTimeout(pending)
    pending = 0
    sentAt = performance.now()
    const text = frame()
    for (let i = 0; i < views.length; i++) sendTo(i, text)
    // Other DJ pages are in the same room, and the relay passes them this. Phones never get it.
    if (!read().on || (!urgent && sentAt - claimedAt < 1000)) return
    claimedAt = sentAt
    sendTo(0, JSON.stringify({ type: 'dj-leads', data: { touched: read().touched } }))
  }

  rooms.forEach((room, i) => {
    room.link = keepOpen(`${RELAY}/ws/${roomName(key, i)}`, {
      // The relay passes a feed on only from a registered display. A fresh id each time: the relay may
      // still list this room's last socket, and would refuse a second one with the same id.
      onopen: (ws) => ws.send(JSON.stringify({ type: 'display-hello', data: { key: crypto.randomUUID(), path: '/decadence-dj', shader: 'decadence-dj' } })),
      onmessage: (text) => {
        const message = JSON.parse(text)
        if (message.type === 'display-welcome') { room.ready = true; sendTo(i, frame()); report() }
        if (message.type === 'dj-leads' && Number.isFinite(message.data?.touched)) other(message.data.touched)
        if (message.type === 'status') {
          const more = (message.data?.viewers ?? 0) > room.viewers
          room.viewers = message.data?.viewers ?? 0
          if (more && read().on) sendTo(i, frame())
          report()
        }
      },
      onchange: () => {
        if (room.link?.socket) return report()
        room.ready = false
        room.viewers = 0
        report()
      },
    })
  })

  const echo = keepOpen(`${RELAY}/view/${views[0]}`, {
    onmessage: (text) => {
      if (!readFrame(text)) return
      const { from, sent } = JSON.parse(text).data
      if (from !== me) return
      echoAt = performance.now()
      delay = Date.now() - sent
      report()
    },
    onchange: () => report(),
  })

  setInterval(() => {
    const now = performance.now()
    if (now - sentAt >= BEAT) { if (read().on) sendAll(); else { sentAt = now; sendTo(0, frame()) } }
    for (const room of rooms) {
      const { socket } = room.link
      const waiting = socket?.readyState === WebSocket.OPEN && socket.bufferedAmount > 0
      room.stuckSince = waiting ? room.stuckSince || now : 0
      if (room.stuckSince && now - room.stuckSince > STUCK) { room.stuckSince = 0; room.ready = false; room.link.again() }
    }
    report()
  }, 500)

  const again = () => { startedAt = performance.now(); for (const room of rooms) { room.ready = false; room.link.again() }; echo.again() }
  window.addEventListener('online', again)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (!echoAt || performance.now() - echoAt > ECHO_LATE)) again()
  })

  return {
    /** Something changed: send now, or as soon as the last message is 100 ms old. `now` skips the wait. */
    changed: ({ now = false } = {}) => {
      if (now) return sendAll(true)
      if (!pending) pending = setTimeout(() => sendAll(), Math.max(0, SEND_GAP - (performance.now() - sentAt)))
    },
  }
}
