import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { profile, specify, serialize, parseSpec, validate, specSchema, mappingCatalog, mappingExample } from 'vizintent'

const data = [{day:'2026-04-01',sales:34,goal:43,private:'classified'},{day:'2026-04-02',sales:56,goal:43}]
const input = {family:'sparklines',fields:{time:'day',value:'sales',target:'goal'}}

test('profile includes sparse columns and honest types, preserving zeros and gaps',()=>{
  const p = profile([{a:0,b:'2026-02-28',d:false},{a:4,b:'2026-02-30',d:true},{a:null,c:' ',d:true}])
  assert.deepEqual(p.fields[0],{name:'a',type:'number',distinct:2,missing:1,min:0,max:4,mean:2})
  assert.equal(p.fields[1].type,'mixed')
  assert.equal(p.fields[2].type,'boolean')
  assert.equal(p.fields[3].missing,3)
  assert.equal(profile(data).fields[0].type,'temporal')
  for(const rows of [[],[null],[{n:NaN}],[{n:Infinity}],[{n:{}}]]) assert.throws(()=>profile(rows))
})

test('metadata descriptions identify the comparison without disclosing observations',()=>{
  for(const profileData of [undefined,profile(data),{timeCount:2}]){
    const plan=specify({...input,profile:profileData})
    assert.equal(plan.data.mode,'metadata')
    assert.equal(plan.visualization.id,'spark-target-line')
    assert.match(plan.accessibility.longDescription,/sales by day, compared with goal/)
    assert.doesNotMatch(serialize(plan),/classified|2026-04-01|private/)
    assert.equal(validate(plan,data).valid,true)
  }
})

test('JSON and YAML round trips preserve overrides and exclude rows',()=>{
  const plan=specify({...input,data,accessibility:{shortDescription:'Orders <&> trend',longDescription:'Count by day.\nTarget shown dashed.'}})
  assert.equal(plan.accessibility.shortDescription,'Orders <&> trend')
  for (const mode of ['yaml','yml','json']){
    const raw=serialize(plan,mode)
    assert.doesNotMatch(raw,/classified|2026-04-01/)
    assert.deepEqual(parseSpec(raw,mode),plan)
    assert.deepEqual(parseSpec(raw),plan)
  }
  assert.deepEqual(JSON.parse(readFileSync('schema.json')),specSchema)
})

test('refuse stale, malformed and conflicting plans',()=>{
  const plan=specify({...input,data})
  for(const patch of [{schema:'old'},{encoding:{}},{layout:{...plan.layout,width:-1}},{unknown:true},{visualization:{...plan.visualization,id:'fake'}}])
    assert.equal(validate({...plan,...patch}).valid,false)
  assert.equal(validate(plan,[{day:1,sales:34}]).valid,false)
  assert.throws(()=>parseSpec('x: &alias []\ny: *alias'))
  assert.throws(()=>parseSpec('x: 1\nx: 2'))
  assert.throws(()=>specify({...input,data,rows:data}))
  assert.throws(()=>specify({...input,data,prefer:'spark-range-band'}))
})

test('all 291 mappings have portable specs and bind to original records',()=>{
  for (const rule of mappingCatalog()){
    const input=mappingExample(rule.shape)
    const spec=specify({...input,prefer:rule.key})
    assert.equal(spec.visualization.id,rule.id)
    assert.equal(validate(parseSpec(serialize(spec),'json'),input.rows).valid,true,rule.key)
  }
})
