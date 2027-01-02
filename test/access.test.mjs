import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {AccessDeniedError,createAccessProvider,accessPolicySchema} from 'vizintent/access'
import {createDataExplorer,renderDataTable} from 'vizintent/data-explorer'
import {createDataProvider,createQueryHandler,createQuerySession,httpProvider,dataQuery} from 'vizintent/query'
import {sqliteProvider} from 'vizintent/query-sqlite'

const records=[
  {id:'A',tenant:'alpha',owner:'one',area:'West',stage:'Paid',email:'alex@example.test',phone:'2025550199',amount:20,note:'SECRET',newField:'FUTURE'},
  {id:'B',tenant:'alpha',owner:'one',area:'East',stage:'Open',email:'bea@example.test',phone:'bad',amount:30,note:'SECRET'},
  {id:'C',tenant:'alpha',owner:'two',area:'North',stage:'Open',email:'NEIGHBOR',phone:'2025550101',amount:300,note:'SECRET'},
  {id:'A',tenant:'beta',owner:'one',area:'South',stage:'Open',email:'OTHER',phone:'2025550123',amount:500,note:'SECRET'},
  {id:'D',tenant:'ALPHA',owner:'one',area:'South',stage:'Paid',email:'OTHER',phone:'2025550133',amount:900,note:'SECRET'}
]
const columns=['id','area','stage','email','phone','amount']
const config={key:'id',columns:[...columns,'note','newField'],levels:['area','stage','email'],facets:['area','email','note'],
  search:['area','email','phone','note'],measures:['amount']}
const actions=['read','aggregate','sort','filter','search','drill','select']
function fixture(){
  const events=[]
  const policy={dataset:'sales',revision:'v1',tenant:'tenant',
    fields:{id:'public',area:'public',stage:'public',amount:'public',phone:'pii',email:'pii',note:'private'},
    roles:{
      rep:{columns,where:{owner:'agent'},actions,masks:{email:'redact',phone:'last4'}},
      manager:{columns:['id','area','amount'],actions:[...actions,'export']},
      support:{columns:['id','email'],purpose:'billing',actions:['read','reveal']},
      guest:{columns:['id','area'],actions:['read']},
      admin:{columns:[],actions:[]}
    }}
  const user={dataset:'sales',role:'rep',tenant:'alpha',claims:{agent:'one'}}
  return {user,events,access:{policy,resolve:()=>user,audit:e=>events.push(e)}}
}
const restricted=/SECRET|FUTURE|North|South|NEIGHBOR|OTHER|@example|202555|owner|tenant|newField/
function inspect(page){
  assert.equal(page.total,2)
  assert.equal(page.matched,2)
  assert.equal(page.sums.amount,50)
  assert.equal(page.aggregates.amount.mean,25)
  assert.deepEqual(page.groups.map(g=>g.value).sort(),['East','West'])
  assert.deepEqual(Object.keys(page.rows[0]),columns)
  assert.equal(page.rows[0].email,'••••')
  assert.equal(page.rows[0].phone,'•••• 0199')
  assert.doesNotMatch(JSON.stringify(page),restricted)
}
const denied=[{filters:{note:['x']}},{filters:{email:[]}},{ranges:{phone:{min:0}}},
  {sort:{column:'phone',direction:'desc'}},{sort:{column:'owner',direction:'asc'}},
  {path:['East','Open','test']},{sort:{column:'newField',direction:'asc'}}]

test('one tenant and owner govern the explorer, table, totals, drill, selection and restore',()=>{
  const {access,user,events}=fixture()
  const view=createDataExplorer(records,{...config,access,pageSize:1})
  inspect(view.snapshot())
  assert.equal(view.page(2).rows[0].phone,'••••')
  assert.equal(view.select('C').selected,null)
  const detail=view.select('A')
  assert.equal(detail.selected.amount,20)
  assert.doesNotMatch(JSON.stringify(detail),restricted)
  assert.doesNotMatch(renderDataTable(detail,{key:'id',detail:'id',columns:[{field:'id',label:'Order',secondary:'email'},{field:'phone',label:'Phone'}]}),restricted)
  assert.equal(view.search('example').matched,0)
  assert.equal(view.search('0199').matched,0)
  assert.equal(view.search('west').matched,1)
  view.reset()
  assert.equal(view.drill('East').sums.amount,30)
  assert.equal(view.drill('Open').level,null)
  assert.equal(view.back(0).matched,2)
  for(const patch of denied)assert.throws(()=>view.restore(dataQuery(patch)),AccessDeniedError)
  assert.throws(()=>view.exportPage(),AccessDeniedError)
  assert.ok(events.some(e=>e.decision==='deny'&&e.operation==='export'))
  assert.deepEqual(Object.keys(events[0]).sort(),['dataset','decision','operation','revision','role'])
  assert.doesNotMatch(JSON.stringify(events),/west|0199|one|alpha|example|note/i)
  user.tenant='beta'
  for(const read of [view.snapshot,view.save,view.reset,view.exportPage])assert.throws(read,AccessDeniedError)
  user.tenant='alpha'
  assert.throws(view.snapshot,AccessDeniedError)
})

