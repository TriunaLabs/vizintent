import './events.css'
import { createVizIntent } from '../skills/vizintent/scripts/api.mjs'
import { eventExplorer, eventRequest } from '../skills/vizintent/scripts/events.mjs'
import { parse } from './editor.mjs'

const $=id=>document.getElementById(id)
const types=['Release','Incident','Maintenance']
const glyph=type=>'<i class="evSymbol ev'+type+'" aria-hidden="true"></i>'
const date=t=>new Date(t).toISOString().slice(0,10)
const stamp=t=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'UTC'}).format(new Date(t))
const endOf=day=>day+'T23:59:59.999Z'
const download=(suffix,content,mime)=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type:mime}))
  a.download='service-events.'+suffix
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}

export function eventBrowser(esc,icon,dialog){
  const app=createVizIntent()
  app.registerExplorer(eventExplorer)
  const panel=$('eventPanel'), plot=$('evChart'), list=$('evList')
  const preference=matchMedia('(prefers-reduced-motion: reduce)')
  let plan,session,rows,minDate,maxDate,view,positions=new Map(),animate=true
  const motion=()=>{
    const disabled=preference.matches
    $('evMotion').disabled=disabled
    $('evMotion').checked=animate&&!disabled
    $('evPreference').textContent=disabled?'Reduced motion is on in system settings.':'Transitions follow your system settings.'
    session?.setReducedMotion(!animate||disabled)
    if(!animate||disabled)plot.getAnimations({subtree:true}).forEach(a=>a.cancel())
  }
  preference.addEventListener('change',motion)
  $('evToggle').onclick=()=>{
    const b=$('evToggle')
    b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'))
  }
  $('evMotion').onchange=e=>{animate=e.target.checked;motion()}
  const marks=()=>[...plot.querySelectorAll('[data-key^="event-"]')]
  const center=mark=>{
    const b=mark.getBBox()
    return {x:b.x+b.width/2,y:b.y+b.height/2}
  }
  function move({duration,easing,entered,selected,previous}){
    if(panel.hidden)return
    const fresh=new Set(entered)
    for(const el of marks()){
      const id=el.dataset.key.slice(6)
      const old=positions.get(id),now=center(el)
      if(fresh.has(id)||id===selected&&previous!==selected)el.animate([{opacity:.1},{opacity:1}],{duration,easing})
      else if(old&&(old.x!==now.x||old.y!==now.y))el.animate([
        {transform:'translate('+(old.x-now.x)+'px,'+(old.y-now.y)+'px)'},{transform:'translate(0,0)'}
      ],{duration,easing})
    }
  }

  function load(data){
    const nextPlan=app.specify({...eventRequest,data,source:data===eventRequest.data?eventRequest.source:'Local event log'})
    const next=app.explore(nextPlan,data)
    const days=data.map(r=>date(r.time)).sort()
    minDate=days[0]
    maxDate=days.at(-1)
    plan=nextPlan
    session=next
    rows=data
    const period=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
    $('evSource').textContent=plan.data.source+' · '+period.formatRange(new Date(minDate),new Date(maxDate))
    $('evTypes').innerHTML='<legend>Event type</legend>'+types.map(t=>
      '<label class="evCheck"><input type="checkbox" value="'+t+'">'+glyph(t)+t+'<span>'+rows.filter(r=>r.type===t).length+'</span></label>').join('')
    for(const id of ['evStart','evEnd']){
      $(id).min=minDate
      $(id).max=maxDate
    }
    $('evDuration').max=Math.max(1,Math.ceil(Math.max(...data.map(r=>r.minutes))))
    motion()
    session.select(data.reduce((a,b)=>Date.parse(a.time)>Date.parse(b.time)?a:b).id)
    session.subscribe(paint)
    session.onMotion(move)
    paint({view:session.snapshot(),action:'load'})
  }
  function paint({view:next,action}){
    view=next
    const {state,groups,selected,level}=view
    const active=document.activeElement
    const navigation=$('evGroups').contains(active)||$('evPath').contains(active)
    const focusLog=list.contains(active)
    const scroll=list.scrollTop
    const {path,ranges}=state
    $('evCount').textContent=view.rows.length+' of '+view.total+(view.total===1?' event':' events')
    $('evSearch').value=state.query
    $('evTypes').querySelectorAll('input').forEach(el=>el.checked=(state.filters.type??types).includes(el.value))
    $('evStart').value=ranges.time?.min??minDate
    $('evEnd').value=ranges.time?.max?.slice(0,10)??maxDate
    $('evError').textContent=''
    $('evDuration').value=ranges.minutes?.min??0
    if(action==='restore'&&(ranges.time||ranges.minutes))$('evToggle').setAttribute('aria-expanded','true')
    $('evMinutes').textContent=$('evDuration').value+' min'
    $('evPath').innerHTML=['All teams',...path.map(p=>p.value)].map((label,i)=>
      i<path.length?'<button class="link" data-depth="'+i+'">'+esc(label)+'</button>'+icon('arrow'):esc(label)).join('')
    $('evGroups').innerHTML=level&&groups.length?'<span>Drill into '+level+'</span>'+groups.map(({value,count},i)=>
      '<button data-group="'+i+'">'+esc(value)+' <b>'+count+'</b>'+icon('arrow')+'</button>').join(''):''
    if(navigation)$('evPath').focus({preventScroll:true})
    positions=new Map(marks().map(el=>[el.dataset.key.slice(6),center(el)]))
    if(view.rows.length){
      const svg=new DOMParser().parseFromString(session.render(),'image/svg+xml').documentElement
      plot.replaceChildren(document.importNode(svg,true))
      const lookup=new Map(view.rows.map(r=>[r.id,r]))
      for(const el of marks()){
        const r=lookup.get(el.dataset.key.slice(6))
        if(!r)continue
        const title=document.createElementNS('http://www.w3.org/2000/svg','title')
        title.textContent=[r.service,r.type,r.title,stamp(r.time)+' UTC',r.minutes+' min'].join(' · ')
        el.append(title)
      }
    }else plot.innerHTML='<div>No matching events.<button class="link" id="evClear">Clear filters and path</button></div>'
    $('evHelp').hidden=!view.rows.length
    const ordered=[...view.rows].sort((a,b)=>Date.parse(b.time)-Date.parse(a.time))
    list.innerHTML=ordered.map(r=>'<button data-id="'+esc(r.id)+'" aria-pressed="'+(r.id===selected?.id)+'">'+
      glyph(r.type)+'<span><span class="sr">'+r.type+' </span>'+esc(r.title)+'<small>'+esc(r.service)+' · '+r.minutes+' min</small></span>'+
      '<time>'+stamp(r.time)+'</time></button>').join('')||'<p>Try widening the date range or enabling another type.</p>'
    const selectedButton=list.querySelector('[aria-pressed=true]')
    if(action==='select'&&focusLog){
      list.scrollTop=scroll
      selectedButton?.focus({preventScroll:true})
    }else if(selectedButton){
      list.scrollTop=selectedButton.offsetTop
    }else list.scrollTop=0
    $('evDetail').innerHTML=selected?
      '<div class="row"><span>'+glyph(selected.type)+selected.type+'</span><code>'+esc(selected.id)+'</code></div>'+
      '<h2>'+esc(selected.title)+'</h2><dl>'+[['Team',selected.team],['Service',selected.service],['Started',stamp(selected.time)+' UTC'],['Duration',selected.minutes+' min']].map(
        ([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>':
      '<h2>Event details</h2><p>Choose a mark on the timeline or a row in the log to inspect an event.</p>'
  }

  $('evTypes').onchange=()=>{
    const enabled=Array.from($('evTypes').querySelectorAll(':checked'),el=>el.value)
    session.filter('type',enabled.length===types.length?null:enabled)
  }
  $('evSearch').oninput=e=>session.search(e.target.value)
  $('evStart').onchange=$('evEnd').onchange=()=>{
    const start=$('evStart').value||minDate,end=$('evEnd').value||maxDate
    if(start>end||start<minDate||end>maxDate){
      $('evError').textContent='Choose an ordered range within the event dates.'
      return
    }
    $('evError').textContent=''
    $('evStart').value=start
    $('evEnd').value=end
    session.range('time',start===minDate&&end===maxDate?null:{min:start,max:endOf(end)})
  }
  $('evDuration').oninput=e=>session.range('minutes',+e.target.value?{min:+e.target.value}:null)
  $('evReset').onclick=()=>{session.reset();if($('evError').textContent)paint({view:session.snapshot(),action:'reset'})}
  $('evPath').onclick=e=>{
    const step=e.target.closest('[data-depth]')
    if(step)session.back(+step.dataset.depth)
  }
  $('evGroups').onclick=e=>{
    const group=e.target.closest('[data-group]')
    if(group)session.drill(view.groups[+group.dataset.group].value)
  }
  plot.onclick=e=>{
    if(e.target.id==='evClear'){session.reset();$('evReset').focus();return}
    const key=e.target.closest('[data-key]')?.dataset.key
    if(key?.startsWith('group-'))session.drill(view.groups[+key.slice(6)].value)
    if(key?.startsWith('event-'))session.select(key.slice(6))
  }
  list.onclick=e=>{
    const entry=e.target.closest('[data-id]')
    if(entry)session.select(entry.dataset.id)
  }
  function editor(label,help,value,buttons,apply){
    dialog(label,'<p>'+help+'</p><label for="evInput">'+label+'</label><textarea id="evInput" spellcheck="false"></textarea>'+
      '<p id="evProblem" role="alert"></p><div class="evButtons"><button id="evApply" class="primary">Apply</button>'+buttons+'</div>')
    $('evInput').value=JSON.stringify(value,null,2)
    $('evApply').onclick=()=>{
      try{apply($('evInput').value);$('modal').close()}
      catch(e){$('evProblem').textContent=e.message.slice(0,320)}
    }
  }
  $('evEdit').onclick=()=>{
    editor('Event data','Paste 1–500 rows of CSV, TSV or JSON with the fields below. Use unique text IDs, ISO dates, nonnegative minutes and Release, Incident or Maintenance. Applying data resets the view. Your rows stay in this tab.',rows,
      '<button id="evSample">Restore sample</button>',input=>{
        const data=parse(input)
        for(const r of data){
          if(typeof r.id==='number')r.id=String(r.id)
          if(typeof r.id!=='string'||/[\u0000-\u001f]/.test(r.id))throw Error('Use a single line of text for each ID.')
        }
        load(data)
      })
    $('evSample').onclick=()=>{load(eventRequest.data);$('modal').close()}
  }
  $('evState').onclick=()=>{
    editor('View state','Paste a saved JSON view for this demo or edit the current one. It contains your query, filters, path and selected ID. Load the matching event data separately.',session.save(),
      '<button id="evSave">Save view JSON</button>',input=>{
        const state=JSON.parse(input)
        // Only expose states that the demo controls can fully represent.
        const minutes=state?.ranges?.minutes, time=state?.ranges?.time
        if(state?.filters?.team||state?.filters?.type?.some(t=>!types.includes(t))||
           minutes&&(!Number.isInteger(minutes.min)||minutes.min<0||minutes.min>Number($('evDuration').max)||minutes.max!==undefined)||
           time&&(typeof time.min!=='string'||time.min.length!==10||time.min<minDate||typeof time.max!=='string'||time.max!==endOf(time.max.slice(0,10))||time.max.slice(0,10)>maxDate))
          throw Error('Use the sample’s event types, whole-day dates and minimum duration within this log.')
        session.restore(state)
      })
    $('evSave').onclick=()=>download('view.json',JSON.stringify(session.save(),null,2),'application/json')
  }
  $('evExport').onclick=()=>{
    dialog('Export event explorer','<p>SVG and HTML show the current view. HTML includes its data table. The full visualization plan describes the plugin and field bindings. Use View state to save the current filters and selection.</p>'+
      '<div class="evButtons">'+['svg','html','json','yaml'].map(s=>'<button data-ev-file="'+s+'" '+(!view.rows.length&&['svg','html'].includes(s)?'disabled':'')+'>'+s.toUpperCase()+(['json','yaml'].includes(s)?' plan':'')+'</button>').join('')+'</div>')
    for(const el of document.querySelectorAll('[data-ev-file]'))el.onclick=()=>{
      const f=el.dataset.evFile
      download(f,['json','yaml'].includes(f)?app.serialize(plan,f):session.render({format:f}),
        {svg:'image/svg+xml',html:'text/html',json:'application/json',yaml:'application/yaml'}[f])
    }
  }
  $('eventNav').onclick=()=>{if(panel.hidden)location.hash='explorer'}
  return {
    open(){
      $('workbench').hidden=$('mappingPanel').hidden=true
      for(const b of document.querySelectorAll('header nav button'))b.setAttribute('aria-pressed',String(b.id==='eventNav'))
      panel.hidden=false
      if(!session)load(eventRequest.data)
    },
    leave(){
      panel.hidden=true
      $('eventNav').setAttribute('aria-pressed','false')
    }
  }
}
