import {diagramExample,diagramTypes,specify,render as renderSpec} from '../../skills/vizintent/scripts/api.mjs'
const types=diagramTypes()
import './explorer.css'
import {select,label,forms,sources,library,lookup,linkTo} from './catalog.mjs'
import {render as drawMapping} from '../../renderer/mappings/render.mjs'

const $=id=>document.getElementById(id)
const familyNames={charts:'Charts',diagrams:'Diagrams'}
const first={charts:'samples',diagrams:'architecture'}
const titleOf=(s,type)=>forms[s.family][type].title
const primary=s=>s.family==='diagrams'?titleOf(s,s.id):s.title
const queryText=(s,o)=>[s.title,s.group,s.story,s.id,titleOf(s,o.type),o.type,...o.requires.map(label)].join(' ').toLowerCase()
const unique=a=>[...new Set(a)]
const fieldType=(s,k)=>{
  const v=s.rows.find(r=>r[k]!=null)?.[k]
  return typeof v==='number'?'Number':typeof v==='boolean'?'Boolean':/^\d{4}-\d\d-\d\d$/.test(v)?'Date':'Text'
}
const count=(n,word)=>n+' '+word+(n===1?'':'s')
const familyLink=f=>linkTo(lookup(f,first[f]))

// Labels and table cells below come from bundled fixtures. Never interpolate
// hash parameters, search text or imported rows as HTML.
export function explorer(esc){
  let mode="presentation",current,enabled,chosen,snapshot,results=[]
  const panel=$('mappingPanel')
  const mapTitle=$('mapNav')
  function show(open){
    $('workbench').hidden=open
    panel.hidden=!open
    mapTitle.setAttribute('aria-pressed',String(open))
    if(open)for(const name of ['diagrams','charts','sparklines'])$(name).setAttribute('aria-pressed','false')
  }
  function leave(family){
    show(false)
    $('browse').hidden=family==='sparklines'
    if(family==='sparklines')return
    $('browse').href=familyLink(family)
    $('browse').firstElementChild.textContent=family==='charts'?'Browse all chart shapes':'Explore 54 diagram examples'
  }
  const search=$('mapSearch'),filter=$('mapFilter'),list=$('mapIndex')
  filter.innerHTML='<option value="">All examples ('+library.length+')</option><option value="guide">Diagram guide · 54 types</option>'+
    Object.entries(familyNames).map(([key,name])=>{
      const samples=library.filter(s=>s.family===key)
      return '<optgroup label="'+name+'"><option value="'+key+'">All '+name.toLowerCase()+' ('+samples.length+')</option>'+
        unique(samples.map(s=>s.group)).map(g=>'<option value="'+esc(g)+'">'+esc(g)+' ('+samples.filter(s=>s.group===g).length+')</option>').join('')+'</optgroup>'
    }).join('')
  function index(currentFirst=false){
    const words=search.value.toLowerCase().trim().split(/\s+/)
    const match=t=>words.every(w=>t.includes(w))
    results=[]
    for(const s of library){
      if(filter.value==='guide'?s.family!=='diagrams'||!types.includes(s.id):filter.value&&![s.family,s.group].includes(filter.value))continue
      const found=s.options.filter(o=>match(queryText(s,o)))
      if(!found.length)continue
      // Prefer a visual name match to an incidental match in a sample title.
      const exact=found.find(o=>match(titleOf(s,o.type).toLowerCase()))
      const type=search.value.trim()?(exact??found[0]).type:s.recommendation
      results.push({s,type,exact:!!exact})
    }
    if(search.value.trim())results.sort((a,b)=>Number(b.exact)-Number(a.exact))
    // A deep link should show the active shape even before fonts have loaded.
    if(currentFirst)results.sort((a,b)=>Number(b.s===current)-Number(a.s===current))
    list.innerHTML=results.map(({s,type},i)=>{
      const name=primary(s)
      const subtitle=s.family==='charts'?unique(s.options.map(o=>titleOf(s,o.type))).join(' · '):s.title
      return '<button data-example="'+i+'" aria-pressed="'+(s===current)+'">'+
        '<strong>'+esc(name)+'</strong><small>'+esc(search.value.trim()?titleOf(s,type)+' · '+s.group:subtitle)+'</small></button>'
    }).join('')||'<p>No matching examples. Try another field or clear the filters.</p>'
    $('mapCount').textContent=count(results.length,'example')
    $('mapClear').disabled=!search.value&&!filter.value
    list.scrollTop=0
    list.scrollLeft=0
  }
  function selectResult(i){
    const {s,type}=results[i]
    load(s,type,null)
    if(matchMedia('(max-width:880px)').matches){
      $('mapTitle').focus({preventScroll:true})
      $('mapWorkspace').scrollIntoView({block:'start'})
    }
  }
  list.onclick=e=>{
    const b=e.target.closest('[data-example]')
    if(b)selectResult(+b.dataset.example)
  }
  search.oninput=()=>index()
  search.onkeydown=e=>{if(e.key==='Enter'&&results.length)selectResult(0)}
  filter.onchange=()=>{
    index()
    if(results.length&&!search.value&&filter.value)selectResult(0)
  }
  $('mapClear').onclick=()=>{filter.value='';search.value='';index(true);search.focus()}
  function render(){
    const s=current,src=sources[s.family]
    const {fields,rows,options,recommendation,request}=select(s,enabled)
    const eligible=options.filter(o=>!o.missing.length&&!o.problems.length)
    const option=eligible.find(o=>o.type===chosen)??eligible[0]
    chosen=option?.type
    const form=forms[s.family][chosen]
    const defaultState=enabled.size===s.keys.length
    const diagram=s.family==='diagrams',pos=types.indexOf(s.id)
    const sample=diagram&&pos>=0&&chosen===s.id&&defaultState?diagramExample(s.id,mode):null
    const title=sample?.title??s.title
    const settings=diagram?{diagram:sample?.diagram??{mode}}:{}
    const selectedRequest={...request,prefer:chosen,...settings}
    const params=[]
    if(!defaultState)params.push('fields='+s.keys.filter(k=>enabled.has(k)).map(k=>encodeURIComponent(k)).join(','))
    if(diagram&&mode==='compact')params.push('mode=compact')
    history.replaceState(null,'',linkTo(s,chosen)+(params.length?'?'+params.join('&'):''))
    $('mapShowcase').hidden=!diagram
    $('mapPager').hidden=pos<0
    $('mapPosition').textContent=(pos+1)+' / '+types.length
    for(const b of $('mapMode').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
    $('mapExpand').disabled=!form
    $('mapWorkspace').classList.toggle('diagramExample',diagram)
    const spec=diagram&&form?specify({...selectedRequest,title}):undefined
    const mainSvg=spec?renderSpec(spec,rows):null
    $('mapReset').disabled=defaultState&&chosen===recommendation
    $('mapStatus').textContent=eligible.length+' of '+options.length+' options fit. '+(form?form.title+' selected.':'No match.')
    const visuals=new Map(eligible.map(o=>[o.type,drawMapping(s,o.type,rows)]))
    $('mapReview').disabled=$('mapSpec').disabled=$('mapSVG').disabled=!form
    $('mapResult').innerHTML=form?
      '<div class="resultTop"><p class="kicker">'+
        (chosen===recommendation?'Top match':'Alternative')+'</p><h3>'+esc(form.title)+'</h3></div><figure tabindex="0" aria-label="Scrollable visualization">'+(mainSvg??visuals.get(chosen))+'</figure><div class="resultNotes">'+
        '<p><b>Why this fits</b> '+esc(form.why)+'</p><p><b>Watch for</b> '+esc(form.watch)+'</p></div>':
      '<div><p class="kicker">More input needed</p><h3>No matching visual yet</h3><p>To try '+esc(titleOf(s,options[0].type))+
      ', enable '+esc(options[0].missing.map(label).join(' and '))+'.</p></div>'
    if(mainSvg){
      const svg=$('mapResult').querySelector('svg')
      svg.style.setProperty('--diagramWidth',Math.max(525,svg.viewBox.baseVal.width*.84)+'px')
    }
    $('mapFit').textContent=eligible.length+' of '+options.length+' fit'
    $('mapNeeds').textContent=option?'Uses '+option.requires.map(label).join(' · '):'Select an option below to restore its missing inputs.'
    $('mapTypes').innerHTML=options.map(o=>{
      const missing=o.missing.map(label)
      const note=missing.length?'Add '+missing.join(' + '):o.type===recommendation?'Top match':'Fits'
      return '<button data-form="'+o.type+'" aria-pressed="'+(chosen===o.type)+'" class="'+(missing.length?'needs':'')+'">'+
       (visuals.has(o.type)?'<span class="mapThumb" aria-hidden="true">'+visuals.get(o.type)+'</span>':'<span class="mapAdd" aria-hidden="true">+</span>')+'<span>'+esc(titleOf(s,o.type))+'<small>'+esc(note)+'</small></span></button>'
    }).join('')
    const stats=fields.map(k=>({field:k,type:fieldType(s,k),distinct:new Set(rows.map(r=>r[k]).filter(v=>v!=null)).size,missing:rows.filter(r=>r[k]==null).length}))
    $('mapSize').textContent=count(rows.length,'row')+' × '+count(fields.length,'field')
    const rowLimit=diagram?rows.length:6
    $('mapRows').innerHTML=!fields.length?'<p>Choose a field to inspect the example.</p>':
      '<table><thead><tr>'+stats.map(a=>'<th scope="col">'+esc(label(a.field))+'<small>'+a.type+' · '+a.distinct+' distinct'+(a.missing?' · '+a.missing+' missing':'')+'</small></th>').join('')+'</tr></thead>'+
      '<tbody>'+rows.slice(0,rowLimit).map(r=>'<tr>'+fields.map(k=>'<td>'+esc(r[k]??'Missing')+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
    $('mapCaption').textContent=rows.length>rowLimit?'First six rows of this example. Download JSON for all selected rows.':'Original sample data by Triuna Labs.'
    $('mapSource').innerHTML='<a href="'+(form?.url??src.url)+'" target="_blank" rel="noopener">'+src.name+' ↗</a> by '+src.authors+
      (s.storyUrl?' · <a href="'+s.storyUrl+'" target="_blank" rel="noopener">Related data story ↗</a>':'')
    snapshot={schema:'vizintent-mapping/1',request:selectedRequest,...(spec?{spec}:{}),family:s.family,id:s.id,title,fields:stats,rows,
      facts:s.keys.filter(k=>k.startsWith('+')&&enabled.has(k)).map(label),
      recommendation,selected:chosen??null,options:options.map(o=>({...o,...forms[s.family][o.type]})),source:src,story:s.storyUrl}
  }
  function jump(delta){
    const n=types.indexOf(current.id)
    const s=lookup('diagrams',types[(n+types.length+delta)%types.length])
    filter.value='guide';search.value=''
    load(s,s.id,null)
    index(true)
  }
  $('mapPrev').onclick=()=>jump(-1)
  $('mapNext').onclick=()=>jump(1)
  $('mapMode').onclick=e=>{
    const button=e.target.closest('[data-mode]')
    if(!button)return
    mode=button.dataset.mode
    render()
    $('mapStatus').textContent=mode+' mode. '+$('mapStatus').textContent
  }
  $('mapExpand').onclick=()=>{
    $('mapFullName').textContent=snapshot.title
    const figure=$('mapFullFigure')
    figure.replaceChildren($('mapResult').querySelector('svg').cloneNode(true))
    figure.style.setProperty('--trueWidth',figure.firstChild.viewBox.baseVal.width+'px')
    figure.classList.remove('natural')
    $('mapZoom').textContent='Actual size'
    $('mapFull').showModal()
    figure.scrollTop=figure.scrollLeft=0
  }
  $('mapZoom').onclick=()=>{
    const actual=$('mapFullFigure').classList.toggle('natural')
    $('mapZoom').textContent=actual?'Fit view':'Actual size'
  }
  $('mapClose').onclick=()=>$('mapFull').close()
  function load(s,type,keys){
    current=s
    enabled=new Set(keys===null?s.keys:s.keys.filter(k=>keys.includes(k)))
    chosen=type
    $('mapGroup').textContent=familyNames[s.family]+' / '+s.group
    $('mapTitle').textContent=s.title
    function input(k){
      return '<label><input type="checkbox" value="'+k+'"'+(enabled.has(k)?' checked':'')+'>'+esc(label(k))+'</label>'
    }
    $('mapFields').innerHTML=s.columns.map(input).join('')
    const conditions=s.keys.slice(s.columns.length)
    $('mapMeaning').hidden=!conditions.length
    $('mapFacts').innerHTML=conditions.map(input).join('')
    for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',String(results[+b.dataset.example].s===s))
    render()
  }
  $('mapControls').onchange=e=>{
    const k=e.target.value
    if(e.target.checked)enabled.add(k)
    else enabled.delete(k)
    chosen=null
    render()
  }
  $('mapReset').onclick=()=>{load(current,null,null);$('mapFields').querySelector('input').focus({preventScroll:true})}
  $('mapTypes').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const option=current.options.find(o=>o.type===b.dataset.form)
    load(current,option.type,[...enabled,...option.requires])
    $('mapTypes').querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  $('mapSVG').onclick=()=>{
    const svg=$('mapResult').querySelector('svg').cloneNode(true)
    svg.removeAttribute('style')
    svg.setAttribute('width',svg.viewBox.baseVal.width)
    svg.setAttribute('height',svg.viewBox.baseVal.height)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}))
    a.download='vizintent-'+current.id+'-'+chosen+'.svg'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  $('mapSave').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}))
    a.download='vizintent-'+current.family+'-'+current.id+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  mapTitle.onclick=()=>{
    if(panel.hidden)location.hash=familyLink($('diagrams').getAttribute('aria-pressed')==='true'?'diagrams':'charts')
  }
  function open(family,id,type,query){
    show(true)
    const f=Object.hasOwn(first,family)?family:'charts'
    mode=new URLSearchParams(query).get('mode')==='compact'?'compact':'presentation'
    const s=lookup(f,id)??lookup(f,first[f])
    search.value=''
    filter.value=f==='diagrams'&&types.includes(s.id)?'guide':family===f?f:''
    load(s,type,new URLSearchParams(query).get('fields')?.split(',')??null)
    index(true)
  }
  return {leave,open,plan:()=>({...snapshot.request,title:snapshot.title})}
}
