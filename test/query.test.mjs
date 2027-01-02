import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createQuerySession,createDataProvider,createQueryHandler,httpProvider,dataQuery,validateDataPage} from 'vizintent/query'
import {sqliteProvider} from 'vizintent/query-sqlite'
import {sampleOrder,orderCount} from 'vizintent/examples/orders'

const rows=[
  {id:1,area:'West',amount:20,tag:'A',private:'omit'},
  {id:2,area:'West',amount:20,tag:'B'},
  {id:3,area:'East',amount:null,tag:'A'},
  {id:4,area:'West',amount:-7,tag:"Joe's 100%"},
  {id:5,area:'East',amount:0,tag:'B'}
]
const columns=['id','area','amount','tag']
const config={key:'id',columns,levels:['area','tag'],facets:['tag','area'],measures:['amount'],search:['tag']}
const local=createDataProvider(rows,config)
const full={sum:33,min:-7,max:20,mean:8.25,count:4}

test('query session aggregates the population and each group before taking a page',async()=>{
  const s=createQuerySession(local,{initial:{pageSize:2}})
  assert.equal(s.snapshot(),undefined)
  const first=await s.refresh()
  assert.equal(first.pages,3)
  assert.deepEqual(first.aggregates.amount,full)
  assert.equal(first.groups.find(g=>g.value==='West').aggregates.amount.mean,11)
  const end=await s.page(99)
  assert.equal(end.query.page,3)
  assert.deepEqual(end.rows.map(r=>r.id),[5])
  assert.deepEqual(end.aggregates,first.aggregates)
  assert.equal((await s.select(1)).selected.id,1)
  assert.equal((await s.filter('tag',['A'])).selected,null)
  assert.equal(s.save().page,1)
  const east=await s.drill('East')
  assert.equal(east.matched,1)
  assert.deepEqual(east.aggregates.amount,{sum:0,count:0,min:null,max:null,mean:null})
  await assert.rejects(s.drill('bad'))
  assert.equal((await s.back()).matched,2)
  assert.equal((await s.filter('tag',[])).matched,5)
  const saved=s.save()
  assert.equal((await s.search('100%')).matched,1)
  assert.equal((await s.restore(saved)).matched,5)
  assert.equal((await s.pageSize(1)).pages,5)
  assert.equal((await s.sort('amount','desc')).rows[0].amount,20)
  assert.equal((await s.update({ranges:{amount:{min:0,max:0}}})).matched,1)
  assert.deepEqual(await s.reset(),first)
  first.rows[0].id=123
  assert.equal(s.snapshot().rows[0].id,1)
})

test('slow responses, timeouts, cancellations and failures preserve the last accepted query',async()=>{
  const delayed=[]
  const s=createQuerySession({query(q,signal){
    if(q.search==='slow')return new Promise(resolve=>delayed.push({signal,finish:()=>resolve(local.query(q))}))
    if(q.search==='bad')throw Error('failed')
    return local.query(q)
  }},{timeoutMs:70})
  await s.refresh()
  const slow=s.search('slow')
  await Promise.resolve()
  assert.equal(s.pending(),true)
  const latest=s.search('B')
  await assert.rejects(slow,{name:'AbortError'})
  assert.equal(delayed[0].signal.aborted,true)
  await latest
  delayed[0].finish()
  const pending=s.search('slow')
  await Promise.resolve()
  s.cancel()
  await assert.rejects(pending,{name:'AbortError'})
  assert.equal(s.save().search,'B')
  await assert.rejects(s.search('slow'),{name:'TimeoutError'})
  await assert.rejects(s.search('bad'),/failed/)
  assert.equal(s.pending(),false)
  assert.equal(s.snapshot().matched,2)
  assert.equal(s.save().search,'B')
  await assert.rejects(s.pageSize(501))
})

test('malformed, mismatched and oversized pages are rejected',async()=>{
  const q=dataQuery({pageSize:2}),p=local.query(q)
  for(const patch of [{pages:1},{matched:90},{query:{...q,search:'other'}},{rows:[]},{groups:[]},
    {selected:rows[1]},{rows:Array(501).fill(rows[0])}]){
    assert.throws(()=>validateDataPage({...p,...patch},q))
  }
  await assert.rejects(createQuerySession({query:()=>p}).page(2))
})

