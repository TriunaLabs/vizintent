import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const root = 'skills/vizintent/references'
const rules = []
const headings = []
const slugs = /^[a-z][a-z0-9-]*$/
const vocab = {
  roles: 'category series time value target threshold critical low high stdDev x y size order from to label step owner start end'.split(' '),
  facts: ('parts additive hierarchical observations deltas measured-flow observed-events branching messages states ' +
    'authoritative-rules prerequisites reporting-lines components payloads entities thresholds single-effect experience ' +
    'records single-fact handoffs absolute').split(' '),
  derived: ('multipleSeries longLabels manyCategories fewCategories manySeries negative zeroTotal emptyGroup ' +
    'tooManySlices singleCategory singleTime twoTimes invalidSize grouped notTree reversedDates denseTime duplicatePeriod incompleteKey shortHistory unpairedTarget invalidRange invalidThreshold invalidSpread').split(' ')
}

for (const family of ['charts', 'diagrams', 'sparklines', 'alternatives']) {
  const dir = root + '/' + family
  headings.push('## ' + family[0].toUpperCase() + family.slice(1), '', '| Visual | Intent | Required roles |', '| --- | --- | --- |')
  for (const file of readdirSync(dir).filter(f => f.endsWith('.md')).sort()) {
    const path = family + '/' + file
    const md = readFileSync(root + '/' + path, 'utf8').replaceAll('\r\n','\n').trim()
    const parts = md.split(/^## .+\n/m).map(s => s.trim())
    assert.equal(parts.length, 5, path)
    const [intro, example, caution, alternative, block] = parts
    const [title, why] = intro.slice(2).split('\n\n')
    assert([title, why, example, caution, alternative].every(Boolean), path)
    assert(block.startsWith('```json\n') && block.endsWith('\n```'), path)
    const r = JSON.parse(block.slice(8,-4))
    assert(slugs.test(r.id) && file === r.id + '.md' && !rules.some(x => x.id === r.id), path)
    assert(Object.keys(r).every(k => ['id','intents','mapping','requires','adjust','exclude','byIntent'].includes(k)), path)
    assert(Object.keys(r.intents).length, path)
    for (const [key, points] of Object.entries(r.intents)) {
      assert(slugs.test(key) && Number.isInteger(points) && points > 0 && points <= 100, path)
    }
    for (const role of Object.values(r.mapping)) assert(vocab.roles.includes(role.replace(/\?$/, '')), path)
    for (const key of Object.keys(r.byIntent ?? {})) assert(Object.hasOwn(r.intents, key), path)
    for (const need of [...r.requires ?? [], ...Object.values(r.byIntent ?? {}).flat()]) {
      assert(vocab.facts.includes(need) || vocab.derived.includes(need), path + ' ' + need)
    }
    const signals = [...vocab.facts, ...vocab.derived]
    for (const [key, reason] of Object.entries(r.exclude ?? {})) assert(signals.includes(key) && reason, path)
    for (const [key, amount, reason] of r.adjust ?? []) {
      assert(signals.includes(key) && Number.isInteger(amount) && reason, path)
    }
    rules.push({ ...r, family, title, why, caution, alternative, path })
    const required = [...new Set(Object.values(r.mapping).filter(v => !v.endsWith('?')))]
    headings.push('| [' + title + '](' + path + ') | ' + Object.keys(r.intents).join(', ') + ' | ' + (required.join(', ') || 'See evidence') + ' |')
  }
  headings.push('')
}
const intents = [...new Set(rules.flatMap(r => Object.keys(r.intents)))].sort()
const index = ['# Visual catalog', '',
  'Choose by [intent and evidence](contract.md). Each entry includes the exact scoring rule, an example and a tradeoff.',
  'Roles alone do not guarantee eligibility. Check the evidence requirements in the entry.', '', ...headings]
writeFileSync(root + '/catalog.md', index.join('\n'))
const src = ['// Generated from the Markdown rules by tools/catalog.mjs. Do not edit.',
  ...Object.entries({ ...vocab, intents, ids: rules.map(r => r.id) }).map(([key, values]) =>
    'export const ' + key + ' = ' + JSON.stringify(values) + ' as const'),
  'import type { Rule } from "./index.mjs"' , 'export const rules: readonly Rule[] = [', ...rules.map(r => '  ' + JSON.stringify(r) + ','), '] as const', '']
writeFileSync('src/catalog.mts', src.join('\n'))
console.log(rules.length + ' rules for ' + intents.length + ' intents')
