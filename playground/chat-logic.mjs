import {profile,recommend,specify,render} from '../skills/vizintent/scripts/api.mjs'
import {compareRecommendations,eligibleOptions,laya,rankInput,layaChoice} from '../skills/vizintent/scripts/ranking.mjs'

const orders=[64,78,73,88,80,91,74,98,106,84,102,113].map((orders,i)=>({
  week:i+1,orders,target:i<6?80:95,low:i<6?70:80,high:i<6?90:105,warning:100
}))
export const examples=[
  {name:'Weekly orders',question:'Which weeks crossed the warning threshold?',rows:orders},
  {name:'Regional sales',question:'Which regions brought in the most sales?',rows:['North','West','Central','South','East'].map((region,i)=>({region,sales:[920,1450,870,1160,1340][i]}))},
  {name:'Ad performance',question:'Show the relationship between spend and leads.',rows:[24,32,38,46,51,63,72,75,90,96,99].map((spend,i)=>({spend,leads:[6,13,9,18,23,19,22,26,25,34,30][i]}))},
  {name:'Delivery times',question:'How are delivery times distributed?',rows:[1,2,2,2,3,3,3,3,4,2,3,5,6,3,4,4,5,6,8,3,2,4,2,5,4,2,3,1,6,4,2].map(days=>({days}))},
  {name:'Order fulfillment',question:'Who handles each step of an order?',rows:['Confirm order','Verify stock','Pick items','Pack order','Ship','Notify customer'].map((step,i)=>({step,owner:['Sales','Warehouse','Warehouse','Warehouse','Delivery','Sales'][i],order:i+1}))}
]
export const prompts={
  goal:'How did weekly orders compare with our target?',
  limits:'When did orders leave the expected range?',
  alerts:'Which weeks crossed the warning threshold?',
  trend:'Just show the trend over time.',
  spark:'Make it a sparkline against the target.',
  gap:'Show the gap above or below the target.',
  streak:'Show the streaks of missed targets.',
  compare:'Compare the category values.',
  rank:'Rank the categories from highest to lowest.',
  dist:'Show the distribution of individual observations.',
  dot:'Use a dot at the end of a thin stem for each category.',
  line:'Make it a line chart.',
  steps:'Show the steps in order without owners.',
  owners:'Who handles each step of an order?',
  scatter:'Show the relationship between the two measurements.'
}
const reference={target:/^(goal|target|budget|plan|benchmark|quota)$/,low:/^(low|min|lower|minimum)$/,high:/^(high|max|upper|maximum)$/,threshold:/^(threshold|warning|limit)$/,critical:/^(critical|danger)$/,stdDev:/^(stddev|sd|standarddeviation)$/}
const clean=s=>s.toLowerCase().replace(/[ _-]/g,'')
const match=(cols,re)=>cols.find(k=>re.test(clean(k)))
const has=(s,words)=>words.some(k=>s.toLowerCase().split(/[^a-z0-9_]+/).includes(k.toLowerCase()))
const num='(-?\\d+(?:\\.\\d+)?)'
const amount=new RegExp('\\b(target|goal|threshold|warning|limit|stddev|sd)\\s*(?:(?:is|of|to|at|=|:)\\s*)?'+num+'(?![\\d.])','i')
const bounds=new RegExp('\\b(?:range|bounds|band)\\s*(?:(?:is|of|to|at|=|:)\\s*)?'+num+'\\s*(?:to|and|[-–,])\\s*'+num,'i')
const words=/\b(chart|plot|show|compare|trend|values?|time|visualize|graph|data|bar|sparkline|total|order|sales|rank|most|least|steps?|first|last|over|line|target|goal|range|streaks?|gap|distribution|distributed|relationship|correlat\w*|threshold|spread|warning|mean|histogram|diagram|handoffs?|owners?|against|limits?|standard deviation|scatter|highest|lowest|change|average|median|dots?|x|y)\b/i
const goalPattern=/\b(targets?|goals?|quota|benchmark|versus plan|budget)\b/i
const rangePattern=/\b(range|bounds?|band|corridor)\b/i
const alertPattern=/\b(thresholds?|warning|limits?|alerts?)\b/i
const spreadPattern=/\b(spread|standard deviation|stddev|sd)\b/i