test('explicit grants, purposes, expiry, schema checks and deny by default',()=>{
  const {access,user}=fixture()
  const open=(a=access)=>createDataProvider(records,{...config,access:a})
  assert.equal(accessPolicySchema.safeParse(access.policy).success,true)
  for(const a of [null,{}, {...access,resolve:()=>null},{...access,resolve:()=>{throw Error('private')}}])
    assert.throws(()=>open(a),AccessDeniedError)
  assert.throws(()=>createDataProvider(records,{...config,access:undefined}),AccessDeniedError)
  for(const patch of [{role:'admin'},{role:'unknown'},{role:'toString'},{dataset:'wrong'},{claims:{}},{tenant:''},{expiresAt:1}]){
    assert.throws(()=>open({...access,resolve:()=>({...user,...patch})}),AccessDeniedError)
  }
  for(const name of ['email','note','newField']){
    const roles={rep:{actions,columns:['id',name]}}
    assert.throws(()=>open({...access,policy:{...access.policy,roles}}),AccessDeniedError)
  }
  user.role='guest'
  const guest=open()
  const first=guest.query(dataQuery())
  assert.deepEqual(first.rows[0],{id:'A',area:'West'})
  assert.deepEqual(first.sums,{})
  assert.equal(first.level,null)
  for(const patch of [{selected:'A'},{path:['East']},{search:'east'},{filters:{area:['East']}},{sort:{column:'area',direction:'asc'}}])
    assert.throws(()=>guest.query(dataQuery(patch)),AccessDeniedError)
  user.role='manager'
  const exported=open().exportPage(dataQuery({pageSize:2,sort:{column:'amount',direction:'desc'}}))
  assert.deepEqual(exported,[{id:'C',area:'North',amount:300},{id:'B',area:'East',amount:30}])
  user.role='support'
  assert.throws(()=>open(),AccessDeniedError)
  user.purpose='billing'
  assert.throws(()=>open(),AccessDeniedError)
  user.expiresAt=Date.now()+60000
  const provider=open()
  assert.equal(provider.query(dataQuery()).rows[0].email,'alex@example.test')
  assert.throws(()=>provider.query(dataQuery({search:'alex'})),AccessDeniedError)
  user.expiresAt=1
  assert.throws(()=>provider.query(dataQuery()),AccessDeniedError)
})

test('HTTP enforces trusted scope, rejects client authority and invalidates stale sessions',async()=>{
  const {access,user}=fixture()
  const handler=createQueryHandler(()=>createDataProvider(records,{...config,access}))
  const url='https://example.org/test'
  const fetch=async (url,init)=>handler(new Request(url,init))
  const client=httpProvider({url,fetch})
  const session=createQuerySession(client)
  inspect(await session.refresh())
  assert.equal((await session.select('A')).selected.email,'••••')
  await assert.rejects(session.restore(dataQuery(denied[0])),AccessDeniedError)
  assert.equal(session.snapshot(),undefined)
  assert.equal(session.save().selected,null)
  for(const field of ['tenant','access','role','scope','actions']){
    const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({schema:'vizintent-query/1',query:{...dataQuery(),[field]:'admin'}})})
    assert.equal(r.status,400)
  }
  await session.refresh()
  user.role='admin'
  await assert.rejects(session.refresh(),AccessDeniedError)
  assert.equal(session.snapshot(),undefined)
  session.clear()
  assert.deepEqual(session.save(),dataQuery())
})

