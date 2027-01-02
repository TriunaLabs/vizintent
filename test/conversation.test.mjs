import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createConversation,tableSource,jsonSource,ollamaPlanner,structuredPlanner} from 'vizintent/conversation'
import {sqliteSource} from 'vizintent/sqlite'
import {laya,consensusLaya} from 'vizintent/ranking'

const rows=[
  {date:'2026-01-02',region:'West',sales:17,secret:'PRIVATE-SENTINEL'},
  {date:'2026-01-01',region:'West',sales:3,secret:'PRIVATE-SENTINEL'},
  {date:'2026-01-01',region:'East',sales:7,secret:'PRIVATE-SENTINEL'}
]
const sources=[tableSource('sales',rows)]
const base={view:'compare',dimension:'region',measure:'sales',aggregate:'sum',filterColumn:'',operator:'none',value:'',clarify:''}
const trend={...base,view:'trend',dimension:'date'}
const west={...trend,filterColumn:'region',operator:'eq',value:'West'}

test('a live planner receives the question and schema, a ranker receives only eligible choices',async()=>{
  let calls=0
  const planner=ollamaPlanner({model:'example',fetch:async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat')
    const payload=JSON.parse(options.body)
    assert.equal(payload.stream,false)
    assert.deepEqual(payload.format.properties.dimension.enum,['','date','region','sales','secret'])
    assert.doesNotMatch(options.body,/PRIVATE-SENTINEL|2026-01-01/)
    const ctx=JSON.parse(payload.messages[1].content)
    if(calls)assert.deepEqual(ctx.previous.plan,base)
    return Response.json({message:{content:JSON.stringify(calls++?west:base)}})
  }})
  const ranker=laya((question,choice)=>{
    assert.doesNotMatch(JSON.stringify({question,choice}),/PRIVATE|secret|2026-01-01/)
    const labels=Object.keys(choice.criteria)
    const winner=labels.at(-1)
    return {choice:winner,probabilities:Object.fromEntries(labels.map(k=>[k,k===winner?1:0]))}
  })
  const chat=createConversation({sources,planner,ranker})
  const first=await chat.send('Compare sales by region')
  assert.equal(first.engine,'laya')
  assert.equal(first.chosen.key,first.comparison.results[0].order[0])
  assert.equal(first.spec.visualization.id,first.chosen.id)
  assert.deepEqual(first.req.rows,[{region:'West',sum_sales:20},{region:'East',sum_sales:7}])
  assert.match(first.svg,/<svg/)
  assert.doesNotMatch(JSON.stringify(first),/PRIVATE-SENTINEL/)
  first.plan.measure='mutated'
  first.req.rows[0].sum_sales=100
  const next=await chat.send('Trend for West')
  assert.deepEqual(next.req.rows.map(r=>r.sum_sales),[3,17])
  assert.equal(next.matched,2)
  assert.equal(calls,2)
})

test('invalid fields, unrequested filters, invalid shapes and no matches require input',async()=>{
  for(const overrides of [{measure:'unknown'},{view:'relationship'},{view:'distribution'},{view:'monitor'},
      {...west,value:'West'},{...west,value:'East'},{...west,value:'17'},{dimension:'__proto__'}]){
    const chat=createConversation({sources,planner:()=>({...base,...overrides})})
    assert.equal((await chat.send('Northeast Western 170')).status,'needs-input')
  }
  for(const extra of [{sql:'DROP TABLE x'},{url:'https://invalid.test'},{view:'script'}]){
    await assert.rejects(createConversation({sources,planner:()=>({...base,...extra})}).send('Compare'),/invalid plan/)
  }
  const chat=createConversation({sources,planner:()=>west})
  assert.equal((await chat.send('West')).status,'rendered')
  assert.equal((await chat.send('Continue')).status,'rendered')
  chat.reset()
  assert.equal((await chat.send('Continue')).status,'needs-input')
})

test('the host selects and refreshes sources, resets history and redacts acquisition errors',async()=>{
  let reads=0
  const seen=[]
  const sales={id:'a',label:'Live',read(){reads++;return rows}}
  const b=tableSource('b',rows)
  const chat=createConversation({sources:[sales,b,{id:'c',label:'Fail',read(){throw Error('private token')}}],
    planner:structuredPlanner(({messages})=>{seen.push(JSON.parse(messages[1].content));return JSON.stringify(base)})})
  await chat.send('Compare')
  await chat.send('Again')
  assert.equal(reads,1)
  await chat.send('Again',{refresh:true})
  assert.equal(reads,2)
  assert.equal(seen[1].previous.question,'Compare')
  await chat.send('Compare again',{source:'b'})
  assert.equal(seen[3].previous,undefined)
  await assert.rejects(chat.send('Unknown',{source:'unregistered'}),/Unknown source/)
  await assert.rejects(chat.send('Fail',{source:'c'}),e=>!e.message.includes('private'))
  assert.throws(()=>createConversation({sources:[b,b],planner:()=>base}),/unique/)
})

test('JSON is fetched once per snapshot with a fixed endpoint and bounded response',async()=>{
  const source=jsonSource({id:'api',url:'https://example.org/data',headers:{Authorization:'Bearer local'},
    select:p=>p.rows,fetch:async(url,options)=>{
      assert.equal(url,'https://example.org/data')
      assert.equal(options.redirect,'error')
      assert.equal(options.credentials,'omit')
      assert.equal(options.headers.Authorization,'Bearer local')
      return Response.json({rows})
    }})
  assert.deepEqual(await source.read(new AbortController().signal),rows)
  assert.throws(()=>jsonSource({id:'bad',url:'http://example.org/data'}))
  const huge=jsonSource({id:'big',url:'https://example.org',fetch:async()=>new Response('x'.repeat(2000001))})
  await assert.rejects(huge.read(new AbortController().signal),/megabytes/)
  assert.throws(()=>ollamaPlanner({model:'x',url:'https://example.org/api/chat'}))
})

