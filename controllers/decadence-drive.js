/**
 * decadence-drive: sound sets speed. For shaders/wip/decadence-show/4.frag.
 *
 * Load AFTER decadence-hourglass:
 *   ?wavelet=true&controller=wavelet-ease&controller=decadence-hourglass&controller=decadence-drive
 *
 * It replaces decadence-hourglass's motion phases (ds_wind, ds_fall, ds_swirl, ds_spin, ds_blow, ds_loop) and adds
 * drv_go, the flight. A kick adds speed that bleeds off over about a second, a build winds the speed up, a drop
 * rushes on. Phases only ever gain. No sound sets a place, a size or an angle, and the levels that set
 * brightness are eased too slowly to follow a beat.
 *
 * In the full story a drop also moves on to the next act, instead of visiting Shatter and coming back.
 */

// drv_go wraps here. What 4.frag builds on it must repeat after LAP.
export const LAP = 1024
const BLEED = 0.27       // a kick's speed is gone in a second, and most of it before the next kick
const RUSH = 1.5         // seconds a drop rushes, and takes to reach the next act
const BEAT = 0.4         // least seconds between two snares that light anything
const BUILD = 10         // seconds of build that wind the speed right up
const TURN = 0.5         // an act has half become the next one here

// speed of each phase: at rest, and what loudness, kicks, a drop and a build add, up to a cap.
// Nearly all of it comes from kicks, so the picture coasts between them. A drop goes well past any kick.
export const SPEED = {
  drv_go:   { rest: 0.04, loud: 0.05, kick: 1.7,  rush: 2.6, build: 0.9,  cap: 2.8 },
  ds_wind:  { rest: 0.12, loud: 0.15, kick: 3.1,  rush: 4.8, build: 1.6,  cap: 5 },
  ds_fall:  { rest: 0.3,  loud: 0.2,  kick: 3.6,  rush: 5,   build: 2,    cap: 5.5 },
  ds_swirl: { rest: 0.1,  loud: 0.12, kick: 2.8,  rush: 3.6, build: 1.3,  cap: 3.8 },
  ds_spin:  { rest: 0.03, loud: 0.03, kick: 0.8,  rush: 1,   build: 0.4,  cap: 1.1 },
  ds_blow:  { rest: 0.05, loud: 0.03, kick: 1.05, rush: 1.2, build: 0.5,  cap: 1.3 },
  ds_loop:  { rest: 0.08, loud: 0.1,  kick: 2.2,  rush: 2.8, build: 1,    cap: 3 },
}
const PHASES = Object.keys(SPEED)

const clamp01 = (x) => Math.max(0, Math.min(1, x))
const num = (x, d = 0) => (Number.isFinite(x) ? x : d)
const ss = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const ease = (dt, secs) => 1 - Math.exp(-dt / secs)
// too heavy for a beat to shake: the light and the widths ride on these
const heavy = (from, to, dt) => from + (to - from) * ease(dt, to > from ? 0.5 : 1.1)

const LEVELS = ['dr_b0', 'dr_b1', 'dr_b2', 'dr_b3', 'dr_b4', 'dr_b5', 'dr_b', 'dr_e', 'dr_air']

const fresh = () => ({
  ph: null, push: 0, kick: 0, rush: 0, rushT: 0, sinceDrop: 31, slam: 1, gold: 0, burst: 1,
  full: 0, mid: null, calm: null, wound: 0, snare: 0, snareIn: 0, snareT: 9, yearUp: false, goal: null, glide: 0,
  level: Object.fromEntries(LEVELS.map((k) => [k, 0])),
})

