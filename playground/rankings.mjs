import './rankings.css'
import { compareRankings,rankingMarkdown,rankingRequest } from '../skills/vizintent/scripts/benchmarks.mjs'
import {specify,render} from '../skills/vizintent/scripts/api.mjs'

const $=id=>document.getElementById(id)
const json=value=>JSON.stringify(value,null,2)
const families={charts:'Chart',diagrams:'Diagram',sparklines:'Sparkline'}
const names={deterministic:'Deterministic',laya:'LAYA'}
export function rankingBrowser(esc,dialog,save){
  let report,other,rows=[],active='r047',urls=[],sides=[],changed
  const votes=new Map(),randomize=new Map()
  const reversed=()=>$('rankOrder').value==='reversed'
  const blind=()=>$('rankBlind').checked
  const key=()=>report.order+'-'+active
  function refresh(){
    const filter={family:$('rankFamily').value||undefined,split:$('rankSplit').value||undefined}
    report=compareRankings(filter,reversed()?'reversed':undefined)
    other=compareRankings(filter,reversed()?undefined:'reversed')
    changed=new Set(report.rows.filter((r,i)=>r.laya[0]!==other.rows[i].laya[0]).map(r=>r.id))
    const s=report.summary
    const stat=(title,value,model='')=>'<div class="'+model+'"><span>'+title+'</span><b>'+value+' <small>/ '+s.total+'</small></b><i><span style="width:'+100*value/s.total+'%"></span></i></div>'
    $('rankStats').innerHTML=stat('Rules matched target',s.deterministic.top1)+stat('LAYA matched target',s.laya.top1,'model')+
      stat('Different picks',s.disagreements)+stat('Sensitive to order',changed.size)
    filterCases()
  }
  function filterCases(){
    const focus=$('rankFocus').value
    rows=report.rows.filter(r=>{
      const a=r.deterministic[0],b=r.laya[0]
      return !focus||({different:a!==b,same:a===b,changed:changed.has(r.id),rules:a!==b&&a===r.expected,laya:a!==b&&b===r.expected})[focus]
    })
    if(!rows.some(c=>c.id===active))active=rows[0]?.id
    $('rankJump').innerHTML=rows.map((r,i)=>'<option value="'+r.id+'">'+(i+1)+' / '+rows.length+' · '+esc(r.question)+'</option>').join('')
    show()
  }
  function show(){
    for(const url of urls)URL.revokeObjectURL(url)
    urls=[]
    const r=rows.find(row=>row.id===active)
    for(const id of ['rankPrev','rankJump','rankNext'])$(id).disabled=!r||rows.length===1
    for(const id of ['rankMeta','rankPair','rankVote','rankDetails'])$(id).hidden=!r
    if(!r){
      $('rankCase').textContent='No matching cases'
      $('rankQuestion').textContent='Choose another filter to see more questions.'
      return
    }
    $('rankJump').value=r.id
    const data=rankingRequest(r.shape)
    const lookup=k=>r.candidates.find(c=>c.key===k)
    const same=r.deterministic[0]===r.laya[0]
    $('rankCase').textContent=families[r.family]+' · '+r.split+' · '+r.id+' · '+r.candidates.length+' eligible visuals'
    $('rankQuestion').textContent=r.question
    $('rankRows').textContent=json(data)
    $('rankDetails').open=false
    $('rankMeta').innerHTML=blind()?'Engine names and target hidden. Choose the more useful visual.':
      '<span>Design target · <strong>'+esc(lookup(r.expected).title)+'</strong></span><span>'+(same?'Same pick':'Different picks')+'</span>'+
      (changed.has(r.id)?'<b>LAYA changed with order</b>':'<span>LAYA kept its pick</span>')
    if(!randomize.has(key()))randomize.set(key(),Math.random()<.5)
    sides=['deterministic','laya']
    if(blind()&&randomize.get(key()))sides.reverse()
    $('rankPair').innerHTML=sides.map((engine,i)=>{
      const choice=lookup(r[engine][0])
      const plan=specify({...data,prefer:choice.key})
      const svg=render(plan,data.rows)
      const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
      urls.push(url)
      const list=r[engine].map(k=>'<li>'+esc(lookup(k).title)+(k===r.expected?' · target':'')+'</li>').join('')
      return '<article class="'+(blind()?'hiddenKey':engine==='laya'?'model':'')+'">'+
        '<div class="rankEngine">'+(blind()?'Option '+(i+1):engine==='laya'?'LAYA · recorded':'Deterministic rules')+'</div>'+
        '<div class="row"><h3>'+esc(choice.title)+'</h3>'+(!blind()&&choice.key===r.expected?'<span class="rankHit">Matches target</span>':'')+'</div>'+
        '<img src="'+url+'" alt="'+esc(plan.accessibility.longDescription)+'">'+
        '<p>'+esc(choice.description)+'</p>'+
        (blind()?'':'<details><summary>Full ranking</summary><ol>'+list+'</ol></details>')+'</article>'
    }).join('')
    for(const button of $('rankVote').querySelectorAll('button[data-vote]')){
      const v=button.dataset.vote
      if(v==='0'||v==='1'){
        button.textContent=blind()?'Option '+(+v+1):names[sides[+v]]
        button.disabled=same
      }
    }
    markVote()
  }
  function markVote(){
    const choice=votes.get(key())
    for(const btn of $('rankVote').querySelectorAll('button[data-vote]')){
      const v=btn.dataset.vote
      btn.setAttribute('aria-pressed',String(choice?.vote===(sides[v]??v)))
    }
    $('rankNotice').textContent=choice?'Vote saved in this tab':''
    $('rankVotes').disabled=!votes.size
    $('rankVotes').textContent='Export votes ('+votes.size+')'
  }
  for(const btn of $('rankVote').querySelectorAll('button[data-vote]'))btn.onclick=()=>{
    const v=btn.dataset.vote
    votes.set(key(),{id:active,order:report.order,vote:sides[v]??v,hidden:blind(),display:[...sides]})
    markVote()
  }
  $('rankVotes').onclick=()=>save(json({schema:'vizintent-preferences/1',version:report.version,votes:[...votes.values()]}),'preferences.json')
  $('rankDownload').onclick=()=>save(json({...report,changedWithOrder:[...changed]}),'comparison.json')
  $('rankMD').onclick=()=>save(rankingMarkdown(report),'comparison.md','text/markdown')
  for(const id of ['rankSplit','rankFamily','rankOrder'])$(id).onchange=refresh
  $('rankBlind').onchange=()=>{
    for(const o of $('rankFocus').options)if(['rules','laya'].includes(o.value))o.disabled=blind()
    if(blind()&&['rules','laya'].includes($('rankFocus').value))$('rankFocus').value=''
    filterCases()
  }
  $('rankFocus').onchange=filterCases
  $('rankJump').onchange=()=>{active=$('rankJump').value;show()}
  function step(n){active=rows[(rows.findIndex(r=>r.id===active)+n+rows.length)%rows.length].id;show()}
  $('rankPrev').onclick=()=>step(-1)
  $('rankNext').onclick=()=>step(1)
  $('rankGuide').onclick=()=>dialog('How to read the comparison',
    '<p>There are 309 synthetic questions in 85 groups. Every eligible option gets one question designed for it. These targets describe a design intent and are not user ratings.</p>'+
    '<p>Rules see fields and facts. Their first pick stays fixed within a group. LAYA also reads the question and eligible visual descriptions. Top 1 counts first picks matching the target. Open the full ranking to see where the other options landed.</p>'+
    '<p>We ran LAYA locally twice. Original sorts by visual key. Reversed flips that order. Sensitive cases changed their first pick. No model runs in your browser.</p>'+
    '<p>Family, split and order change the scores and downloads. Browse narrows only the viewer. Hide answers shuffles the sides and hides the engine labels. Votes remain local.</p>'+
    '<a href="https://github.com/TriunaLabs/vizintent/blob/main/docs/RANKING.md" target="_blank" rel="noopener">Read the experiment guide ↗</a>')
  return {open(id){
    if(id){
      for(const k of ['rankFamily','rankSplit','rankFocus'])$(k).value=''
      active=id
    }
    refresh()
  }}
}
