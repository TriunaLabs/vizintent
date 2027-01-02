import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mappingExample,render,specify} from 'vizintent'
import {compareRecommendations,laya,eligibleOptions} from 'vizintent/ranking'
import {rankingRequests,rankingRequest,rankingCases,rankingMarkdown,compareRankings,benchmarkPlugin} from 'vizintent/benchmarks'
import dataset from 'vizintent/ranking.json' with {type:'json'}
import snapshot from '../evaluations/laya.json' with {type:'json'}

const question='Show the median and quartiles.'
const request=mappingExample('charts/single')
const compare=(plugins,opts={})=>compareRecommendations({request,question,plugins,...opts})
const cli=fileURLToPath(new URL('../skills/vizintent/scripts/eval-cli.mjs',import.meta.url))

test('rankers only receive detached eligible candidates and explicit question',async()=>{
  const plugin={id:'median',rank({candidates,...rest}){
    assert.deepEqual(rest,{question})
    assert.deepEqual(Object.keys(candidates[0]).sort(),['description','family','id','key','title'])
    candidates[0].title='mutated'
    return {order:candidates.map(c=>c.key)}
  }}
  const {results,baseline,candidates}=await compare([plugin],{request:{...request,limit:1}})
  assert.equal(results[0].status,'ranked')
  assert.equal(results[0].order[0],'charts/single/boxplot')
  assert.equal(baseline.order[0],'charts/single/histogram')
  assert.equal(baseline.order.length,3)
  assert.ok(!candidates.some(c=>c.title==='mutated'))
  await assert.rejects(compare([plugin,plugin]),/unique/)
  await assert.rejects(compare([{...plugin,id:'deterministic'}]),/unique/)
  await assert.rejects(compare([plugin],{question:' '}))
  await assert.rejects(compare([plugin],{timeoutMs:0}))
})

test('blocked, single and explicitly preferred decisions never invoke the model',async()=>{
  let calls=0
  const plugin={id:'guard',rank(){calls++}}
  const cases=[
    [{intent:'allowed-transitions',facts:['observed-events','states'],fields:{from:'a',to:'b',label:'trigger'}},'needs-input'],
    [{...request,prefer:'boxplot'},'preference'],
    [{family:'charts',fields:{value:'orders',time:'month'}},'single']
  ]
  for(const [input,status] of cases){
    const r=await compare([plugin],{request:input})
    assert.equal(r.results[0].status,status)
    assert.deepEqual(r.results[0].order,r.baseline.order)
    if(status==='needs-input')assert.ok(r.clarification)
  }
  assert.equal(calls,0)
})

test('exceptions, abstention, timeout, unknown, duplicate and missing keys preserve deterministic order',async()=>{
  const keys=eligibleOptions(request).options.map(c=>c.key)
  const ranks=[()=>{throw Error('offline')},()=>({abstain:true,order:[]}),()=>new Promise(()=>{}),
    ()=>({order:['forged',...keys.slice(1)]}),()=>({order:[keys[1],...keys.slice(1)]}),()=>({order:keys.slice(1)})]
  const {baseline,results}=await compare(ranks.map((rank,i)=>({id:'p'+i,rank})),{timeoutMs:15})
  assert.deepEqual(results.map(x=>x.status),['error','abstained','timeout','invalid','invalid','invalid'])
  for(const r of results)assert.deepEqual(r.order,baseline.order)
})

test('local LAYA bridge maps probabilities back to eligible keys and preserves abstentions',async()=>{
  const answer={choice:'A',probabilities:{A:.6,B:.1,C:.3}}
  const {results}=await compare([laya((q,choice)=>{
    assert.equal(q,question)
    assert.match(choice.criteria.A,/Box plot/)
    return answer
  })])
  assert.deepEqual(results[0].order,['charts/single/boxplot','charts/single/histogram','charts/single/density'])
  assert.equal((await compare([laya(()=>({...answer,route:'review'}))])).results[0].status,'abstained')
  assert.equal((await compare([laya(()=>({...answer,choice:'B'}))])).results[0].status,'error')
})

