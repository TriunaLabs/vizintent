import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inputRows,inspectRows,prepare,decisionInput,answer,examples,followups} from '../playground/chat-logic.mjs'
import recording from '../playground/chat-recordings.json' with {type:'json'}
import {layaDecision,rankInput} from 'vizintent/ranking'

test('the guided conversation keeps rows through a question, a missing goal and subsequent edits',async()=>{
  const start=prepare({},'Are we meeting our target?')
  assert.equal(start.state.pending,'rows')
  const rows=inputRows('14, 21, 16, 34, 29')
  const ask=prepare(start.state,'',rows)
  assert.equal(ask.state.pending,'goal')
  const target=await answer(prepare(ask.state,'20'))
  assert.equal(target.chosen.id,'target-line')
  assert.match(target.text,/3 of 5/)
  const add=await answer(prepare(target.state,'append 25, 12'))
  assert.match(add.text,/4 of 7/)
  assert.equal(target.req.rows.length,5)
  assert.equal(rows[0].target,undefined)
  const spark=await answer(prepare(add.state,'Make it a sparkline against the target.'))
  assert.equal(spark.spec.visualization.id,'spark-target-line')
  assert.match(spark.svg,/<svg/)
  const band=await answer(prepare(spark.state,'Range 15 to 30'))
  assert.equal(band.chosen.id,'range-band')
  assert.match(band.text,/3 of 7/)
  assert.throws(()=>prepare(band.state,'Range 22 to 12'))
})

test('chat asks for the measure and handles paired, categorical and process data',async()=>{
  const ask=prepare({},'',[{date:'2026-01-01',sales:10,cost:5},{date:'2026-02-01',sales:25,cost:9}])
  assert.equal(ask.state.pending,'metric')
  const pick=await answer(prepare(ask.state,'cost'))
  assert.equal(pick.req.fields.value,'cost')
  const regions=await answer(prepare({},'',inputRows('North: 12, East: 21, West: 15')))
  assert.match(regions.text,/East/)
  assert.equal(regions.chosen.id,'column')
  assert.throws(()=>inspectRows([{a:{b:2}}]))
  assert.throws(()=>prepare({rows:examples[0].rows},'Add 31'))
  for(const x of examples){
    const turn=prepare({},x.question,x.rows)
    const reply=await answer(turn)
    assert.match(reply.svg,/^<svg/)
    for(const q of followups(reply.state)){
      const response=await answer(prepare(reply.state,q))
      assert.ok(response.svg||response.state.pending)
    }
  }
})

test('the LAYA bridge sees the question and candidate descriptions without source rows',async()=>{
  const x=examples[0],turn=prepare({},x.question,x.rows)
  const reply=await answer(turn,request=>{
    assert.deepEqual(Object.keys(request).sort(),['choice','question'])
    assert.ok(!JSON.stringify(request).includes('113'))
    const sample=recording.recordings.find(r=>r.question===x.question)
    assert.deepEqual(sample.choice,request.choice)
    assert.equal(sample.original.choice,sample.reversed.choice)
    return {name:'Recorded LAYA',predict:()=>sample.original}
  })
  assert.equal(reply.mode,'Recorded LAYA')
  assert.equal(reply.chosen.id,'threshold-line')
  assert.equal(reply.comparison.baseline.order[0],'range-band')
  assert.match(reply.text,/9, 11, and 12/)
  const fallback=await answer(turn,()=>({name:'Live LAYA',predict(){throw Error('offline')}}))
  assert.equal(fallback.mode,'VizIntent rules')
  assert.equal(fallback.chosen.id,'threshold-line')
  assert.match(fallback.reason,/unavailable/)
  assert.equal(decisionInput(prepare({},examples[2].question,examples[2].rows)),undefined)
})

test('recorded predictions match the exact template and both permutation checks',()=>{
  assert.equal(recording.recordings.length,12)
  let disagreements=0
  for(const r of recording.recordings){
    const turn=examples.map(x=>{try{return prepare({},r.question,x.rows)}catch{return null}})
      .find(t=>t&&JSON.stringify(decisionInput(t)?.choice)===JSON.stringify(r.choice))
    assert.ok(turn,r.question)
    const input=rankInput(r.question,turn.options)
    const a=layaDecision(input,r.original),b=layaDecision(input,r.reversed)
    if(a.order[0]!==b.order[0])disagreements++
  }
  assert.equal(disagreements,5)
})
