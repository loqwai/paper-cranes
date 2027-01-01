/**
 * decadence-drive: sound sets speed. For shaders/wip/decadence-show/4.frag.
 *
 * Load AFTER decadence-hourglass:
 *   ?wavelet=true&controller=wavelet-ease&controller=decadence-hourglass&controller=decadence-drive
 *
 * It replaces decadence-hourglass's motion phases (ds_wind, ds_fall, ds_swirl, ds_spin, ds_blow, ds_loop) and adds
 * dv_go, the flight. A kick adds speed that bleeds off over about a second, a build winds the speed up, a drop
 * rushes on. Phases only ever gain. No sound sets a place, a size or an angle, and the levels that set
 * brightness are eased too slowly to follow a beat.
 *
 * In the full story a drop also moves on to the next act, instead of visiting Shatter and coming back.
 */

// dv_go wraps here. What 4.frag builds on it must repeat after LAP.
export const LAP = 1024
const BLEED = 0.38       // a kick's speed is all but gone in a second
const REFILL = 0.33      // least seconds between two kicks that push, so the speed has time to fall again
const RUSH = 1.5         // seconds a drop rushes, and takes to reach the next act
const BEAT = 0.4         // least seconds between two snares that light anything
const BUILD = 10         // seconds of build that wind the speed right up
const TURN = 0.5         // an act has half become the next one here

// speed of each phase: at rest, and what loudness, kicks, a drop and a build add, up to a cap.
// The caps keep what passes a point (a streak, a glyph, a current) under three a second.
export const SPEED = {
  dv_go:    { rest: 0.07, loud: 0.13, kick: 1.15, rush: 1.2, build: 0.5,  cap: 1.5 },
  ds_wind:  { rest: 0.35, loud: 0.35, kick: 2.1,  rush: 2,   build: 1,    cap: 3 },
  ds_fall:  { rest: 0.5,  loud: 0.5,  kick: 2.9,  rush: 2,   build: 1,    cap: 4 },
  ds_swirl: { rest: 0.25, loud: 0.3,  kick: 1.9,    rush: 1.8, build: 0.8,  cap: 2.6 },
  ds_spin:  { rest: 0.08, loud: 0.1,  kick: 0.55,  rush: 0.5, build: 0.2,  cap: 0.75 },
  ds_blow:  { rest: 0.2,  loud: 0.15, kick: 0.62, rush: 0.5, build: 0.25, cap: 0.95 },
  ds_loop:  { rest: 0.22, loud: 0.2,  kick: 1.15,  rush: 1,   build: 0.4,  cap: 1.6 },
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
  ph: null, push: 0, kick: 0, kickT: 9, rush: 0, rushT: 0, sinceDrop: 31, slam: 1, gold: 0, burst: 1,
  full: 0, mid: null, calm: null, wound: 0, snare: 0, snareIn: 0, snareT: 9, yearUp: false, goal: null, glide: 0,
  level: Object.fromEntries(LEVELS.map((k) => [k, 0])),
})

export const makeDrive = (S = fresh()) => (f) => {
  const dt = num(f.ds_dt, 1) / 60
  // K7 only turns this down from its default: more than that flashes on a phone
  const react = Math.min(1, num(f.dr_react, 1))
  S.ph ??= Object.fromEntries(PHASES.map((k) => [k, num(f[k])]))

  const kick = num(f.ds_kick)
  S.kickT += dt
  if (kick > S.kick + 0.12 && S.kickT >= REFILL) { S.kickT = 0; S.push = Math.max(S.push, kick) }   // refills, never piles up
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
  S.ph.dv_go %= LAP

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
    dv_on: 1, dv_full: 0.6 + (S.full - 0.6) * react, dv_drop: react > 0.2 ? S.sinceDrop : 31, dv_rush: S.rush * react, dv_build: S.wound * react,
    ds_yearW: Math.max(num(f.ds_yearW), S.yearUp ? ss(gold / 0.35) : 0),
  }
}

// State lives on the page so a hot swap goes on from where it was.
export const make = () => makeDrive(globalThis.__decadenceDrive ??= fresh())
