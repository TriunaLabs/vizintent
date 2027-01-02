import data from '#rank-data' with {type:'json'}
import reversed from '#laya-reverse' with {type:'json'}
import snapshot from '#laya-results' with {type:'json'}
import { mappingExample } from './index.mjs'
import {compareRecommendations, type RankingPlugin, eligibleOptions, rankInput, layaChoice, layaDecision, type RankOption, type RankRequest,
  type LayaAnswer} from './ranking.mjs'

export const rankingVersion=data.version
export type RankingFamily='charts'|'diagrams'|'sparklines'
export type RankingFilter={family?:RankingFamily,split?:'development'|'holdout'}
export interface RankingCase {
  id:string
  shape:string
  family:RankingFamily
  split:'development'|'holdout'
  question:string
  expected:string
  candidates:RankOption[]
}
export interface ComparisonRow extends RankingCase {
  deterministic:string[]
  laya:string[]
  abstained:boolean
  ms:number
}
type Predictions={
  schema:'vizintent-predictions/1',version:string,model:string,revision:string,laya:string,device:string,
  reversed?:boolean
  predictions:Record<string,LayaAnswer & {ms:number}>
}

export function rankingRequest(shape:string):RankRequest {
  if(!shape.startsWith('sparklines/'))return mappingExample(shape)
  const index=data.groups.filter(g=>g.shape.startsWith('sparklines/')).findIndex(g=>g.shape===shape)
  if(index<0)throw Error('Unknown sparkline series.')
  const name=shape.split('/')[1]!,base=30+index*4
  const fields={time:'period',value:name,target:'goal',low:'low',high:'high',threshold:'warning',critical:'critical',stdDev:'sd'}
  const rows=[-4,2,-9,6,3,12,7,-1,5,9,-3,1].map((d,i)=>({
    period:i+1,[name]:base+d+(i+index)%4,goal:base+2,low:base-5,high:base+6,
    warning:base+7,critical:base+12,sd:2+(i*3+index)%7
  }))
  return {family:'sparklines',fields,rows}
}

let cache:RankingCase[]|undefined
function build(){
  const cases:RankingCase[]=[]
  for(const {shape,split,goals} of data.groups){
    const family=shape.split('/')[0] as RankingFamily
    const {options}=eligibleOptions(rankingRequest(shape))
    if(options.length!==Object.keys(goals).length||options.length<2)throw Error('Candidate drift for '+shape)
    for(const [visual,question] of Object.entries(goals)){
      const expected=options.find(c=>c.id===visual)?.key
      if(!expected)throw Error('Ineligible target '+shape+'/'+visual)
      const id='r'+String(cases.length+1).padStart(3,'0')
      cases.push({id,shape,split,family,question,candidates:options,expected})
    }
  }
  return cases
}
export function rankingCases(filter:RankingFilter={}):RankingCase[]{
  cache??=build()
  const rows=cache.filter(c=>(!filter.family||filter.family===c.family)&&(!filter.split||filter.split===c.split))
  if(!rows.length)throw Error('No matching ranking cases.')
  return structuredClone(rows)
}

/** Export the model input only. The label, baseline order and source data stay in the evaluator. */
export function rankingRequests(filter:RankingFilter={}){
  const requests=rankingCases(filter).map(c=>({id:c.id,question:c.question,
    choice:layaChoice(rankInput(c.question,c.candidates))}))
  return {schema:'vizintent-choices/1',version:rankingVersion,requests}
}

function metrics<T extends {expected:string},K extends keyof T>(rows:(T & Record<K,string[]>)[],engine:K){
  const ranks=rows.map(r=>r[engine].indexOf(r.expected)+1)
  return {
    top1:ranks.filter(n=>n===1).length,
    top3:ranks.filter(n=>n>0&&n<=3).length,
    mrr:ranks.reduce((total,n)=>total+(n?1/n:0),0)/rows.length
  }
}

/** Run a trusted host plugin against the same questions through the normal eligibility checks. */
export async function benchmarkPlugin(plugin:RankingPlugin,filter:RankingFilter={},timeoutMs=5000){
  const rows=[]
  for(const c of rankingCases(filter)){
    const comparison=await compareRecommendations({
      request:rankingRequest(c.shape),question:c.question,plugins:[plugin],timeoutMs
    })
    const {order,status,ms}=comparison.results[0]!
    rows.push({id:c.id,expected:c.expected,deterministic:comparison.baseline.order,order,status,ms})
  }
  return {version:rankingVersion,engine:plugin.id,total:rows.length,
    deterministic:metrics(rows,'deterministic'),plugin:metrics(rows,'order'),
    fallbacks:rows.filter(r=>r.status!=='ranked').length,rows}
}

