import test from 'node:test'
import assert from 'node:assert/strict'
import {AccessDeniedError} from 'vizintent/access'
import {createSummaryProvider,createSummaryAdapter,createSummaryHandler,
  createExportHandler,httpSummaryProvider,requestExport} from 'vizintent/reports'
import {createReportRelease,ReleaseLimitError} from 'vizintent/releases'

function fixture(){
  const data=[]
  for(const [group,n] of [['Main',6],['Second',4],['RareChannel',2]]){
    for(let i=0;i<n;i++)data.push({tenant:1,region:'secret',person:'id-'+i,group,amount:7})
  }
  const policy={dataset:'orders',revision:'w1',tenant:'tenant',
    fields:{person:'private',group:'public',amount:'public'},
    roles:{reader:{columns:['group','amount'],where:{region:'area'},actions:['aggregate','export'],
      summary:{subject:'person',groupBy:'group',measures:['amount'],minSubjects:3},
      download:{maxRows:2,formats:['json','csv','html','yaml','svg']}}}}
  const user={dataset:'orders',role:'reader',tenant:1,claims:{area:'secret'},subject:'viewer_1'}
  const owner={...structuredClone(user),subject:'publisher'}
  const access={policy,resolve:()=>owner}
  const source=createSummaryProvider(data,access)
  const events=[]
  const clock={t:1000}
  const config={id:'report_W1',readers:['viewer_1'],opensAt:1000,expiresAt:2000,readLimit:3,exportLimit:5,
    clock:()=>clock.t,audit:e=>events.push(e)}
  const share={recipient:'guest_2',baseURL:'https://example.test/view',expiresAt:1600}
  return {policy,user,data,source,access,owner,events,config,share,clock}
}
const blocked=p=>assert.rejects(p,AccessDeniedError)
const capped=p=>assert.rejects(p,ReleaseLimitError)

test('all five exports and repeated reads stay on the original suppressed snapshot',async()=>{
  const {config,data,source,user}=fixture()
  const release=await createReportRelease(source,config)
  const reader=release.open(()=>user)
  const first=await reader.summary()
  assert.deepEqual(first.groups,[{label:'Main',subjects:6,sums:{amount:42}}])
  assert.equal(first.status,'partial')
  first.groups[0].sums.amount=45678
  data[0].amount=77777
  assert.notEqual(source.summary().groups[0].sums.amount,42)
  const second=await reader.summary()
  assert.equal(second.groups[0].sums.amount,42)
  for(const format of ['csv','json','yaml','svg','html']){
    const file=await reader.exportData({format})
    assert.match(file.body,/Main/)
    assert.doesNotMatch(file.body,/Second|RareChannel|45678|id-0|secret|77777/)
    if(format==='json')assert.deepEqual(JSON.parse(file.body),second)
  }
  await capped(reader.exportData({format:'json'}))
  assert.equal(reader.query,undefined)
  assert.equal(reader.issueShare,undefined)
})

test('only a protected source can publish and an async adapter is called exactly once',async()=>{
  const {config,access,user,source}=fixture()
  await blocked(createReportRelease({summary:()=>source.summary(),assertAccess(){}},config))
  let calls=0
  const adapter=createSummaryAdapter(access,async plan=>{
    assert.equal(plan.scope.region,'secret')
    calls++
    return [{label:'Main',subjects:6,measures:{amount:{subjects:6,sum:42}}}]
  })
  const release=await createReportRelease(adapter,config)
  const reader=release.open(()=>user)
  await reader.summary()
  await reader.exportData({format:'json'})
  assert.equal(calls,1)
})

test('schedule is inclusive at opening and exclusive at expiry with permanent revocation',async()=>{
  const {clock,source,user,config}=fixture()
  clock.t=999
  const release=await createReportRelease(source,config)
  const reader=release.open(()=>user)
  assert.equal(release.state(),'scheduled')
  await blocked(reader.summary())
  clock.t=1000
  assert.equal(release.state(),'open')
  await reader.summary()
  clock.t=2000
  assert.equal(release.state(),'expired')
  await blocked(reader.exportData({format:'csv'}))
  clock.t=1500
  assert.equal(release.state(),'revoked')
  clock.t=2500
  await blocked(reader.summary())
})

test('actor, tenant, role, source policy and row constraints are all required',async()=>{
  const {source,user,config,policy}=fixture()
  const release=await createReportRelease(source,config)
  config.readers.push('later')
  for(const delta of [{tenant:'1'},{tenant:2},{dataset:'misc'},{claims:{area:'wrong'}},{role:'admin'},
    {expiresAt:1},{subject:'later'},{subject:undefined},{subject:'bad@email.test'}]){
    const api=release.open(()=>({...user,...delta}))
    await blocked(api.summary())
    await blocked(api.exportData({format:'json'}))
  }
  await blocked(release.open(()=>null).summary())
  const reader=release.open(()=>user)
  await reader.summary()
  policy.revision='w2'
  await blocked(reader.summary())
  assert.equal(release.state(),'revoked')
  policy.revision='w1'
  await blocked(release.open(()=>user).summary())
})

