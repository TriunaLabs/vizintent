#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { catalog, recommend, vocabulary, mappingCatalog, mappingExample } from './index.mjs'

const [arg, ...extra] = process.argv.slice(2)
try {
  if (['--profile','--spec','--yaml','--validate','--svg','--html'].includes(arg)) {
    const output = arg === '--svg' || arg === '--html'
    if (extra.length > (output ? 2 : 1)) throw Error('Too many input files.')
    const {profile,specify,serialize,parseSpec,render,visualize} = await import('./api.mjs')
    const read = path => readFileSync(!path || path === '-' ? 0 : path, 'utf8').replace(/^\uFEFF/, '')
    const input = read(extra[0])
    if (output) {
      const format = arg.slice(2)
      console.log(extra[1] ? render(parseSpec(input),JSON.parse(read(extra[1])),{format})
        : visualize({...JSON.parse(input),output:format}))
    } else if (arg === '--validate') console.log(serialize(parseSpec(input)))
    else if (arg === '--profile') console.log(JSON.stringify(profile(JSON.parse(input)),null,2))
    else console.log(serialize(specify(JSON.parse(input)),arg === '--yaml' ? 'yaml' : 'json'))
  } else if (extra.length) throw new Error('Expected a single file, - or an option. Try --help.')
  else if (arg === '--help' || arg === '-h' || (!arg && process.stdin.isTTY)) {
    console.log('vizintent [request.json | - | --catalog | --vocabulary | --mappings | --example=charts/samples]\nRead a JSON request from a file or stdin. Output is JSON.\nInstalled package: vizintent [--profile | --spec | --yaml | --validate] [file | -]\nvizintent [--svg | --html] [request.json | plan.yml rows.json]')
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
