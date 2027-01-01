import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recommend} from 'vizintent'
import {examples} from '../examples/decisions.mjs'

for (const {label,request,expected} of examples) {
  test(request.family+' from inputs · '+label,()=>{
    const before=structuredClone(request)
    const result=recommend(request)
    assert.equal(result.recommendation.id,expected)
    assert.equal(result.recommendation.family,request.family)
    assert.ok(result.basis)
    assert.deepEqual(request,before)
    assert.deepEqual(recommend(request),result)
    const reordered=recommend({...request,rows:[...request.rows].reverse()})
    assert.deepEqual(reordered,result)
    const {fields,...canonical}=request
    assert.deepEqual(recommend(canonical).recommendation,result.recommendation)
  })
}

for(const family of ['charts','sparklines']){
  const prefix=family==='charts'?'':'spark-'
  const pick=(first,second=first,more={})=>recommend({family,rows:[
    {time:1,value:0,...first},{time:2,value:6,...second}],...more})
  test(family+' · competing references have a stable order and explicit mappings',()=>{
    const refs={low:0,high:4,threshold:5,critical:8,stdDev:0,target:0}
    const r=pick(refs,refs,{limit:4})
    assert.deepEqual([r.recommendation,...r.alternatives].map(c=>c.id),
      ['range-band','threshold-line','spread-band','target-line'].map(s=>prefix+s))
    assert.equal(r.recommendation.mapping.upper,'high')
    assert.equal(r.alternatives[0].mapping.critical,'critical')
    assert.equal(r.alternatives[1].mapping.spread,'stdDev')
    assert.equal(r.alternatives[2].mapping.reference,'target')
    assert.equal(pick(refs,refs,{prefer:prefix+'target-line'}).recommendation.score,96)
    assert.equal(pick({low:8,high:5,target:0}).recommendation.id,prefix+'target-line')
    assert.equal(pick({threshold:0}).recommendation.id,prefix+'threshold-line')
  })
  test(family+' · malformed and incomplete references are rejected',()=>{
    for(const ref of [{low:1},{high:1},{low:2,high:1},{stdDev:-1},{threshold:4,critical:1},{critical:5}]){
      assert.equal(pick(ref).status,'needs-input')
    }
    for(const ref of [{stdDev:1},{low:2,high:4},{threshold:4},{target:0}]) {
      assert.equal(pick(ref,{}).status,'needs-input')
      assert.equal(pick(ref,{...ref,time:1}).status,'needs-input')
    }
    assert.throws(()=>pick({stdDev:'3'}),/numbers/)
    assert.throws(()=>pick({threshold:Infinity}),TypeError)
    assert.equal(pick({low:1,high:1},undefined,{fields:{time:'time',value:'value',low:'low',high:'low'}}).status,'needs-input')
  })
}

test('automatic selection stays opt-in and evidence gates still apply',()=>{
  const rows=[{from:'New',to:'Ready',label:'Confirm'}]
  assert.equal(recommend({rows}).status,'needs-input')
  assert.equal(recommend({family:'diagrams',rows,facts:['states']}).status,'needs-input')
  assert.equal(recommend({family:'diagrams',rows,facts:['states','observed-events']}).intent,'observed-transitions')
  assert.equal(recommend({family:'diagrams',rows,facts:['states','authoritative-rules']}).intent,'allowed-transitions')
  assert.equal(recommend({family:'sparklines',rows}).status,'needs-input')
  assert.throws(()=>recommend({family:'maps',rows}),TypeError)
  assert.throws(()=>recommend({family:'charts',intent:'compare',rows}),TypeError)
  const base={family:'charts',facts:['parts'],fields:{category:'group',value:'count'}}
  assert.equal(recommend({...base,profile:{categoryCount:5}}).recommendation.id,'donut')
  const actual=Array.from({length:8},(_,i)=>({group:'g'+i,count:i+1}))
  assert.equal(recommend({...base,rows:actual}).recommendation.id,'treemap')
})
