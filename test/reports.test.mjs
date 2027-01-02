import {createReportRelease} from 'vizintent/releases'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createDataExplorer} from 'vizintent/data-explorer'
import {createDataProvider,createAccessProvider,dataQuery} from 'vizintent/query'
import {AccessDeniedError} from 'vizintent/access'
import {sqliteProvider,sqliteSummaryProvider} from 'vizintent/query-sqlite'
import {createSummaryExplorer,createSummaryProvider,createSummaryAdapter,createSummaryHandler,
  httpSummaryProvider,createExportHandler,requestExport,validateSummary} from 'vizintent/reports'

const formats=['json','csv','yaml','svg','html']
const policies=()=>{
  const events=[]
  const user={role:'viewer',tenant:'A',dataset:'orders',claims:{area:'West'}}
  const policy={
    dataset:'orders',tenant:'tenant',revision:'17',
    fields:{id:'public',region:'public',amount:'public',person:'private',email:'pii',internal:'private'},
    roles:{
      viewer:{columns:['region','amount'],actions:['aggregate','export'],where:{area:'area'},
        summary:{groupBy:'region',subject:'person',measures:['amount'],minSubjects:3},
        download:{formats,maxRows:30}},
      manager:{columns:['region','amount','id','email'],actions:['read','filter','aggregate','export','select'],
        where:{area:'area'},masks:{email:'redact'},download:{formats,columns:['region','email','amount'],maxRows:600,bulk:true}}
    }}
  const access={policy,resolve:()=>user,audit:event=>events.push(event)}
  return {access,user,roles:policy.roles,events}
}
const conf={columns:['id','region','amount','email','internal'],key:'id',facets:['region'],measures:['amount'],levels:['region']}
const records=(region,count,n,offset=0)=>Array.from({length:count},(_,i)=>({
  region,amount:n,tenant:'A',area:'West',person:'subject_'+(i+offset),id:region+i,
  email:'sensitive@example.test',internal:'DO_NOT_RELEASE'
}))
const small=records('RARE',12,6315).map(r=>({...r,person:'only-one'}))
const data=[...small,...records('PROTECTED',3,709),...records('Coast',5,0),...records('Metro',4,10),
  ...records('OTHER',20,100).map(r=>({...r,tenant:'B'})),...records('NEIGHBOR',5,200).map(r=>({...r,area:'East'}))]
const hidden=/RARE|PROTECTED|6315|75780|2127|OTHER|NEIGHBOR|only-one|subject_|sensitive@|DO_NOT_RELEASE/
const expect=report=>{
  assert.deepEqual(report,{schema:'vizintent-summary/1',status:'partial',minSubjects:3,groupBy:'region',measures:['amount'],groups:[
    {label:'Coast',subjects:5,sums:{amount:0}},{label:'Metro',subjects:4,sums:{amount:40}}]})
  assert.doesNotMatch(JSON.stringify(report),hidden)
}

test('summary-only access denies all record APIs, removes rare and complementary groups and never echoes private values',async()=>{
  const {access}=policies()
  const viewer=createSummaryExplorer(data,access)
  expect(viewer.snapshot())
  assert.equal(viewer.select,undefined)
  assert.equal(viewer.restore,undefined)
  assert.throws(()=>createDataExplorer(data,{...conf,access}),AccessDeniedError)
  assert.throws(()=>createDataProvider(data,{...conf,access}),AccessDeniedError)
  for(const format of formats){
    const file=await viewer.exportData({format})
    assert.match(file.body,/Metro/)
    assert.match(file.body,/Withheld|withheld|partial/)
    assert.doesNotMatch(file.body,hidden)
    if(format==='json')expect(JSON.parse(file.body))
  }
  await assert.rejects(viewer.exportData({format:'csv',query:dataQuery()}),AccessDeniedError)
  assert.throws(()=>validateSummary({...viewer.snapshot(),total:24}),AccessDeniedError)
  assert.throws(()=>validateSummary({...viewer.snapshot(),groups:[{label:'bad',subjects:1,sums:{amount:10}}]}),AccessDeniedError)
})

