// Mint the key for the Decadence DJ page (docs/decadence-dj.md).
//
//   node scripts/nfc/dj-key.mjs <link file> [--new] [--origin https://nfc-decadence.paper-cranes-visuals.pages.dev] [--print-views]
//
// Writes the DJ link, which holds the key, to <link file> and puts the matching public view ids into
// controllers/decadence-live.js. The key is never printed: whoever has it leads every sticker phone, so
// <link file> must be outside the repo. A key already in that file is kept, for when only ROOMS changed.
// --new replaces it, after a leak: deploy the new decadence-live.js, and the old key stops working on each
// phone as it loads the new ids. Stickers and short links stay as they are.
// --print-views prints the ids and leaves decadence-live.js alone.
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { KEY, ROOMS, roomName } from '../../src/dj/rooms.js'

const ROOT = resolve(import.meta.dirname, '../..')
const args = process.argv.slice(2)
const at = args.indexOf('--origin')
const origin = at < 0 ? 'https://nfc-decadence.paper-cranes-visuals.pages.dev' : args[at + 1]
const file = args[0]
if (!file || file.startsWith('--')) { console.error('usage: node scripts/nfc/dj-key.mjs <link file> [--origin <url>] [--print-views]'); process.exit(2) }
if (!relative(ROOT, resolve(file)).startsWith('..') && !/^[a-z]:/i.test(relative(ROOT, resolve(file)))) { console.error('the link file must be outside the repo: it holds the key'); process.exit(2) }

const kept = !args.includes('--new') && existsSync(file) ? readFileSync(file, 'utf8').trim().split('#key=')[1] : null
const key = KEY.test(kept ?? '') ? kept : randomBytes(32).toString('base64url')
const views = []
for (let i = 0; i < ROOMS; i++) {
  const reply = await fetch(`https://relay.beadfamous.com/view-key/${roomName(key, i)}`)
  if (!reply.ok) throw new Error(`the relay answered ${reply.status} for room ${i}`)
  views.push((await reply.json()).view)
}
writeFileSync(file, `${origin}/decadence-dj.html#key=${key}\n`, { mode: 0o600 })
if (args.includes('--print-views')) { console.log(JSON.stringify(views)); process.exit(0) }

const target = `${ROOT}/controllers/decadence-live.js`
const source = readFileSync(target, 'utf8')
const next = source.replace(/export const VIEWS = \[[^\]]*\]/, `export const VIEWS = [\n${views.map((v) => `  '${v}',`).join('\n')}\n]`)
if (next === source && !views.every((v) => source.includes(v))) throw new Error('found no VIEWS list to replace')
writeFileSync(target, next)
console.log(`${kept === key ? 'kept the key' : 'new key'}; ${views.length} view ids written to controllers/decadence-live.js, link written to ${file}`)
