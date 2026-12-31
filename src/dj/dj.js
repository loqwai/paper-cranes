// The Decadence DJ page: buttons in, one small state out (docs/decadence-dj.md).
import { openBooth } from './booth.js'
import { KEY } from './rooms.js'

const ACTS = ['AUTO', 'Dusk', 'Hourglass', 'Sandstorm', 'Temple', 'Shatter', 'Eternity']
const SLIDERS = ['energy', 'hue', 'speed']
const DROP_GAP = 2000       // the phones take one drop per 2 s, so the button shows when it is ready
const MIDDLE = 0.04         // a slider let go this near the middle is neutral
const SAVED = 'decadence-dj-state'

const $ = (id) => document.getElementById(id)
const RESTING = { on: false, act: 0, drop: 0, dropAt: 0, energy: 0.5, hue: 0.5, speed: 0.5, touched: 0 }
const state = { ...RESTING, ...JSON.parse(sessionStorage.getItem(SAVED) ?? '{}') }

let link = { link: 'joining', phones: 0, delay: null }
let rival = { touched: 0, at: -Infinity }        // another DJ page heard leading
let ousted = false                                // it took the lead from this page
const rivalLeads = () => !state.on && performance.now() - rival.at < 5000
const SAYS = {
  joining: () => ['Connecting', ''],
  on: () => [
    state.on ? 'You are leading' : !rivalLeads() ? 'Connected' : ousted ? 'No longer leading' : 'Not leading',
    rivalLeads() ? 'Another DJ page leads' : `${link.phones} ${link.phones === 1 ? 'phone' : 'phones'}${link.full ? ', full' : ''}${state.on ? '' : '. Press anything to lead'}`,
  ],
  lost: () => ['No connection', 'Trying again. Phones play on their own'],
  badkey: () => ['Old link', 'Open the newest DJ link from the board'],
  nokey: () => ['No key', 'Open the DJ link from the board'],
}
const draw = () => {
  const [big, small] = SAYS[link.link]()
  document.body.dataset.link = link.link === 'nokey' ? 'badkey' : link.link
  document.body.dataset.leading = state.on ? '1' : '0'
  $('state').textContent = big
  $('detail').textContent = small
  $('let-go').textContent = rivalLeads() ? 'Take over' : 'Let go'
  $('let-go').disabled = !state.on && !rivalLeads()
  for (const button of $('acts').children) button.classList.toggle('held', state.on && Number(button.dataset.act) === state.act)
  for (const id of SLIDERS) $(id).value = state[id]
}

const save = () => sessionStorage.setItem(SAVED, JSON.stringify(state))
const hearRival = (touched) => {
  rival = { touched, at: performance.now() }
  if (state.on && touched > state.touched) { state.on = false; ousted = true; save() }
  draw()
}

const key = history.state?.key
const booth = KEY.test(key ?? '') ? openBooth({ key, read: () => state, tell: (next) => { link = next; draw() }, other: hearRival, views: globalThis.__decadenceViews }) : null
if (!booth) link = { link: 'nokey' }

const change = (part, how) => {
  // later than any other page's last press, even when the two phones' clocks differ
  Object.assign(state, part, { touched: Math.max(Date.now(), rival.touched + 1) })
  if (state.on) ousted = false
  save()
  booth?.changed(how)
  draw()
}

$('acts').append(...ACTS.map((name, act) => {
  const button = document.createElement('button')
  button.textContent = name
  button.dataset.act = act
  button.addEventListener('pointerdown', () => { navigator.vibrate?.(20); change({ on: true, act }, { now: true }) })
  return button
}))

for (const id of SLIDERS) {
  $(id).addEventListener('input', () => change({ on: true, [id]: Number($(id).value) }))
  $(id).addEventListener('change', () => { if (Math.abs(state[id] - 0.5) < MIDDLE) change({ [id]: 0.5 }) })
}

const cooling = () => Date.now() - state.dropAt < DROP_GAP
const cool = () => { $('drop').classList.toggle('cooling', cooling()); if (cooling()) setTimeout(cool, 100) }
$('drop').addEventListener('pointerdown', () => {
  if (cooling()) return
  navigator.vibrate?.(60)
  const now = Date.now()
  change({ on: true, drop: now, dropAt: now }, { now: true })
  cool()
})

$('let-go').addEventListener('click', () => {
  if (rivalLeads()) return change({ on: true }, { now: true })
  navigator.vibrate?.([30, 40, 30]); change({ ...RESTING, drop: state.drop, dropAt: state.dropAt }, { now: true })
})

const keepAwake = () => navigator.wakeLock?.request('screen').catch(() => {})
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake() })
document.addEventListener('pointerdown', keepAwake, { once: true })
document.addEventListener('contextmenu', (e) => e.preventDefault())
draw()
cool()