test('threshold counts distinct subjects per measure, handles missing and zero, permits count-only grants',()=>{
  const {access,roles}=policies()
  const report=rows=>createSummaryProvider(rows,access).summary()
  assert.equal(report([]).status,'empty')
  assert.equal(report(small).status,'suppressed')
  const few=records('Few',9,null)
  few[0].amount=3
  assert.equal(report(few).status,'suppressed')
  assert.equal(report(records('Missing',3,null)).groups[0].sums.amount,null)
  assert.equal(report(records('Zero',3,0)).groups[0].sums.amount,0)
  assert.deepEqual(report([...small,...records('Other',4,2)]).groups,[])
  const two=report([...small,...few,...records('OK',3,2)])
  assert.deepEqual(two.groups,[{label:'OK',subjects:3,sums:{amount:6}}])
  assert.throws(()=>report([{...small[0],person:null}]),AccessDeniedError)
  assert.throws(()=>report([small[0],{...small[1],person:1}]),AccessDeniedError)
  assert.throws(()=>report([{...small[0],amount:Infinity}]),AccessDeniedError)
  roles.viewer.columns=['region']
  roles.viewer.summary.measures=[]
  assert.deepEqual(report(few).groups,[{label:'Few',subjects:9,sums:{}}])
})

test('invalid grants fail closed and mandatory scope applies to every read',async()=>{
  for(const change of [
    r=>r.summary.minSubjects=1,r=>r.summary.subject='region',r=>r.summary.subject='missing',
    r=>r.actions.push('read'),r=>r.actions.push('drill'),r=>r.columns.push('email'),
    r=>{r.summary.groupBy='email';r.columns[0]='email'},r=>r.download.bulk=true
  ]){
    const {roles,access}=policies()
    change(roles.viewer)
    assert.throws(()=>createSummaryProvider(data,access),AccessDeniedError)
  }
  const {user,access,roles}=policies()
  delete roles.viewer.download
  const api=createSummaryProvider(data,access)
  expect(api.summary())
  await assert.rejects(api.exportData({format:'json'}),AccessDeniedError)
  user.tenant='B'
  assert.throws(()=>api.summary(),AccessDeniedError)
  user.tenant='A'
  assert.throws(()=>api.summary(),AccessDeniedError)
})

test('adapter validates intermediate buckets and rechecks access before releasing asynchronous files',async()=>{
  const stats={label:'West',subjects:3,measures:{amount:{subjects:3,sum:12}}}
  for(const bad of [[{...stats,id:1}],[stats,stats],[{...stats,measures:{}}],[{...stats,subjects:2}],
    [{...stats,measures:{amount:{subjects:0,sum:7}}}]]){
    const {access}=policies()
    assert.throws(()=>createSummaryAdapter(access,()=>bad).summary(),AccessDeniedError)
  }
  for(const op of ['read','export','cancel']){
    const {access,user,events}=policies()
    let done
    const adapter=createSummaryAdapter(access,plan=>{
      assert.deepEqual(plan.scope,{tenant:'A',area:'West'})
      return new Promise(resolve=>{done=()=>resolve([stats])})
    })
    const controller=new AbortController()
    const p=op==='read'?adapter.summary():adapter.exportData({format:'json'},controller.signal)
    if(op==='cancel')controller.abort()
    else user.role='manager'
    done()
    await assert.rejects(p,{name:op==='cancel'?'AbortError':'AccessDeniedError'})
    assert.ok(!events.some(e=>e.decision==='allow'))
  }
})