export const makeDrive = (S = fresh()) => (f) => {
  const dt = num(f.ds_dt, 1) / 60
  // K7 only turns this down from its default: more than that flashes on a phone
  const react = Math.min(1, num(f.dr_react, 1))
  S.ph ??= Object.fromEntries(PHASES.map((k) => [k, num(f[k])]))

  const kick = num(f.ds_kick)
  // ds_kick starts between .73 and 1. Small hits push less, and a kick in a quiet part is a small one.
  const size = (0.12 + 0.88 * ss((kick - 0.72) / 0.22)) * (0.45 + 0.55 * S.full)
  if (kick > S.kick + 0.12) S.push = Math.max(S.push, size)   // a kick refills the push: they never pile up
  S.kick = kick
  S.push *= Math.exp(-dt / BLEED)

  const loud = clamp01(0.9 * num(f.dr_sec) + 0.25 * num(f.dr_e) - 0.05)
  S.full += (loud - S.full) * ease(dt, loud > S.full ? 0.6 : 1.5)

  // a build: the mids climb above their own last quarter minute while the bass is away
  const mids = clamp01(num(f.mids))
  S.mid = S.mid === null ? mids : S.mid + (mids - S.mid) * ease(dt, 1.5)
  S.calm = S.calm === null ? mids : S.calm + (mids - S.calm) * ease(dt, 14)
  const climbing = ss((S.mid / Math.max(S.calm, 0.02) - 1.1) / 0.25) * (1 - ss((loud - 0.2) / 0.4))
  S.wound = clamp01(S.wound + dt * (climbing > 0.3 ? climbing / BUILD : -0.5))

  const slam = num(f.dr_slam), gold = num(f.ds_new)
  const dropped = slam > S.slam + 0.3, midnight = gold > 0 && S.gold === 0
  S.slam = slam
  S.gold = gold
  S.sinceDrop = Math.min(31, S.sinceDrop + dt)
  S.rushT -= dt
  if (dropped || midnight) { S.rushT = RUSH; S.sinceDrop = 0 }
  S.rush += ((S.rushT > 0 ? 1 : 0) - S.rush) * ease(dt, S.rushT > 0 ? 0.15 : 0.7)

  for (const k of PHASES) {
    const v = SPEED[k]
    const speed = v.rest + react * (v.loud * S.full + v.kick * S.push + v.rush * S.rush + v.build * S.wound)
    S.ph[k] += dt * Math.min(v.cap, speed)
  }
  S.ph.drv_go %= LAP

  for (const k of LEVELS) S.level[k] = heavy(S.level[k], num(f[k]), dt)

  const snare = num(f.ds_snare)
  S.snareT += dt
  if (snare > S.snareIn + 0.12 && S.snareT >= BEAT) { S.snareT = 0; S.snare = snare }
  S.snareIn = snare
  S.snare *= Math.exp(-dt / 0.15)

  // once the new year has shown, it stays up for as long as the gold does
  S.yearUp = gold > 0.004 && (S.yearUp || num(f.ds_yearW) > 0.9)

  // The story's own state is on the page (see decadence-hourglass), so a drop can carry it onward.
  const story = globalThis.__decadenceStory, burst = num(f.ds_burst)
  if (story) {
    if (burst > S.burst + 0.5) { S.goal = Math.floor(story.pos + 1 - TURN) + 1; S.glide = (S.goal - story.pos) / RUSH }
    story.pwT = 0
    if (S.goal !== null) {
      story.pos = Math.min(S.goal, story.pos + S.glide * dt)
      if (story.pos >= S.goal || story.forceW > 0.5 || gold > 0) S.goal = null
    }
  }
  S.burst = burst

  return {
    ...S.ph, ...S.level, ds_snare: S.snare,
    drv_on: 1, drv_full: 0.6 + (S.full - 0.6) * react, drv_drop: react > 0.2 ? S.sinceDrop : 31, drv_rush: S.rush * react, drv_build: S.wound * react,
    ds_yearW: Math.max(num(f.ds_yearW), S.yearUp ? ss(gold / 0.35) : 0),
  }
}

// A still dusk over the canvas while the shader compiles, which takes seconds and would show black.
const DUSK = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
<path d="M0 76Q14 77 24 69Q38 78 58 75Q70 74 80 68Q90 75 100 75V100H0Z" fill="#35156b"/>
<path d="M0 84Q20 88 36 79Q52 89 72 86Q86 85 100 79V100H0Z" fill="#8a4a0c"/>
<path d="M0 93Q30 95 52 88Q70 96 100 92V100H0Z" fill="#2b1058"/></svg>`
const coverWhileLoading = async (cranes) => {
  if (typeof document === 'undefined' || !document.body || cranes?.frameCount > 0) return
  const cover = document.createElement('div')
  cover.style.cssText = 'position:fixed;inset:0;z-index:1;pointer-events:none;transition:opacity 1.5s;background:linear-gradient(#150a33,#2a1a66 35%,#245f9c 66%,#2f86b8 75%)'
  cover.innerHTML = DUSK
  document.body.append(cover)
  const start = performance.now()
  // the page counts frames while it compiles; it sets error, to null if all is well, once it has a picture
  const lift = () => {
    if (cranes?.error === undefined && performance.now() - start < 30000) return void requestAnimationFrame(lift)
    cover.style.opacity = 0
    setTimeout(() => cover.remove(), 1600)
  }
  requestAnimationFrame(lift)
  // the compile blocks the page, so the cover has to be on the screen before it starts
  await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 200))])
}

// State lives on the page so a hot swap goes on from where it was.
export const make = async (cranes) => {
  await coverWhileLoading(cranes)
  return makeDrive(globalThis.__decadenceDrive ??= fresh())
}
