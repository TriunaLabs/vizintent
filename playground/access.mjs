import './access.css'
import {createDataExplorer,createDataProvider,dataQuery} from '../skills/vizintent/scripts/data-explorer.mjs'
import {createQuerySession,createQueryHandler,httpProvider} from '../skills/vizintent/scripts/query.mjs'

const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const workspaces=['Harbor','Cedar']
const stages=['Review','Approved','Shipped','Returned']
const rows=workspaces.flatMap((tenant,j)=>Array.from({length:72},(_,i)=>{
  const region=['West','East','Central'][i%3],n=i+1+j*72
  const account=['Pine','Atlas','Canyon','Maple','Summit','Juniper','Clearwater','Willow'][(i+j)%8]+' '+['Books','Coffee','Supply','Press','Goods','Studio','Market','Garden','Kitchen'][i%9]
  return {tenant,ref:'S-'+(1001+i),account,region,agent:i%4===0?'a':'b',
    stage:stages[[0,1,1,2,0,2,2,3,2,0,1][(i*7+j)%11]],
    email:'orders'+n+'@example.test',phone:'20255501'+String((n*13)%100).padStart(2,'0'),
    revenue:190+(n*113)%3800,margin:42+(n*53)%1300,notes:'Internal only'}
}))
const labels={ref:'Order',account:'Account',region:'Region',stage:'Status',email:'Email',phone:'Phone',revenue:'Revenue',margin:'Margin'}
const common=['ref','account','region','stage','email','phone']
const actions=['read','select','sort','aggregate','drill','filter','search']
const masks={phone:'last4',email:'redact'}
const policy={dataset:'orders',revision:'orders-v1',tenant:'tenant',
  fields:{ref:'public',account:'public',region:'public',stage:'public',email:'pii',phone:'pii',
    revenue:'public',margin:'public',notes:'private',agent:'private'},
  roles:{
    analyst:{columns:[...common,'revenue'],where:{region:'territory'},actions,masks},
    manager:{columns:[...common,'revenue','margin'],actions:[...actions,'export'],masks},
    support:{columns:common,where:{agent:'agent'},purpose:'billing',actions:[...actions,'reveal'],masks:{phone:'last4'}},
    admin:{columns:[],actions:[]}
  }}
const config={key:'ref',columns:[...Object.keys(labels),'notes'],pageSize:5,facets:['stage'],
  levels:['stage','region'],search:['ref','account','email'],measures:['revenue','margin']}
const summary={
  analyst:['West region','Email hidden · Last 4 phone digits','Margin and notes omitted'],
  manager:['All regions','Email hidden · Last 4 phone digits','Notes omitted · Page export allowed'],
  support:['Assigned orders','Billing email · Last 4 phone digits','Financial fields and notes omitted'],
  admin:['No order access','No personal data','Administration only']
}

