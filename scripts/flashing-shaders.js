#!/usr/bin/env node
// Refresh flashing-shaders.json, the names the list page marks "strong flashing", from a flash sweep.
//   node scripts/flashing-shaders.js <sweep.json> [YYYY-MM-DD of the sweep, default today]
// The sweep is a JSON array with one entry per failing shader, each with a `name`.
// It replaces the whole list: a fixed shader loses its mark when the new sweep no longer names it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const [sweepPath, date = new Date().toLocaleDateString('sv')] = process.argv.slice(2)
if (!sweepPath) throw new Error('Usage: node scripts/flashing-shaders.js <sweep.json> [YYYY-MM-DD]')

const listUrl = new URL('../flashing-shaders.json', import.meta.url)
const list = JSON.parse(readFileSync(listUrl, 'utf8'))
const names = [...new Set(JSON.parse(readFileSync(sweepPath, 'utf8')).map((entry) => entry.name))].sort()

// An empty or half-read sweep must not wipe the warnings
if (names.length === 0 || names.includes(undefined)) throw new Error(`${sweepPath}: every entry needs a name`)
const missing = names.filter((name) => !existsSync(new URL(`../shaders/${name}.frag`, import.meta.url)))
if (missing.length > 0) throw new Error(`No shader file for: ${missing.join(', ')}`)

const added = names.filter((name) => !list.names.includes(name))
const removed = list.names.filter((name) => !names.includes(name))
writeFileSync(listUrl, JSON.stringify({ ...list, measured: date, names }, null, 2) + '\n')
console.log(`${fileURLToPath(listUrl)}: ${names.length} marked`)
console.log(`added: ${added.join(', ') || 'none'}`)
console.log(`removed: ${removed.join(', ') || 'none'}`)
