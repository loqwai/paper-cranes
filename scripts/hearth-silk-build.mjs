// GLSL has no include: this joins the-hearth/silk-parts into the shipped silk-N.frag files.
// A scene names its parts with lines like `//= common dancer silk`. Usage: node scripts/hearth-silk-build.mjs
import { readdirSync, readFileSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'

const dir = fileURLToPath(new URL('../shaders/redaphid/wip/the-hearth/', import.meta.url))
const part = (name) => readFileSync(`${dir}silk-parts/${name}.glsl`, 'utf8').trim()

for (const file of readdirSync(`${dir}silk-parts`).filter(f => /^silk-\d+\.glsl$/.test(f))) {
    const name = file.replace('.glsl', '')
    const joined = part(name).replace(/^\/\/= (.+)$/m, (_, names) => names.trim().split(/\s+/).map(part).join('\n\n'))
    const [first, ...rest] = joined.split('\n')
    writeFileSync(`${dir}${name}.frag`, [first, `// GENERATED from silk-parts/${file} by scripts/hearth-silk-build.mjs. Edit the parts.`, ...rest, ''].join('\n'))
    console.log(`${name}.frag`)
}
