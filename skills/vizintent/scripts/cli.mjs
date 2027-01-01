#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { catalog, recommend, vocabulary, mappingCatalog, mappingExample } from './index.mjs'

const [arg, ...extra] = process.argv.slice(2)
try {
  if (extra.length) throw new Error('Expected a single file, - or an option. Try --help.')
  if (arg === '--help' || arg === '-h' || (!arg && process.stdin.isTTY)) {
    console.log('vizintent [request.json | - | --catalog | --vocabulary | --mappings | --example=charts/samples]\nRead a JSON request from a file or stdin. Output is JSON.')
  } else {
    const result = arg === '--mappings' ? mappingCatalog() : arg?.startsWith('--example=') ? mappingExample(arg.slice(10))
      : arg === '--catalog' ? catalog() : arg === '--vocabulary' ? vocabulary()
      : recommend(JSON.parse(readFileSync(!arg || arg === '-' ? 0 : arg, 'utf8').replace(/^\uFEFF/, '')))
    console.log(JSON.stringify(result, null, 2))
  }
} catch (error) {
  console.error('vizintent: ' + (error instanceof SyntaxError ? 'Invalid JSON.' : error.message))
  process.exitCode = 1
}
