import {createQuerySession,httpProvider} from '../skills/vizintent/scripts/query.mjs'
import {renderDataTable} from '../skills/vizintent/scripts/data-explorer.mjs'
import {channels} from '../skills/vizintent/scripts/orders.mjs'

const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const count=n=>n.toLocaleString('en-US')
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const esc=v=>String(v).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))

function workerProvider(){
  let worker
  const close=()=>{worker?.terminate();worker=null}
  return {close,query(query,signal){
    signal.throwIfAborted()
    worker??=new Worker(new URL('./order-worker.js',location.href),{type:'module'})
    const current=worker
    return new Promise((resolve,reject)=>{
      const stop=()=>{
        current.terminate()
        if(worker===current)worker=null
        reject(signal.reason)
      }
      signal.addEventListener('abort',stop,{once:true})
      current.onmessage=({data})=>{
        signal.removeEventListener('abort',stop)
        if(data.error)reject(Error('Worker query failed.'))
        else resolve(data.page)
      }
      current.onerror=()=>{
        signal.removeEventListener('abort',stop)
        close()
        reject(Error('Unable to start the query worker.'))
      }
      current.postMessage(query)
    })
  }}
}

export function mountQueries(root,server=false){
  const $=id=>root.querySelector('#vq'+id)
  const tabs=server?'<a class="vq-link" href="https://triunalabs.github.io/vizintent/#explorer/queries">Open playground ↗</a>':
    '<div class="dx-tabs"><a href="#explorer/data">Accounts</a><a href="#explorer/queries" aria-current="page">Queries</a><a href="#explorer/access">Access</a><a href="#explorer/reports">Reports</a><a href="#explorer/releases">Releases</a><a href="#explorer">Events</a></div>'
  root.innerHTML=`
    <div class="vq-top"><div><h1>Query Explorer</h1><p>1,000,000 synthetic orders · 2026 · USD</p></div>
      <div class="vq-actions">${tabs}<button id="vqHow">${server?'How it works':'Run with SQLite'}</button></div>
    </div>
    <section class="vq-info" id="vqInstructions" hidden>
      <strong>${server?'SQLite on this computer':'Try the same queries on a server'}</strong>
      <p>${server?'Each request goes to the loopback Node server. SQLite computes summaries and selects a page in one read transaction. Ctrl+C stops the demo.':'This public page uses a browser worker. To run the server version, use Node 22.13+ and the following command, then open the loopback URL it prints.'}</p>
      <code>npx --yes --package=vizintent@0.18.0 vizintent-query</code>
      <p>The order generator is deterministic. No customer database or credentials are required.</p>
      <a href="https://github.com/TriunaLabs/vizintent/blob/main/docs/QUERY-PROVIDERS.md" target="_blank" rel="noopener">Query provider guide ↗</a>
    </section>
    <div class="vq-tools">
      <label>Order ID<input type="search" maxlength="12" placeholder="Find an order" id="vqSearch"></label>
      <label>Channel<select id="vqChannel"><option value="">All channels</option></select></label>
      <label>Month<select id="vqMonth"><option value="">Full year</option></select></label>
      <label>Min. revenue ($)<input type="number" min="0" step="1" max="9999999" placeholder="Any amount" id="vqMin"></label>
      <button id="vqReset">Reset all</button>
    </div>
    <div class="vq-status">
      <span class="vq-source">${server?'HTTP · SQLite':'Browser worker'}</span>
      <span id="vqMessage" role="status" aria-live="polite"></span>
      <label><input type="checkbox" id="vqDelay"> Add 1s delay</label>
      <button id="vqRefresh">Refresh</button>
      <button id="vqStop" hidden>Cancel</button>
    </div>
    <div id="vqContent" hidden>
      <div id="vqStats"></div>
      <div class="vq-pair">
        <section class="vq-box">
          <div class="vq-row"><h2 id="vqTitle" tabindex="-1"></h2><select aria-label="Chart aggregate" id="vqMeasure"><option value="sum">Total revenue</option><option value="mean">Mean revenue</option><option value="count">Order count</option><option value="min">Minimum</option><option value="max">Maximum</option></select></div>
          <div id="vqPath" aria-label="Drill-down path" role="group"></div>
          <div id="vqGroups"></div>
        </section>
        <section class="vq-box">
          <h2>Query details</h2>
          <dl id="vqAudit"></dl>
          <details id="vqJson"><summary>Inspect request and result</summary><pre id="vqTrace" tabindex="0"></pre></details>
        </section>
      </div>
      <section class="vq-records vq-box">
        <div class="vq-row">
          <h2>Orders <span id="vqCount"></span></h2>
          <div class="vq-pages">
            <label>Rows<select id="vqSize"><option>10</option><option selected>25</option><option>50</option><option>100</option></select></label>
            <label>Page<input id="vqPage" type="number" min="1" value="1"></label><span id="vqPages"></span>
            <button id="vqPrev" aria-label="Previous page">‹</button><button id="vqNext" aria-label="Next page">›</button>
          </div>
        </div>
        <div id="vqSelection" hidden></div>
        <div id="vqTable" role="region" aria-label="Matching orders" tabindex="0"></div>
      </section>
    </div>`
  const provider=server?httpProvider({url:'/api/query'}):workerProvider()
  const initial={sort:{column:'id',direction:'asc'}}
  for(const channel of channels)$('Channel').add(new Option(channel,channel))
  months.forEach((m,i)=>$('Month').add(new Option(m,String(i+1))))
  let requestId=0,view,timer,waiting=false,started=false
  const client=createQuerySession({
    async query(q,signal){
      if($('Delay').checked)await new Promise((resolve,reject)=>{
        const handle=setTimeout(resolve,1000)
        signal.addEventListener('abort',()=>{clearTimeout(handle);reject(signal.reason)},{once:true})
      })
      return provider.query(q,signal)
    }
  },{initial,timeoutMs:60000})
  function fields(q){
    $('Search').value=q.search
    $('Channel').value=q.filters.channel?.[0]??''
    $('Month').value=q.filters.month?.[0]??''
    $('Min').value=q.ranges.revenue?.min??''
    $('Size').value=q.pageSize
    $('Page').value=q.page
  }
  function groups(){
    const {level,groups,query:q}=view
    $('Title').textContent=level?'Orders by '+level:'Selected orders'
    $('Path').innerHTML=['All orders',...q.path].map((s,i)=>i===q.path.length?'<strong>'+esc(s)+'</strong>':
      '<button data-back="'+i+'">'+esc(s)+'</button><span aria-hidden="true">/</span>').join(' ')
    $('Measure').hidden=!level
    const stat=$('Measure').value
    const bars=groups.map(g=>({value:g.value,amount:stat==='count'?g.count:g.aggregates.revenue[stat]})).sort((a,b)=>b.amount-a.amount)
    const max=Math.max(...bars.map(g=>g.amount),1)
    $('Groups').innerHTML=bars.map(g=>'<button data-drill="'+esc(g.value)+'"><span>'+esc(g.value)+'</span>'+
      '<i><b style="width:'+100*g.amount/max+'%"></b></i><strong>'+(stat==='count'?count(g.amount):money(g.amount))+
      '</strong><span aria-hidden="true">›</span></button>').join('')+
      '<p>'+(bars.length?'Choose a bar to drill down.':!view.matched?'No matches. Try removing a filter.':'Open an order below or choose an earlier level.')+'</p>'
  }
  function render(request,ms){
    const {matched,total,pages,rows,query:q,selected,aggregates:a}=view
    const offset=(q.page-1)*q.pageSize
    const metric=(name,value)=>'<div><span>'+name+'</span><strong>'+value+'</strong></div>'
    $('Stats').innerHTML=metric('Matching orders',count(matched))+metric('Total revenue',money(a.revenue.sum))+
      metric('Mean order',matched?money(a.revenue.mean):'—')+metric('Units sold',count(a.units.sum))
    groups()
    const item=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>'
    $('Audit').innerHTML=item('Source rows',count(total))+item('Rows returned',count(rows.length)+(selected?' + detail':''))+
      item('Aggregate scope',count(matched)+' matches')+item('Order range',matched?money(a.revenue.min)+' – '+money(a.revenue.max):'—')+
      item('Round trip',ms+' ms')
    $('Trace').textContent=JSON.stringify({request,result:{total,matched,pages,aggregates:a,groups:view.groups,firstRow:rows[0]??null,selected}},null,2)
    $('Count').textContent=matched?count(offset+1)+'–'+count(offset+rows.length)+' of '+count(matched):'0 matches'
    $('Pages').textContent='of '+count(pages||1)
    $('Size').value=q.pageSize
    $('Page').value=q.page
    $('Page').max=pages||1
    $('Page').disabled=!pages
    $('Prev').disabled=q.page===1
    $('Next').disabled=q.page>=pages
    $('Selection').hidden=!selected
    if(selected)$('Selection').innerHTML='<span>Order '+esc(selected.id)+' · '+esc(selected.product)+' · '+esc(selected.units)+' units · '+money(selected.revenue)+' · '+esc(selected.channel)+'</span><button id="vqClear">Close details</button>'
    $('Table').innerHTML=renderDataTable(view,{key:'id',detail:'id',caption:'Matching orders, sorted across all pages',columns:[
      {field:'id',label:'Order ID'},{field:'month',label:'Month',format:v=>months[v-1]},
      {field:'region',label:'Region'},{field:'channel',label:'Channel'},{field:'product',label:'Product'},
      {field:'units',label:'Units',format:count},{field:'revenue',label:'Revenue',format:money}
    ]})
    $('Content').hidden=false
  }

  function busy(flag){
    waiting=flag
    $('Content').setAttribute('aria-busy',String(flag))
    $('Stop').hidden=!flag
    $('Refresh').hidden=flag
  }
  async function run(promise,focus){
    const id=++requestId
    const start=performance.now()
    const request=client.save()
    busy(true)
    $('Message').textContent=view?'Updating · showing previous results…':'Querying 1,000,000 orders…'
    try{
      const next=await promise
      if(requestId!==id)return
      view=next
      const ms=Math.round(performance.now()-start)
      render(request,ms)
      $('Message').textContent=count(next.matched)+' matches · '+ms+' ms'
      if(focus)root.querySelector(focus)?.focus({preventScroll:true})
    }catch(error){
      if(requestId!==id)return
      fields(view?.query??client.save())
      $('Message').textContent=error.name==='TimeoutError'?'Timed out. Try again.':'Query failed. Check the provider and refresh.'
    }finally{if(requestId===id)busy(false)}
  }
  function stop(){
    clearTimeout(timer)
    requestId++
    client.cancel()
    fields(client.save())
    busy(false)
    $('Message').textContent='Canceled. Last completed page retained.'
  }
  function apply(){
    clearTimeout(timer)
    if(!$('Min').reportValidity())return
    const filters={}
    if($('Channel').value)filters.channel=[$('Channel').value]
    if($('Month').value)filters.month=[Number($('Month').value)]
    run(client.update({search:$('Search').value,filters,ranges:$('Min').value?{revenue:{min:Number($('Min').value)}}:{}}))
  }
  $('Channel').onchange=$('Month').onchange=apply
  $('Search').oninput=$('Min').oninput=()=>{clearTimeout(timer);timer=setTimeout(apply,220)}
  $('Reset').onclick=()=>{
    clearTimeout(timer)
    $('Delay').checked=false
    $('Measure').value='sum'
    const result=client.reset()
    fields(client.save())
    run(result)
  }
  $('Refresh').onclick=()=>run(client.refresh())
  $('Stop').onclick=()=>{stop();$('Refresh').focus()}
  $('How').onclick=()=>{$('Instructions').hidden=!$('Instructions').hidden}
  $('Measure').onchange=groups
  $('Groups').onclick=e=>{
    const key=e.target.closest('[data-drill]')?.dataset.drill
    if(key&&!waiting)run(client.drill(key),'#vqTitle')
  }
  $('Path').onclick=e=>{
    const button=e.target.closest('[data-back]')
    if(button&&!waiting)run(client.back(Number(button.dataset.back)),'#vqTitle')
  }
  $('Prev').onclick=()=>run(client.page(Math.max(1,client.save().page-1)))
  $('Next').onclick=()=>run(client.page(client.save().page+1))
  $('Page').onchange=e=>run(client.page(Math.max(1,Math.min(view.pages,Math.floor(Number(e.target.value))||1))))
  $('Page').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
  $('Size').onchange=e=>run(client.pageSize(Number(e.target.value)))
  $('Table').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const {sort,detail}=b.dataset
    if(sort){
      const old=client.save().sort
      const dir=old?.column===sort&&old.direction==='asc'?'desc':'asc'
      run(client.sort(sort,dir),'[data-sort="'+sort+'"]')
    }else if(detail)run(client.select(detail),'#vqClear')
  }
  $('Selection').onclick=e=>{if(e.target.id==='vqClear')run(client.select(null),'#vqTable')}
  return {
    open(){
      root.hidden=false
      if(!started||!view){started=true;run(client.refresh())}
    },
    leave(){
      if(!root.hidden){
        clearTimeout(timer)
        if(waiting)stop()
        if(view)fields(view.query)
        provider.close?.()
        root.hidden=true
      }
    }
  }
}