export function inputRows(text,parse){
  const s=text.trim()
  if(s.startsWith('[')){
    const a=JSON.parse(s)
    if(Array.isArray(a)&&a.length&&a.every(Number.isFinite))return series(a)
    return parse(s)
  }
  if(/^\s*-?\d+(\.\d+)?(?:\s*[,;\s]\s*-?\d+(\.\d+)?)+\s*$/.test(s))return series(s.split(/[,;\s]+/).map(Number))
  if(!s.includes('\n')&&s.includes(':')){
    const pairs=s.split(/[,;]/).map(p=>p.trim().match(/^([^:]{1,60}):\s*(-?\d+(?:\.\d+)?)$/))
    if(pairs.length>1&&pairs.every(Boolean))return pairs.map(p=>({category:p[1].trim(),value:Number(p[2])}))
  }
  const inline=s.match(/^(?:(?:my|our|here are)\s+)?(values|sales|orders|revenue|readings|counts|visits|signups)\s*(?:are|:|=)\s*([-\d.,;\s]+)$/i)
  if(inline)return series(inline[2].trim().split(/[,;\s]+/).map(Number),inline[1].toLowerCase())
  if(s.includes('\n')&&/[,\t]/.test(s.split('\n')[0]))return parse(s)
}
function series(a,name='value'){
  if(a.length<2||a.length>500||a.some(v=>!Number.isFinite(v)))throw Error('Send 2 to 500 numbers in order.')
  return a.map((v,i)=>({period:i+1,[name]:v}))
}

