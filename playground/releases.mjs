import {createReportRelease,ReleaseLimitError} from '../skills/vizintent/scripts/releases.mjs'
import {createSummaryProvider} from '../skills/vizintent/scripts/reports.mjs'
import {releaseFixture} from './access.mjs'
import './releases.css'

const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const hour=3600000
const names={alex:'Alex',sam:'Sam',lee:'Lee',out:'Signed out'}
const layout=`
  <div class="dx-head"><div><h1>Report releases</h1>
    <p>Test a scheduled report with synthetic orders. Identities, links and time are simulated in this browser.</p></div>
    <div class="dx-tabs"><a href="#explorer/data">Accounts</a><a href="#explorer/queries">Queries</a><a href="#explorer/access">Access</a><a href="#explorer/reports">Reports</a><a href="#explorer/releases" aria-current="page">Releases</a><a href="#explorer">Events</a></div>
  </div>
  <div class="rl-clock">
    <div><b id="rlState"></b><span>Available 10:00 – 13:00</span></div>
    <div role="group" aria-label="Simulated time" id="rlTime">
      ${[9,10,11,12,13].map(n=>'<button data-time="'+n+'">'+String(n).padStart(2,'0')+':00</button>').join('')}
    </div>
    <button id="rlReset">Reset demo</button>
  </div>
  <div class="rl-grid">
    <section class="rl-paper" aria-labelledby="rlTitle">
      <div class="rl-band">
        <span>Harbor &nbsp; / &nbsp; Weekly report</span>
        <h2 id="rlTitle">Revenue by channel</h2>
        <p>Snapshot taken at 09:00 · USD</p>
      </div>
      <div id="rlPreview"></div>
      <div class="rl-source"><div><strong>Source orders</strong><p id="rlSource"></p></div><button id="rlAdd">Add a $500 order</button></div>
    </section>
    <section class="rl-controls" aria-label="Reader controls">
      <label for="rlWho">View as</label>
      <select id="rlWho">
        <option value="alex">Alex · Direct access</option>
        <option value="sam">Sam · Link recipient</option>
        <option value="lee">Lee · Forwarded link</option>
        <option value="out">Signed out</option>
      </select>
      <div class="rl-quotas" id="rlLimits"></div>
      <div class="rl-actions"><button id="rlRead">Read report</button><button id="rlExport">Download CSV</button></div>
      <p role="status" id="rlStatus"></p>
      <div class="rl-host">
        <h2>Publisher controls</h2>
        <p id="rlInvite"></p>
        <div class="rl-actions"><button id="rlLink">Create link for Sam</button><button id="rlRevoke">Revoke report</button></div>
      </div>
    </section>
  </div>
  <section class="rl-audit" aria-labelledby="rlLogTitle">
    <div><h2 id="rlLogTitle">Delivery log</h2><p>Last five requests · No rows or link IDs</p></div>
    <ol id="rlLog"></ol>
  </section>
  <p class="rl-tip">Try sharing with Sam, then switch to Lee to test a forwarded link. Advance to 12:00 to expire the link or 13:00 to close the report. Reset to start before the release opens.</p>`

