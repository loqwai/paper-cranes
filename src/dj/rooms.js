// The relay rooms the Decadence DJ page feeds (docs/decadence-dj.md). The key in the name is what lets a
// page send. ROOMS is the one setting for how many phones can follow: the relay takes 32 viewers a room,
// a limit set on purpose, so more rooms is Aaron's decision. After changing it, run scripts/nfc/dj-key.mjs.
export const ROOMS = 1
export const ROOM_HOLDS = 32      // MAX_VIEWERS in workers/remote-relay/src/mirror.js
export const roomName = (key, i) => `dj-${key}-${i}`
export const KEY = /^[A-Za-z0-9_-]{43}$/
