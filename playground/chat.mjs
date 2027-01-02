import './chat.css'
import {examples,prepare,answer,inputRows,followups} from './chat-logic.mjs'
import {parse} from './editor.mjs'
import recording from './chat-recordings.json' with {type:'json'}

const $=id=>document.getElementById(id)
const live=document.documentElement.dataset.laya==='local'&&location.hostname==='127.0.0.1'
const hints={
  'Show the gap above or below the target.':'Target gaps',
  'When did values leave the expected range?':'Check range',
  'Which periods crossed the warning threshold?':'Warning levels',
  'Make it a sparkline against the target.':'Target sparkline',
  'Just show the trend over time.':'Trend only',
  'Show the relationship between the two measurements.':'Compare measures',
  'Show the distribution of individual observations.':'Distribution',
  'Rank the categories from highest to lowest.':'Rank values',
  'Use a dot at the end of a thin stem for each category.':'Use dots',
  'Show the steps in order without owners.':'Steps only'
}
function provider({question,choice}){
  if(live)return {name:'Live LAYA',async predict(){
    const response=await fetch('/_laya/rank',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question,choice}),signal:AbortSignal.timeout(11500)})
    if(!response.ok)throw Error('Local model unavailable')
    return response.json()
  }}
  const r=recording.recordings.find(x=>x.question===question&&JSON.stringify(x.choice)===JSON.stringify(choice))
  if(r)return {name:'Recorded LAYA',predict:()=>r.original.choice===r.reversed.choice&&!r.original.abstain&&!r.reversed.abstain?
    r.original:{abstain:true}}
}
function save(content,name,type){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type}))
  a.download='vizintent-'+name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export function chatBrowser(esc,icon,dialog){
  const log=$('chatLog'),input=$('chatInput'),sample=$('chatSample'),help=$('chatHelp')
  const viewer=$('chatResult'),graphic=$('chatGraphic')
  let state={},url,started=false,busy=false
  const selectables=[]
  sample.innerHTML='<option value="">Your data</option>'+examples.map((d,i)=>'<option value="'+i+'">'+esc(d.name)+'</option>').join('')
  $('chatPrivacy').textContent=live?'Local LAYA receives the question and choices. Rows stay in this tab.':'Your data stays in this tab. Sample questions use recorded LAYA decisions.'
  function quick(){
    const prompts=followups(state),box=$('chatQuick')
    box.replaceChildren()
    for(const prompt of prompts){
      const button=document.createElement('button')
      button.textContent=hints[prompt]??prompt
      button.title=prompt
      button.onclick=()=>send(prompt)
      box.append(button)
    }
  }
  function display(item,button){
    const {spec,chosen,mode,options,comparison,req,reason,svg}=item
    $('chatEmpty').hidden=true
    viewer.hidden=false
    for(const b of selectables)b.setAttribute('aria-pressed',String(button===b))
    $('chatBadge').textContent=mode
    $('chatBadge').classList.toggle('model',mode!=='VizIntent rules')
    $('chatTitle').textContent=chosen.title
    $('chatInsight').textContent=Object.entries(req.fields).filter(([,v])=>Object.values(spec.encoding).includes(v)).map(([role,name])=>role+' → '+name).join('   ·   ')
    $('chatReason').textContent=reason
    const model=comparison.results[0]
    const title=key=>options.find(o=>o.key===key)?.title
    const trace=['VizIntent · '+options.length+' eligible · first pick '+options[0].title]
    if(model)trace.push((live?'Live':'Recorded')+' LAYA · '+(model.status==='ranked'?title(model.order[0])+' in both orders':model.status))
    trace.push('Rendered · '+chosen.title)
    $('chatTrace').innerHTML=trace.map(s=>'<span>'+esc(s)+'</span>').join('')
    if(url)URL.revokeObjectURL(url)
    url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
    graphic.alt=spec.accessibility.longDescription
    graphic.src=url
    const keys=[...new Set(req.rows.flatMap(r=>Object.keys(r)))]
    $('chatFields').textContent='View data · '+req.rows.length+' rows, '+keys.length+' fields'
    $('chatRows').innerHTML='<table><thead><tr>'+keys.map(k=>'<th scope="col">'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+
      req.rows.map(r=>'<tr>'+keys.map(k=>'<td>'+esc(r[k]??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
    $('chatSvg').onclick=()=>save(svg,chosen.id+'.svg','image/svg+xml')
    $('chatSpec').onclick=()=>save(JSON.stringify(spec,null,2),chosen.id+'.json','application/json')
  }
  function bubble(text,user=false){
    const message=document.createElement('div')
    if(user){
      message.className='chatMe'
      message.textContent=text
    }else message.innerHTML='<div class="speaker"><img src="./mark.svg" alt="">VizIntent</div>'+esc(text)
    log.append(message)
    log.scrollTop=log.scrollHeight
    return message
  }
  async function send(message,rows,imported=false){
    if(busy||(!message.trim()&&!rows))return
    busy=true
    for(const b of [sample,$('chatSend'),$('chatNew'),$('chatImport'),...$('chatQuick').children])b.disabled=true
    let wait
    try{
      const supplied=rows??inputRows(message,parse)
      const pasted=imported||(!rows&&supplied)
      if(pasted)sample.value=''
      bubble(pasted?'Use these '+supplied.length+' rows · '+Object.keys(supplied[0]).join(', '):message,true)
      if(!pasted&&message.length>600)throw Error('Use a shorter question, or send CSV with a header row.')
      wait=bubble(live?'Checking available fields and local LAYA…':'Checking available fields…')
      const turn=prepare(state,pasted?'':message,supplied)
      const result=await answer(turn,provider)
      wait.remove()
      state=result.state
      const reply=bubble(result.text)
      if(result.svg){
        const button=document.createElement('button')
        button.innerHTML=icon('chart')+esc(result.chosen.title)+icon('arrow')
        button.onclick=()=>{
          display(result,button)
          if(matchMedia('(max-width:940px)').matches)viewer.scrollIntoView({block:'start'})
        }
        reply.append(button)
        selectables.push(button)
        display(result,button)
      }else if(supplied){
        viewer.hidden=true
        $('chatEmpty').hidden=false
      }
    }catch(e){
      wait?.remove()
      bubble('I couldn’t use that input. '+e.message.slice(0,180))
    }finally{
      busy=false
      for(const b of [sample,$('chatSend'),$('chatNew'),$('chatImport')])b.disabled=false
      quick()
      log.scrollTop=log.scrollHeight
    }
  }
  function reset(index){
    if(busy)return
    state={}
    log.replaceChildren()
    input.value=''
    selectables.length=0
    viewer.hidden=true
    $('chatEmpty').hidden=false
    $('chatRows').replaceChildren()
    $('chatTable').open=false
    $('chatSvg').onclick=$('chatSpec').onclick=null
    if(url)URL.revokeObjectURL(url)
    graphic.removeAttribute('src')
    sample.value=index??''
    if(index!==''&&index!=null&&examples[index]){
      const item=examples[index]
      bubble('I have '+item.rows.length+' rows of sample data for '+item.name.toLowerCase()+'. What would you like to see?').classList.add('chatIntro')
      return send(item.question,item.rows)
    }
    bubble('What are you trying to understand? Start with a question, numbers like 24, 31, 28, 42, or a CSV table with headers.')
    quick()
  }
  $('chatNew').onclick=()=>{reset();input.focus()}
  sample.onchange=()=>reset(sample.value)
  $('chatImport').onclick=()=>$('chatFile').click()
  $('chatFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    try{
      if(file.size>1000000)throw Error('Import a file under 1 MB.')
      const text=await file.text()
      await send('',inputRows(text,parse)??parse(text),true)
    }catch(err){bubble(err.message.slice(0,180))}
  }
  $('chatComposer').onsubmit=e=>{
    e.preventDefault()
    if(busy||!input.value.trim())return
    const q=input.value
    input.value=''
    send(q)
    input.focus({preventScroll:true})
  }
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey){e.preventDefault();$('chatComposer').requestSubmit()}
  }
  help.onclick=()=>dialog('How chart chat works',
    '<p>Try one of the five sample conversations, or start a new chat. Paste numbers in order, CSV, TSV or a JSON array. Shift + Enter adds a line. Import accepts up to 500 records.</p>'+
    '<p>Try “Target 85”, “Range 60 to 90”, “Make it a sparkline” or “Just show the trend”. Each new table replaces the active data. Earlier chart buttons reopen snapshots. Follow-ups always use the latest data.</p>'+
    '<p>This guided chat recognizes common data shapes and chart instructions. VizIntent checks eligibility. LAYA can reorder the available choices. It sees a short question and option descriptions in two orders. If the decisions differ, the rules take over. Specific field requests take priority.</p>'+
    '<p>'+(live?'This local server runs LAYA on your machine.':'This public demo replays matching sample questions and choices. Other questions use rules. No model runs in your browser.')+'</p>'+
    '<a href="https://github.com/TriunaLabs/vizintent/blob/main/docs/CHAT.md" target="_blank" rel="noopener">Live local setup and examples ↗</a>')
  return {
    open(id){
      for(const el of document.querySelectorAll('main'))el.hidden=el.id!=='chatPanel'
      for(const b of document.querySelectorAll('header nav button'))b.setAttribute('aria-pressed','false')
      $('chatNav').setAttribute('aria-current','page')
      if(!started||id){
        started=true
        const index=examples.findIndex(e=>e.name.toLowerCase().split(' ')[0]===id)
        reset(id==='new'?null:Math.max(index,0))
      }
    },
    leave(){$('chatPanel').hidden=true;$('chatNav').removeAttribute('aria-current')}
  }
}