function endpoint(handler){
  return {url:'https://example.test/records',fetch:async(url,init)=>{
    assert.equal(init.redirect,'error')
    const res=await handler(new Request(url,init))
    assert.match(res.headers.get('cache-control'),/no-store/)
    return res
  }}
}
test('HTTP report and attachment protocols reject alternate filters, fake grants, supplied results and unsafe filenames',async()=>{
  const {access,user}=policies()
  const resolve=()=>createSummaryProvider(data,access)
  const read=createSummaryHandler(resolve),download=createExportHandler(resolve)
  expect(await httpSummaryProvider(endpoint(read)).summary())
  const request=(handler,body)=>handler(new Request('https://example.test/',{method:'POST',
    headers:{'content-type':'application/json'},body:JSON.stringify(body)}))
  for(const extra of [{query:dataQuery()},{role:'manager'},{path:['RARE']},{minSubjects:1},{filters:{region:['RARE']}}]){
    assert.equal((await request(read,{schema:'vizintent-summary/1',...extra})).status,400)
  }
  for(const extra of [{rows:[]},{filename:'bad'},{format:'xml'},{columns:['person']},{all:true},{query:dataQuery()}]){
    const res=await request(download,{schema:'vizintent-export/1',request:{format:'json',...extra}})
    assert.ok([400,403].includes(res.status))
    assert.doesNotMatch(await res.text(),hidden)
  }
  const res=await request(download,{schema:'vizintent-export/1',request:{format:'svg'}})
  assert.equal(res.headers.get('content-disposition'),'attachment; filename="vizintent-summary.svg"')
  assert.equal(res.headers.get('x-content-type-options'),'nosniff')
  assert.match(res.headers.get('content-security-policy'),/sandbox/)
  const out=await requestExport(endpoint(download),{format:'json'})
  expect(JSON.parse(out.body))
  user.role='manager'
  await assert.rejects(httpSummaryProvider(endpoint(read)).summary(),AccessDeniedError)
  await assert.rejects(requestExport(endpoint(download),{format:'csv'}),AccessDeniedError)
})

test('row exports apply fresh projection, masks, restricted formats and hard caps to one page or all matches',async()=>{
  const {access,user,roles,events}=policies()
  user.role='manager'
  const source=records('City',521,12)
  const view=createDataExplorer(source,{...conf,pageSize:5,access})
  view.select('City3')
  assert.equal(JSON.parse((await view.exportData({format:'json'})).body).length,5)
  const all=await view.exportData({format:'json',all:true})
  const released=JSON.parse(all.body)
  assert.deepEqual(events.filter(e=>e.operation==='export').map(e=>e.decision),['allow','allow'])
  assert.equal(released.length,521)
  assert.deepEqual(released[0],{region:'City',amount:12,email:'••••'})
  assert.deepEqual(view.exportPage()[0],released[0])
  assert.doesNotMatch(all.body,/City3|sensitive@|DO_NOT_RELEASE/)
  assert.doesNotMatch(JSON.stringify(events),/City|amount|subject|sensitive/)
  const provider=()=>createDataProvider(source,{...conf,access})
  const download=createExportHandler(provider)
  const file=await requestExport(endpoint(download),{format:'csv',query:dataQuery({pageSize:1})})
  assert.match(file.body,/^"region","email","amount"\r\n"City","••••","12"/)
  roles.manager.download.maxRows=4
  await assert.rejects(view.exportData({format:'json'}),AccessDeniedError)
  await assert.rejects(provider().exportData({format:'csv',all:true,query:dataQuery()}),AccessDeniedError)
  await assert.rejects(provider().exportData({format:'csv',query:dataQuery()}),AccessDeniedError)
  roles.manager.download.formats=['json']
  await assert.rejects(provider().exportData({format:'csv',query:dataQuery({pageSize:1})}),AccessDeniedError)
  roles.manager.download.bulk=false
  await assert.rejects(provider().exportData({format:'json',query:dataQuery({pageSize:1}),all:true}),AccessDeniedError)
  await assert.rejects(createDataProvider(source,conf).exportData({format:'json',query:dataQuery()}),AccessDeniedError)
})

