import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { catalog, recommend, vocabulary } from 'vizintent'

const fields = names => Object.fromEntries(names.split(' ').filter(Boolean).map(key => [key, key]))
const choose = input => recommend(input).recommendation?.id
const fixtures = [
  ['monitor','time value low high','range-band'],
  ['monitor','time value threshold','threshold-line'],
  ['monitor','time value stdDev','spread-band'],
  ['monitor','time value target','target-line'],
  ['spark-monitor','time value low high','spark-range-band'],
  ['spark-monitor','time value threshold critical','spark-threshold-line'],
  ['spark-monitor','time value stdDev','spark-spread-band'],
  ['spark-trend','time series value','spark-line'],
  ['spark-volume','time value','spark-column',['additive']],
  ['spark-volume','time value','spark-area',['additive'],{timeCount:60}],
  ['spark-target','time value target','spark-target-line'],
  ['spark-deviation','time series value target','spark-deviation'],
  ['spark-streak','time value target','spark-win-loss'],
  ['compare','category value','bar', [], { maxLabelLength: 19, categoryCount: 4 }],
  ['compare','category value','column', [], { categoryCount: 3 }],
  ['compare','category series value','grouped-bar'],
  ['compare','category series value','heatmap', [], { categoryCount: 20, seriesCount: 8 }],
  ['rank','category value','bar'],
  ['trend','time value','line'],
  ['trend','time series value','small-multiples', [], { seriesCount: 6 }],
  ['trend','time series value','stacked-area',['parts']],
  ['composition','category value','donut',['parts'], {categoryCount: 4}],
  ['composition','category value','treemap',['parts'], {categoryCount: 20}],
  ['composition','category series value','percent-bar',['parts']],
  ['composition','category series value','stacked-bar',['parts','absolute']],
  ['relationship','x y','scatter'],
  ['relationship','x y size','bubble'],
  ['distribution','value','histogram',['observations']],
  ['distribution','category value','box-plot',['observations']],
  ['change','time series value','slope',[], {timeCount: 2}],
  ['change','category value order','waterfall',['deltas']],
  ['matrix','category series value','heatmap'],
  ['flow','from to value','sankey',['measured-flow']],
  ['flow','from to','network'],
  ['decisions','from to label','flowchart',['branching']],
  ['process','step order','process'],
  ['handoffs','step order owner','swimlane'],
  ['sequence','from to order label','sequence',['messages']],
  ['allowed-transitions','from to','state-diagram',['states','authoritative-rules']],
  ['observed-transitions','from to','state-diagram',['states','observed-events']],
  ['connections','from to','network'],
  ['dependencies','from to','dependency',['prerequisites']],
  ['architecture','from to','architecture',['components']],
  ['data-flow','from to label','data-flow',['payloads']],
  ['hierarchy','from to','tree',['hierarchical']],
  ['reporting','from to','org-chart',['reporting-lines']],
  ['schema','from to label','er',['entities']],
  ['schedule','step start end','gantt'],
  ['chronology','step time','timeline'],
  ['prioritize','category x y','quadrant',['thresholds']],
  ['causes','from to category','fishbone',['single-effect']],
  ['journey','step order label','journey',['experience']],
  ['lookup','','table',['records']],
  ['summary','','sentence',['single-fact']]
]
for (const [intent, names, id, facts = [], profile = {}] of fixtures) {
  test(intent + ' → ' + id + ' (' + names + ')', () => {
    const input = {intent, fields: fields(names), facts, profile}
    const copy = structuredClone(input)
    const result = recommend(input)
    assert.equal(result.recommendation?.id, id)
    assert.deepEqual(input, copy)
    assert.deepEqual(recommend(input), result)
    assert.equal(result.status, 'recommended')
    for (const candidate of [result.recommendation, ...result.alternatives]) {
      assert.equal(candidate.reasons.reduce((n,r) => n + r.points, 0), candidate.score)
      assert(candidate.score >= 0 && candidate.score <= 100)
    }
  })
}

test('all rule cards are usable and the generated catalog agrees with the Markdown', () => {
  assert.deepEqual(new Set(vocabulary().intents), new Set(fixtures.map(([intent]) => intent)))
  for (const r of catalog()) {
    const md = readFileSync('skills/vizintent/references/' + r.path,'utf8')
    const parsed = JSON.parse(md.split('```json')[1].split('```')[0])
    for (const [k,v] of Object.entries(parsed)) assert.deepEqual(r[k],v)
    const intent = Object.keys(r.intents)[0]
    const facts = [...r.requires ?? [], ...r.byIntent?.[intent] ?? []].filter(f => f !== 'twoTimes')
    const request = {intent, facts, prefer:r.id, profile:{timeCount:2},
      fields:fields([...new Set(Object.values(r.mapping).filter(x => !x.endsWith('?')))].join(' '))}
    assert.equal(choose(request), r.id)
  }
  const items = catalog()
  items[0].title = 'modified'
  assert.notEqual(catalog()[0].title, items[0].title)
})