export function inspectRows(rows){
  if(!rows.length||rows.length>500)throw Error('Provide 1 to 500 rows.')
  const p=profile(rows)
  if(p.fields.length>24||p.fields.some(c=>c.name.length>80))throw Error('Use up to 24 columns with short names.')
  const columns=p.fields.map(c=>c.name)
  const measures=p.fields.filter(c=>c.type==='number').map(c=>c.name)
  const labels=p.fields.filter(c=>c.type==='string').map(c=>c.name)
  const date=p.fields.find(c=>c.type==='temporal')?.name
  const time=match(columns,/^(period|time|date|week|year|month|day|quarter|timestamp|hour)$/)??date
  const refs=Object.fromEntries(Object.entries(reference).map(([role,re])=>[role,match(measures,re)]).filter(([,v])=>v))
  const metrics=measures.filter(k=>k!==time&&!Object.values(refs).includes(k))
  const owner=match(columns,/^(team|person|owner|department)$/)
  const step=match(columns,/^(step|stage|task|action)$/)
  const order=match(columns,/^(order|position|sequence|index)$/)
  return {p,columns,metrics,labels:labels.filter(k=>k!==time),time,refs,step,owner,order}
}
const fmt=n=>new Intl.NumberFormat('en-US',{maximumFractionDigits:3}).format(n)
function describe(req,key){
  const {fields:f,rows}=req
  const all=rows.filter(r=>Number.isFinite(r[f.value]))
  if(f.step)return rows.length+' steps'+(f.owner?' across '+new Set(rows.map(r=>r[f.owner])).size+' owners.':'.')
  if(f.x)return rows.length+' paired observations. I mapped '+f.x+' to the horizontal axis and '+f.y+' to the vertical axis.'
  if(!all.length)return 'There are no numeric observations.'
  const values=all.map(r=>r[f.value])
  if(/target|deviation|win-loss/.test(key)){
    const valid=all.filter(r=>Number.isFinite(r[f.target]))
    const meets=valid.filter(r=>r[f.value]>=r[f.target]).length
    return meets+' of '+valid.length+' measured periods were at or above target. '+(valid.length-meets)+' were below.'
  }
  if(key.includes('range-band')){
    const valid=all.filter(r=>Number.isFinite(r[f.low])&&Number.isFinite(r[f.high]))
    return valid.filter(r=>r[f.value]<r[f.low]||r[f.value]>r[f.high]).length+' of '+valid.length+' measured periods fell outside the supplied range.'
  }
  if(key.includes('threshold')){
    const valid=all.filter(r=>Number.isFinite(r[f.threshold]))
    const high=valid.filter(r=>r[f.value]>=r[f.threshold])
    if(high.length&&high.length<7&&/^(week|day|period|year|month|hour)$/i.test(f.time)){
      const names=new Intl.ListFormat('en').format(high.map(r=>String(r[f.time])))
      return f.time[0].toUpperCase()+f.time.slice(1)+(high.length>1?'s ':' ')+names+' reached or exceeded the warning level.'
    }
    return high.length+' of '+valid.length+' measured periods reached or exceeded the warning level.'
  }
  if(f.category){
    const best=Math.max(...values)
    return all.filter(r=>r[f.value]===best).map(r=>r[f.category]).join(', ')+' had the highest '+f.value+' at '+fmt(best)+'.'
  }
  if(f.time){
    const change=values.at(-1)-values[0]
    return f.value+' went from '+fmt(values[0])+' to '+fmt(values.at(-1))+' across '+all.length+' measured periods ('+(change>0?'+':'')+fmt(change)+').'
  }
  return values.length+' observations, from '+fmt(Math.min(...values))+' to '+fmt(Math.max(...values))+'.'
}
export function followups(state){
  if(!state.rows)return ['Orders: 16, 23, 18, 30, 27']
  const {step,time,metrics,refs,labels}=inspectRows(state.rows)
  if(state.pending==='metric')return metrics
  if(state.pending==='goal')return ['Target 80','Target 100',prompts.trend]
  if(state.pending==='range')return ['Range 70 to 100',prompts.trend]
  if(state.pending==='threshold')return ['Threshold 100',prompts.trend]
  if(state.pending==='sd')return ['SD 5',prompts.trend]
  if(step)return [prompts.steps,prompts.owners]
  if(time)return [
    refs.target?'Show the gap above or below the target.':'Compare with a target.',
    refs.low?'When did values leave the expected range?':'Add a range.',
    refs.threshold?'Which periods crossed the warning threshold?':'Set a threshold.',
    refs.target?'Make it a sparkline against the target.':'Make it a sparkline.',
    prompts.trend
  ].filter(q=>q!==state.question)
  if(labels.length&&metrics.length)return [prompts.rank,prompts.compare,prompts.dot].filter(q=>q!==state.question)
  if(metrics.length>1)return [prompts.scatter,...metrics]
  return [prompts.dist,'Show in order over time.']
}
function ask(state,text,pending){
  return {state:{...state,pending},text}
}
export function prepare(state,message,newRows){
  let q=message.trim()
  if(newRows)state={rows:newRows,question:state.pending==='rows'?state.question:''}
  if(!state.rows)return ask({question:q},'Send a list of numbers, paste a table with headers, or choose a sample. I’ll use it for this question.','rows')
  let rows=state.rows
  if(!q)q=state.question||'Choose a visual for this data.'
  const initial=inspectRows(rows)
  let metric=initial.metrics.find(k=>clean(k)===clean(q))??initial.metrics.find(k=>has(q,[k]))??state.metric
  if(!initial.metrics.includes(metric))metric=initial.metrics.length===1?initial.metrics[0]:undefined
  let change=''
  const append=q.match(/^(?:append|add)\s+(?:values?\s*)?[:=]?\s*(-?\d+(?:\.\d+)?(?:[\s,;]+-?\d+(?:\.\d+)?)*)$/i)
  if(append){
    const entries=append[1].split(/[\s,;]+/).map(Number)
    if(initial.time!=='period'||initial.metrics.length!==1||!metric||initial.labels.length||
       !rows.every((r,i)=>r.period===i+1)||Object.values(initial.refs).some(k=>rows.some(r=>r[k]!==rows[0][k])))
      throw Error('Append works with numbered periods and fixed references. Send an updated table for dates or varying bounds.')
    if(rows.length+entries.length>500||entries.some(x=>!Number.isFinite(x)))throw Error('Use up to 500 finite numbers.')
    rows=[...rows,...entries.map((value,i)=>({...rows[0],period:rows.length+i+1,[metric]:value}))]
    change='Added '+entries.length+(entries.length===1?' reading. ':' readings. ')
    q=state.question||'Show the trend.'
  }
  const pending=state.pending
  if(pending==='metric'&&metric)q=state.question
  if(pending&&['goal','threshold','sd'].includes(pending)&&/^-?\d+(?:\.\d+)?$/.test(q))q=pending+' '+q
  if(pending==='range'&&/^-?\d+(?:\.\d+)?\s*(?:to|[-–,])\s*-?\d+(?:\.\d+)?$/.test(q))q='Range '+q
  const pair=!append&&q.match(bounds),single=!append&&q.match(amount)
  if(pair||single){
    if(!initial.time)return ask({rows,metric,question:q},'A reference line needs an ordered series. Add a date or period column first.','rows')
    const role=pair?'range':/target|goal/i.test(single[1])?'target':/stddev|sd/i.test(single[1])?'stdDev':'threshold'
    const vals=pair?{low:+pair[1],high:+pair[2]}:{[role]:+single[2]}
    if(pair&&vals.low>vals.high)throw Error('The lower bound must be at most the upper bound.')
    if(vals.stdDev<0||!Object.values(vals).every(Number.isFinite))throw Error('Check your reference values.')
    const patch=Object.fromEntries(Object.entries(vals).map(([k,v])=>[initial.refs[k]??k,v]))
    rows=rows.map(row=>({...row,...patch}))
    change='Applied '+Object.entries(patch).map(([k,v])=>k+' '+v).join(' and ')+' to every period. '
    if(({target:'goal',range:'range',threshold:'threshold',stdDev:'sd'})[role]===pending)q=state.question
  }
  const {time,step,owner,order,metrics,labels,refs,p}=inspectRows(rows)
  const next={rows,metric,question:q}
  if(!newRows&&!change&&!words.test(q)&&!metrics.some(k=>clean(k)===clean(q))&&q!==prompts.owners)
    return ask(next,'I can compare values, chart a trend, check a target or show a process. Try a suggestion below.')
  let req,required
  const distribution=/\b(distribut\w*|histogram|observations)\b/i.test(q)
  const relation=/\b(relationship|scatter|correlat\w*|versus|vs)\b/i.test(q)
  const wantSpark=/\b(spark\w*|inline|tiny)\b/i.test(q)
  if(step){
    if(!owner&&/owner|who |handoff/i.test(q))return ask(next,'Include an owner or team column so I can show handoffs.','rows')
    const useOwners=owner&&!/without owners|just the steps/i.test(q)
    const index=order??'position'
    req={family:'diagrams',rows:order?rows:rows.map((r,i)=>({...r,position:i+1})),fields:{step,order:index,...useOwners?{owner}:{}}}
  }else if(!metrics.length){
    return ask(next,'Add a numeric measure, or a step column for a process.','rows')
  }else if(metrics.length===2&&!time&&!labels.length&&(relation||!metric)&&!distribution){
    req={family:'charts',rows,fields:{x:metrics[0],y:metrics[1]}}
  }else if(!metric){
    return ask(next,'Which measure should I use? Choose '+metrics.join(' or ')+'.','metric')
  }else if(distribution||(!time&&!labels.length&&!/time|trend|order|spark/i.test(q))){
    req={family:'charts',rows,fields:{value:metric},facts:['observations']}
  }else if(time||!labels.length){
    let key=time
    if(!key||p.fields.find(c=>c.name===key)?.type==='string'){
      let name='periodIndex'
      while(Object.hasOwn(rows[0],name))name+='_'
      rows=rows.map((r,i)=>({...r,[name]:i+1}))
      key=name
      change+='Used row order as the period index. '
    }
    const ordered=[...rows].sort((a,b)=>typeof a[key]==='number'?a[key]-b[key]:Date.parse(a[key])-Date.parse(b[key]))
    const gap=/\b(gaps?|deviation|above or below)\b/i.test(q)&&!spreadPattern.test(q)
    const streak=/streak|win.loss/i.test(q)
    const target=goalPattern.test(q)||gap||streak
    const band=rangePattern.test(q)&&!spreadPattern.test(q)
    const alerts=alertPattern.test(q)
    const spread=spreadPattern.test(q)
    if(target&&!refs.target)return ask(next,'What is the target for each period? Send one number, or paste a table with a target column.','goal')
    if(band&&!(refs.low&&refs.high))return ask(next,'What are the two bounds? Try “range 70 to 100”.','range')
    if(alerts&&!refs.threshold)return ask(next,'At what value should the warning start?','threshold')
    if(spread&&!refs.stdDev)return ask(next,'What standard deviation goes with the mean? Provide SD or a table of means and standard deviations.','sd')
    const bare=!target&&!band&&!alerts&&!spread&&/trend|line chart|over time|without/i.test(q)
    const fields={time:key,value:metric,...(gap||streak)?{target:refs.target}:bare?{}:refs}
    const spark=wantSpark||gap||streak
    req={...gap||streak?{intent:gap?'spark-deviation':'spark-streak'}:{family:spark?'sparklines':'charts'},rows:ordered,fields}
    const desired=gap?'deviation':streak?'win-loss':spread?'spread-band':band?'range-band':alerts?'threshold-line':target?'target-line':undefined
    if(desired)required=(spark?'spark-':'')+desired
  }else{
    const category=labels.find(k=>has(q,[k]))??labels[0]
    if(wantSpark||goalPattern.test(q)||rangePattern.test(q)||alertPattern.test(q))return ask(next,'I need a time or period column for that comparison. Send an ordered series.','rows')
    const rank=/rank|most|highest|lowest/i.test(q)
    req={...rank?{intent:'rank'}:{family:'charts'},fields:{category,value:metric},rows}
    if(/lollipop|thin stem/i.test(q))required='lollipop'
    if(/bar chart/i.test(q))required='bar'
    if(/column chart/i.test(q))required='column'
  }
  const rule=recommend({...req,limit:24})
  if(!rule.recommendation)return ask(next,rule.question??'I need more evidence to pick a visualization.','rows')
  const {options}=eligibleOptions(req)
  if(required&&!options.some(c=>c.key===required))return ask(next,'The requested visual is missing required evidence. Check the field values and send a corrected table.','rows')
  return {state:next,req,options,required,change}
}

