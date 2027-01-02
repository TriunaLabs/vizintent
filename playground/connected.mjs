import {createConversation,tableSource,jsonSource,structuredPlanner} from '../skills/vizintent/scripts/conversation.mjs'
import {laya} from '../skills/vizintent/scripts/ranking.mjs'
import recordings from './connected-recordings.json' with {type:'json'}

const local=location.hostname==='127.0.0.1'&&document.documentElement.dataset.ollama==='local'
const questions=recordings.map(r=>r.question)
const npmQuestions=['Compare unpacked KB by version.','Compare files by version.','How are files and unpacked KB related?']
const names=['Regional revenue','Monthly revenue','West only','Sparkline','Orders by region','Average revenue']
export const shortLabels=new Map([...questions.map((q,i)=>[q,names[i]]),...npmQuestions.map((q,i)=>[q,['Package size','File counts','Size vs files'][i]])])
export const firstQuestion=id=>id==='npm'?npmQuestions[0]:questions[0]

function registry(payload){
  return Object.entries(payload.versions)
    .filter(([v,p])=>/^\d+\.\d+\.\d+$/.test(v)&&Number.isFinite(p.dist?.unpackedSize)&&Number.isFinite(p.dist?.fileCount))
    .map(([version,p])=>({version,files:p.dist.fileCount,unpackedKB:p.dist.unpackedSize/1000}))
}
const empty={dimension:'',measure:'',aggregate:'none',filterColumn:'',operator:'none',value:'',clarify:''}
function guided({question,columns,previous}){
  const q=question.toLowerCase()
  const fields=columns.filter(c=>c.type==='number').map(c=>c.name)
  const mentioned=k=>q.replaceAll(' ','').includes(k.toLowerCase().replaceAll(' ',''))
  const time=columns.find(c=>c.type==='temporal'||/^(period|year|week)$/i.test(c.name))?.name
  const metrics=fields.filter(k=>k!==time)
  const prior=previous?.plan
  const measure=metrics.find(mentioned)??prior?.measure??(metrics.length===1?metrics[0]:'')
  const labels=columns.filter(c=>c.type==='string').map(c=>c.name)
  const group=labels.find(mentioned)??labels[0]
  const ask=clarify=>({...empty,view:'clarify',clarify})
  if(/relationship|related|scatter|correlat/.test(q)&&metrics.length===2)
    return {...empty,view:'relationship',dimension:metrics[0],measure:metrics[1]}
  if(!measure)return ask('Which measure should I use? Try '+metrics.join(' or ')+'.')
  if(/distribution|histogram/.test(q))return {...empty,view:'distribution',measure}
  const region=columns.some(c=>c.name==='region')&&q.match(/\b(west|east|north|south)\b/i)
  if(/only|filter|where|greater|less than|exclude/.test(q)&&!region)
    return ask('Guided mode supports filtering the shop by region. Use the local planner for other filters.')
  const byTime=/spark|trend|month|time|date/.test(q)||(region&&prior?.dimension===time)
  const dimension=byTime?time:group??time
  if(!dimension)return ask('Include a category or a date, or ask for a distribution.')
  const view=dimension===time?(/spark/.test(q)?'sparkline':'trend'):/rank|most|highest/.test(q)?'rank':'compare'
  const aggregate=/average|mean/.test(q)?'mean':/total|sum/.test(q)||['orders','revenue'].includes(measure)?'sum':'none'
  const filter=region?{filterColumn:'region',operator:'eq',value:region[1]}:
    prior?.operator==='eq'&&/that|same|spark/.test(q)?{filterColumn:prior.filterColumn,operator:'eq',value:prior.value}:{}
  if(!region&&!metrics.some(mentioned)&&!/spark|trend|total|compare|rank|average|mean/.test(q))
    return ask('Try a suggested question or start the live planner to ask in your own words.')
  return {...empty,view,dimension,measure,aggregate,...filter}
}

export function connectedSession(id,rows,live,provider){
  const source=id==='file'?tableSource('file',rows,'Imported table'):id==='npm'?
    jsonSource({id:'npm',label:'npm · vizintent',url:'https://registry.npmjs.org/vizintent',select:registry}):
    jsonSource({id:'shop',label:'Shop · sample JSON',url:new URL('./shop.json',location.href).href})
  const llm=structuredPlanner(async(req,signal)=>{
    const r=await fetch('/_llm/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(req),signal})
    if(!r.ok)throw Error('Check Ollama.')
    return r.json()
  })
  let plannerName,matched,rankMode,last
  const chat=createConversation({sources:[source],timeoutMs:120000,
    planner(context,signal){
      matched=undefined
      rankMode=undefined
      if(local){
        plannerName='Live Ollama'
        return llm(context,signal)
      }
      if(id==='shop')matched=recordings.find((r,i)=>r.question===context.question&&
        (!r.previous?!context.previous?.plan||context.previous.plan.operator==='none':
          r.previous===context.previous?.question&&JSON.stringify(context.previous.plan)===JSON.stringify(recordings[i-1].plan)))
      plannerName=matched?'Recorded Ollama':'Guided rules'
      return matched?.plan??guided(context)
    },
    ranker:laya((question,choice)=>{
      if(live){
        rankMode='Live LAYA'
        return provider({question,choice}).predict()
      }
      if(!matched?.answer||JSON.stringify(matched.choice)!==JSON.stringify(choice))return {abstain:true}
      rankMode='Recorded LAYA'
      return matched.answer
    })})
  return {
    reset:chat.reset,
    prompts(){
      if(id==='npm')return npmQuestions.filter(q=>q!==last?.question)
      if(id==='file'){
        const metrics=last?.source.columns.filter(c=>c.type==='number')??[]
        return metrics.slice(0,3).map(c=>'Show the distribution of '+c.name+'.')
      }
      const index=questions.indexOf(last?.question)
      const order=index===0?[1,4,5]:index===1?[2,3,0]:index===2?[3,1,4]:[0,1,4,5]
      return order.map(n=>questions[n]).filter(q=>q!==last?.question)
    },
    async send(question,refresh=false){
      last=await chat.send(question,{refresh})
      if(!last.svg)return last
      const {comparison,chosen,engine,plan,source,matched:count}=last
      const vote=comparison.results[0]
      const method=engine==='laya'?rankMode:'VizIntent rules'
      const why=vote.status==='single'?'Only one visual qualified. ':!rankMode?'No matching LAYA recording. ':
        vote.status==='abstained'?'LAYA deferred after checking both orders. ':vote.status!=='ranked'?'LAYA was unavailable. ':''
      const action=[plan.aggregate==='none'?'':plan.aggregate,plan.aggregate==='count'?'rows':plan.measure,plan.dimension?'by '+plan.dimension:''].filter(Boolean).join(' ')
      const filter=plan.operator==='none'?'':' · '+plan.filterColumn+' '+({eq:'=',gt:'>',gte:'≥',lt:'<',lte:'≤'})[plan.operator]+' '+plan.value
      return {...last,mode:method,plannerName,rankMode,options:comparison.candidates,reason:why+chosen.description,
        provenance:source.label+' · '+count+' of '+source.rowCount+' rows → '+last.req.rows.length+' plotted',
        operation:action+filter}
    }
  }
}
export const connectedPrivacy=local?'Local Ollama sees your question, column names, types and previous turn. LAYA sees your question and visual choices.':
  'Sample questions replay Ollama and LAYA locally. Other questions use guided rules. The npm source fetches public release metadata.'