export function mountAccess(root,esc){
  const $=id=>root.querySelector('#ac'+id)
  let actor,session,local,access,page,generation=0,timer,expiry,latest
  const markup=`
    <div class="dx-head"><div><h1>Access controls</h1><p>Switch roles to explore synthetic orders. Both paths run in this browser.</p></div>
      <div class="dx-tabs"><a href="#explorer/data">Accounts</a><a href="#explorer/queries">Queries</a><a aria-current="page" href="#explorer/access">Access</a><a href="#explorer">Events</a></div></div>
    <div class="ac-controls">
      <label>Workspace<select id="acTenant"><option>Harbor</option><option>Cedar</option></select></label>
      <label>Active role<select id="acRole"><option value="analyst">Regional analyst</option><option value="manager">Sales manager</option><option value="support">Billing support</option><option value="admin">Policy admin</option></select></label>
      <label>Run through<select id="acEngine"><option value="local">Data Explorer</option><option value="http">HTTP query provider</option></select></label>
      <button id="acProbe">Test private sort</button>
      <button id="acRevoke">Revoke access</button>
    </div>
    <div id="acStatus" role="status"></div>
    <section class="ac-top" id="acTop"></section>
    <div class="ac-result" id="acResult"></div>
    <details id="acPolicy"><summary>Inspect the active policy</summary><pre id="acCode"></pre></details>
    <p class="ac-note">Synthetic orders only. Both paths run here in your browser. The HTTP example sends requests to an in-memory handler. In production, resolve the user and enforce policy on the server. <a href="https://github.com/TriunaLabs/vizintent/blob/main/docs/ACCESS-PLAN.md">Integration guide ↗</a></p>`
  function stop(){
    ++generation
    session?.clear()
    clearTimeout(timer)
    clearTimeout(expiry)
    session=local=actor=page=latest=access=undefined
  }
  function message(text,error=false){
    $('Status').textContent=text
    $('Status').classList.toggle('ac-deny',error)
  }
  function locked(reason){
    stop()
    $('Top').replaceChildren()
    $('Result').innerHTML='<div class="ac-lock"><h2>Access denied</h2><p>'+esc(reason)+'</p></div>'
    $('Revoke').textContent='Start new session'
    $('Probe').disabled=true
    message('No rows, counts or charts returned.',true)
  }
  function start(){
    stop()
    const role=$('Role').value,tenant=$('Tenant').value
    $('Top').replaceChildren()
    $('Result').replaceChildren()
    $('Revoke').textContent='Revoke access'
    $('Probe').disabled=true
    const grant=policy.roles[role]
    $('Code').textContent=JSON.stringify({dataset:policy.dataset,revision:policy.revision,tenant:policy.tenant,role,grant},null,2)
    actor={dataset:'orders',tenant,role,claims:{territory:'West',agent:'a'}}
    if(role==='support'){
      actor.purpose='billing'
      actor.expiresAt=Date.now()+300000
      expiry=setTimeout(()=>locked('The five-minute billing grant expired.'),300000)
    }
    const bound=actor
    access={policy,resolve:()=>actor===bound?bound:null,audit:event=>{if(actor===bound)latest=event}}
    const settings={...config,access}
    if($('Engine').value==='local'){
      try{local=createDataExplorer(rows,settings);show(local.snapshot())}
      catch{locked('This role does not have order read permission.')}
    }else{
      const handle=createQueryHandler(()=>createDataProvider(rows,settings))
      const transport=httpProvider({url:'https://example.test/orders',fetch:(url,init)=>handle(new Request(url,init))})
      session=createQuerySession(transport,{initial:{pageSize:5}})
      run('refresh')
    }
  }
  async function run(method,...args){
    const seq=++generation
    clearTimeout(timer)
    try{
      const next=await (local??session)[method](...args)
      if(seq===generation)show(next)
    }catch(error){
      if(seq!==generation||error.name==='AbortError')return
      locked('The request was denied. Choose a role with order read permission.')
    }
  }
  async function probe(){
    const seq=++generation
    clearTimeout(timer)
    session?.cancel()
    try{
      await (local??session).sort('notes')
      if(seq===generation)locked('Unexpected policy result.')
    }catch{
      if(seq!==generation)return
      if(latest?.decision!=='deny'){locked('Session unavailable.');return}
      // A denied HTTP request invalidates the client's last page. Restore only through a fresh authorized read.
      await run('restore',page.query)
      if(seq+1===generation&&actor)message('Denied · Sorting by private notes was blocked before reading orders. Your authorized view has been restored.',true)
    }
  }
  function download(){
    try{
      const result=local?local.exportPage():createDataProvider(rows,{...config,access}).exportPage(page.query)
      const fields=Object.keys(result[0])
      const file=new Blob([JSON.stringify(result,null,2)],{type:'application/json'})
      const link=document.createElement('a')
      link.href=URL.createObjectURL(file)
      link.download='orders-page-'+page.query.page+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),5000)
      message('Allowed · Exported '+result.length+' orders and '+fields.length+' approved fields as JSON.')
    }catch{message('Denied · This role cannot export a page.',true)}
  }
  function show(next){
    page=next
    const {rows,groups,sums,total,matched,pages,selected,query:q,level}=page
    const role=actor.role,grant=policy.roles[role],fields=grant.columns
    const remembered=document.activeElement
    const focusId=remembered?.id
    const cursor=remembered?.selectionStart
    const [scope,pii,privateFields]=summary[role]
    const canExport=grant.actions.includes('export')
    const max=Math.max(1,...groups.map(g=>g.count))
    const format=(row,k)=>esc(['revenue','margin'].includes(k)?money(row[k]):row[k])
    $('Probe').disabled=false
    $('Revoke').disabled=false
    message('Allowed · '+actor.tenant+' · '+scope+' · '+total+' accessible orders'+(role==='support'?' · Billing purpose, five-minute grant':''))
    $('Top').innerHTML=`<section class="ac-summary"><div class="ac-sub">Visible to this role</div>
      <div class="ac-stats"><div><strong>${matched}</strong><span>Orders</span></div>
        <div><strong>${'revenue' in sums?money(sums.revenue):'Hidden'}</strong><span>Revenue</span></div>
        <div><strong>${fields.length}</strong><span>Columns</span></div></div>
      <p>${pii}</p><p>${privateFields}</p></section>
      <section class="ac-chart"><div class="ac-heading"><h2>${level?'Orders by '+labels[level].toLowerCase():'Drill-down complete'}</h2>
        ${q.path.length?'<button id="acBack">← Back</button>':'<small>Select a bar to drill down</small>'}</div>
        ${groups.map((g,i)=>'<button class="ac-bar" data-group="'+i+'"><span>'+esc(g.value)+'</span><span class="ac-track"><span style="width:'+(100*g.count/max)+'%"></span></span><b>'+g.count+'</b></button>').join('')||'<p>'+esc(matched?q.path.join(' / '):'No matching orders')+'</p>'}
      </section>`
    const header=k=>{
      if(policy.fields[k]!=='public')return '<th scope="col">'+labels[k]+'</th>'
      const dir=q.sort?.column===k?q.sort.direction:null
      return '<th scope="col"'+(dir?' aria-sort="'+(dir==='asc'?'ascending':'descending')+'"':'')+'><button id="acSort'+k+'" data-sort="'+k+'">'+labels[k]+' '+(dir==='asc'?'↑':dir==='desc'?'↓':'↕')+'</button></th>'
    }
    const cell=(r,k)=>'<td>'+ (k==='ref'?'<button id="acRow'+r.ref+'" data-ref="'+r.ref+'">'+format(r,k)+'</button>':format(r,k))+'</td>'
    $('Result').innerHTML=`<div class="ac-tools">
      <h2>${q.path.length?esc(q.path.join(' / ')):'Orders'}</h2>
      <label><span class="sr">Find an order or account</span><input type="search" id="acSearch" maxlength="100" placeholder="Order or account" value="${esc(q.search)}"></label>
      <button id="acReset">Reset</button>
      <button id="acExport" ${canExport&&matched?'':'disabled'}>Export page</button></div>
      <div class="ac-scroll" role="region" aria-label="Authorized orders" tabindex="0"><table aria-label="Orders available to this role"><thead><tr>${fields.map(header).join('')}</tr></thead>
      <tbody>${rows.map(r=>'<tr>'+fields.map(k=>cell(r,k)).join('')+'</tr>').join('')||'<tr><td colspan="'+fields.length+'">No matching orders</td></tr>'}</tbody></table></div>
      ${selected?'<section class="ac-detail"><div class="ac-heading"><h2>Order '+esc(selected.ref)+'</h2><button id="acClose">Close</button></div><dl>'+fields.slice(1).map(k=>'<div><dt>'+labels[k]+'</dt><dd>'+format(selected,k)+'</dd></div>').join('')+'</dl></section>':''}
      <div class="ac-bottom"><span>${canExport?'JSON export includes this page only.':'Page export requires the sales manager role.'}</span>
      <button id="acPrev" ${q.page<=1?'disabled':''}>Previous</button>
      <span>Page ${q.page} of ${pages||1}</span><button id="acNext" ${q.page>=pages?'disabled':''}>Next</button></div>`
    $('Search').oninput=e=>{clearTimeout(timer);const value=e.target.value;timer=setTimeout(()=>run('search',value),240)}
    $('Export').onclick=download
    $('Reset').onclick=()=>run('restore',dataQuery({pageSize:config.pageSize}))
    $('Prev').onclick=()=>run('page',q.page-1)
    $('Next').onclick=()=>run('page',q.page+1)
    if($('Back'))$('Back').onclick=()=>run('back')
    if($('Close'))$('Close').onclick=()=>run('select',null)
    root.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>run('drill',groups[+b.dataset.group].value))
    root.querySelectorAll('[data-ref]').forEach(b=>b.onclick=()=>run('select',b.dataset.ref))
    root.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>run('sort',b.dataset.sort,q.sort?.column===b.dataset.sort&&q.sort.direction==='asc'?'desc':'asc'))
    if(focusId&&remembered&&!remembered.isConnected){
      const replacement=document.getElementById(focusId)
      if(replacement&&!replacement.disabled)replacement.focus({preventScroll:true})
      else $('Search').focus({preventScroll:true})
      if(focusId==='acSearch'&&cursor!=null)$('Search').setSelectionRange(cursor,cursor)
    }else if(remembered?.hasAttribute('data-group'))$('Back')?.focus({preventScroll:true})
  }
  return {
    open(){
      root.innerHTML=markup
      for(const id of ['Tenant','Role','Engine'])$(id).onchange=start
      $('Probe').onclick=probe
      $('Revoke').onclick=()=>actor?locked('The session has been revoked. The displayed results and selection were cleared.'):start()
      start()
    },
    leave(){stop();root.replaceChildren();root.hidden=true}
  }
}