test('sparkline periods must be unique within a series, with two readings per row', () => {
  const req = JSON.parse(readFileSync('examples/sparklines.json','utf8'))
  const r = recommend(req)
  assert.equal(r.recommendation.id,'spark-deviation')
  assert.deepEqual(r.recommendation.mapping,{x:'day',y:'orders',row:'store',reference:'goal'})
  assert.equal(r.profile.hasMissing,true)
  assert.equal(choose({...req, rows:req.rows.toReversed()}), 'spark-deviation')
  const withRow = extra => recommend({...req,rows:[...req.rows, extra]})
  for (const row of [req.rows[0], {...req.rows[0], store:null}, {...req.rows[0],day:null},
    {...req.rows[0],store:'New'}]) assert.equal(withRow(row).status, 'needs-input')
  assert.equal(choose({...req,rows:req.rows.slice(0,-1)}), undefined)
  assert.equal(recommend({...req,rows:req.rows.filter(r=>r.orders!==null)}).profile.hasMissing,true)
  assert.equal(choose({intent:'spark-trend',fields:fields('time value'),profile:{seriesCount:2}}),undefined)
  const dates=['2026-04-01','2026-04-01T03:00:00+03:00']
  assert.equal(choose({intent:'spark-trend',rows:dates.map(time=>({time,value:2}))}),undefined)
})

test('target comparisons need explicit, paired numeric evidence, including zero', () => {
  const rows = [{time:1,value:0,target:0},{time:2,value:-2,target:0}]
  const input = {intent:'spark-streak',fields:fields('time value target'),rows}
  assert.equal(choose(input),'spark-win-loss')
  assert.equal(choose({...input, fields:fields('time value')}),undefined)
  assert.equal(choose({...input, fields:{...input.fields,target:'value'}}),undefined)
  const target = t => ({...input,rows:[rows[0],{...rows[1],target:t}]})
  assert.throws(()=>recommend(target('0')),/numbers for target/)
  assert.equal(choose(target(null)),undefined)
  assert.equal(choose({...target(null),intent:'spark-trend'}),'spark-line')
  const signed = recommend({...input,intent:'spark-volume',facts:['additive'],prefer:'spark-area'})
  assert.equal(signed.recommendation.id,'spark-column')
  assert.equal(signed.exclusions[0].id,'spark-area')
  assert.equal(choose({intent:'spark-trend',rows:[{day:'2026-04-01',n:4},{day:'2026-04-02',n:0}]}),'spark-line')
})

