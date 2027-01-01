// A preset specifies the initial checkmarks. Its compatible sample supplies
// the columns that can be added. Never add synthetic columns to imported data.
export const labels={
  value:'Value', time:'Time', series:'Series', category:'Category', target:'Target',
  threshold:'Threshold', critical:'Critical threshold', low:'Low', high:'High',
  stdDev:'Standard deviation', x:'X', y:'Y', size:'Size', step:'Step', order:'Order',
  owner:'Owner', start:'Start', end:'End', from:'From', to:'To', label:'Label'
}

function totals(rows,key){
  const groups=new Map()
  for(const row of rows)groups.set(row[key],(groups.get(row[key])??0)+row.value)
  return Array.from(groups,([name,value])=>({[key]:name,value}))
}

export function fieldSet(family,source,view){
  const f=view.fields, preset=source.views
  let rows=view.rows??source.rows, available=f, evidence=view.facts
  let collapse=''
  if(source.custom){
    const extra=[]
    if(family==='charts'&&f.value&&(f.time||f.category))extra.push('parts')
    if(family!=='diagrams'&&f.value&&f.time)extra.push('additive')
    if(family==='diagrams'&&f.from&&f.to)extra.push('components','payloads','messages','branching','states','observed-events','authoritative-rules')
    evidence=[...new Set([...evidence,...extra])]
    if(f.series&&(f.time||f.category)&&new Set(rows.map(r=>r[f.series])).size>1)collapse='first'
  }else{
    let donor=view
    if(family==='sparklines'||source.id==='monitor'){
      donor=preset.find(v=>v.fields.target&&v.fields.stdDev)
      if(family==='sparklines')collapse='station'
    }else if(family==='charts'){
      if(f.time){
        donor=preset.find(v=>v.fields.time&&v.fields.series)
        collapse='time'
        evidence=['parts','additive']
      }else if(f.x)donor=preset.find(v=>v.fields.size)
      else if(f.category){
        if(f.series)collapse='category'
        evidence=['parts']
      }
    }else if(f.step){
      const owners=preset.find(v=>v.fields.owner&&v.fields.order)
      const schedule=preset.find(v=>v.fields.start)
      const dates=new Map(schedule.rows.map(r=>[r.step,r]))
      rows=owners.rows.map(r=>({...r,...dates.get(r.step)}))
      available={...owners.fields,...schedule.fields}
    }else if(f.from){
      if(view.facts.some(k=>['branching','states'].includes(k))){
        evidence=['branching','states','observed-events','authoritative-rules']
      }else{
        donor=preset.find(v=>v.fields.from&&v.fields.order)
        evidence=['components','payloads','messages']
      }
    }
    if(donor!==view){
      available=donor.fields
      rows=donor.rows
    }
  }
  const roles=Object.keys(labels).filter(role=>available[role])
  return {family,roles,available,rows,collapse,evidence,
    initial:[...roles.filter(k=>f[k]),...view.facts]}
}

export function prepareInput(config,checked){
  const {family,roles,available,rows,collapse,evidence}=config
  const active=roles.filter(k=>checked.has(k))
  const fields=Object.fromEntries(active.map(k=>[k,available[k]]))
  const facts=evidence.filter(k=>checked.has(k))
  let data=rows, note=''
  if(!fields.series&&collapse){
    if(collapse==='station'||collapse==='first'){
      const first=rows.find(r=>!empty(r[available.series]))[available.series]
      data=rows.filter(r=>r[available.series]===first)
      note='Showing '+first+' only. Enable Series to compare '+(collapse==='station'?'stations.':'groups.')
    }else{
      data=totals(rows,collapse)
      note=collapse==='category'?'Counts are summed across stages for each request type.':'Counts are summed across sources for each month.'
    }
  }
  // Keep unchecked fields out of profiling, visual encodings and downloads.
  const names=Object.values(fields)
  // Some sparse imports only have a value for a mapped role in a different
  // group. Keep the full input rather than passing an entirely empty column.
  if(collapse==='first'&&names.some(k=>data.every(r=>empty(r[k])))){
    data=rows
    note='The first group lacks a selected field. Enable Series to separate the groups.'
  }
  const selected=data.map(row=>Object.fromEntries(names.map(k=>[k,row[k]??null])))
  return {req:{family,fields,facts,rows:selected,limit:4},note}
}

export function checkedKeys(config,query){
  if(query==null)return new Set(config.initial)
  const chosen=new Set(query.split(','))
  return new Set([...config.roles,...config.evidence].filter(k=>chosen.has(k)))
}
export function selectionKey(config,checked){
  const selected=[...config.roles,...config.evidence].filter(k=>checked.has(k))
  return selected.length===config.initial.length&&config.initial.every(k=>checked.has(k))?null:selected.join(',')
}