test('published benchmark is balanced within groups, disjoint by shape and locked to the inference inputs',()=>{
  const rows=rankingCases(),holdout=rankingCases({split:'holdout'})
  assert.equal(dataset.groups.length,85)
  assert.equal(rows.length,309)
  assert.equal(holdout.length,82)
  assert.equal(new Set(rows.map(c=>c.id)).size,309)
  const shapes=new Set(holdout.map(c=>c.shape))
  assert.ok(rankingCases({split:'development'}).every(r=>!shapes.has(r.shape)))
  for(const g of dataset.groups){
    const group=rows.filter(c=>c.shape===g.shape)
    assert.deepEqual(group.map(c=>c.expected).sort(),group[0].candidates.map(c=>c.key).sort())
    assert.equal(new Set(group.map(c=>c.question)).size,group.length)
  }
  const payload=rankingRequests()
  assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'),'5ba37610d930a2cb6886fb5fa9ce8f5dee8056299e30f7dba50c5d5bd753e25c')
  for(const item of payload.requests)assert.deepEqual(Object.keys(item).sort(),['choice','id','question'])
  for(const r of rows){
    const req=rankingRequest(r.shape)
    const plan=specify({...req,prefer:r.expected})
    assert.equal(plan.visualization.id,r.expected.split('/').at(-1))
    assert.match(render(plan,req.rows),/^<svg /)
  }
})

test('both model orderings replay measured choices and reject invalid or incomplete results',()=>{
  const run=compareRankings(),flip=compareRankings({},'reversed')
  assert.equal(run.summary.deterministic.top1,85)
  assert.equal(run.summary.laya.top1,161)
  assert.equal(flip.summary.laya.top1,168)
  assert.equal(run.rows.filter((r,i)=>r.laya[0]!==flip.rows[i].laya[0]).length,133)
  assert.equal(run.byFamily.sparklines.total,40)
  for(const r of [...run.rows,...flip.rows])assert.deepEqual([...r.laya].sort(),[...r.deterministic].sort())
  assert.match(rankingMarkdown(run),/309/)
  const custom=structuredClone(snapshot)
  custom.predictions.r001.abstain=true
  const replay=compareRankings({},custom)
  assert.equal(replay.summary.abstentions,1)
  assert.deepEqual(replay.rows[0].laya,replay.rows[0].deterministic)
  assert.throws(()=>compareRankings({}, {...custom,version:'old'}))
  assert.throws(()=>compareRankings({}, {...custom,predictions:{}}))
  custom.predictions.r001.probabilities.A=Infinity
  assert.throws(()=>compareRankings({},custom))
})

test('a plugin can be measured on a selected split without access to the target',async()=>{
  const run=await benchmarkPlugin({id:'sorted',rank:({candidates})=>({order:candidates.map(c=>c.key)})},{family:'sparklines',split:'holdout'})
  assert.equal(run.total,12)
  assert.equal(run.fallbacks,0)
  assert.equal(run.plugin.top1,3)
})

test('CLI reports recorded and supplied predictions and rejects mixed modes',()=>{
  const exec=(args,input)=>spawnSync(process.execPath,[cli,'--compare','deterministic,laya',...args],{input,encoding:'utf8',timeout:30000})
  assert.equal(JSON.parse(exec(['--split','holdout','--json']).stdout).summary.laya.top1,43)
  assert.equal(JSON.parse(exec(['--family','sparklines','--requests']).stdout).requests.length,40)
  assert.match(exec(['--reverse','--markdown']).stdout,/168/)
  assert.equal(JSON.parse(exec(['--predictions','-','--json'],JSON.stringify(snapshot)).stdout).source,'supplied')
  assert.equal(exec(['--family','invalid']).status,2)
  assert.equal(exec(['--prompts']).status,2)
})
