#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { catalog, recommend, vocabulary, mappingCatalog, mappingExample } from './index.mjs'

const [arg, ...extra] = process.argv.slice(2)
const reviewing = arg === '--lint' || arg === '--wcag'
const read = path => readFileSync(!path || path === '-' ? 0 : path, 'utf8').replace(/^\uFEFF/, '')
try {
  if (reviewing) {
    const { lint, checkAccessibility, parseRules, specify } = await import('./api.mjs')
    const { decode } = await import('./spec.mjs')
    const args = extra.filter(a=>!a.startsWith('--'))
    const options = {}
    for(const flag of extra.filter(a=>a.startsWith('--'))){
      if (flag==='--strict') continue
      if (flag.startsWith('--rules=') && arg==='--lint') options.rules=parseRules(JSON.parse(read(flag.slice(8))))
      else if (flag.startsWith('--artifact=')) options.artifact=read(flag.slice(11))
      else if (flag.startsWith('--contrast=')) options.contrast=JSON.parse(read(flag.slice(11)))
      else throw Error('Unknown review option '+flag)
    }
    if (args.length>2) throw Error('Use a request or a plan with optional records.')
    const raw = read(args[0])
    const value = raw.trim().startsWith('{') ? JSON.parse(raw) : decode(raw,'yaml')
    const isSpec = value && typeof value==='object' && ('schema' in value || 'visualization' in value)
    if (!isSpec && args.length>1) throw Error('A separate records file requires a plan.')
    const rows = args[1] ? JSON.parse(read(args[1])) : isSpec ? undefined : value?.data ?? value?.rows
    const review = arg==='--lint' ? lint : checkAccessibility
    const report = review(isSpec?value:specify(value),rows,options)
    console.log(JSON.stringify(report,null,2))
    if (!report.ok || extra.includes('--strict') && report.summary.warning>0) process.exitCode=1
  } else if (['--profile','--spec','--yaml','--validate','--svg','--html'].includes(arg)) {
    const output = arg === '--svg' || arg === '--html'
    if (extra.length > (output ? 2 : 1)) throw Error('Too many input files.')
    const {profile,specify,serialize,parseSpec,render,visualize} = await import('./api.mjs')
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
    console.log('vizintent [request.json | - | --catalog | --vocabulary | --mappings | --example=charts/samples]\nRead a JSON request from a file or stdin. Output is JSON.\nInstalled package: vizintent [--profile | --spec | --yaml | --validate] [file | -]\nvizintent [--svg | --html] [request.json | plan.yml rows.json]\nvizintent [--lint | --wcag] plan.yml [rows.json] [--strict] [--artifact=file] [--contrast=pairs.json]\nvizintent --lint request.json [--rules=rules.json]')
  } else {
    const result = arg === '--mappings' ? mappingCatalog() : arg?.startsWith('--example=') ? mappingExample(arg.slice(10))
      : arg === '--catalog' ? catalog() : arg === '--vocabulary' ? vocabulary()
      : recommend(JSON.parse(readFileSync(!arg || arg === '-' ? 0 : arg, 'utf8').replace(/^\uFEFF/, '')))
    console.log(JSON.stringify(result, null, 2))
  }
} catch (error) {
  console.error('vizintent: ' + (error instanceof SyntaxError ? 'Invalid JSON.' : error.message))
  process.exitCode = reviewing ? 2 : 1
}