const empty=v=>v==null||typeof v==='string'&&!v.trim()
const compact=n=>n.toLocaleString('en-US',{maximumSignificantDigits:5})
const stamp=v=>typeof v==='number'?v:Date.parse(v)
const count=(n,word)=>n+' '+word+(n===1?'':'s')
const timeRoles=new Set(['start','end','time'])
export function describe(req){
  const {rows,fields}=req
  const columns=Object.entries(fields).map(([role,name])=>{
    const values=rows.map(r=>r[name]).filter(v=>!empty(v))
    const temporal=timeRoles.has(role)
    const numeric=values.every(v=>typeof v==='number')
    const type=temporal?(numeric?'Period':'Date'):numeric?'Number':values.every(v=>typeof v==='boolean')?'Boolean':'Text'
    const unique=[...new Set(temporal?values.map(stamp):values)]
    let sample=unique.slice(0,3).join(', ')+(unique.length>3?'…':'')
    if(temporal||numeric){
      const format=v=>numeric?compact(v):new Date(v).toISOString().slice(0,10)
      const lo=Math.min(...unique),hi=Math.max(...unique)
      sample=unique.length?format(lo)+(lo===hi?'':' – '+format(hi)):'—'
    }
    return {name,role,type,distinct:unique.length,missing:rows.length-values.length,sample}
  })
  const n=Object.fromEntries(columns.map(c=>[c.role,c.distinct]))
  const gaps=columns.reduce((total,c)=>total+c.missing,0)
  const shape=[]
  if(n.time&&n.value)shape.push('Time series')
  if(n.time)shape.push(count(n.time,'period'))
  if(n.category)shape.push(n.category+(n.category===1?' category':' categories'))
  if(n.series)shape.push(n.series+' series')
  if(n.step)shape.push(count(n.step,'step'))
  if(n.owner)shape.push(count(n.owner,'owner'))
  if(n.from&&n.to){
    const nodes=new Set(rows.flatMap(r=>[r[fields.from],r[fields.to]]).filter(v=>!empty(v)))
    shape.push(count(nodes.size,'node'),count(rows.filter(r=>!empty(r[fields.from])&&!empty(r[fields.to])).length,'link'))
  }
  if(n.x&&n.y)shape.push(count(n.size?3:2,'numeric measure'))
  if(gaps)shape.push(count(gaps,'missing value'))
  if(!shape.length&&columns.length){
    const numeric=columns.filter(c=>c.type==='Number').length
    if(numeric)shape.push(count(numeric,'numeric field'))
  }
  const size=count(rows.length,'row')+' × '+count(columns.length,'field')
  return {columns,size,summary:shape.join(' · '),n}
}

export function fieldHint(req,result,available=req.fields){
  const {fields:f,facts,family}=req
  if(!Object.keys(f).length)return 'Select fields to give the picker some data.'
  if(result.recommendation&&result.intent!=='monitor'&&result.intent!=='spark-monitor')return ''
  if(family==='diagrams'){
    if(f.step){
      if(f.start&&!f.end)return 'Check End to complete the schedule, or clear Start to use the step order.'
      if(f.end&&!f.start)return 'Check Start to complete the schedule, or clear End to use the step order.'
      if(!f.order)return 'Check Order to sequence the steps or add both dates for a schedule.'
    }
    if(available.step&&!(f.from||f.to))return 'Check Step to identify the work being done.'
    if(!f.from||!f.to)return 'Select both From and To to connect the participants.'
    if(facts.includes('states')&&!facts.includes('observed-events')&&!facts.includes('authoritative-rules'))
      return 'Identify an event log or a policy before describing state transitions.'
    if(facts.includes('messages')&&(!f.order||!f.label))return 'Ordered messages need both Order and Label. Clear the message assumption to show connections.'
    if(facts.includes('payloads')&&!f.label)return 'Check Label to identify the data moving between participants.'
  }
  if(f.x||f.y||f.size)return 'Select both X and Y for paired measurements. Size is optional.'
  if(!f.value&&!f.from)return 'Check Value to supply the numeric measurement.'
  if(!f.time&&!f.category&&available.time)return 'Check Time to position each reading.'
  if(!f.time&&!f.category&&available.category)return 'Check Category to group the values.'
  if(!!f.low!==!!f.high)return 'A range needs both Low and High. Check the missing bound or clear the other one.'
  if(f.critical&&!f.threshold)return 'Check Threshold to supply the first cutoff or clear Critical threshold.'
  if(result.recommendation)return ''
  const reasons=result.exclusions.flatMap(e=>e.reasons)
  return reasons.find(s=>!s.startsWith('Missing field role'))??result.question
}

export function explain(req,result,current,shape){
  const {fields:f,facts}=req
  const {n}=shape
  const id=current.id
  const why=[]
  if(result.intent==='monitor'||result.intent==='spark-monitor'){
    if(id.endsWith('range-band'))why.push('“'+f.low+'” and “'+f.high+'” supply both limits for each measured point.')
    if(id.endsWith('spread-band'))why.push('“'+f.stdDev+'” gives the spread around each mean in “'+f.value+'”.')
    if(id.endsWith('threshold-line'))why.push(f.critical?'Two cutoffs separate warning and critical readings.':'A single cutoff marks when the value reaches the threshold.')
    if(id.endsWith('target-line'))why.push('“'+f.target+'” gives each measurement a benchmark.')
  }else if(result.intent==='matrix')why.push(n.category+' categories crossed with '+n.series+' series form a grid of measured values.')
  else if(f.x&&f.y)why.push(id==='bubble'?'A third positive measure can control bubble area.':'Two numeric fields provide paired coordinates.')
  else if(f.time&&f.value){
    why.push(n.series>1?n.series+' series share a timeline of '+n.time+' periods.':'The readings follow '+n.time+' ordered periods.')
    if(n.series>1&&result.intent==='trend')why.push(facts.includes('parts')?'You confirmed that each series contributes to a total.':'Stacking requires confirmation that the series are parts of one total.')
  }else if(f.category&&n.category&&f.value){
    why.push((n.category===1?'One category has a numeric measure.':n.category+' categories share a numeric measure.')+(facts.includes('parts')?' You identified them as parts of a whole.':''))
  }else if(result.basis)why.push(result.basis)
  why.push(current.reasons[0].reason)
  for(const term of current.reasons.slice(1))why.push(term.reason)
  const second=result.alternatives[0]
  if(current===result.recommendation&&second){
    const margin=current.score-second.score
    if(margin>0)why.push('It scores '+count(margin,'point')+' above '+second.title+'.')
  }
  return why.join(' ')
}
