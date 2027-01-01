import {csvFormat,csvParse,tsvParse} from 'd3'
import {catalog,recommend} from '../skills/vizintent/scripts/index.mjs'

import {questions} from './spark-samples.mjs'

const $=s=>document.querySelector(s)
const goals={
  sparklines:Object.keys(questions),
  charts:['trend','compare','composition','rank','change','matrix','relationship','distribution','flow','lookup'],
  diagrams:['process','handoffs','sequence','decisions','architecture','connections','data-flow','dependencies','allowed-transitions','observed-transitions','hierarchy','reporting','schema','schedule','chronology','journey','causes','lookup']
}
const automaticRoles={
  charts:['time','value','series','category','target','threshold','critical','low','high','stdDev','x','y','size','from','to'],
  sparklines:['time','value','series','target','threshold','critical','low','high','stdDev'],
  diagrams:['step','order','owner','start','end','time','from','to','label']
}
const automaticFacts={
  charts:['parts','additive','observations','measured-flow'],
  sparklines:['additive'],
  diagrams:['messages','branching','states','observed-events','authoritative-rules','components','payloads','prerequisites','reporting-lines','hierarchical']
}
export const explanations={
  parts:'Values are nonnegative parts of a whole',additive:'Values can be added',absolute:'Absolute totals matter',
  'measured-flow':'Values measure link volumes',observations:'Rows are individual observations',deltas:'Values are signed changes',
  'authoritative-rules':'A policy defines the permitted transitions',states:'Links represent state transitions',
  'observed-events':'The source is an event log',handoffs:'The owner changes across steps',messages:'Each row is a message',
  components:'Nodes are system components',payloads:'Labels identify transferred data',branching:'The process has conditional paths',
  prerequisites:'Links represent prerequisites','reporting-lines':'Edges show who reports to whom',hierarchical:'Links describe a hierarchy',
  entities:'Nodes are data entities',experience:'The source records user experiences','single-effect':'All causes relate to one effect'
}
export function parse(raw,kind){
  const text=raw.trim()
  if(!text||text.length>300000)throw Error('Enter up to 300,000 characters of data.')
  let data
  if(kind==='steps')data=text.split(/\r?\n/).filter(s=>s.trim()).map((s,i)=>{
    const fields=s.split(':')
    return fields.length<2?{Order:i+1,Stage:s.trim()}:{Order:i+1,Team:fields.shift().trim(),Stage:fields.join(':').trim()}
  })
  else if(text.startsWith('['))data=JSON.parse(text)
  else{
    const parseRows=text.split('\n')[0].includes('\t')?tsvParse:csvParse
    data=parseRows(text)
    if(new Set(data.columns).size!==data.columns.length)throw Error('Give each column a unique name.')
    for(const row of data)for(const k of data.columns){
      const val=row[k].trim()
      row[k]=val===''?null:/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(val)?Number(val):val
    }
  }
  if(!data.length||data.length>500)throw Error('Use 1 to 500 rows with a header or a JSON array of objects.')
  for(const r of data){
    if(!r||Array.isArray(r)||typeof r!=='object'||Object.values(r).some(v=>v!==null&&typeof v==='object'))throw Error('Each row must be a flat object.')
    if(Object.keys(r).some(k=>!k.trim()||['constructor','__proto__','prototype'].includes(k)))throw Error('Choose simple, nonempty column names.')
  }
  return Array.from(data)
}
function guess(keys,rows,role,spark){
  const aliases={time:'date|month|week|year|timestamp',series:'channel|group|region',category:'name|product|type|branch',owner:'team|person',order:'position|step|index',step:'stage|task|action',label:'message|event|action|payload',from:'source|sender|before|parent',to:'target|after|child|recipient',end:'finish'}
  if(spark)Object.assign(aliases,{time:'date|week|month|year|day|match|period|timestamp',series:'store|channel|team|group|region',
    target:'goal|benchmark|conceded',threshold:'warning|limit',critical:'criticalThreshold',low:'lower|min',high:'upper|max',stdDev:'std[ _-]?dev|sd|standard[ _-]?deviation',value:'mean|actual|reading'})
  if (role==='step' && keys.includes('Stage'))return 'Stage'
  const match=keys.find(k=>new RegExp('^('+role+'|'+(aliases[role]||role)+')$','i').test(k))
  if(match)return match
  const nums=keys.filter(k=>rows.some(row=>typeof row[k]==='number'))
  if(spark&&role==='value'){
    const mapped=['time','series','target','threshold','critical','low','high','stdDev'].map(k=>guess(keys,rows,k,true))
    const remaining=nums.filter(k=>!mapped.includes(k))
    return remaining.length===1?remaining[0]:undefined
  }
  if(role==='value'&&nums.length===1)return nums[0]
  if(['x','y','size'].includes(role))return nums[['x','y','size'].indexOf(role)]
  if(role==='category'&&keys.length===2)return keys.find(k=>!nums.includes(k))
}
const names={...questions,auto:'Pick from inputs',monitor:'Compare references','spark-monitor':'Compare references',stdDev:'Standard deviation'}
const title=s=>names[s]??s[0].toUpperCase()+s.slice(1).replaceAll('-',' ')
export function editor({family,source,view,edit,dialog,esc,options,apply}){
  const diagram=family==='diagrams', spark=family==='sparklines'
  const raw=edit?csvFormat(source.rows):''
  const list=[...goals[family],...(diagram?[]:[spark?'spark-monitor':'monitor']),'auto']
  const defaultGoal=edit||view.intent==='auto'?view.intent:spark?'spark-trend':diagram?'process':'compare'
  dialog(edit?'View & edit data':'Import your data',
    '<p>Paste CSV with headers or a JSON array of rows. Up to 500 rows, processed in this tab.</p>'+
    (view.intent==='auto'?'<p>Map the fields you want available. You can switch them on and off in the playground.</p>':'')+
    (spark?'<p>Use one row per period and series. A numeric target is optional for trends and volume. Leave missing readings blank.</p>':'')+
    (diagram?'<label>Input format<select id="format"><option value="data">CSV or JSON</option><option value="steps">Process description · one step per line</option></select></label>':'')+
    '<input type="file" id="file" aria-label="Choose local data file" accept=".csv,.tsv,.txt,.json"><label for="raw">Source data</label><textarea id="raw" spellcheck="false"></textarea>'+
    '<label>Question<select id="goal">'+options(list.map(title),Math.max(0,list.indexOf(defaultGoal)))+'</select></label>'+
    '<div id="map"></div><p id="error" role="alert"></p><button class="primary" id="apply">Apply data</button>')
  const input=$('#raw')
  input.value=raw
  input.placeholder=spark?'Day,Store,Orders,Goal\n1,North,40,45\n2,North,49,45':diagram?'Step,Stage,Team\n1,Receive,Desk\n2,Inspect,Stock':'Product,Orders\nHeadphones,70\nSpeakers,35'
  function error(e){$('#error').textContent=e.message}
  const goal=()=>list[+$('#goal').value]
  const read=()=>parse(input.value,$('#format')?.value)
  function refresh(){
    $('#map').replaceChildren()
    $('#error').textContent=''
    if(!input.value.trim())return
    try{
      const data=read(), keys=Array.from(new Set(data.flatMap(r=>Object.keys(r))))
      const rules=catalog().filter(c=>spark?c.family==='sparklines':Object.hasOwn(c.intents,goal())&&c.family!=='alternatives')
      const auto=goal()==='auto'
      const roles=auto?automaticRoles[family]:Array.from(new Set(rules.flatMap(c=>Object.values(c.mapping).map(k=>k.replace('?','')))))
      const facts=auto?automaticFacts[family]:Array.from(new Set(rules.flatMap(c=>[...c.requires??[],...c.byIntent?.[goal()]??[],...(c.adjust??[]).map(x=>x[0])]))).filter(f=>explanations[f])
      const preset=edit&&(spark||view.intent===goal())&&!view.prepare
      $('#map').innerHTML='<h3>'+data.length+' rows · '+keys.length+' fields</h3>'+(roles.length?'<p>Match relevant fields. Leave unused roles blank.</p>':'')+
        '<div class="fields">'+roles.map(k=>{
          const suggested=guess(keys,data,k,spark||(!diagram&&(auto||goal()==='monitor')))
          const match=preset&&keys.includes(view.fields[k])?view.fields[k]:
            auto&&['x','y','size','category','to','step','order'].includes(k)&&!diagram?keys.find(n=>n.toLowerCase()===k.toLowerCase()):
            auto&&diagram&&k==='order'&&suggested?.toLowerCase()==='step'?undefined:suggested
          return '<label>'+title(k)+'<select data-role="'+k+'">'+options(['Unused',...keys],keys.indexOf(match)+1)+'</select></label>'
        }).join('')+'</div><div class="checks">'+facts.map(f=>'<label><input type="checkbox" value="'+f+'" '+(preset&&view.facts.includes(f)?'checked':'')+'> '+esc(explanations[f])+'</label>').join('')+'</div>'
    }catch(e){error(e)}
  }
  input.oninput=refresh
  $('#goal').onchange=refresh
  if(diagram)$('#format').onchange=()=>{
    if($('#format').value==='steps'){$('#goal').value=list.indexOf('process');input.placeholder='Sales: Receive order\nWarehouse: Pack order\nShipping: Dispatch'}
    refresh()
  }
  $('#file').onchange=async e=>{
    const f=e.target.files[0]
    if(!f)return
    if(f.size>1200000)return error(Error('Select a smaller file.'))
    try{input.value=await f.text();refresh()}catch(e){error(e)}
  }
  $('#apply').onclick=()=>{
    try{
      const rows=read(), keys=Array.from(new Set(rows.flatMap(r=>Object.keys(r))))
      const fields=Object.fromEntries(Array.from(document.querySelectorAll('[data-role]')).filter(el=>+el.value).map(el=>[el.dataset.role,keys[+el.value-1]]))
      const facts=Array.from(document.querySelectorAll('.checks :checked'),el=>el.value)
      const v={intent:goal(),fields,facts,label:title(goal()),title:spark?title(goal())+' · '+(fields.value||'Values'):'Custom '+title(goal()).toLowerCase()}
      const request=intent=>intent==='auto'?{family,fields,rows,facts,limit:4}:{intent,fields,rows,facts}
      const res=recommend(request(goal()))
      if (!res.recommendation&&goal()!=='auto') {
        const best=[...res.exclusions].sort((a,b)=>a.reasons.length-b.reasons.length)[0]
        throw Error((best?title(best.id)+' — '+best.reasons.join(' '):res.question))
      }
      if(goal()==='auto')v.title='Selection from your data'
      const views=[v]
      for(const intent of list){
        if(intent===goal())continue
        if(intent==='auto')continue
        // A lone target already has a dedicated sparkline question.
        if(intent==='spark-monitor'&&fields.target&&!fields.threshold&&!fields.critical&&!fields.low&&!fields.high&&!fields.stdDev)continue
        const alt=recommend(request(intent)).recommendation
        if(alt&&(alt.family!=='alternatives'||intent==='lookup'))views.push({...v,intent,label:title(intent),title:spark?title(intent)+' · '+fields.value:'Custom '+title(intent).toLowerCase()})
      }
      if(goal()!=='auto'&&Object.keys(fields).length)views.push({...v,intent:'auto',label:title('auto'),title:'Selection from your data'})
      apply({custom:true,id:'custom',name:'Custom data',rows,views})
    }catch(e){error(e)}
  }
  refresh()
}
