// Put NFC variant short links into the 2cb.pw KV namespace, then verify every one answers 301 to its `full`.
//
//   node scripts/nfc/short-links.mjs <variants.json> [--verify-only] [--dry-run] [--origin https://visuals.beadfamous.com]
//
// --origin sends every tag to that deploy instead of the one in `full`: tags written against a branch
// preview move to production once the branch merges. Phones that already followed a tag keep the old
// target, because the 301 is cached for a year, so keep the preview branch alive.
//
// Each variant needs `short` (https://2cb.pw/<slug>) and `full`. Safety: a slug that already exists
// is only rewritten when it points at the same shader folder on a paper-cranes deploy;
// anything else is reported and left alone. wrangler runs from os.tmpdir() so no repo wrangler config
// is picked up. A missing slug at the show is exactly the ece353a7 failure, so the verify pass is the
// point: it reads the live redirect for every tag.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const NAMESPACE = 'e239df04697f45d78631c29760c1a5b9'
const args = process.argv.slice(2)
const originAt = args.indexOf('--origin')
const origin = originAt < 0 ? null : args[originAt + 1]
const file = args.find((a, i) => !a.startsWith('--') && (originAt < 0 || i !== originAt + 1))
const verifyOnly = args.includes('--verify-only')
const dryRun = args.includes('--dry-run')
if (!file) { console.error('usage: node scripts/nfc/short-links.mjs <variants.json> [--verify-only] [--dry-run] [--origin <url>]'); process.exit(2) }

const retarget = full => {
  if (!origin) return full
  const u = new URL(full)
  return `${new URL(origin).origin}${u.pathname}${u.search}`
}
const variants = JSON.parse(readFileSync(file, 'utf8')).map(v => ({ ...v, full: retarget(v.full) }))
const slugOf = short => new URL(short).pathname.slice(1)
const OUR_HOST = /^(visuals\.beadfamous\.com|[\w-]+\.paper-cranes-visuals\.pages\.dev)$/
const family = url => {
  if (!URL.canParse(url)) return null
  const u = new URL(url)
  return OUR_HOST.test(u.host) ? (u.searchParams.get('shader') ?? '').split('/').slice(0, -1).join('/') : null
}
const work = mkdtempSync(join(tmpdir(), 'short-links-'))
const wrangler = (...a) => execFileSync('npx', ['wrangler', ...a], { cwd: work, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

if (!verifyOnly) {
  const prefixes = [...new Set(variants.map(v => slugOf(v.short).split('/')[0]))]
  const existing = new Set(prefixes.flatMap(p =>
    JSON.parse(wrangler('kv', 'key', 'list', '--remote', '--namespace-id', NAMESPACE, '--prefix', p)).map(k => k.name)))
  const put = [], refused = []
  for (const v of variants) {
    const slug = slugOf(v.short)
    if (existing.has(slug)) {
      const cur = wrangler('kv', 'key', 'get', '--remote', '--namespace-id', NAMESPACE, slug).trim()
      if (cur === v.full) continue
      if (family(cur) === null || family(cur) !== family(v.full)) { refused.push({ slug, cur }); continue }
    }
    put.push({ key: slug, value: v.full })
  }
  console.log(JSON.stringify({ existing: existing.size, toPut: put.length, refused }))
  if (put.length && !dryRun) {
    const bulk = join(work, 'bulk.json')
    writeFileSync(bulk, JSON.stringify(put))
    console.log(wrangler('kv', 'bulk', 'put', '--remote', '--namespace-id', NAMESPACE, bulk).trim().split('\n').pop())
  }
}

// Asking for a slug that is not there yet makes Cloudflare answer 404 for it for the next minute.
if (dryRun) process.exit(0)

// VERIFY: every short must answer 301 with Location === full
const ATTEMPTS = verifyOnly ? 3 : 50
const check = async v => {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const r = await fetch(v.short, { redirect: 'manual' })
      const loc = r.headers.get('location')
      if (r.status === 301 && loc === v.full) return { slug: slugOf(v.short), ok: true }
      if (attempt === ATTEMPTS - 1) return { slug: slugOf(v.short), ok: false, status: r.status, loc }
    } catch (e) {
      if (attempt === ATTEMPTS - 1) return { slug: slugOf(v.short), ok: false, error: String(e) }
    }
    await new Promise(r => setTimeout(r, 1500))
  }
}
const results = []
const queue = [...variants]
await Promise.all(Array.from({ length: 12 }, async () => { while (queue.length) results.push(await check(queue.shift())) }))
const bad = results.filter(r => !r.ok)
console.log(JSON.stringify({ verified: results.length - bad.length, of: results.length, bad: bad.slice(0, 20) }))
process.exit(bad.length ? 1 : 0)