test('formula-like CSV cells fail closed, markup is escaped and text exports keep only permitted values',async()=>{
  const {access}=policies()
  for(const name of [' =1+1','+1','-1','@A','\t123','\uFEFF＝X','a\n@X']){
    const report=createSummaryExplorer(records(name,3,10),access)
    await assert.rejects(report.exportData({format:'csv'}),AccessDeniedError)
  }
  const view=createSummaryExplorer(records('<script>"a,b"</script>',4,-1),access)
  for(const format of ['html','svg']){
    const {body}=await view.exportData({format})
    assert.doesNotMatch(body,/<script>/)
    assert.match(body,/&lt;script&gt;/)
  }
  assert.match((await view.exportData({format:'csv'})).body,/""a,b""/)
  const {access:rows,user}=policies()
  user.role='manager'
  const large=createDataProvider(records('x'.repeat(300000),16,1),{...conf,access:rows})
  await assert.rejects(large.exportData({format:'json',query:dataQuery()}),AccessDeniedError)
})

test('custom provider refuses late or inconsistent bulk files',async()=>{
  for(const mode of ['revoked','changed','duplicate']){
    const {access,user}=policies()
    user.role='manager'
    const provider=createAccessProvider({...conf,access},async(plan,q)=>{
      const dataset=records('A',q.page===2&&mode==='changed'?522:530,7)
      if(q.page===2&&mode==='duplicate') [dataset[500].id,dataset[0].id]=[dataset[0].id,dataset[500].id]
      if(q.page===2&&mode==='revoked')user.role='viewer'
      return createDataProvider(dataset,{...plan,columns:[...plan.columns,...Object.keys(plan.scope)]}).query(q)
    })
    await assert.rejects(provider.exportData({format:'json',query:dataQuery(),all:true}),AccessDeniedError)
  }
})

const [major,minor]=process.versions.node.split('.').map(Number)
test('SQLite counts distinct people in scope, masks downloads, and matches memory suppression',
  {skip:major<22||(major===22&&minor<13)},async t=>{
    const {DatabaseSync}=await import('node:sqlite')
    const folder=mkdtempSync(join(tmpdir(),'vizintent-summary-'))
    t.after(()=>rmSync(folder,{recursive:true,force:true,maxRetries:8,retryDelay:80}))
    const file=join(folder,'report.db'),db=new DatabaseSync(file)
    const {access,user}=policies()
    try{
      db.exec('CREATE TABLE sales(id TEXT,tenant TEXT COLLATE NOCASE,area TEXT,region TEXT,person TEXT,amount INTEGER,email TEXT,internal TEXT,active INTEGER)')
      const insert=db.prepare('INSERT INTO sales VALUES(?,?,?,?,?,?,?,?,?)')
      const add=(r,active)=>insert.run(r.id,r.tenant,r.area,r.region,r.person,r.amount,r.email,r.internal,active)
      for(const r of data)add(r,1)
      for(const r of records('EXCLUDED',8,17)){add(r,0);add({...r,tenant:'a'},1)}
    }finally{db.close()}
    const config={file,table:'sales',access,scope:{active:1}}
    const api=sqliteSummaryProvider(config)
    expect(await api.summary())
    const published=await createReportRelease(api,{id:'sqlite',opensAt:0,expiresAt:Date.now()+60000,
      readers:['ref_1'],readLimit:1,exportLimit:0})
    expect(await published.open(()=>({...user,subject:'ref_1'})).summary())
    expect(JSON.parse((await api.exportData({format:'json'})).body))
    await assert.rejects(sqliteSummaryProvider({...config,scope:{tenant:'B'}}).summary(),AccessDeniedError)
    await assert.rejects(sqliteSummaryProvider({...config,maxGroups:1}).summary(),AccessDeniedError)
    assert.throws(()=>sqliteProvider({...config,...conf}),AccessDeniedError)
    user.role='manager'
    const rows=await sqliteProvider({...config,...conf}).exportData({format:'json',all:true,query:dataQuery()})
    assert.equal(JSON.parse(rows.body).length,24)
    assert.doesNotMatch(rows.body,/sensitive|OTHER|EXCLUDED|NEIGHBOR|DO_NOT_RELEASE/)
  })