test('links bind one authenticated recipient, share allowances, expire and revoke individually',async()=>{
  const {source,user,config,share,clock}=fixture()
  const release=await createReportRelease(source,{...config,readLimit:1})
  const guest=()=>({...user,subject:share.recipient})
  const one=release.issueShare(share),two=release.issueShare(share)
  assert.equal(one.url,'https://example.test/view#share='+one.id)
  assert.notEqual(one.id,two.id)
  assert.ok(!one.url.includes(share.recipient))
  await blocked(release.open(guest).summary())
  await blocked(release.open(()=>user,one.id).summary())
  await blocked(release.open(guest,'').summary())
  await blocked(release.open(()=>({...guest(),tenant:2}),one.id).summary())
  const reader=release.open(guest,one.id)
  await reader.summary()
  await capped(release.open(guest,two.id).summary())
  assert.equal(release.revokeShare(one.id),true)
  await blocked(reader.exportData({format:'csv'}))
  await release.open(guest,two.id).exportData({format:'csv'})
  clock.t=1600
  await blocked(release.open(guest,two.id).exportData({format:'csv'}))
  await release.open(()=>user).summary()
  release.revoke()
  assert.throws(()=>release.issueShare({...share,expiresAt:1800}),AccessDeniedError)
  await blocked(release.open(()=>user).summary())
})

test('invalid configuration, unsafe link bases and invalid windows are refused',async()=>{
  const {source,config,share}=fixture()
  for(const patch of [{readLimit:-1},{exportLimit:0.9},{expiresAt:1000},{id:'a@b'}, {reserve:null},{clock:()=>NaN}]){
    await assert.rejects(createReportRelease(source,{...config,...patch}))
  }
  const release=await createReportRelease(source,config)
  for(const patch of [{recipient:'a@b.c'},{expiresAt:2001},{expiresAt:1000},{baseURL:'http://example.test'},
    {baseURL:'https://user:pass@example.test'},{baseURL:'https://example.test/path?token=1'},{baseURL:'javascript:alert(1)'}]){
    assert.throws(()=>release.issueShare({...share,...patch}))
  }
})

test('in-process reservations are atomic across concurrent bindings and actions',async()=>{
  const {source,user,config,events}=fixture()
  const release=await createReportRelease(source,{...config,exportLimit:1})
  const reader=()=>release.open(()=>user)
  const requests=Array.from({length:15},()=>reader().summary())
  const results=await Promise.allSettled(requests)
  assert.equal(results.filter(r=>r.status==='fulfilled').length,3)
  assert.equal(results.filter(r=>r.reason instanceof ReleaseLimitError).length,12)
  await blocked(reader().exportData({format:'csv',all:true}))
  await reader().exportData({format:'csv'})
  await capped(reader().exportData({format:'json'}))
  assert.equal(new Set(events.map(e=>e.requestId)).size,events.length)
  assert.deepEqual(Object.keys(events[0]).sort(),['action','actor','dataset','decision','durationMs','releaseId','requestId','revision','startedAt'])
  assert.doesNotMatch(JSON.stringify(events),/secret|amount|Second|RareChannel|Main|guest_2|id-1/)
})

test('revocation, logout, expiry and abort during async reservations prevent delivery',async()=>{
  for(const reason of ['grant','link','release','identity','expired','abort']){
    const {source,user,owner,config,share,events,clock}=fixture()
    let complete
    const reserve=()=>new Promise(resolve=>{complete=resolve})
    const release=await createReportRelease(source,{...config,reserve})
    const link=release.issueShare(share)
    const abort=new AbortController()
    user.subject=share.recipient
    const pending=release.open(()=>user,link.id).exportData({format:'json'},abort.signal)
    if(reason==='grant')owner.tenant=3
    if(reason==='link')release.revokeShare(link.id)
    if(reason==='release')release.revoke()
    if(reason==='identity')user.subject='changed'
    if(reason==='expired')clock.t=2000
    if(reason==='abort')abort.abort()
    complete(true)
    const aborted=reason==='abort'
    await assert.rejects(pending,{name:aborted?'AbortError':'AccessDeniedError'})
    assert.equal(events[0].decision,aborted?'aborted':'deny')
  }
})

test('external counters and audit hooks fail closed, with independent hard zero limits',async()=>{
  const {source,user,config}=fixture()
  for(const patch of [{reserve:async()=>1},{reserve:async()=>{throw Error('sensitive')}},{audit:async()=>{throw Error('secret')}}]){
    const release=await createReportRelease(source,{...config,...patch})
    await blocked(release.open(()=>user).summary())
  }
  const seen=[]
  const reserve=async r=>{seen.push(r);return false}
  const release=await createReportRelease(source,{...config,reserve,exportLimit:0})
  const reader=release.open(()=>user)
  await capped(reader.summary())
  await capped(reader.exportData({format:'csv'}))
  assert.deepEqual(seen,[{actor:user.subject,releaseId:config.id,action:'read',expiresAt:2000,limit:3}])
})

test('summary and export HTTP clients distinguish quotas from revoked readers',async()=>{
  const {source,user,config}=fixture()
  const release=await createReportRelease(source,{...config,readLimit:1,exportLimit:1})
  const resolve=()=>release.open(()=>user)
  const endpoint=handler=>({url:'https://example.test/orders',fetch:async(url,init)=>{
    const response=await handler(new Request(url,init))
    assert.equal(response.headers.get('cache-control'),'private, no-store')
    return response
  }})
  const api=httpSummaryProvider(endpoint(createSummaryHandler(resolve)))
  const download=()=>requestExport(endpoint(createExportHandler(resolve)),{format:'csv'})
  assert.equal((await api.summary()).status,'partial')
  await capped(api.summary())
  assert.match((await download()).body,/Main/)
  await capped(download())
  release.revoke()
  await blocked(api.summary())
  await blocked(download())
})