test('HTTP round trip resolves per request, denies untrusted input and returns bounded errors',async()=>{
  let calls=0
  const handler=createQueryHandler(r=>{
    calls++
    if(r.headers.has('test-deny'))return null
    if(r.headers.has('test-fail'))throw Error('sensitive message')
    return local
  })
  const url='https://example.org/records'
  const send=async (url,init)=>{
    assert.equal(init.redirect,'error')
    const r=await handler(new Request(url,init))
    assert.equal(r.headers.get('cache-control'),'no-store')
    return r
  }
  const s=createQuerySession(httpProvider({url,fetch:send}))
  assert.deepEqual((await s.refresh()).aggregates.amount,full)
  assert.equal((await s.drill('East')).matched,2)
  assert.equal(calls,2)
  for(const name of ['test-deny','test-fail']){
    await assert.rejects(httpProvider({url,headers:{[name]:'yes'},fetch:send}).query(dataQuery()),/403/)
  }
  const request=payload=>handler(new Request(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}))
  const envelope={schema:'vizintent-query/1',query:dataQuery()}
  for(const bad of [{...envelope,scope:'other'},{...envelope,query:{...envelope.query,tenant:2}},
    {...envelope,query:{...envelope.query,pageSize:501}}, {...envelope,schema:'old'},'a'.repeat(65537)])
    assert.equal((await request(bad)).status,400)
  const failure=await request({...envelope,query:dataQuery({filters:{private:['omit']}})})
  assert.equal(failure.status,422)
  assert.deepEqual(await failure.json(),{error:'Query unavailable'})
  assert.equal((await handler(new Request(url))).status,405)
  assert.equal((await handler(new Request(url,{method:'POST'}))).status,415)
  assert.throws(()=>httpProvider({url:'http://example.org/query'}))
  await assert.rejects(httpProvider({url,fetch:async()=>Response.json({schema:'old'})}).query(dataQuery()),/schema/)
  await assert.rejects(httpProvider({url,fetch:async()=>Response.json('x'.repeat(8388608))}).query(dataQuery()),/size limit/)
})

const [major,minor]=process.versions.node.split('.').map(Number)
test('SQLite applies private scope, bindings, grouping, stable pages and detail lookup in one request',
  {skip:major<22||(major===22&&minor<13)},async t=>{
  const {DatabaseSync}=await import('node:sqlite')
  const folder=mkdtempSync(join(tmpdir(),'vizintent-tests-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true,maxRetries:8,retryDelay:80}))
  const file=join(folder,'fixture.db'),db=new DatabaseSync(file)
  try{
    db.exec('CREATE TABLE sales (id INTEGER PRIMARY KEY,area TEXT,amount INTEGER,tag TEXT,tenant TEXT,private TEXT)')
    const statement=db.prepare('INSERT INTO sales VALUES(?,?,?,?,?,?)')
    for(const r of rows)statement.run(r.id,r.area,r.amount,r.tag,'alpha','hidden')
    statement.run(6,'East',90000,'hidden','beta','hidden')
  }finally{db.close()}
  const settings={file,table:'sales',scope:{tenant:'alpha'},...config}
  assert.throws(()=>sqliteProvider({...settings,table:'other table'}))
  assert.throws(()=>sqliteProvider({...settings,scope:{}}))
  const sql=sqliteProvider(settings)
  const s=createQuerySession(sql,{initial:{pageSize:2,sort:{column:'amount',direction:'desc'}}})
  const first=await s.refresh()
  assert.equal(first.total,5)
  assert.deepEqual(first.rows.map(r=>r.id),[1,2])
  assert.deepEqual(first.aggregates.amount,full)
  assert.equal(first.groups.find(g=>g.value==='East').count,2)
  assert.deepEqual((await s.page(2)).rows.map(r=>r.id),[5,4])
  assert.deepEqual((await s.page(900)).rows.map(r=>r.id),[3])
  assert.equal((await s.select(6)).selected,null)
  const detail=await s.select(1)
  assert.deepEqual(Object.keys(detail.selected).sort(),[...columns].sort())
  assert.ok(!JSON.stringify(detail).includes('hidden'))
  assert.equal((await s.search("joe's 100%")).matched,1)
  assert.equal((await s.search('%')).matched,1)
  assert.equal((await s.search("x' OR 1=1 --")).matched,0)
  assert.equal((await s.update({search:'',filters:{tag:['A','B']},ranges:{amount:{min:0,max:20}}})).matched,3)
  assert.equal((await s.drill('West')).matched,2)
  assert.equal((await s.select(5)).selected,null)
  assert.equal((await s.drill('A')).level,null)
  await assert.rejects(s.sort('tenant'),/Unsupported/)
  await assert.rejects(s.filter('private',['hidden']),/Unsupported/)
  await assert.rejects(sql.query(dataQuery({filters:{area:Array(501).fill('x')}})),/Unsupported/)
  await assert.rejects(sqliteProvider({...settings,maxGroups:1}).query(dataQuery()),/Group limit/)
  await assert.rejects(sqliteProvider({...settings,scope:{unknown:'unknown'}}).query(dataQuery()),/SQLite query failed/)
  const abort=new AbortController()
  const work=sql.query(dataQuery(),abort.signal)
  abort.abort()
  await assert.rejects(work,{name:'AbortError'})
})

test('one million synthetic orders have repeatable full and filtered summaries',()=>{
  let total=0,filtered=0,sum=0
  for(let id=1;id<=orderCount;id++){
    const r=sampleOrder(id)
    total+=r.revenue
    if(r.channel==='Online'&&r.month===7&&r.revenue>=750){
      filtered++
      sum+=r.revenue
    }
  }
  assert.equal(orderCount,1000000)
  assert.deepEqual({total,filtered,sum},{total:2094641227,filtered:22566,sum:56499816})
  assert.throws(()=>sampleOrder(0))
  assert.throws(()=>sampleOrder(orderCount+1))
})
