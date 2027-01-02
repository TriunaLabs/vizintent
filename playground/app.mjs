import {mountReleases} from './releases.mjs'
import '../examples/queries.css'
import {mountAccess} from './access.mjs'
import {mountQueries} from './query-screen.mjs'
import {dataBrowser} from './data.mjs'
import { reviewRequest } from './review.mjs'
import {studio} from './studio.mjs'
import '@fontsource-variable/dm-sans/index.css'
import './style.css'
import {chatBrowser} from './chat.mjs'
import { agentBrowser } from './agents.mjs'
import { eventBrowser } from './events.mjs'
import { explorer } from './mappings/explorer.mjs'
import { recommend } from '../skills/vizintent/scripts/index.mjs'
import { sets } from './samples.mjs'
import { draw, date } from '../renderer/charts.mjs'
import { editor,explanations } from './editor.mjs'
import { checkedKeys,describe,explain,fieldHint,fieldSet,labels,prepareInput,selectionKey } from './inputs.mjs'

const $=s=>document.querySelector(s)
const shapes={
 find:'M18 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 16l5 5',
 chat:'M4 4h16v12H9l-5 4z M8 9h8M8 12h5',send:'M3 11 21 3l-8 18-2-8z M11 13 21 3',
 events:'M3 6h18M3 12h18M3 18h18M7 4v4m8 2v4m-5 2v4',
 grid:'M3 4h18v16H3z M3 10h18 M3 15h18 M10 10v10',
 mini:'M2 15l5-6 4 5 5-9 3 6 3-2 M2 20h20',
 'spark-trend':'m2 16 5-6 5 4 4-6 2 2 4-6',
 'spark-volume':'M3 19h18M5 15v-4m5 4V4m5 11V9m5 6V7',
 'spark-target':'M2 12h3m4 0h3m4 0h5M2 18l7-10 6 8 7-13',
 'spark-deviation':'M2 12h20M5 12V4m5 8v5m5-5V7m5 5v8',
 'spark-streak':'M2 12h20M4 8V4m4 12v4m4-4v4m4-12V4m4 4V4',
 chart:'M4 3v17h17 M8 15v-4m5 4V5m5 10V8', nodes:'M9 3h6v5H9z M12 8v5 M5 16v-3h14v3 M2 16h6v5H2z M16 16h6v5h-6z',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
 github:'M12 2a10 10 0 0 0-3 19.5v-3c-2.8.8-3.4-1-3.4-1s-.5-1.2-1.2-1.5M15 21.5v-3a3 3 0 0 0-.7-2.3c2.8-.3 5.1-1.4 5.1-5.4 0-1.1-.4-2.2-1.2-3 .4-1.1.3-2.3-.1-3.3-1 0-2.5.6-3.5 1.4a13 13 0 0 0-5.2 0c-1-.8-2.5-1.4-3.5-1.4-.4 1-.5 2.2-.1 3.3-.8.8-1.2 1.9-1.2 3 0 4 2.3 5.1 5.1 5.4A3 3 0 0 0 9 18.5M12 2a10 10 0 0 1 3 19.5',
 out:'M6 18 18 6M7 6h11v11',down:'m6 9 6 6 6-6',close:'M5 5l14 14M19 5 5 19',
 upload:'M4 16v4h16v-4M12 16V4m-6 6 6-6 6 6',download:'M4 16v4h16v-4M12 3v12m-6-6 6 6 6-6',
 edit:'M13 5H4v15h15v-9 M10 14v-3l8-8 3 3-8 8z',expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 lock:'M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3m-4 5v2',
 sliders:'M3 8h5m4 0h9M3 16h10m4 0h4 M8 6h4v4H8zm5 8h4v4h-4z',
 trend:'m3 17 6-7 4 4 8-10m-6 0h6v6',compare:'M4 19V9h4v10zm6 0V4h4v15zm6 0v-7h4v7z',
 composition:'M10 3a9 9 0 1 0 11 11H10zM14 2v8h8a10 10 0 0 0-8-8Z',rank:'M4 5h16v3H4zm0 6h11v3H4zm0 6h6v3H4z',
 change:'m3 8 4-4m-4 4 4 4M4 8h16m1 8-4-4m4 4-4 4M4 16h16',matrix:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
 handoffs:'M4 4h16v16H4zM4 12h16M7 8h4m2 8h4',process:'M2 9h6v6H2zm14 0h6v6h-6zM8 12h8m-3-3 3 3-3 3',check:'m5 12 4 4L19 6',
 spark:'M10 3q0 9 9 9-9 0-9 9 0-9-8-9 8 0 8-9ZM19 1v6m-3-3h6',
 arrow:'m9 6 6 6-6 6',code:'m7 6-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',
}
const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+(shapes[k]||shapes.nodes)+'"/></svg>'
const esc=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
$('#guide').setAttribute('aria-label','How it works')
const mappings=explorer(esc)
const events=eventBrowser(esc,icon,dialog)
const accounts=dataBrowser(esc,icon,dialog)
let queries,accessView,releasesView
const agents=agentBrowser(esc,icon,dialog)
const chat=chatBrowser(esc,icon,dialog)
const modal=$('#modal')
function dialog(title,body){
  $('#modalTitle').textContent=title
  $('#content').innerHTML=body
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal){
  const r=modal.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
}}
const state=Object.fromEntries(Object.keys(sets).map(key=>[key,[0,0]]))
let perRow=false
let family,source,view,req,result,choices,current,visual
const options=(list,i)=>list.map((name,j)=>name==null?'':'<option value="'+j+'"'+(i===j?' selected':'')+'>'+esc(name)+'</option>').join('')
function preview(rows){
  const names=Object.keys(rows[0]).slice(0,3)
  const cell=(v,key)=>{
    if(typeof v==='number')return v.toLocaleString('en-US')
    if(key==='Month'&&typeof v==='string'&&/^\d{4}-\d\d-01$/.test(v))return date(v).replace(' 1,','')
    if(family==='sparklines'&&key===view.fields.time)return date(v??'—').replace(/, \d{4}$/,'')
    return date(v??'—')
  }
  return '<table><thead><tr>'+names.map(n=>'<th>'+esc(n)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.slice(0,4).map(r=>'<tr>'+names.map(n=>'<td title="'+esc(date(r[n]??'—'))+'">'+esc(cell(r[n],n))+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
let controls,enabled,shape,hint,displayTitle,reason
const saved=new Map()
const firstExample=f=>f==='charts'?3:0
const exampleIndex=f=>sets[f].findIndex(s=>s.id==='inputs')
function goToInputs(f){
  const index=exampleIndex(f)
  setMode(f,index,firstExample(f))
}
function selectInputs(query){
  controls=fieldSet(family,source,view)
  enabled=checkedKeys(controls,query)
  const types=describe({fields:controls.available,rows:controls.rows}).columns
  function check(k,name,type=''){
    return '<label><input type="checkbox" value="'+esc(k)+'"'+(enabled.has(k)?' checked':'')+'><span>'+esc(name)+'</span>'+
      (type?'<small>'+esc(type)+'</small>':'')+'</label>'
  }
  $('#fieldList').innerHTML=controls.roles.map(k=>{
    const name=controls.available[k]
    const field=name===k?labels[k]:name+' ('+labels[k]+')'
    return check(k,field,types.find(c=>c.role===k)?.type)
  }).join('')
  $('#meaning').hidden=!controls.evidence.length
  $('#factList').innerHTML=controls.evidence.map(k=>check(k,explanations[k]??k)).join('')
}
function showShape(){
  shape=describe(req)
  $('#size').textContent=shape.size
  $('#shape').textContent=shape.summary
  const cell=v=>'<td>'+esc(v)+'</td>'
  $('#profile').innerHTML=shape.columns.length?
    '<div tabindex="0" role="region" aria-label="Selected column statistics"><table><thead><tr>'+
    ['Field','Role','Type','Distinct','Missing','Range or examples'].map(k=>'<th scope="col">'+k+'</th>').join('')+
    '</tr></thead><tbody>'+shape.columns.map(c=>'<tr>'+[c.name,labels[c.role]??c.role,c.type,c.distinct,c.missing,c.sample].map(cell).join('')+'</tr>').join('')+
    '</tbody></table></div>':'Select at least one field to inspect its values.'
}
function refreshSelection(){
  const [ds,vi]=state[family]
  let note='',key=null
  displayTitle=view.title
  if(controls){
    const prepared=prepareInput(controls,enabled)
    req=prepared.req
    note=prepared.note
    key=selectionKey(controls,enabled)
    $('#resetFields').disabled=key===null
    if(!source.custom&&key!==null){
      const f=req.fields
      if(controls.collapse==='station'&&!f.series)displayTitle='Mean wait time in minutes at North'
      if(controls.collapse==='time')displayTitle=f.series?'Monthly requests by source':'Monthly requests'
      if(controls.collapse==='category'&&!f.series)displayTitle='Requests by type'
      if(controls.available.step)displayTitle='Order processing'
      if(controls.available.from)displayTitle=controls.available.order?'Reservation services':'Review workflow'
      if(controls.available.size)displayTitle=f.size?'Hours, cost and order size':'Hours and material cost'
      if(f.category&&!controls.collapse)displayTitle=view.title.includes('stage')?'Requests by stage':'Requests by type'
    }
  }
  result=recommend(req)
  choices=[result.recommendation,...result.alternatives].filter(Boolean)
  hint=controls?fieldHint(req,result,controls.available):''
  if(result.recommendation&&hint)note=[note,hint].filter(Boolean).join(' ')
  $('#inputNote').hidden=!note
  $('#inputNote').textContent=note
  showShape()
  $('#choices').classList.toggle('four',choices.length===4)
  saved.set(family,{ds,vi,key})
  const url='#'+family+(source.custom?'':'/'+source.id+'/'+vi+(key===null?'':'?inputs='+key))
  history.replaceState(null,'',url)
  choose(0)
}
$('#fieldPanel').onchange=e=>{
  if(!e.target.matches('input[type=checkbox]'))return
  if(e.target.checked)enabled.add(e.target.value)
  else enabled.delete(e.target.value)
  refreshSelection()
}
$('#resetFields').onclick=()=>{
  enabled=new Set(controls.initial)
  for(const box of $('#fieldPanel').querySelectorAll('input'))box.checked=enabled.has(box.value)
  refreshSelection()
  $('#fieldList input')?.focus({preventScroll:true})
}
function setMode(mode,ds=state[mode][0],vi=state[mode][1],query=null){
  accessView?.leave()
  releasesView?.leave()
  queries?.leave()
  accounts.leave()
  chat.leave()
  agents.leave()
  events.leave()
  mappings.leave(mode)
  family=mode
  state[mode]=[ds,vi]
  source=sets[mode][ds]
  view=source.views[vi]
  const {intent,fields,facts,prepare}=view
  if(view.rows)source={...source,rows:view.rows}
  const automatic=intent==='auto'
  controls=null
  document.querySelector('aside').classList.toggle('picking',automatic)
  $('#fieldPanel').hidden=!automatic
  $('#pick').hidden=automatic
  $('#prompt').textContent=automatic?(source.custom?'Mode':'Starting example'):'What do you want to show?'
  $('#mobileView').setAttribute('aria-label',$('#prompt').textContent)
  $('#dataPeek').hidden=automatic
  if(automatic)selectInputs(query)
  else req={intent,fields,facts,rows:prepare?prepare(source.rows):source.rows}
  for(const f of Object.keys(sets))$('#'+f).setAttribute('aria-pressed',String(f===mode))
  $('#sample').innerHTML=options(sets[mode].map(s=>s.name),ds)
  $('#rowCount').textContent=(automatic?controls.rows:source.rows).length+' rows'
  $('#dataPeek').innerHTML=automatic?'':preview(source.rows)
  // The separate Pick from inputs button already opens the automatic view.
  const titles=source.views.map(v=>!automatic&&v.intent==='auto'?null:v.label)
  $('#views').innerHTML=automatic?'':titles.map((s,i)=>s==null?'':'<button aria-pressed="'+(i===vi)+'" data-view="'+i+'">'+icon(shapes[source.views[i].intent]?source.views[i].intent:family==='charts'?'chart':(['hierarchy','architecture','reporting','connections'].includes(source.views[i].intent)?'nodes':'process'))+esc(s)+'<span class="radio">'+(vi===i?icon('check'):'')+'</span></button>').join('')
  $('#mobileView').innerHTML=options(titles,vi)
  if(automatic&&family==='charts'&&!source.custom){
    const other=sets.charts.find(s=>s.id===(source.id==='inputs'?'monitor':'inputs'))
    $('#mobileView').insertAdjacentHTML('beforeend','<optgroup label="'+(other.id==='monitor'?'Monitoring fields':'Other chart examples')+'">'+
      other.views.map((v,i)=>'<option value="'+other.id+'/'+i+'">'+esc(v.label)+'</option>').join('')+'</optgroup>')
  }
  $('#mobileView').disabled=titles.length===1
  refreshSelection()
}
function replot(){
  const target=$('#graphic')
  visual=null
  target.replaceChildren()
  endReading()
  target.removeAttribute('tabindex')
  target.removeAttribute('aria-label')
  if(!current){
    if(controls){
      target.innerHTML='<div class="empty">'+icon('help')+'<h3>More input needed</h3><p>'+esc(hint||result.question)+'</p></div>'
      return
    }
    target.innerHTML='<div class="empty">'+icon('help')+'<h3>'+esc(result.question)+'</h3><p>'+esc(result.exclusions[0]?.reasons.join(' ')??'Check the field mappings.')+'</p></div>'
    return
  }
  try{
    visual=draw(current,req,target.clientWidth,source.unit,perRow)
    target.append(visual)
    if(family==='sparklines'){
      target.tabIndex=0
      target.setAttribute('aria-label','Sparkline readings. Use left and right for periods and up and down for rows.')
    }
  }catch(err){
    target.innerHTML='<div class="empty"><h3>Preview unavailable</h3><p>'+esc(err.message==='duplicate key'?'Aggregate duplicate observations to one row per point.':err.message)+'</p><p>Check the data or select another recommendation.</p></div>'
  }
}
function thumbnail(id){
  const a='#277d68',b='#9389da',c='#f3a164'
  let html=''
  if(id.endsWith('-band')||id.endsWith('threshold-line')||id==='target-line'){
    const band=id.endsWith('-band')
    html=(band?'<path d="M3 20L16 7 29 12 43 3 55 8 67 2V16L55 25 43 18 29 33 16 24 3 37Z" fill="'+(id.includes('spread')?'#d9d4f7':'#bce3d4')+'"/>':'<path d="M2 20h66" stroke="#7061b5" stroke-dasharray="6 3" stroke-width="2"/>')+
      '<path d="M3 28L16 15 29 23 43 11 55 17 67 9" fill="none" stroke="'+a+'" stroke-width="2.8"/>'
  }else if(id.startsWith('spark-')){
    if(['spark-line','spark-area','spark-target-line'].includes(id)){
      const path='M3 28 12 18 20 25 28 13 35 22 43 9 51 16 58 13 66 5'
      if(id==='spark-area')html+='<path d="'+path+'V36H3Z" fill="#aadacc"/>'
      if(id==='spark-target-line')html+='<path d="M1 17h68" stroke="#7169bb" stroke-width="2" stroke-dasharray="4 3"/>'
      html+='<path d="'+path+'" stroke="'+a+'" fill="none" stroke-width="2.6"/><circle cx="66" cy="5" r="3" fill="'+a+'"/>'
    }else{
      const base=id==='spark-column'?36:20
      const bars=base===36?[12,22,16,29,18,22,32,26]:[6,-15,-7,8,13,-8,12,16]
      html=bars.map((v,i)=>{
        const h=id==='spark-win-loss'?12:Math.abs(v)
        return '<rect x="'+(i*8+4)+'" y="'+(v<0?base+1:base-h-1)+'" width="6" height="'+h+'" fill="'+(v<0?'#b65542':a)+'" rx="1"/>'
      }).join('')
    }
  }else if(['bar','lollipop','gantt'].includes(id)){
    html=[57,44,33,20].map((w,i)=>'<rect x="'+(id==='gantt'?i*13:2)+'" y="'+(3+i*9)+'" width="'+(id==='gantt'?23:w)+'" height="5" rx="2" fill="'+[a,b,c,a][i]+'"/>').join('')
  }else if(id==='swimlane'||id==='process'||id==='journey'){
    const ys=id==='swimlane'?[3,16,28]:[14,14,14]
    html='<path d="M10 '+(ys[0]+5)+'H23V21H46V'+(ys[2]+5)+'H58" stroke="#54776c" stroke-width="2" fill="none"/>'+ys.map((y,i)=>'<rect x="'+(2+i*24)+'" y="'+y+'" width="18" height="11" rx="3" fill="'+[a,b,c][i]+'"/>').join('')
  }else if(['table','heatmap','treemap'].includes(id)){
    html=Array.from({length:12},(_,i)=>'<rect x="'+(2+i%4*17)+'" y="'+(3+Math.floor(i/4)*12)+'" width="15" height="10" rx="1" fill="'+a+'" opacity="'+(id==='table'?(i<4?1:.3):(.25+i*7%10*.08))+'"/>').join('')
  }else if(['scatter','bubble'].includes(id)){
    html=Array.from({length:9},(_,i)=>'<circle cx="'+(7+i*7)+'" cy="'+(31-i*2.6+Math.sin(i*2)*6)+'" r="'+(id==='bubble'?i%4+3:2.7)+'" fill="'+[a,b,c][i%3]+'"/>').join('')
  }else if(id==='sankey'){
    html='<path d="M5 10C40 10 30 28 64 28" stroke="'+a+'" stroke-width="10" fill="none"/><path d="M5 30C40 30 30 10 64 10" stroke="'+b+'" stroke-width="7" fill="none"/>'
  }else if(id==='data-flow'||id==='sequence'){
    html='<path d="M4 7H55l-5-4m-46 16H62m0 12H4l5 4" stroke="'+a+'" stroke-width="3" fill="none"/><path d="M20 1V38M44 1V38" stroke="'+b+'" stroke-width="3"/>'
  }else if(['line','slope','area','stacked-area'].includes(id)){
    const lines=['M2 30 16 24 29 27 43 16 53 19 68 9','M2 24 16 16 29 20 43 9 53 13 68 3','M2 34 16 31 29 32 43 24 53 26 68 18']
    for(const i of [1,0,2]){
      const fill=[b,c,a][i]
      html+=id==='line'||id==='slope'?'<path d="'+lines[i]+'" stroke="'+fill+'" stroke-width="2.8" fill="none"/>':'<path d="'+lines[i]+'V37H2Z" fill="'+fill+'"/>'
    }
  }else if(id==='small-multiples'){
    for(const [i,k] of [a,b,c].entries())html+='<path transform="translate('+i*24+' 2)" d="M0 30V22L6 14L11 19L19 4V30Z" fill="'+k+'"/>'
  }else if(['donut','treemap'].includes(id))html='<circle cx="35" cy="20" r="14" fill="none" stroke="'+a+'" stroke-width="10"/><path d="M35 6A14 14 0 0 1 49 20" fill="none" stroke="'+c+'" stroke-width="10"/>'
  else if(['network','flowchart','state-diagram','org-chart','architecture','tree','er','dependency'].includes(id)){
    html='<path d="M10 19H30V8H53M30 19V32H53" fill="none" stroke="#7c918d" stroke-width="2"/>'+[[2,13,a],[48,2,b],[48,25,c]].map(([x,y,f])=>'<rect x="'+x+'" y="'+y+'" width="20" height="13" rx="3" fill="'+f+'"/>').join('')
  }else for(let i=0;i<6;i++)html+='<rect x="'+(2+i*11)+'" y="'+[12,20,6,16,4,9][i]+'" width="8" height="'+(36-[12,20,6,16,4,9][i])+'" fill="'+[a,b,c][i%3]+'" rx="2"/>'
  return '<svg aria-hidden="true" class="thumb" viewBox="0 0 70 40">'+html+'</svg>'
}
function choose(i){
  current=choices[i]
  $('#sparkControls').hidden=family!=='sparklines'||!current||current.id==='spark-win-loss'||!(result.profile.seriesCount>1)
  $('#openReview').disabled=$('#openSpec').disabled=!current
  $('#full').hidden=!current
  $('#title').textContent=displayTitle
  $('#kicker').textContent=(current?current.title:'More evidence needed')+(source.unit?'   /   '+source.unit:'')+(controls&&current?' · '+current.score+'/100':'')
  $('#choices').innerHTML=choices.map((c,j)=>'<button data-choice="'+j+'" aria-pressed="'+(i===j)+'">'+thumbnail(c.id)+'<span>'+esc(c.title)+'<small><b>'+c.score+'</b> / 100</small></span>'+(j===0?'<span class="top" title="Top recommendation" aria-label="Top recommendation">'+icon('spark')+'</span>':'')+'</button>').join('')||'<p>No eligible visual yet. Change the inputs to see a new ranking.</p>'
  reason=current?explain(req,result,current,shape):hint||result.question
  const caption=current?i===0?'Why this fits':'Why consider it':'Evidence matters'
  const message=current?reason:view.intent==='allowed-transitions'?'A log tells you what happened. The policy tells you what was allowed.':'Check the required fields in scoring details.'
  $('#explanation').innerHTML=icon('spark')+'<div><strong>'+caption+'</strong> '+esc(message)+'</div>'
  $('#explanation').hidden=!!controls&&!current
  $('#status').textContent=(current?current.title+' selected. Score '+current.score+' out of 100. ':reason+' ')+shape.size+'. '+shape.summary
  replot()
}
function scaleMode(independent){
  perRow=independent
  $('#shared').setAttribute('aria-pressed',String(!perRow))
  $('#independent').setAttribute('aria-pressed',String(perRow))
  $('#scaleHint').textContent=perRow?'Compare shapes only. Each row has its own range.':'Compare values across rows.'
  if(current)replot()
}
$('#shared').onclick=()=>scaleMode(false)
$('#independent').onclick=()=>scaleMode(true)
scaleMode(false)
$('#pick').onclick=()=>{
  const auto=source.views.findIndex(v=>v.intent==='auto')
  if(source.custom&&auto>=0)setMode(family,state[family][0],auto)
  else goToInputs(family)
}
$('#sample').onchange=e=>{
  const ds=+e.target.value
  setMode(family,ds,sets[family][ds].id==='inputs'?firstExample(family):0)
}
$('#views').onclick=e=>{
  const b=e.target.closest('button')
  if(b){setMode(family,state[family][0],+b.dataset.view);$('#views [aria-pressed=true]').focus({preventScroll:true})}
}
$('#mobileView').onchange=e=>{
  const [key,n]=e.target.value.split('/')
  if(n===undefined)setMode(family,state[family][0],+key)
  else setMode(family,sets[family].findIndex(s=>s.id===key),+n)
}
$('#choices').onclick=e=>{
  const b=e.target.closest('button')
  if(b){choose(+b.dataset.choice);$('#choices [aria-pressed=true]').focus({preventScroll:true})}
}
for(const f of Object.keys(sets))$('#'+f).onclick=()=>{
  const previous=saved.get(f)
  if(controls&&(!previous||sets[f][previous.ds].views[previous.vi].intent!=='auto'))return goToInputs(f)
  setMode(f,...state[f],previous?.key)
}
$('#guide').onclick=()=>dialog('How it works','<p>Pick a chart, diagram or sparkline sample, then change the question. With store revenue, compare the monthly trend with the annual mix. With an approval log, try asking which changes are allowed.</p><h3>Pick from inputs</h3><p>Choose a starting example, then check or clear fields. Data meaning records facts you know about the values or links. Each change ranks the options again. Expand Data shape for types, counts and missing values. Reset restores the starting selection. You can share the address for a built-in sample.</p><h3>Agent tools</h3><p>Choose a sample, edit tool arguments and inspect what an MCP client would receive. Connect MCP shows a local server configuration.</p><h3>Access controls</h3><p>Open Reports to compare protected channel summaries, download a file or test row access. Open Access in Explorer to see individual orders. Compare the same orders across roles, test a private sort, or revoke a session. Both paths use synthetic data.</p><h3>Query Explorer</h3><p>Open Queries in the Explorer to run asynchronous queries against one million synthetic orders. Try a filter, drill into a group, or cancel an update. Run with SQLite explains how to compare the server and browser versions.</p><h3>Data Explorer</h3><p>Explore 50,000 sample accounts. Choose a monthly point or a region bar, sort the matching rows and open any account to inspect all 12 months. Export CSV includes every match.</p><h3>Event explorer</h3><p>Filter events, drill into a team and service, then select a mark or log entry. View state saves the filters, path and selection as JSON. Reapply it against the same records.</p><h3>Diagram examples</h3><p>Open Diagrams and select Explore 54 diagram examples. Switch between Compact and Presentation, expand the drawing, or download the SVG. Use the arrows to step through every example.</p><h3>Mappings</h3><p>Explore the full chart and diagram references, using the same mapping rules as the npm package. Each example ranks its options by the required fields and confirmed facts. Each visual uses its mapped columns from the selected rows. Download SVG for the visual or JSON for a replayable request. Search by name, choose an alternative or download the mappings as JSON.</p><h3>Compare sparklines</h3><p>Try daily orders. Change the question to see volumes, target crossings, differences and streaks. Shared scales preserve magnitude. Per-row scales make small movements easier to see. The last column shows the change from the first period, the gap to target or the length of the latest streak. Missing readings break streaks. Hover or tap a point to see its value. From the keyboard, tab to the preview and use the arrow keys to move between periods and rows.</p><h3>Read the results</h3><p>VizIntent checks the available evidence and ranks eligible options. Select a recommendation to preview it. Scores express the rules’ preferences on a 100-point scale. They are not confidence percentages.</p><h3>Try your own data</h3><p>Paste or import CSV or JSON, or describe steps in Diagrams. Confirm the fields and evidence. All processing runs here in your browser. Refreshing clears custom data.</p><p><a href="https://github.com/TriunaLabs/vizintent/blob/main/SPEC.md" target="_blank" rel="noopener">Read the specification ↗</a></p>')
$('#details').onclick=()=>{
  const li=list=>list.map(s=>'<li>'+esc(s)+'</li>').join('')
  dialog('Scoring details','<p>Scores are points for this question. A rule must meet every evidence requirement before it can score.</p>'+
    (result.warnings.length?'<ul>'+li(result.warnings)+'</ul>':'')+
    choices.map(c=>'<section><h3>'+esc(c.title)+' · '+c.score+'/100</h3>'+
      c.reasons.map(r=>'<div class="term"><b>'+(r.points>=0?'+':'')+r.points+'</b>'+esc(r.reason)+'</div>').join('')+
      '<p><strong>Watch for</strong> '+esc(c.caution)+'</p>'+
      '<div class="maps">'+Object.entries(c.mapping).map(([k,v])=>'<code>'+esc(k)+' → '+esc(v)+'</code>').join('')+'</div>'+
      '<a target="_blank" rel="noopener" href="https://github.com/TriunaLabs/vizintent/blob/main/skills/vizintent/references/'+c.rule+'">Read rule ↗</a></section>').join('')+
    (result.exclusions.length?'<h3>Excluded options</h3>'+result.exclusions.map(e=>'<strong>'+esc(e.id)+'</strong><ul>'+li(e.reasons)+'</ul>').join(''):'')+
    '<details><summary>Selector input</summary><pre>'+esc(JSON.stringify(req,null,2))+'</pre></details>')
}
function exportSVG(){
  const v=visual.cloneNode(true),w=+v.getAttribute('width'),h=+v.getAttribute('height')
  v.removeAttribute('style')
  const page=document.createElementNS('http://www.w3.org/2000/svg','svg')
  page.setAttribute('width',w+52)
  page.setAttribute('height',h+108)
  page.setAttribute('viewBox','0 0 '+(w+52)+' '+(h+108))
  page.innerHTML='<rect width="100%" height="100%" fill="white"/><text x="26" y="34" fill="#152f2a" font-family="Arial,sans-serif" font-weight="bold" font-size="18">'+esc(displayTitle)+'</text><text x="26" y="56" fill="#4c645d" font-size="13" font-family="Arial,sans-serif">'+esc($('#kicker').textContent)+'</text>'
  v.setAttribute('x',26);v.setAttribute('y',75)
  page.append(v)
  return new XMLSerializer().serializeToString(page)
}
function save(blob,suffix){
  const a=document.createElement('a')
  a.download='vizintent-'+(current?.id??'request')+'.'+suffix
  a.href=URL.createObjectURL(blob)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
async function download(type){
  const data=JSON.stringify(req,null,2)
  const text={
    json:data,
    mjs:"import { recommend } from 'vizintent'\n\nconst input = JSON.parse("+JSON.stringify(data)+")\nconsole.log(recommend(input))\n",
    md:['# '+displayTitle,'Data shape — '+shape.size+' '+shape.summary,result.intent?'Goal — '+result.intent:'',reason,...choices.map(c=>'## '+c.title+' ('+c.score+'/100)\n\n'+c.reasons.map(r=>r.reason).join(' ')+'\n\n'+c.caution+'\n\n'+JSON.stringify(c.mapping).replaceAll('<','&lt;')),...result.warnings,...result.exclusions.map(e=>e.id+' — '+e.reasons.join(' ')),result.question].filter(Boolean).join('\n\n')
  }
  if(text[type]) save(new Blob([text[type]],{type:'text/plain;charset=utf-8'}),type)
  else{
    const blob=new Blob([exportSVG()],{type:'image/svg+xml;charset=utf-8'})
    if(type==='svg')save(blob,type)
    else{
      const img=new Image()
      img.src=URL.createObjectURL(blob)
      try{
        await img.decode()
        const canvas=document.createElement('canvas')
        const scale=Math.min(2,8000/Math.max(img.width,img.height))
        canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale)
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
        const out=await new Promise(ok=>canvas.toBlob(ok))
        if(!out)throw Error('PNG is too large.')
        save(out,'png')
      }finally{URL.revokeObjectURL(img.src)}
    }
  }
  modal.close()
}
$('#export').onclick=()=>{
  dialog('Export','<p>Downloads are generated on this device. JSON and JavaScript include your prepared rows.</p>'+
    Object.entries({...(visual?{svg:'SVG · editable vector',png:'PNG · high resolution'}:{}),md:'Markdown · recommendation report',json:'JSON · selector input',mjs:'JavaScript · run with vizintent'}).map(([k,v])=>'<button class="file" data-download="'+k+'">'+icon('download')+v+'</button>').join('')+'<p id="error" role="alert"></p>')
  document.querySelectorAll('[data-download]').forEach(b=>b.onclick=()=>download(b.dataset.download).catch(e=>$('#error').textContent=e.message))
}
$('#full').onclick=()=>{
  if(!current)return
  dialog(displayTitle,'<div id="large"></div>')
  modal.classList.add('expanded')
  try{$('#large').append(draw(current,req,$('#large').clientWidth,source.unit,perRow))}catch{$('#large').textContent='Check the source fields and try again.'}
}
modal.onclose=()=>modal.classList.remove('expanded')
const tooltip=$('#tooltip')
const graphic=$('#graphic')
let reading
function focusReading(node){
  if(node===reading)return
  if(reading){
    for(const peer of graphic.querySelectorAll('.reading.active'))peer.classList.remove('active')
    reading.classList.remove('selected')
  }
  reading=node
  if(!reading)return
  for(const peer of graphic.querySelectorAll('[data-period="'+reading.dataset.period+'"]'))peer.classList.add('active')
  reading.classList.add('selected')
}
function endReading(){
  focusReading(null)
  tooltip.hidden=true
}
function hover(e){
  const node=e.target.closest('[data-tip]')
  focusReading(node?.matches('.reading')?node:null)
  tooltip.hidden=!node
  if(!node)return
  tooltip.textContent=node.dataset.tip
  tooltip.style.left=Math.max(8,Math.min(e.clientX+14,innerWidth-tooltip.offsetWidth-10))+'px'
  tooltip.style.top=Math.max(8,e.clientY-tooltip.offsetHeight-12)+'px'
}
$('#graphic').onpointermove=hover
$('#graphic').onpointerdown=hover
graphic.onpointerleave=endReading
graphic.onblur=endReading
graphic.onkeydown=e=>{
  if(family!=='sparklines'||!visual)return
  if(e.key==='Escape')return endReading()
  const offset={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key]
  if(!offset)return
  e.preventDefault()
  const row=reading?Number(reading.dataset.row)+offset[0]:0
  const period=reading?Number(reading.dataset.period)+offset[1]:0
  const node=graphic.querySelector('[data-row="'+row+'"][data-period="'+period+'"]')
  if(!node)return
  node.scrollIntoView({block:'nearest',inline:'nearest'})
  const box=node.getBoundingClientRect()
  hover({target:node,clientX:box.x+box.width/2,clientY:box.y+box.height/2})
  $('#status').textContent=node.dataset.tip
}
document.addEventListener('scroll',()=>tooltip.hidden=true,true)
function start(edit){
  const editing=controls&&edit
  editor({family,source:editing?{...source,rows:controls.rows}:source,
    view:editing?{...view,fields:controls.available,facts:req.facts}:view,edit,dialog,esc,options,apply:custom=>{
    const items=sets[family]
    if(items.at(-1).custom)items.pop()
    items.push(custom)
    modal.close()
    setMode(family,items.length-1,0)
  }})
}
$('#import').onclick=()=>start(false)
$('#edit').onclick=()=>start(true)
$('#openSpec').onclick=()=>studio(dialog,{...req,title:displayTitle,prefer:current.id,unit:source.unit??'',scale:perRow?'independent':'shared'})
$('#mapSpec').onclick=()=>studio(dialog,mappings.plan())
$('#openReview').onclick=()=>reviewRequest({...req,title:displayTitle,prefer:current.id,unit:source.unit??'',scale:perRow?'independent':'shared'})
$('#mapReview').onclick=()=>reviewRequest(mappings.plan())
function route(){
  accessView?.leave()
  releasesView?.leave()
  queries?.leave()
  accounts.leave()
  const [path,query]=location.hash.slice(1).split('?')
  const [mode,sourceId,num,type]=path.split('/')
  if(mode==='chat'){
    agents.leave()
    events.leave()
    return chat.open(sourceId)
  }
  chat.leave()
  if(mode==='rankings')return agents.open('rankings',sourceId)
  if(mode==='evals'||mode==='evaluations')return agents.open(true)
  if(mode==='agents'||mode==='mcp')return agents.open()
  agents.leave()
  if(mode==='explorer'&&['access','reports','releases'].includes(sourceId)){
    events.leave()
    const panel=$(sourceId==='releases'?'#releasePanel':'#accessPanel')
    for(const el of document.querySelectorAll('main'))el.hidden=el!==panel
    for(const b of document.querySelectorAll('header nav button'))b.setAttribute('aria-pressed',String(b.id==='eventNav'))
    if(sourceId==='releases'){
      releasesView??=mountReleases(panel,esc)
      return releasesView.open()
    }
    accessView??=mountAccess(panel,esc)
    return accessView.open(sourceId==='reports')
  }
  if(mode==='queries'||mode==='explorer'&&sourceId==='queries'){
    events.leave()
    const panel=$('#queryPanel')
    for(const el of document.querySelectorAll('main'))el.hidden=el!==panel
    for(const b of document.querySelectorAll('header nav button'))b.setAttribute('aria-pressed',String(b.id==='eventNav'))
    queries??=mountQueries(panel)
    return queries.open()
  }
  if(mode==='data'||mode==='explorer'&&sourceId==='data'){
    events.leave()
    return accounts.open()
  }
  if(mode==='explorer')return events.open()
  events.leave()
  if(mode==='review' || mode==='plugins'){
    setMode('charts',0,0)
    reviewRequest({...req,title:displayTitle,prefer:current.id,unit:source.unit??''},mode==='plugins')
    return
  }
  if(mode==='studio'){
    setMode('charts',0,0)
    $('#openSpec').click()
    return
  }
  if(mode==='mappings')return mappings.open(sourceId,num,type,query)
  const f=Object.hasOwn(sets,mode)?mode:mode==='sparkline'?'sparklines':'charts'
  const ds=Math.max(0,sets[f].findIndex(s=>s.id===sourceId))
  setMode(f,ds,Number.isInteger(+num)&&sets[f][ds].views[+num]?+num:0,new URLSearchParams(query).get('inputs'))
}
window.addEventListener('hashchange',route)
route()
let width
new ResizeObserver(([entry])=>{
  if(entry.contentRect.width&&width!==entry.contentRect.width){width=entry.contentRect.width; replot()}
}).observe($('#graphic'))
