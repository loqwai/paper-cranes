// The relay rooms the Decadence DJ page feeds (docs/decadence-dj.md). The relay takes 32 viewers a room,
// so the phones are spread over several and the DJ page sends each message to all of them. The key in the
// name is what lets a page send.
export const ROOMS = 16
export const roomName = (key, i) => `dj-${key}-${i}`
export const KEY = /^[A-Za-z0-9_-]{43}$/