export function decisionInput(turn){
  const {question}=turn.state
  if(!turn.req||turn.options.length<2||turn.options.length>10)return
  return {question,choice:layaChoice(rankInput(question,turn.options))}
}

export async function answer(turn,provider){
  if(!turn.req)return turn
  const {req,options,required,state,change}=turn
  const input=decisionInput(turn)
  const plugin=input&&provider?.(input)
  const comparison=await compareRecommendations({question:state.question,request:req,plugins:plugin?[laya(plugin.predict)]:[],timeoutMs:12000})
  const model=comparison.results[0]
  const picks=options.map(v=>v.key)
  const lead=model?.status==='ranked'?model.order[0]:picks[0]
  const selected=required??lead
  const chosen=options.find(c=>c.key===selected)
  const mode=model?.status==='ranked'&&lead===selected?plugin.name:'VizIntent rules'
  const guard=required&&required!==lead?'The requested encoding takes priority. ':''
  const fallback=model&&model.status!=='ranked'?(model.status==='abstained'?'LAYA deferred because the two orders disagreed or required review. ':'LAYA was unavailable. '):''
  const note=!input?'Only one eligible visual. ':!plugin?'No matching recording for this question and candidate set. ':''
  const reason=guard+fallback+note+chosen.description
  const spec=specify({...req,prefer:selected})
  const svg=render(spec,req.rows)
  const text=change+describe(req,selected)
  return {state,text,reason,mode,chosen,spec,svg,comparison,options,req}
}
