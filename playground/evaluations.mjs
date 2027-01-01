import './evaluations.css'
import { evaluationCases, evaluationPrompts, gradeAnswers, gradeAnswer, runReference } from '../skills/vizintent/scripts/evals.mjs'

const $=id=>document.getElementById(id)
const json=value=>JSON.stringify(value,null,2)
const tasks={all:'All tasks',select:'Selection',author:'Authoring',review:'Review'}
const skills=[
  ['vizintent','Selection','Choose a visual and explain the strongest alternative.'],
  ['vizintent-author','Authoring','Build a portable plan or a rendered artifact.'],
  ['vizintent-review','Review','Audit an existing visualization and prioritize fixes.']
]

export function evaluationBrowser(esc,dialog,save){
  const split=()=>$('benchSplit').value||undefined
  const list=$('benchList')
  let group='all',id='target-svg',tab='checks',report,url
  const reference=new Map(),answers={},source={}
  function replay(){
    for(const c of evaluationCases(split())){
      const run=runReference(c.id)
      reference.set(c.id,run)
      answers[c.id]=run.answer
      source[c.id]='Reference replay'
    }
    $('benchOnly').checked=false
    $('benchFind').value=''
    tab='checks'
    update()
  }
  function update(){
    const cases=evaluationCases(split())
    report=gradeAnswers(Object.fromEntries(cases.map(c=>[c.id,answers[c.id]])),split())
    const scores=new Map(report.results.map(s=>[s.id,s]))
    $('benchScores').innerHTML=Object.entries(tasks).map(([key,name])=>{
      const {total,passed}=key==='all'?report:report.byTask[key]
      return '<button data-task="'+key+'" aria-pressed="'+(key===group)+'"><span>'+name+'</span><b>'+passed+' <small>/ '+total+'</small></b>'+
        '<span class="benchBar"><i style="width:'+(100*passed/total)+'%"></i></span></button>'
    }).join('')
    const query=$('benchFind').value.toLowerCase().trim()
    const matches=cases.filter(c=>(group==='all'||group===c.task)&&(!$('benchOnly').checked||!scores.get(c.id).pass)&&
      (c.id+' '+c.prompt).toLowerCase().includes(query))
    const current=matches.find(c=>c.id===id)??matches[0]
    id=current?.id
    const scroll=list.scrollTop
    list.innerHTML=matches.map(c=>{
      const pass=scores.get(c.id).pass
      return '<button data-case="'+c.id+'" aria-pressed="'+(c===current)+'"><span><b>'+esc(c.id.replaceAll('-',' '))+'</b><small>'+tasks[c.task]+' · '+c.split+'</small></span>'+
        '<span class="benchMark '+(pass?'':'miss')+'" aria-label="'+(pass?'Pass':'Fail')+'">'+(pass?'✓':'×')+'</span></button>'
    }).join('')||'<p>No matching cases.</p>'
    list.scrollTop=scroll
    const chosen=list.querySelector('[aria-pressed=true]')
    if(chosen&&(chosen.offsetTop<scroll||chosen.offsetTop+chosen.offsetHeight>scroll+list.clientHeight))list.scrollTop=chosen.offsetTop
    $('benchBody').hidden=!current
    const modes=new Set(cases.map(c=>source[c.id]))
    const status=$('benchStatus')
    $('benchMode').textContent=(modes.size===1?source[cases[0].id]:'Mixed results')+' · '+report.passed+'/'+report.total+' passed'
    status.textContent=''
    if(!current){
      status.textContent='No matching cases'
      return
    }
    const score=scores.get(id),ref=reference.get(id)
    const isRef=source[id]==='Reference replay'
    const effective=answers[id]
    status.textContent=source[id]+' · '+(score.pass?'Pass':'Fail')
    status.classList.toggle('miss',!score.pass)
    $('benchTitle').textContent=current.prompt
    $('benchInput').textContent=json(evaluationPrompts(split()).find(c=>c.id===id))
    $('benchAnswer').value=json(effective??{})
    $('benchError').textContent=''
    $('benchReference').innerHTML='<p>'+ref.tools.map(esc).join(' → ')+'</p><pre>'+esc(json({expected:current.expected,answer:ref.answer,request:current.reference}))+'</pre>'
    if(ref.artifact)$('benchReference').innerHTML+='<details><summary>Generated '+esc(ref.answer.format.toUpperCase())+'</summary><pre>'+esc(ref.artifact)+'</pre></details>'
    const checks=$('benchChecks')
    checks.innerHTML='<p>'+esc(current.why)+'</p><div class="benchGrid"><table><thead><tr><th>Check</th><th>Expected</th><th>Received</th></tr></thead><tbody>'+
      score.checks.map(row=>'<tr><th scope="row">'+esc(row.name)+'</th><td>'+esc(row.expected)+'</td><td class="'+(row.pass?'match':'miss')+'">'+
        (row.pass?'✓ ':'× ')+esc(row.actual)+'</td></tr>').join('')+'</tbody></table></div>'
    if(url)URL.revokeObjectURL(url)
    if(isRef&&ref.answer.format==='svg'){
      const img=new Image()
      img.alt=ref.spec.accessibility.longDescription
      url=URL.createObjectURL(new Blob([ref.artifact],{type:'image/svg+xml'}))
      img.src=url
      checks.firstChild.after(img)
    }
    if(current.expected.decision==='clarify')checks.innerHTML+='<p>Review the wording yourself. Scoring only checks for a clarification decision and nonempty question.</p>'
    if(current.task==='review')checks.innerHTML+='<p>Scoring compares error and warning IDs. Human review remains necessary.</p>'
    switchTab(tab)
  }
  function switchTab(key){
    tab=key
    for(const b of $('benchTabs').children)b.setAttribute('aria-pressed',String(b.dataset.show===key))
    for(const [show,section] of Object.entries({checks:'benchChecks',answer:'benchEditor',input:'benchInput',reference:'benchReference'}))$(section).hidden=show!==key
  }
  $('benchTabs').onclick=e=>{if(e.target.dataset.show)switchTab(e.target.dataset.show)}
  $('benchScores').onclick=e=>{
    const b=e.target.closest('[data-task]')
    if(!b)return
    group=b.dataset.task
    tab='checks'
    update()
    $('benchScores').querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  list.onclick=e=>{
    const b=e.target.closest('[data-case]')
    if(!b)return
    id=b.dataset.case
    tab='checks'
    update()
    list.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  $('benchOnly').onchange=$('benchFind').oninput=update
  $('benchSplit').onchange=()=>{
    group='all'
    $('benchOnly').checked=false
    $('benchFind').value=''
    if(evaluationCases(split()).some(c=>!reference.has(c.id)))replay()
    else update()
  }
  $('benchGrade').onclick=()=>{
    try{
      const candidate=JSON.parse($('benchAnswer').value)
      const result=gradeAnswer(id,candidate)
      if(!result.pass&&result.checks[0].name==='Answer format')throw Error('Invalid answer shape. See Reference for an example.')
      answers[id]=candidate
      source[id]='Edited answer'
      tab='checks'
      update()
    }catch(e){$('benchError').textContent=e.message}
  }
  $('benchRestore').onclick=()=>{
    answers[id]=reference.get(id).answer
    source[id]='Reference replay'
    tab='checks'
    update()
  }
  $('benchRun').onclick=replay
  $('benchPrompts').onclick=()=>save(json(evaluationPrompts(split())),'prompts.json')
  $('benchReport').onclick=()=>save(json({...report,results:report.results.map(r=>({...r,source:source[r.id]}))}),'scores.json')
  $('benchLoad').onclick=()=>{
    dialog('Score agent answers','<p>Paste an object keyed by case ID for the current split. Missing answers count as failures. The prompts download omits reference answers. Data stays in this tab.</p>'+
      '<label for="benchPaste">Answers · JSON</label><textarea id="benchPaste" spellcheck="false"></textarea><p id="benchProblem" role="alert"></p>'+
      '<div class="row"><a href="https://github.com/TriunaLabs/vizintent/blob/main/docs/EVALUATIONS.md" target="_blank" rel="noopener">Answer formats ↗</a><button class="primary" id="benchApply">Score split</button></div>')
    $('benchPaste').placeholder='{"order-trend":{"decision":"recommend","visual":"line","fields":{"time":"month","value":"orders"}}}'
    $('benchApply').onclick=()=>{
      try{
        if($('benchPaste').value.length>1000000)throw Error('Use up to one million characters.')
        const submissions=JSON.parse($('benchPaste').value)
        gradeAnswers(submissions,split())
        for(const c of evaluationCases(split())){
          answers[c.id]=submissions[c.id]
          source[c.id]='Submitted answers'
        }
        $('benchFind').value=''
        $('benchOnly').checked=false
        group='all'
        tab='checks'
        update()
        $('modal').close()
      }catch(e){$('benchProblem').textContent=e.message.slice(0,240)}
    }
  }
  $('benchSkills').onclick=()=>dialog('Choose a skill',
    skills.map(([key,name,detail])=>'<section><h3><a href="https://github.com/TriunaLabs/vizintent/tree/main/skills/'+key+'" target="_blank" rel="noopener">'+name+' ↗</a></h3><p>'+detail+'</p><code>npx skills add TriunaLabs/vizintent --skill '+key+'</code></section>').join(''))
  return {open(){if(!report)replay()}}
}