test('reset cancels in-flight work and a stalled planner cannot block later turns',async()=>{
  const chat=createConversation({sources,planner:()=>new Promise(()=>{}),timeoutMs:30})
  const first=chat.send('Wait')
  await assert.rejects(chat.send('Second'),/current turn/)
  chat.reset()
  await assert.rejects(first,/reset/)
  await assert.rejects(chat.send('Again'),/timed out/)
})

test('invalid rankings fall back, means skip nulls, count uses matching rows',async()=>{
  for(const [aggregate,total] of [['mean',10],['count',3],['sum',20]]){
    const chat=createConversation({sources:[tableSource('a',[...rows,{region:'West',sales:null}])],
      planner:()=>({...base,aggregate}),ranker:{id:'bad',rank:()=>({order:['invented']})}})
    const result=await chat.send('By region')
    assert.equal(result.engine,'deterministic')
    assert.equal(result.chosen.key,result.comparison.baseline.order[0])
    assert.equal(result.req.rows[0][result.req.fields.value],total)
  }
})

test('filtering, clarification and shape changes use the same snapshot',async()=>{
  const plans=[{...base,view:'clarify',clarify:'Which field?'},west,{...west,view:'sparkline'},
    {...base,view:'distribution',dimension:'',aggregate:'none',filterColumn:'sales',operator:'gte',value:'7'}]
  const chat=createConversation({sources,planner:()=>plans.shift()})
  assert.equal((await chat.send('Show me')).text,'Which field?')
  assert.equal((await chat.send('West sales')).matched,2)
  assert.equal((await chat.send('Sparkline')).chosen.family,'sparklines')
  assert.equal((await chat.send('Distribution for sales of 7 or more')).matched,2)
})

test('diagrams project labels and use source order',async()=>{
  const process=[{step:'Order',team:'Sales'},{step:'Ship',team:'Warehouse'},{step:'Notify',team:'Sales'}]
  const chat=createConversation({sources:[tableSource('orders',process)],
    planner:()=>({...base,view:'handoffs',dimension:'step',measure:'team',aggregate:'none'})})
  const result=await chat.send('Who handles each step?')
  assert.equal(result.chosen.family,'diagrams')
  assert.match(result.svg,/<svg/)
})

const [major,minor]=process.versions.node.split('.').map(Number)
test('SQLite opens a fixed table read-only and projects only configured columns',{skip:major<22||major===22&&minor<13},async()=>{
  const {DatabaseSync}=await import('node:sqlite')
  const dir=mkdtempSync(join(tmpdir(),'vizintent-'))
  try{
    const file=join(dir,'db.sqlite')
    const db=new DatabaseSync(file)
    db.exec("CREATE TABLE sales(region TEXT, sales REAL, hidden TEXT); INSERT INTO sales VALUES ('East',10,'x'),('West',12,'y')")
    db.close()
    const opts={id:'local',file,table:'sales',columns:['region','sales']}
    assert.throws(()=>sqliteSource({...opts,table:'sales; DROP TABLE sales'}))
    const chat=createConversation({sources:[sqliteSource(opts)],planner:()=>base})
    const result=await chat.send('Compare sales')
    assert.equal(result.status,'rendered')
    assert.deepEqual(result.source.columns.map(c=>c.name),opts.columns)
  }finally{rmSync(dir,{recursive:true,force:true})}
})

test('consensus ranking checks the same visual across opposite label orders',async()=>{
  const eligible=[]
  const ranker=consensusLaya((q,choice)=>{
    const labels=Object.keys(choice.criteria)
    const label=eligible.length?labels.at(-1):labels[0]
    eligible.push(choice.criteria[label])
    return {choice:label,probabilities:Object.fromEntries(labels.map(k=>[k,k===label?1:0]))}
  })
  const turn=await createConversation({sources,planner:()=>base,ranker}).send('Compare by region')
  assert.equal(turn.engine,'laya')
  assert.equal(eligible.length,2)
  assert.equal(eligible[0],eligible[1])
  const biased=consensusLaya((q,choice)=>({choice:'A',probabilities:Object.fromEntries(Object.keys(choice.criteria).map(k=>[k,k==='A'?1:0]))}))
  const declined=await createConversation({sources,planner:()=>base,ranker:biased}).send('Compare')
  assert.equal(declined.engine,'deterministic')
  assert.equal(declined.comparison.results[0].status,'abstained')
})

test('an explicit subset follow-up binds the literal even when the model omits its operator',async()=>{
  const plans=[trend,{...west,operator:'none'},trend]
  const chat=createConversation({sources,planner:()=>plans.shift()})
  await chat.send('Trend of sales by date')
  const turn=await chat.send('Only include the West region.')
  assert.deepEqual(turn.plan,west)
  const spark=await chat.send('Use a sparkline for that trend.')
  assert.equal(spark.plan.value,'West')
  assert.deepEqual(spark.req.rows,turn.req.rows)
})

test('oversized and nested inputs are rejected before model access',async()=>{
  let calls=0
  for(const invalid of [[],Array(501).fill({x:1}),[{a:{nested:true}}],[{name:'a'.repeat(1001)}],[{a:Infinity}],
    [Object.fromEntries(Array.from({length:25},(_,i)=>[String(i),1]))]]){
    const chat=createConversation({sources:[tableSource('bad',invalid)],planner:()=>{calls++;return base}})
    await assert.rejects(chat.send('Test'),/Cannot load/)
  }
  assert.equal(calls,0)
})
