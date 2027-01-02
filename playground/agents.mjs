import './agents.css'
import {rankingBrowser} from './rankings.mjs'
import { evaluationBrowser } from './evaluations.mjs'
import { listTools, invokeTool, functionTools } from '../skills/vizintent/scripts/agent.mjs'
import { version } from '../skills/vizintent/scripts/version.mjs'

const $=id=>document.getElementById(id)
const json=o=>JSON.stringify(o,null,2)
const prefix='vizintent_'
const charts={family:'charts',fields:{time:'month',value:'orders'},data:[124,178,162,231,199,278].map((orders,i)=>({month:'2026-0'+(i+1)+'-01',orders}))}
const samples=[
  ['Monthly orders · Chart','recommend',charts],
  ['Response time · Sparkline','recommend',{family:'sparklines',data:[48,56,47,62,43,34,41].map((value,i)=>({time:i+1,value,target:45}))}],
  ['Order states · Diagram','recommend',{intent:'allowed-transitions',facts:['states','authoritative-rules'],
    fields:{from:'before',to:'after',label:'trigger'},data:[
      {before:'New',after:'Paid',trigger:'Payment'},{before:'Paid',after:'Shipped',trigger:'Dispatch'},
      {before:'Shipped',after:'Delivered',trigger:'Receipt'},{before:'Paid',after:'Refunded',trigger:'Cancel'}]}],
  ['Missing evidence · Ask first','recommend',{intent:'allowed-transitions',fields:{from:'before',to:'after'},facts:['states','observed-events']}],
  ['Metadata only · Sensitive totals','specify',{intent:'trend',fields:{time:'period',value:'total'},profile:{timeCount:12},format:'yaml'}],
  ['Text contrast · Accessibility','accessibility',charts],
  ['Find a shape · Catalog','catalog',{collection:'mappings',search:'violin',limit:4}],
  ['Service incidents · Explorer','explore',{types:['Incident'],team:'Payments',format:'svg'}]
]
const config={mcpServers:{vizintent:{command:'npx',args:['-y','--package=vizintent@'+version,'vizintent-mcp']}}}
function compact(args){
  const full=json(args)
  return full.replace(/\{\n(?: +".*\n)+ +\}/g,block=>block.includes('[')||block.includes('{',1)?block:block.replace(/\n +/g,' ').trim())
}
function save(content,extension,mime='application/json'){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([content],{type:mime}))
  link.download='vizintent-'+extension
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1500)
}
async function copy(el,button){
  const label=button.textContent
  try{await navigator.clipboard.writeText(el.textContent);button.textContent='Copied'}
  catch{
    const range=document.createRange()
    range.selectNodeContents(el)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    button.textContent='Selected · copy manually'
  }
  setTimeout(()=>button.textContent=label,1600)
}

export function agentBrowser(esc,icon,dialog){
  const ranking=rankingBrowser(esc,dialog,save)
  const bench=evaluationBrowser(esc,dialog,save)
  const panel=$('agentPanel'),sample=$('agSample'),tool=$('agTool'),editor=$('agArgs')
  const output=$('agVisual'),next=$('agNext')
  const definitions=listTools()
  const actions={recommend:'Recommend a visual',specify:'Create plan',validate:'Validate plan',lint:'Review design',
    accessibility:'Check accessibility',render:'Render SVG',catalog:'Get sample data',explore:'Inspect an event'}
  const definition=name=>definitions.find(t=>t.name===prefix+name)
  let last,step,imageURL
  sample.innerHTML=samples.map(([name],i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('')
  tool.innerHTML=definitions.map(t=>'<option value="'+t.name.slice(prefix.length)+'">'+t.name+'</option>').join('')
  const call=(name,args)=>invokeTool(prefix+name,args)
  function examples(){
    const [,name,input]=samples[+sample.value]
    const source=['recommend','specify','accessibility'].includes(name)?input:charts
    const {format,...request}=source
    const data=source.data??charts.data
    const plan=call('specify',source).structuredContent?.spec??call('specify',charts).structuredContent.spec
    const check={spec:plan,...(plan.data.mode==='observed'?{data}:{})}
    const args={
      profile:{data},recommend:request,specify:{...request,format:'yaml'},validate:check,
      lint:check,accessibility:{...check,contrast:[{foreground:'#888',background:'#fff',role:'text'}]},
      render:check.data?{...check,format:'svg'}:{spec:call('specify',charts).structuredContent.spec,data:charts.data,format:'svg'},
      catalog:samples[6][2],explore:samples[7][2]
    }
    return args
  }
  function page(which){
    for(const b of $('agNav').children)b.setAttribute('aria-pressed',String(b.dataset.page===which))
    output.hidden=which!=='preview'
    $('agCode').hidden=!output.hidden
    if(!output.hidden)return
    $('agName').textContent=definition(last.name).name
    $('agPayload').textContent=json(which==='schema'?definition(last.name):which==='request'?last.request:last.result)
    $('agPayload').scrollTop=0
  }
  const heading=(title,detail='')=>'<h3>'+esc(title)+'</h3>'+(detail?'<p>'+esc(detail)+'</p>':'')
  const line=(label,value)=>'<li><b>'+esc(label)+'</b> '+esc(value)+'</li>'
  function preview(name,args,r){
    let html='',artifact
    const data=args.data??args.rows
    step=null
    if(name==='recommend'){
      const pick=r.recommendation
      if(!pick){
        html=heading('More evidence needed',r.question)+'<ul>'+r.exclusions.slice(0,3).map(e=>line(e.id,e.reasons.join(' '))).join('')+'</ul>'
      }else{
        html=heading(pick.title,pick.reasons.map(a=>a.reason??a).join(' '))
        step=['specify',{...args,prefer:pick.key??pick.id}]
        const plan=call('specify',step[1]).structuredContent?.spec
        if(plan&&data)artifact=call('render',{spec:plan,data}).structuredContent
        html+='<div class="agBindings">'+Object.entries(pick.mapping).map(([k,v])=>'<span>'+esc(k)+' → '+esc(v)+'</span>').join('')+'</div>'
        html+='<p class="agCaution"><b>Watch for</b> '+esc(pick.caution)+'</p>'
        if(r.alternatives.length)html+='<p><b>Alternatives</b> '+r.alternatives.map(a=>esc(a.title)).join(' · ')+'</p>'
      }
    }else if(name==='specify'){
      html=heading(r.spec.visualization.title,r.spec.accessibility.longDescription)
      html+='<pre>'+esc(r.yaml??json(r.spec.encoding))+'</pre>'
      step=['validate',{spec:r.spec,...(data?{data}:{})}]
    }else if(name==='profile'){
      html=heading(r.rowCount+' records',r.fields.length+' fields')+'<ul>'+r.fields.map(f=>line(f.name,f.type+' · '+f.distinct+' distinct · '+f.missing+' missing')).join('')+'</ul>'
      step=['recommend',{family:'charts',data}]
    }else if(name==='validate'){
      html=heading(r.valid?'Valid visualization plan':'Plan needs changes',r.valid?r.spec.visualization.title:r.errors.join(' '))
      if(r.valid)step=['lint',{spec:r.spec,...(data?{data}:{})}]
    }else if(name==='lint'||name==='accessibility'){
      html=heading(name==='lint'?'Visualization review':'Accessibility review',r.summary.error+' errors · '+r.summary.warning+' warnings · '+r.summary.review+' to review')+
        '<ul>'+r.findings.map(f=>line(f.severity,f.message+' '+f.fix)).join('')+'</ul>'
      if(name==='lint')step=['accessibility',{spec:args.spec,...(data?{data}:{})}]
      else if(data)step=['render',{spec:args.spec,data,format:'svg'}]
    }else if(name==='explore'){
      html=heading(r.visible+' of '+r.total+' events',r.state.path.map(p=>p.value).join(' → ')||'All teams')+
        '<ul>'+r.groups.map(g=>line(g.value,g.count)).join('')+'</ul>'
      artifact=r.artifact
      if(r.keys.length&&!r.selected)step=['explore',{state:r.state,...(data?{data}:{}),selected:r.keys[0],format:'svg'}]
      if(r.selected)html+='<p>'+esc(r.selected.title)+' · '+esc(r.selected.minutes)+' min</p>'
    }else if(name==='render'){
      artifact=r
      html=heading('Rendered '+(r.mimeType==='text/html'?'HTML':'SVG'),'Generated from the supplied plan and records.')
    }else{
      html=heading('Catalog · '+r.collection,r.total!==undefined?r.total+' matches':'')+(r.items?'<ul>'+r.items.map(i=>line(i.title,i.key??i.id)).join('')+'</ul>':'<pre>'+esc(json(r))+'</pre>')
      if(r.items?.[0]?.shape)step=['catalog',{example:r.items[0].shape}]
      if(r.request)step=['recommend',r.request]
    }
    if(r.warnings?.length)html+='<p>'+esc(r.warnings.join(' '))+'</p>'
    output.innerHTML=html
    if(artifact){
      const figure=document.createElement('figure')
      if(artifact.mimeType==='image/svg+xml'){
        const image=new Image()
        image.alt=output.querySelector('h3').textContent
        imageURL=URL.createObjectURL(new Blob([artifact.content],{type:artifact.mimeType}))
        image.src=imageURL
        figure.append(image)
      }else{
        const frame=document.createElement('iframe')
        frame.setAttribute('sandbox','')
        frame.title='Rendered report'
        frame.srcdoc=artifact.content
        figure.append(frame)
      }
      if(name==='recommend'){
        const caption=document.createElement('figcaption')
        caption.textContent='Preview generated by the specify and render tools'
        figure.append(caption)
      }
      output.querySelector('h3').nextElementSibling?.after(figure)
      if(!figure.parentNode)output.append(figure)
    }
  }
  function run(){
    $('agError').textContent=''
    let args
    try{args=JSON.parse(editor.value)}
    catch(e){$('agError').textContent=e.message;return}
    if(!args||typeof args!=='object'||Array.isArray(args)){
      $('agError').textContent='Supply a JSON object of tool arguments.'
      return
    }
    const name=tool.value
    const result=call(name,args)
    const request={jsonrpc:'2.0',id:1,method:'tools/call',params:{name:prefix+name,arguments:args}}
    last={name,request,result}
    if(imageURL)URL.revokeObjectURL(imageURL)
    step=null
    $('agDirty').textContent='Local run'
    $('agStatus').textContent=result.isError?'Check input':result.structuredContent.status??'Completed'
    if(result.isError)output.innerHTML=heading('Check the arguments',result.content[0].text)
    else preview(name,args,result.structuredContent)
    next.hidden=!step
    next.innerHTML=step?actions[step[0]]+icon('arrow'):''
    page('preview')
  }
  function load(name,args){
    tool.value=name
    $('agHint').textContent=definition(name).description
    editor.value=compact(args)
    editor.scrollTop=0
    run()
  }
  function reset(){
    const [,name]=samples[+sample.value]
    load(name,examples()[name])
  }
  sample.onchange=$('agReset').onclick=reset
  tool.onchange=()=>load(tool.value,examples()[tool.value])
  $('agRun').onclick=run
  editor.oninput=()=>{
    $('agDirty').textContent='Edited · run again'
    $('agStatus').textContent='Previous run'
    $('agError').textContent=''
    next.hidden=true
  }
  editor.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run()}}
  $('agFormat').onclick=()=>{
    try{editor.value=json(JSON.parse(editor.value));$('agError').textContent=''}
    catch(e){$('agError').textContent=e.message}
  }
  next.onclick=()=>{if(step)load(...step)}
  $('agNav').onclick=e=>{if(e.target.dataset.page)page(e.target.dataset.page)}
  $('agCopy').onclick=()=>copy($('agPayload'),$('agCopy'))
  $('agDownload').onclick=()=>{
    const r=last.result.structuredContent
    const artifact=last.name==='render'?r:r?.artifact
    if(artifact)save(artifact.content,'result.'+(artifact.mimeType==='text/html'?'html':'svg'),artifact.mimeType)
    else save(json(last.result),last.name+'.json')
  }
  $('agConnect').onclick=()=>{
    dialog('Connect an MCP client','<p>Use this configuration in a client that accepts mcpServers. It launches VizIntent locally over stdio with Node.js 20.19 or later. The first run downloads the package through npm.</p>'+
      '<pre id="agConfig">'+esc(json(config))+'</pre><div class="row"><button class="primary" id="agConfigCopy">Copy config</button><button id="agFunctions">Download function tools</button></div>'+
      '<h3>What gets shared?</h3><p>Only this demo runs in your tab. A connected agent may share inputs and results with its provider. Send field roles and a profile when raw records are sensitive.</p>'+
      '<a href="https://github.com/TriunaLabs/vizintent/blob/main/docs/AGENTS.md" target="_blank" rel="noopener">Agent integration guide ↗</a>')
    $('agConfigCopy').onclick=()=>copy($('agConfig'),$('agConfigCopy'))
    $('agFunctions').onclick=()=>save(json(functionTools()),'functions.json')
  }
  $('agentNav').onclick=()=>{if(panel.hidden)location.hash='agents'}
  return {
    open(evals=false,caseId){
      $('workbench').hidden=$('mappingPanel').hidden=$('eventPanel').hidden=true
      for(const b of document.querySelectorAll('header nav button'))b.setAttribute('aria-pressed',String(b.id==='agentNav'))
      panel.hidden=evals
      $('rankPanel').hidden=evals!=='rankings'
      $('evalPanel').hidden=evals!==true
      if(evals==='rankings')return ranking.open(caseId)
      if(evals)return bench.open()
      if(!last)reset()
    },
    leave(){$('rankPanel').hidden=panel.hidden=$('evalPanel').hidden=true;$('agentNav').setAttribute('aria-pressed','false')}
  }
}
