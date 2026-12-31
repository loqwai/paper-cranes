import { existsSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import flashing from '../flashing-shaders.json'

describe('flashing-shaders.json', () => {
  // A renamed shader would silently lose its warning on the list page
  it.each(flashing.names)('%s is a shader in the repo', (name) => {
    expect(existsSync(new URL(`../shaders/${name}.frag`, import.meta.url))).toBe(true)
  })
})
