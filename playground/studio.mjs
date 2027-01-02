import { review } from './review.mjs'
import { parse } from './editor.mjs'
import { specify, profile, parseSpec, serialize, render, validate } from '../skills/vizintent/scripts/api.mjs'
import './studio.css'

const $ = id => document.getElementById(id)
const formats = ['yaml','json','data','profile']
const pretty = v => JSON.stringify(v,null,2)
const types = {json:'application/json',yaml:'application/yaml',html:'text/html',svg:'image/svg+xml'}

export function studio(dialog,request) {
  dialog('Visualization spec',`
    <div class="studio">
      <div class="specSource">
        <div class="specTop"><div class="specTabs" role="group" aria-label="Editor mode">
          <button data-mode="yaml">YAML</button><button data-mode="json">JSON</button>
          <button data-mode="data">Data</button><button data-mode="profile">Profile</button>
        </div><button class="link" id="specReset">Reset</button></div>
        <textarea id="specEditor" aria-label="Spec editor" spellcheck="false" wrap="off"></textarea>
        <p id="specHint"></p>
        <div class="specFoot"><button id="copySpec">Copy</button><button id="saveSpec" class="primary">Download YAML</button>
        <a href="./schema.json" download>Schema</a></div>
      </div>
      <div class="specOutput">
        <div class="specTop"><span id="specStatus" role="status"></span>
          <label><input type="checkbox" id="metadataOnly"> Metadata only</label></div>
        <div class="specCard">
          <h3 id="specTitle"></h3>
          <div id="specPreview"></div>
          <p id="specDescription"></p>
          <div class="specFoot" id="graphicFiles">
            <button id="saveSVG">Download SVG</button><button id="saveHTML">Standalone HTML</button>
          </div>
        </div>
        <div class="row"><h3>Text alternative</h3><button id="reviewSpec" class="link">Review spec</button></div>
        <label for="specShort">Short description</label><input id="specShort" type="text">
        <label for="specLong">Long description</label><textarea id="specLong"></textarea>
        <p id="accessHint">Review the takeaway, units and context. HTML includes a table of source values.</p>
      </div>
    </div><p id="specError" role="alert"></p>`)
  $('modal').classList.add('specDialog')
  $('modal').addEventListener('close',()=>$('modal').classList.remove('specDialog'),{once:true})
  const editor=$('specEditor'), metadata=$('metadataOnly'), short=$('specShort'), long=$('specLong')
  const modes=Array.from(document.querySelectorAll('.specTabs button'))
  let plan,rows,mode,valid,svg
  function reset(){
    rows=request.rows
    metadata.checked=false
    plan=specify(request)
    switchTo('yaml')
    update()
  }
  function save(body,format){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([body],{type:types[format]+';charset=utf-8'}))
    a.download='vizintent-'+(mode==='profile'&&format==='json'?'profile':plan.visualization.id)+'.'+format
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  function content(){
    if(mode==='profile')return pretty(profile(rows))
    if(mode==='data')return pretty(rows)
    return serialize(plan,mode)
  }
  function switchTo(next){
    if(!formats.includes(next))return
    mode=next
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
    editor.value=content()
    editor.readOnly=mode==='profile'
    editor.setAttribute('aria-label',mode.toUpperCase()+' editor')
    $('specHint').textContent=mode==='profile'?'Column summaries from the current data. Edit rows in Data.':
      mode==='data'?'Paste JSON, CSV or TSV with the same column names. Changes stay in this dialog.':
      'Edit the spec or paste a new one. Rows are kept separately in Data.'
    $('saveSpec').textContent='Download '+(mode==='data'||mode==='profile'?'JSON':mode.toUpperCase())
  }
  function status(error){
    valid=!error
    $('specError').textContent=error?.message??''
    $('specStatus').textContent=error?'Check input':metadata.checked?'Metadata only':'Valid · '+rows.length+' rows'
    $('specStatus').classList.toggle('invalid',!!error)
    for(const b of [$('reviewSpec'),$('copySpec'),$('saveSpec'),$('saveSVG'),$('saveHTML')])b.disabled=!valid
    if (error) {
      $('specPreview').textContent=error.message
      $('specDescription').textContent=''
    }
  }
  function update(sync=true){
    try{
      const check=validate(plan,metadata.checked?undefined:rows)
      if(!check.valid)throw Error(check.errors.join(' '))
      if(sync){
        short.value=plan.accessibility.shortDescription
        long.value=plan.accessibility.longDescription
      }
      $('specTitle').textContent=plan.visualization.title
      $('graphicFiles').hidden=metadata.checked
      for(const b of modes.slice(2))b.disabled=metadata.checked
      const preview=$('specPreview')
      if(metadata.checked){
        preview.textContent=plan.accessibility.shortDescription
        $('specDescription').textContent=plan.accessibility.longDescription
      }else{
        svg=render(plan,rows)
        const graphic=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement
        if(graphic.localName!=='svg')throw Error('Could not read this SVG.')
        preview.replaceChildren(document.importNode(graphic,true))
        $('specDescription').textContent=graphic.querySelector('desc')?.textContent
      }
      status()
    }catch(e){status(e)}
  }
  function bind(meta,data){
    const {selection,visualization,layout,accessibility}=plan
    return specify({...selection,diagram:plan.diagram,prefer:visualization.id,...layout,title:visualization.title,
      source:plan.data.source,accessibility,...(meta?{}:{data})})
  }
  metadata.onchange=()=>{
    try{
      plan=bind(metadata.checked,rows)
      switchTo(mode==='json'?'json':'yaml')
      update()
    }catch(e){metadata.checked=!metadata.checked;status(e)}
  }
  editor.oninput=()=>{
    try{
      if(mode==='data'){
        const data=parse(editor.value)
        plan=bind(false,data)
        rows=data
      }else{
        plan=parseSpec(editor.value,mode)
        metadata.checked=plan.data.mode==='metadata'
      }
      update()
    }catch(e){status(e)}
  }
  for(const field of [short,long])field.oninput=()=>{
    plan.accessibility={shortDescription:short.value,longDescription:long.value}
    update(false)
    if(valid && ['yaml','json'].includes(mode))editor.value=content()
  }
  modes.forEach(b=>b.onclick=()=>{
    if(!valid&&!confirm('Discard invalid edits and switch views?'))return
    if(!valid){reset()}
    switchTo(b.dataset.mode)
  })
  $('copySpec').onclick=async()=>{
    try{await navigator.clipboard.writeText(content());$('specStatus').textContent='Copied'}
    catch{editor.select();$('specStatus').textContent='Selected · copy now'}
  }
  $('saveSpec').onclick=()=>save(content(),mode==='yaml'?'yaml':'json')
  $('saveSVG').onclick=()=>save(svg,'svg')
  $('saveHTML').onclick=()=>save(render(plan,rows,{format:'html'}),'html')
  $('reviewSpec').onclick=()=>review(plan,metadata.checked?undefined:rows)
  $('specReset').onclick=reset
  try{reset()}catch(e){status(e)}
}