export function mountReleases(root,esc){
  const $=id=>root.querySelector('#rl'+id)
  let release,link,now,who,orders,session,events,report,epoch=0,additions
  function message(text,denied=false){
    $('Status').textContent=text
    $('Status').classList.toggle('rl-deny',denied)
  }
  function render(){
    const state=release.state(),valid=link&&now<link.expiresAt&&state==='open'
    $('State').textContent=state[0].toUpperCase()+state.slice(1)
    $('State').dataset.state=state
    for(const b of $('Time').querySelectorAll('button')){
      b.disabled=+b.dataset.time*hour<now
      b.setAttribute('aria-pressed',String(+b.dataset.time*hour===now))
    }
    $('Link').textContent=valid?'Revoke Sam’s link':'Create link for Sam'
    $('Link').disabled=state!=='open'||now>=12*hour
    $('Revoke').disabled=['expired','revoked'].includes(state)
    $('Invite').textContent=state==='revoked'?'All access has been revoked. Reset to start again.':
      now>=12*hour?'The sharing window closed at 12:00.':
      valid?'Sam’s link is active until 12:00. Only Sam can use it.':'Create a link to preview Sam’s access until 12:00.'
    $('Source').textContent=additions?'+$'+(500*additions).toLocaleString('en-US')+' since capture. The snapshot stays fixed.':'New orders will only affect future releases.'
    const remaining=(action,limit,label)=>{
      const count=events.filter(e=>e.actor===who&&e.action===action&&e.decision==='allow').length
      return '<div><span>'+label+'</span><strong>'+(limit-count)+' of '+limit+'</strong><div aria-hidden="true">'+
        Array.from({length:limit},(_,i)=>'<i class="'+(i<limit-count?'rl-left':'')+'"></i>').join('')+'</div></div>'
    }
    $('Limits').innerHTML=(who==='alex'||who==='sam'&&valid)&&state==='open'?
      remaining('read',3,'Reads left')+remaining('export',1,'Downloads left'):'<p>No active allowance for this session.</p>'
    if(report){
      const groups=report.groups.slice().sort((a,b)=>b.sums.revenue-a.sums.revenue)
      $('Preview').innerHTML='<div class="rl-caption"><strong>Approved channels</strong><span>Revenue</span></div>'+
        groups.map(g=>`<div class="rl-channel"><div><b>${esc(g.label)}</b><small>${g.subjects} customers</small>
        <strong>${money(g.sums.revenue)}</strong></div><div aria-hidden="true"><i style="width:${100*g.sums.revenue/groups[0].sums.revenue}%"></i></div></div>`).join('')+
        '<p>Minimum of '+report.minSubjects+' distinct customers. Small groups and one additional channel are withheld.</p>'
    }else{
      $('Preview').innerHTML='<div class="rl-empty"><strong>Report hidden</strong><p>Only an approved reader can open the snapshot during its release window.</p></div>'
    }
    $('Log').innerHTML=events.slice(-5).reverse().map(e=>`<li><time>${String(e.startedAt/hour).padStart(2,'0')}:00</time>
       <b>${esc(names[e.actor]??names.out)}</b><span>${e.action==='read'?'Read':'CSV'}</span>
       <strong class="${e.decision==='allow'?'':'rl-no'}">${{allow:'Allowed',limit:'Limit reached',deny:'Denied',aborted:'Aborted'}[e.decision]}</strong>
       <code>${esc(e.requestId.slice(0,8))}</code></li>`).join('')||'<li>No requests yet</li>'
  }
  async function request(download=false){
    const current=++epoch
    const ref=who==='alex'?undefined:link?.id??''
    const api=release.open(()=>session,ref)
    try{
      if(download){
        const file=await api.exportData({format:'csv'})
        if(current!==epoch)return
        api.assertAccess()
        const a=document.createElement('a')
        a.href=URL.createObjectURL(new Blob([file.body],{type:file.contentType}))
        a.download=file.filename
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),5000)
        message('Downloaded the approved snapshot as CSV.')
      }else{
        const result=await api.summary()
        if(current!==epoch)return
        api.assertAccess()
        report=result
        message(names[who]+' opened the 09:00 snapshot. Each read counts toward the limit.')
      }
    }catch(e){
      if(current!==epoch)return
      if(e instanceof ReleaseLimitError)message((download?'Download':'Read')+' limit reached. Previous copies stay available.',true)
      else{
        report=null
        const state=release.state()
        message(state==='scheduled'?'Scheduled for 10:00. Choose a later time.':
          state!=='open'?'Report '+state+'. Access is closed.':!session?'Sign in to request this report.':
          who==='lee'?'Access denied. The link is restricted to Sam.':
          who==='sam'?'Sam needs an active link from the publisher.':'Access denied.',true)
      }
    }
    render()
  }
  function change(){
    report=null
    who=$('Who').value
    session=who==='out'?null:{dataset:'orders',role:'viewer',tenant:'Harbor',subject:who}
    render()
    return request()
  }
  async function start(time){
    const current=++epoch
    release?.revoke()
    release=link=session=report=null
    now=time*hour
    additions=0
    const log=events=[]
    const fixture=releaseFixture()
    orders=fixture.orders
    root.innerHTML=layout
    const next=await createReportRelease(createSummaryProvider(orders,fixture.access),{
      id:'weekly',opensAt:10*hour,expiresAt:13*hour,clock:()=>now,readers:['alex'],
      readLimit:3,exportLimit:1,audit:event=>{log.push(event)}
    })
    if(current!==epoch){next.revoke();return}
    release=next
    $('Who').onchange=change
    $('Read').onclick=()=>request()
    $('Export').onclick=()=>request(true)
    $('Add').onclick=()=>{
      orders.push({...orders[0],revenue:500})
      additions++
      render()
      message('Added $500 to the live orders. Read again to compare the snapshot.')
    }
    $('Time').onclick=e=>{
      if(!e.target.dataset.time)return
      const t=+e.target.dataset.time*hour
      if(t<=now)return
      now=t
      change()
    }
    $('Link').onclick=()=>{
      if(link){
        release.revokeShare(link.id)
        link=null
        if(who==='sam')change()
        else{render();message('Sam’s link was revoked.')}
      }else{
        link=release.issueShare({baseURL:'https://example.test/report',recipient:'sam',expiresAt:12*hour})
        $('Who').value='sam'
        change()
      }
    }
    $('Revoke').onclick=()=>{release.revoke();change()}
    $('Reset').onclick=async()=>{await start(9);$('Reset')?.focus({preventScroll:true})}
    await change()
  }
  return {open:()=>start(10),leave(){++epoch;release?.revoke();report=session=null;root.replaceChildren();root.hidden=true}}
}