function adapter(plan,q){
  const rows=records.filter(row=>Object.entries(plan.scope).every(([k,v])=>row[k]===v))
  return createDataProvider(rows,{...plan,columns:[...plan.columns,...Object.keys(plan.scope)]}).query(q)
}
test('trusted adapters validate raw scope, projection, measures, levels and masked values before delivery',async()=>{
  for(const mutate of [
    page=>{page.rows[0].owner='two'},page=>{page.selected.tenant='beta'},page=>{page.rows[0].extra='private'},
    page=>{page.level='note'},page=>{page.groups[0].sums.private=999},page=>{page.aggregates.note=page.aggregates.amount}
  ]){
    const {access}=fixture()
    const provider=createAccessProvider({...config,access},(plan,q)=>{
      const page=adapter(plan,q)
      mutate(page)
      return page
    })
    await assert.rejects(provider.query(dataQuery({selected:'A'})),AccessDeniedError)
  }
  let runs=0
  const {access,user}=fixture()
  const provider=createAccessProvider({...config,access},(plan,q)=>{runs++;return adapter(plan,q)})
  for(const patch of denied)await assert.rejects(provider.query(dataQuery(patch)),AccessDeniedError)
  assert.equal(runs,0)
  inspect(await provider.query(dataQuery({selected:'A'})))
  user.claims.agent='two'
  await assert.rejects(provider.query(dataQuery()),AccessDeniedError)
  assert.equal(runs,1)
})

test('late results are discarded after role change, policy revision or explicit session clearing',async()=>{
  for(const change of ['role','revision','grant','clear']){
    const {access,user}=fixture()
    let finish
    const provider=createAccessProvider({...config,access},(plan,q)=>new Promise(resolve=>{finish=()=>resolve(adapter(plan,q))}))
    const session=createQuerySession(provider)
    const first=session.refresh()
    await Promise.resolve()
    finish()
    inspect(await first)
    const next=session.page(2)
    await Promise.resolve()
    if(change==='role')user.role='manager'
    if(change==='grant')access.policy.roles.rep.actions=[]
    if(change==='revision')access.policy.revision='v2'
    if(change==='clear')session.clear()
    finish()
    await assert.rejects(next,{name:change==='clear'?'AbortError':'AccessDeniedError'})
    if(change==='clear')assert.equal(session.snapshot(),undefined)
    else assert.throws(()=>session.snapshot(),AccessDeniedError)
  }
})

const [major,minor]=process.versions.node.split('.').map(Number)
test('SQLite projects and masks inside the worker and intersects existing scope before totals and selection',
  {skip:major<22||(major===22&&minor<13)},async t=>{
    const {DatabaseSync}=await import('node:sqlite')
    const folder=mkdtempSync(join(tmpdir(),'vizintent-access-'))
    t.after(()=>rmSync(folder,{recursive:true,force:true,maxRetries:8,retryDelay:80}))
    const file=join(folder,'fixture.db'),db=new DatabaseSync(file)
    try{
      db.exec('CREATE TABLE sales(id TEXT,tenant TEXT COLLATE NOCASE,owner TEXT,area TEXT,stage TEXT,email TEXT,phone TEXT,amount INTEGER,note TEXT,newField TEXT)')
      const insert=db.prepare('INSERT INTO sales VALUES(?,?,?,?,?,?,?,?,?,?)')
      for(const r of records)insert.run(...Object.keys(records[0]).map(k=>r[k]??null))
    }finally{db.close()}
    const {access,user}=fixture()
    const opts={file,table:'sales',...config,access}
    const sql=sqliteProvider(opts)
    inspect(await sql.query(dataQuery({selected:'A'})))
    for(const patch of denied)await assert.rejects(sql.query(dataQuery(patch)),AccessDeniedError)
    assert.equal((await sql.query(dataQuery({search:'example'}))).matched,0)
    assert.equal((await sql.query(dataQuery({selected:'C'}))).selected,null)
    assert.equal((await sql.query(dataQuery({path:['West'],selected:'A'}))).selected.phone,'•••• 0199')
    assert.throws(()=>sqliteProvider({...opts,scope:{tenant:'beta'}}),AccessDeniedError)
    assert.throws(()=>sqliteProvider({...opts,scope:{TENANT:'beta'}}),AccessDeniedError)
    const subset=await sqliteProvider({...opts,scope:{stage:'Paid'}}).query(dataQuery())
    assert.equal(subset.total,1)
    assert.equal(subset.sums.amount,20)
    const inFlight=sql.query(dataQuery())
    user.role='admin'
    await assert.rejects(inFlight,AccessDeniedError)
  })