test('a policy cannot be inferred from an observation, even with prefer', () => {
  const input = {intent:'allowed-transitions',facts:['states','observed-events'],fields:fields('from to'),prefer:'state-diagram'}
  const r = recommend(input)
  assert.equal(r.status, 'needs-input')
  assert.equal(r.recommendation,null)
  assert.match(r.exclusions[0].reasons.join(), /authoritative-rules/)
  assert.equal(choose({...input,intent:'observed-transitions'}),'state-diagram')
})
test('graphs with cycles or multiple parents cannot be strict trees', () => {
  for (const last of [{from:'c',to:'a'}, {from:'a',to:'c'}]) {
    const r = recommend({intent:'hierarchy', facts:['hierarchical'], fields:fields('from to'),
      rows:[{from:'a',to:'b'},{from:'b',to:'c'},last]})
    assert.equal(r.recommendation.id,'network')
    assert(r.exclusions.some(e => e.id === 'tree'))
  }
})
test('row inference respects gaps and maps original labels', () => {
  const rows = [{day:'2026-01-01',sales:23},{day:'2026-01-02',sales:null},{day:'2026-01-03',sales:25}]
  const result = recommend({intent:'trend',rows})
  assert.equal(result.profile.hasMissing,true)
  assert.deepEqual(result.recommendation.mapping,{x:'day',y:'sales'})
  assert.equal(choose({intent:'trend',rows:rows.slice(0,1)}),undefined)
  assert.equal(choose({intent:'trend',rows:[{year:2025, visits:2}]}),undefined)
  assert.equal(recommend({rows}).status,'needs-input')
})
test('hard gates survive explicit preferences', () => {
  const request = {intent:'composition',facts:['parts'], prefer:'donut',fields:fields('category value')}
  assert.equal(choose({...request,profile:{categoryCount:6}}),'donut')
  assert.notEqual(choose({...request,profile:{categoryCount:7}}),'donut')
  assert.equal(choose({...request,rows:[{category:'a',value:1},{category:'b',value:-1}]}),undefined)
  const flow = {intent:'flow',fields:fields('from to value'),facts:['measured-flow'],prefer:'sankey'}
  assert.equal(choose({...flow, rows:[{from:'a',to:'b',value:0}]}),'network')
  assert.equal(choose({...flow, rows:[{from:'a',to:'b',value:-5}]}),'network')
  assert.equal(choose({intent:'relationship',fields:fields('x y size'),rows:[{x:1,y:2,size:-1}]}),'scatter')
  assert.equal(choose({intent:'relationship',fields:{x:'one',y:'one'}}),undefined)
})
test('limits, raw observations and date checks', () => {
  assert.deepEqual(recommend({intent:'rank',fields:fields('category value'),limit:1}).alternatives,[])
  assert.equal(choose({intent:'distribution',fields:fields('value')}),undefined)
  assert.equal(choose({intent:'schedule',fields:fields('step start end'),rows:[{step:'First',start:2,end:1}]}),undefined)
  assert.equal(choose({intent:'process',fields:fields('step order'),facts:['branching']}),undefined)
})
test('invalid calls are rejected before ranking', () => {
  for (const input of [null,[],{intent:'foo'}, {intent:'toString'},{limit:0}, {typo:true}, {facts:['guess']},
    {rows:[]}, {profile:{timeCount:0}}, {profile:{hasNegative:1}}, {fields:{typo:'x'}},
    {fields:fields('time'),rows:[{time:'2026-02-30'}]}, {fields:fields('value'),rows:[{value:'42'}]},
    {fields:fields('x'),rows:[{x:NaN}]},{rows:[{}],profile:{}},{fields:fields('from'),rows:[{to:1}]}]) {
    assert.throws(() => recommend(input), TypeError)
  }
})
test('skill CLI and imported library agree on every example', () => {
  for (const file of readdirSync('examples').filter(f => f.endsWith('.json'))) {
    const input = readFileSync('examples/' + file,'utf8')
    const p = spawnSync(process.execPath,['skills/vizintent/scripts/cli.mjs','-'],{input,encoding:'utf8'})
    assert.equal(p.status,0,p.stderr)
    assert.deepEqual(JSON.parse(p.stdout),recommend(JSON.parse(input)))
  }
  const bad = spawnSync(process.execPath,['skills/vizintent/scripts/cli.mjs','-'],{input:'{',encoding:'utf8'})
  assert.equal(bad.status,1)
  assert.equal(bad.stdout,'')
})
test('a series count cannot replace the field identifying each series', () => {
  const input = {intent:'trend', fields:fields('time value'),profile:{seriesCount:9}}
  const r = recommend(input)
  assert.equal(r.status,'needs-input')
  assert.match(r.question,/9 series/)
  assert.equal(choose({...input,fields:fields('time value series')}),'small-multiples')
})
test('README and skill examples use supported inputs and yield their documented mappings', () => {
  const chart = recommend({intent:'trend',fields:{time:'week',value:'expirations',series:'branch'},profile:{seriesCount:9,timeCount:12}})
  assert.deepEqual(chart.recommendation.mapping, {x:'week',y:'expirations',panel:'branch'})
  const skill = readFileSync('skills/vizintent/SKILL.md','utf8')
  const input = JSON.parse(skill.split('```json')[1].split('```')[0])
  assert.equal(choose(input),'state-diagram')
})

test('score bounds hold for every possible adjustment combination', () => {
  for (const r of catalog()) {
    const changes = (r.adjust ?? []).map(([,points]) => points)
    for (const base of Object.values(r.intents)) {
      assert(base + changes.reduce((s, n) => s + Math.max(n,0),0) <= 100, r.id)
      assert(base + changes.reduce((s, n) => s + Math.min(n,0),0) >= 0, r.id)
    }
  }
})
test('all local Markdown links resolve and vocabulary is documented', async () => {
  const {existsSync} = await import('node:fs')
  const {join, dirname} = await import('node:path')
  function verify(file) {
    const body = readFileSync(file,'utf8')
    for (const [,url] of body.matchAll(/\]\(([^)]+)\)/g)) {
      if (url.startsWith('https://')) continue
      const [path,fragment] = url.split('#')
      const target = path ? join(dirname(file),path) : file
      assert(existsSync(target),file + ' → ' + url)
      if (fragment) {
        const page = path ? readFileSync(target,'utf8') : body
        const anchors = [...page.matchAll(/^#{1,6} (.+)$/gm)].map(([,title])=>'#'+title.toLowerCase().replace(/[^\w -]/g,'').replaceAll(' ','-'))
        assert(anchors.includes('#'+fragment),file + ' → ' + url)
      }
    }
  }
  for (const file of ['README.md','docs/DIAGRAMS.md','docs/QUERY-PROVIDERS.md','docs/ACCESS-PLAN.md','docs/DATA-EXPLORER.md','docs/CONVERSATION.md','docs/CHAT.md','docs/AGENTS.md','docs/EVALUATIONS.md','docs/RANKING.md','skills/vizintent-author/SKILL.md','skills/vizintent-review/SKILL.md','ATTRIBUTION.md','SPEC.md','skills/vizintent/SKILL.md','skills/vizintent/references/catalog.md','skills/vizintent/references/contract.md','skills/vizintent/references/credits.md']) verify(file)
  const guide = readFileSync('skills/vizintent/references/contract.md','utf8')
  for (const term of [...vocabulary().intents,...vocabulary().facts]) assert(guide.includes('| ' + term + ' |'), term)
})