export function summarizeRankings(rows:ComparisonRow[]){
  if(!rows.length)throw Error('Provide at least one comparison.')
  const wins=rows.filter(r=>r.laya[0]===r.expected&&r.deterministic[0]!==r.expected).length
  const losses=rows.filter(r=>r.laya[0]!==r.expected&&r.deterministic[0]===r.expected).length
  const times=rows.map(r=>r.ms).sort((a,b)=>a-b)
  return {total:rows.length,deterministic:metrics(rows,'deterministic'),laya:metrics(rows,'laya'),
    disagreements:rows.filter(r=>r.deterministic[0]!==r.laya[0]).length,
    wins,losses,ties:rows.length-wins-losses,abstentions:rows.filter(r=>r.abstained).length,
    medianMs:times[Math.ceil(times.length*.5)-1]!,p95Ms:times[Math.ceil(times.length*.95)-1]!}
}

export function compareRankings(filter:RankingFilter={},predictions:unknown=snapshot){
  const raw=(predictions==='reversed'?reversed:predictions) as Predictions
  if(!raw||raw.schema!=='vizintent-predictions/1'||raw.version!==rankingVersion||
    !raw.predictions||Array.isArray(raw.predictions)||typeof raw.predictions!=='object'||
    [raw.model,raw.revision,raw.laya,raw.device].some(x=>typeof x!=='string'||!x.trim()))
    throw Error('Invalid or incompatible ranking predictions.')
  const selected=rankingCases(filter)
  const valid=new Set(cache!.map(c=>c.id))
  for(const k of Object.keys(raw.predictions))if(!valid.has(k))throw Error('Unknown prediction '+k)
  const rows=selected.map(c=>{
    const answer=raw.predictions[c.id]
    if(!answer||!Number.isFinite(answer.ms)||answer.ms<0)throw Error('Missing or invalid prediction '+c.id)
    const decision=layaDecision(rankInput(c.question,c.candidates),answer)
    const deterministic=c.candidates.map(o=>o.key)
    return {...c,deterministic,laya:decision.abstain?[...deterministic]:[...decision.order],
      ms:answer.ms,abstained:!!decision.abstain}
  })
  const {model,revision,laya,device}=raw
  const families=[...new Set(rows.map(r=>r.family))]
  return {schema:'vizintent-comparison/1',version:rankingVersion,source:raw===snapshot||raw===reversed?'recorded':'supplied',
    order:raw.reversed?'reversed':'original',
    model,revision,laya,device,filter:{...filter},summary:summarizeRankings(rows),
    byFamily:Object.fromEntries(families.map(f=>[f,summarizeRankings(rows.filter(r=>r.family===f))])),rows}
}

export type RankingReport=ReturnType<typeof compareRankings>
export function rankingMarkdown(report:RankingReport){
  const s=report.summary
  const lines=['# VizIntent ranking comparison','',
    'Dataset '+report.version+' · '+(report.filter.split??'all splits')+' · '+(report.filter.family??'all families')+' · '+report.source+' predictions · '+report.order+' choices','',
    '| Group | Cases | Rules top 1 | LAYA top 1 | Rules top 3 | LAYA top 3 | Rules MRR | LAYA MRR |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
  for(const [name,row] of Object.entries({Overall:s,...report.byFamily})){
    const {deterministic:a,laya:b}=row
    lines.push('| '+[name,row.total,a.top1,b.top1,a.top3,b.top3,a.mrr.toFixed(3),b.mrr.toFixed(3)].join(' | ')+' |')
  }
  lines.push('',s.disagreements+' different first choices. LAYA had '+s.wins+' wins, '+s.losses+' losses and '+s.ties+' ties on first-choice correctness.',
    s.abstentions+' abstentions used the deterministic order. Model median '+s.medianMs+' ms and p95 '+s.p95Ms+' ms.',
    '', 'Targets are synthetic. MRR is the mean reciprocal rank of the target. Many groups have three or fewer candidates.','')
  return lines.join('\n')
}
