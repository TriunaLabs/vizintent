import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mappingCatalog,mappingExample,mappingFacts,recommend} from 'vizintent'

const rules=mappingCatalog()
test('every published mapping can win and every required input is enforced',()=>{
  assert.equal(new Set(rules.map(r=>r.key)).size,291)
  assert.equal(new Set(rules.map(r=>r.shape)).size,97)
  for(const rule of rules){
    const example=mappingExample(rule.shape)
    const fields=Object.fromEntries(Object.keys(rule.fields).map(k=>[k,k]))
    const request={...example,fields,facts:rule.facts,prefer:rule.id}
    const before=structuredClone(request)
    const result=recommend(request)
    assert.equal(result.recommendation?.key,rule.key,rule.key)
    assert.deepEqual(result.recommendation.mapping,fields)
    assert.equal(result.recommendation.specificity,rule.facts.length+Object.keys(fields).length)
    assert.deepEqual(recommend(request),result)
    assert.deepEqual(request,before)
    for(const k of Object.keys(fields)){
      const remaining={...fields}
      delete remaining[k]
      const blocked=recommend({...request,fields:remaining})
      assert.ok(blocked.exclusions.find(o=>o.key===rule.key)?.missing.includes(k),rule.key)
    }
    for(const fact of rule.facts){
      assert.ok(mappingFacts()[fact])
      const blocked=recommend({...request,facts:rule.facts.filter(k=>k!==fact)})
      assert.ok(blocked.exclusions.find(o=>o.key===rule.key)?.missing.includes('+'+fact),rule.key)
    }
  }
})
test('shape selection, explicit aliases, automatic search and caller isolation',()=>{
  const request={mapping:'charts/three',fields:{x:'age',y:'hours',size:'sales'},facts:['volume'],
    rows:[{age:22,hours:21,sales:450},{age:37,hours:26,sales:240}]}
  const answer=recommend(request)
  assert.equal(answer.recommendation.id,'bubble')
  assert.equal(answer.recommendation.mapping.size,'sales')
  assert.equal(recommend({...request,mapping:'auto',family:'charts',limit:1}).recommendation.key,'charts/three/bubble')
  assert.deepEqual(recommend({...request,limit:1}).alternatives,[])
  answer.recommendation.facts.length=0
  const sample=mappingExample('charts/three')
  sample.rows[0].size=-1
  assert.ok(mappingExample('charts/three').rows[0].size>0)
  assert.deepEqual(recommend(request).recommendation.facts,['volume'])
  const a=mappingExample('diagrams/process')
  delete a.fields.output
  assert.equal(recommend(a).recommendation.id,'swimlane')
  delete a.fields.owner
  assert.equal(recommend(a).recommendation.id,'steps')
})
test('invalid data cannot be forced by a preference',()=>{
  const cases=[
    ['charts/three','bubble',{size:-1}],
    ['charts/places','bubblemap',{latitude:110}],
    ['diagrams/gantt','gantt',{end:'2020-02-01'}],
    ['diagrams/unit-grid','unit-grid',{completed:101}],
    ['diagrams/schedule-network','schedule-network',{predecessor:'D'}],
    ['charts/pairs','scatter',{x:Infinity}],
    ['charts/pairs','scatter',{y:'five'}]
  ]
  for(const [shape,id,changes] of cases){
    const req=mappingExample(shape)
    Object.assign(req.rows[0],changes)
    const result=recommend({...req,prefer:id})
    assert.notEqual(result.recommendation?.id,id,shape)
    assert.ok(result.exclusions.some(e=>e.id===id&&e.reasons.length))
  }
  assert.equal(recommend({mapping:'charts/pairs',rows:[]}).status,'needs-input')
  assert.equal(recommend({mapping:'charts/pairs',fields:{x:'one',y:'one'}}).status,'needs-input')
  assert.throws(()=>recommend({mapping:'charts/unknown'}),/Unknown mapping/)
  assert.throws(()=>recommend({mapping:'charts/pairs',family:'diagrams'}),/disagree/)
  assert.throws(()=>recommend({mapping:'auto',facts:['invented']}),/fact/)
  assert.throws(()=>recommend({mapping:'auto',intent:'compare'}),/Unknown/)
})
test('CLI lists all mappings and replays the same requests as the module',()=>{
  const run=(arg,input)=>JSON.parse(execFileSync(process.execPath,['skills/vizintent/scripts/cli.mjs',arg],{input,encoding:'utf8'}))
  assert.deepEqual(run('--mappings'),rules)
  const example=run('--example=diagrams/sequence')
  assert.deepEqual(example,mappingExample('diagrams/sequence'))
  assert.deepEqual(run('-',JSON.stringify(example)),recommend(example))
})
