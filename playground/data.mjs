import './data.css'
import {createDataExplorer,renderDataTable,inlineSparkline} from '../skills/vizintent/scripts/data-explorer.mjs'
import {sampleAccounts,accountConfig,months,segments,accountPeriod} from '../skills/vizintent/scripts/accounts.mjs'

const $=id=>document.getElementById('dx'+id)
const count=n=>n.toLocaleString('en-US')
const money=n=>'$'+count(n)
const compact=n=>n<10000?money(n):'$'+new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(n)
const rate=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
const columns=[
  {field:'account',label:'Account',secondary:'id'},
  {field:'region',label:'Region',secondary:'state'},
  {field:'segment',label:'Segment'},
  {field:'revenue',label:'Revenue',format:money},
  {field:'target',label:'Target',format:money},
  {field:'attainment',label:'To target',format:v=>v.toFixed(1)+'%'},
  {series:months,label:'Jan – Dec'}
]

export function dataBrowser(esc,icon,dialog){
  const panel=document.getElementById('dataPanel')
  let rows,view,page,period='Year',timer,starting=false
  for(const month of months)$('Period').add(new Option(month+' 2026',month))
  for(const segment of segments)$('Segment').add(new Option(segment,segment))
  for(const {field,label} of columns)if(field)$('Sort').add(new Option(label,field))

  function overview(){
    const {sums:s,matched,query:q,total}=page
    const gap=s.revenue-s.target
    const term=period==='Year'?'Full year':period+' 2026'
    const kpi=(key,label,value,note,style='')=>'<div><span>'+icon(key)+label+'</span><strong class="'+style+'">'+value+'</strong><small>'+note+'</small></div>'
    $('Kpis').innerHTML=kpi('grid','Matching accounts',count(matched),'of '+count(total)+' accounts')+
      kpi('trend','Revenue',money(s.revenue),term)+kpi('compare','Target',money(s.target),term)+
      kpi('mini','To target',rate(s.revenue,s.target),!matched?'No matches':gap===0?'Target met':money(Math.abs(gap))+(gap<0?' below':' above'),matched&&gap<0?'dx-low':'dx-high')
    $('Trail').hidden=!q.path.length
    $('Trail').innerHTML=['All accounts',...q.path].map((v,i)=>
      i===q.path.length?'<strong>'+esc(v)+'</strong>':'<button class="link" data-depth="'+i+'">'+esc(v)+'</button><span aria-hidden="true">/</span>').join('')
    $('Export').disabled=!matched
    trend()
    bars()
  }

  function trend(){
    const {sums:s,matched}=page
    const values=months.map(m=>s[m]),target=s.annualTarget/12
    const note=$('Hover')
    note.textContent=period==='Year'?'Choose a month to filter the dashboard.':'Showing '+period+'. Choose it again to see the full year.'
    if(!matched){
      $('Line').innerHTML='<div class="dx-none">No matching accounts</div>'
      note.textContent='Try removing a filter or returning to all accounts.'
      return
    }
    const top=Math.max(...values,target,1)*1.10
    const bottom=Math.min(...values,target)*.76
    const y=v=>100-100*(v-bottom)/(top-bottom)
    const x=i=>100*(i+.5)/12
    const points=values.map((v,i)=>x(i)+','+y(v)).join(' ')
    const grid=[0,1,2,3].map(i=>'<span style="top:'+i*100/3+'%"><b>'+compact(Math.round(top-i*(top-bottom)/3))+'</b></span>').join('')
    $('Line').innerHTML='<div class="dx-grid" aria-hidden="true">'+grid+
      '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="dxWash" x2="0" y2="1"><stop stop-color="#32a282" stop-opacity=".24"/><stop offset="1" stop-color="#32a282" stop-opacity=".015"/></linearGradient></defs>'+
      '<polygon points="'+x(0)+',100 '+points+' '+x(11)+',100" fill="url(#dxWash)"/>'+
      '<line x1="0" x2="100" y1="'+y(target)+'" y2="'+y(target)+'" stroke="#b26931" stroke-width="1.6" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>'+
      '<polyline points="'+points+'" fill="none" stroke="#10745c" stroke-width="2.7" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg></div>'+
      '<div class="dx-months">'+months.map((m,i)=>{
        const title=m+' · '+money(s[m])+' revenue · '+money(target)+' target'
        return '<button data-month="'+m+'" aria-label="'+title+'" aria-pressed="'+(m===period)+'" style="--point:'+y(s[m])+'%"><i></i><span>'+m+'</span></button>'
      }).join('')+'</div>'
    const original=note.textContent
    for(const btn of $('Line').querySelectorAll('button')){
      btn.onfocus=btn.onpointerenter=()=>note.textContent=btn.getAttribute('aria-label')
      btn.onblur=btn.onpointerleave=()=>note.textContent=original
    }
  }
  function bars(){
    const {level,matched,query:q}=page
    $('Back').hidden=!q.path.length
    $('GroupTitle').textContent=level?'Revenue by '+level:'Account performance'
    $('GroupHelp').textContent=level?'Choose a bar to drill down.':'Open an account below to see its monthly results.'
    if(!matched){
      $('Bars').innerHTML='<div class="dx-none">No matching accounts</div>'
      $('GroupHelp').textContent='Adjust the filters to see a breakdown.'
      return
    }
    if(!level){
      const {revenue,target}=page.sums
      $('Bars').innerHTML='<div class="dx-leaf"><strong>'+esc(q.path.join(' · '))+'</strong>'+
        '<p>'+count(matched)+' accounts generated '+money(revenue)+' against a target of '+money(target)+'.</p></div>'
      return
    }
    const largest=Math.max(...page.groups.map(g=>g.sums.revenue),1)
    $('Bars').innerHTML=[...page.groups].sort((a,b)=>b.sums.revenue-a.sums.revenue).map(g=>{
      const label=g.value+' · '+count(g.count)+' accounts · '+money(g.sums.revenue)
      return '<button data-group="'+esc(g.value)+'" aria-label="'+esc(g.value)+' '+compact(g.sums.revenue)+' · Drill into '+esc(label)+'" title="'+esc(label)+'"><span>'+esc(g.value)+'</span>'+
        '<i><b style="width:'+100*g.sums.revenue/largest+'%"></b></i><strong>'+compact(g.sums.revenue)+'</strong>'+icon('down')+'</button>'
    }).join('')
  }
  function show(next,tableOnly=false){
    page=next
    const {query:q,matched,pages,rows:visible}=page
    if(!tableOnly)overview()
    $('Size').value=q.pageSize
    $('Page').value=q.page
    $('Page').max=Math.max(pages,1)
    $('Page').disabled=!pages
    $('Pages').textContent='of '+count(Math.max(pages,1))
    const start=(q.page-1)*q.pageSize
    $('Count').textContent=$('Position').textContent=matched?count(start+1)+'–'+count(start+visible.length)+' of '+count(matched):'0 matches'
    $('Prev').disabled=$('PreviousBottom').disabled=q.page<=1
    $('Next').disabled=$('NextBottom').disabled=q.page>=pages
    $('Sort').value=q.sort.column
    $('Dir').textContent=q.sort.direction==='desc'?'Descending ↓':'Ascending ↑'
    const table=$('Table')
    table.innerHTML=renderDataTable(page,{key:'id',detail:'account',columns,caption:'Matching sales accounts. Choose a name for monthly details.'})
    for(const [i,tr] of [...table.querySelectorAll('tbody tr')].entries()){
      if(!visible[i])break
      const row=visible[i]
      tr.classList.toggle('dx-below',row.status==='Below target')
      tr.querySelector('button').setAttribute('aria-label','Details for '+row.account+' '+row.id)
      const pct=tr.querySelector('[data-field="attainment"]')
      pct.innerHTML='<span>'+pct.textContent+'</span>'
    }
  }
  function changePeriod(value){
    if(value===period)return
    const q=view.save()
    period=value
    $('Period').value=value
    view=createDataExplorer(value==='Year'?rows:accountPeriod(rows,value),accountConfig)
    show(view.restore({...q,page:1,selected:null}))
  }
  function apply(){
    clearTimeout(timer)
    if(!$('Min').reportValidity())return
    const filters={}
    if($('Segment').value)filters.segment=[$('Segment').value]
    if($('Status').value)filters.status=[$('Status').value]
    const min=$('Min').value
    show(view.update({search:$('Search').value,filters,ranges:min?{revenue:{min:Number(min)}}:{}}))
  }
  function reset(){
    clearTimeout(timer)
    for(const id of ['Search','Segment','Status','Min'])$(id).value=''
    if(period!=='Year'){
      $('Period').value=period='Year'
      view=createDataExplorer(rows,accountConfig)
    }
    show(view.reset())
  }
  $('Reset').onclick=reset
  $('Search').oninput=$('Min').oninput=()=>{clearTimeout(timer);timer=setTimeout(apply,160)}
  $('Segment').onchange=$('Status').onchange=apply
  $('Period').onchange=e=>changePeriod(e.target.value)
  $('Line').onclick=e=>{
    const month=e.target.closest('[data-month]')?.dataset.month
    if(!month)return
    changePeriod(period===month?'Year':month)
    $('Line').querySelector('[data-month="'+month+'"]').focus({preventScroll:true})
  }
  function drill(next){
    show(next)
    $('GroupTitle').focus({preventScroll:true})
  }
  $('Bars').onclick=e=>{
    const el=e.target.closest('[data-group]')
    if(el)drill(view.drill(el.dataset.group))
  }
  $('Back').onclick=()=>drill(view.back())
  $('Trail').onclick=e=>{
    const el=e.target.closest('[data-depth]')
    if(el)drill(view.back(Number(el.dataset.depth)))
  }
  function move(n,bottom=false){
    show(view.page(n),true)
    if(bottom){
      $('Count').closest('h2').scrollIntoView({block:'start'})
      $('Page').focus({preventScroll:true})
    }
  }
  $('Prev').onclick=()=>move(page.query.page-1)
  $('Next').onclick=()=>move(page.query.page+1)
  $('PreviousBottom').onclick=()=>move(page.query.page-1,true)
  $('NextBottom').onclick=()=>move(page.query.page+1,true)
  $('Page').onchange=e=>move(Math.max(1,Math.min(page.pages,Math.floor(Number(e.target.value))||1)))
  $('Page').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
  $('Size').onchange=e=>show(view.pageSize(Number(e.target.value)),true)
  function sortBy(key){
    const old=page.query.sort
    const direction=key===old.column?(old.direction==='asc'?'desc':'asc'):['revenue','target','attainment'].includes(key)?'desc':'asc'
    show(view.sort(key,direction),true)
  }
  $('Sort').onchange=e=>sortBy(e.target.value)
  $('Dir').onclick=()=>sortBy(page.query.sort.column)
  $('Table').onclick=e=>{
    const b=e.target.closest('button')
    if(b?.dataset.sort){
      sortBy(b.dataset.sort)
      $('Table').querySelector('[data-sort="'+b.dataset.sort+'"]').focus({preventScroll:true})
      return
    }
    const trigger=e.target.closest('tr')?.querySelector('[data-detail]')
    const id=trigger?.dataset.detail
    if(!id||window.getSelection()?.type==='Range')return
    trigger.focus({preventScroll:true})
    const r=view.select(id).selected
    const annual=months.reduce((n,m)=>n+r[m],0)
    const target=r.annualTarget/12
    dialog(r.account,'<p>'+esc([id,r.region,r.state,r.segment].join(' · '))+'</p>'+
      '<h3>2026 revenue · '+money(annual)+' of '+money(r.annualTarget)+'</h3>'+
      '<div class="dx-detail">'+inlineSparkline(months.map(m=>r[m]),'Jan – Dec')+'</div>'+
      '<table class="dx-breakdown"><caption>Monthly results in USD</caption><thead><tr><th>Month</th><th>Revenue</th><th>Target</th><th>To target</th></tr></thead><tbody>'+
      months.map(m=>'<tr'+(period===m?' class="dx-active"':'')+'><td>'+m+'</td><td>'+money(r[m])+'</td><td>'+money(target)+'</td><td>'+rate(r[m],target)+'</td></tr>').join('')+'</tbody></table>')
    document.getElementById('modal').addEventListener('close',()=>view.select(null),{once:true})
  }
  $('Help').onclick=()=>dialog('Explore the sample accounts',
    '<p>These 50,000 fictional accounts have twelve months of sales. Each monthly target is a twelfth of the annual target. Performance compares revenue and target for the chosen period.</p>'+
    '<p>Choose a month on the line to update totals, bars and the table. The trend and sparklines always show all twelve months for the matching accounts. Each sparkline uses its own range. Choose a region, state and segment in turn to narrow the table.</p>'+
    '<p>Search by name, ID, state or region. Select a column heading to sort all matches. Open a name for exact monthly values. Export CSV includes every matching account in the current order.</p>'+
    '<a href="https://github.com/TriunaLabs/vizintent/blob/main/docs/DATA-EXPLORER.md" target="_blank" rel="noopener">Data Explorer API ↗</a>')
  $('Export').onclick=()=>{
    const before=view.save()
    const keys=accountConfig.columns
    const parts=['period,'+keys.join(',')+'\r\n']
    const cell=value=>typeof value==='string'?'"'+value.replaceAll('"','""')+'"':value
    try{
      for(let p=1;p<=Math.ceil(page.matched/500);p++){
        const batch=view.update({page:p,pageSize:500})
        parts.push(batch.rows.map(r=>[period,...keys.map(k=>cell(r[k]))].join(',')+'\r\n').join(''))
      }
    }finally{view.restore(before)}
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(parts,{type:'text/csv;charset=utf-8'}))
    a.download='vizintent-accounts-'+period.toLowerCase()+'.csv'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
  return {
    open(){
      for(const el of document.querySelectorAll('main'))el.hidden=el!==panel
      for(const b of document.querySelectorAll('header nav button'))b.setAttribute('aria-pressed',String(b.id==='eventNav'))
      if(!starting){
        starting=true
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          rows=sampleAccounts()
          view=createDataExplorer(rows,accountConfig)
          show(view.snapshot())
          $('Loading').hidden=true
          $('Ready').hidden=false
        }))
      }
    },
    leave(){panel.hidden=true}
  }
}
