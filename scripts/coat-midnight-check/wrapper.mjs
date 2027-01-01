// Does a change to the shared shader wrapper alter any other visual? Wraps every shader with both versions and compares the bytes.
// node scripts/coat-midnight-check/wrapper.mjs <old commit> [new commit, default the file on disk]
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const [old, now] = process.argv.slice(2), dir = 'src/shader-transformers', file = `${dir}/shader-wrapper.js`
const show = (sha) => execFileSync('git', ['show', `${sha}:${file}`], { encoding: 'utf8' })
const load = async (name, code) => { const at = resolve(dir, `.check-${name}.mjs`); writeFileSync(at, code); try { return (await import(pathToFileURL(at))).shaderWrapper } finally { unlinkSync(at) } }
const A = await load('old', show(old)), B = await load('new', now ? show(now) : readFileSync(file, 'utf8'))
const wrap = (f, code) => { try { return f(code) } catch (e) { return `refused: ${e.message}` } }
const files = execFileSync('git', ['ls-files', '--', 'shaders/*.frag', 'shaders/**/*.frag'], { encoding: 'utf8', maxBuffer: 1e8 }).trim().split('\n')
let same = 0, refused = 0; const differ = []
// with no link, and with a link that sets many parameters, because the new code reads the link
for (const search of ['', '?shader=x&knob_1=0.5&cm_a=4.5&cm_fur=2&cm_sky=1&seed=0.3']) {
  if (search) globalThis.window = { location: { search } }
  for (const f of files) { const code = readFileSync(f, 'utf8'), a = wrap(A, code), b = wrap(B, code); if (a.startsWith('refused')) refused++; if (a === b) same++; else differ.push(f + (search ? ' (with link)' : '')) }
}
console.log(`${files.length} shaders, wrapped with and without link parameters: ${same} identical, ${differ.length} differ, ${refused} refused by the old wrapper\n${differ.join('\n')}`)
