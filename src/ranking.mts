import {catalog, recommend, type MappingRequest, type Request} from './index.mjs'

export type RankRequest = Request | MappingRequest
export interface RankOption {
  key:string
  id:string
  title:string
  family:string
  description:string
}
export interface RankInput {
  question:string
  candidates:readonly RankOption[]
}
export interface RankDecision {
  order:readonly string[]
  abstain?:boolean
}
export interface RankingPlugin {
  id:string
  rank(input:RankInput):RankDecision | Promise<RankDecision>
}
export interface RankResult {
  engine:string
  status:'ranked'|'needs-input'|'single'|'preference'|'abstained'|'invalid'|'error'|'timeout'
  order:string[]
  ms:number
}
export type LayaChoice={type:'choice',instructions:string,criteria:Record<string,string>}
export type LayaAnswer={choice:string,probabilities:Record<string,number>,abstain?:boolean,route?:'auto'|'review'}
export type LayaPredict=(question:string,choice:LayaChoice)=>LayaAnswer|Promise<LayaAnswer>

const reasons=new Map(catalog().map(rule=>[rule.id,rule.why]))
/** Use every eligible key, including the full shape for ambiguous mapping IDs. */
export function eligibleOptions(request:RankRequest) {
  const result='mapping' in request
    ? recommend({...request,limit:Number.MAX_SAFE_INTEGER})
    : recommend({...request,limit:Number.MAX_SAFE_INTEGER})
  const options:RankOption[]=[]
  for(const c of [result.recommendation,...result.alternatives]){
    if(!c)continue
    options.push({key:'key' in c?c.key:c.id,id:c.id,title:c.title,family:c.family,
      description:'why' in c?c.why:reasons.get(c.id)!})
  }
  return {options,question:result.question,warnings:result.warnings}
}

export function layaChoice(input:RankInput):LayaChoice{
  if(input.candidates.length<2||input.candidates.length>10)throw Error('Use LAYA for two to ten choices.')
  return {type:'choice',instructions:'Which visual best answers the request? Choose the most useful encoding for the stated goal.',
    criteria:Object.fromEntries(input.candidates.map((c,i)=>[String.fromCharCode(65+i),c.title+'. '+c.description]))}
}
export function layaDecision(input:RankInput,answer:LayaAnswer):RankDecision{
  const labels=Object.keys(layaChoice(input).criteria)
  const p=answer.probabilities
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==labels.length||
     !labels.includes(answer.choice)||labels.some(k=>!Object.hasOwn(p,k)||!Number.isFinite(p[k])||p[k]!<0||p[k]!>1)||
     Math.abs(labels.reduce((sum,k)=>sum+p[k]!,0)-1)>0.002||
     labels.some(k=>p[k]!>p[answer.choice]!)||
     (answer.abstain!==undefined&&typeof answer.abstain!=='boolean')||
     (answer.route!==undefined&&!['auto','review'].includes(answer.route)))throw Error('Invalid LAYA choice or probabilities.')
  const order=labels.sort((a,b)=>p[b]!-p[a]!||(a===answer.choice?-1:b===answer.choice?1:0))
    .map(k=>input.candidates[k.charCodeAt(0)-65]!.key)
  return {order,abstain:!!answer.abstain||answer.route==='review'}
}

/** Supply an application-owned local inference bridge. No model or network client is loaded here. */
export function laya(predict:LayaPredict):RankingPlugin{
  return {id:'laya',async rank(input){
    if(input.candidates.length>10)return {order:[],abstain:true}
    const answer=await predict(input.question,layaChoice(input))
    if(answer?.abstain===true||answer?.route==='review')return {order:[],abstain:true}
    return layaDecision(input,answer)
  }}
}

/** The plugin sees a detached, key-sorted set, with no scores, raw records or benchmark labels. */
export function rankInput(question:string,options:readonly RankOption[]):RankInput{
  if(typeof question!=='string'||!question.trim())throw Error('Provide a reader question.')
  return {question,candidates:structuredClone([...options]).sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)}
}

export async function compareRecommendations({request,question,plugins,timeoutMs=5000}:{
  request:RankRequest,question:string,plugins:readonly RankingPlugin[],timeoutMs?:number
}){
  if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000)throw Error('Invalid ranking timeout.')
  const ids=new Set(['deterministic'])
  for(const p of plugins){
    if(typeof p?.id!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(p.id)||ids.has(p.id)||typeof p.rank!=='function')
      throw Error('Expected unique plugin IDs and rank functions.')
    ids.add(p.id)
  }
  const start=performance.now()
  const {options,question:clarification,warnings}=eligibleOptions(request)
  const order=options.map(c=>c.key)
  const skip=!order.length?'needs-input':request.prefer?'preference':order.length===1?'single':undefined
  const baseline:RankResult={engine:'deterministic',order,status:skip??'ranked',ms:performance.now()-start}
  const input=rankInput(question,options)
  const results=await Promise.all(plugins.map(async (plugin):Promise<RankResult>=>{
    const engine=plugin.id
    const since=performance.now()
    const fallback=(status:RankResult['status']):RankResult=>({engine,status,order:[...order],ms:performance.now()-since})
    if(skip)return fallback(skip)
    let timer:ReturnType<typeof setTimeout>|undefined
    try{
      const timeout=Symbol()
      const limit=new Promise<typeof timeout>(resolve=>{timer=setTimeout(()=>resolve(timeout),timeoutMs)})
      const choice=await Promise.race([Promise.resolve().then(()=>plugin.rank(structuredClone(input))),limit])
      if(choice===timeout)return fallback('timeout')
      if(choice?.abstain===true)return fallback('abstained')
      if(!choice||!Array.isArray(choice.order)||(choice.abstain!==undefined&&choice.abstain!==false))return fallback('invalid')
      const next=[...choice.order]
      if(next.length!==order.length||new Set(next).size!==next.length||next.some(key=>!order.includes(key)))return fallback('invalid')
      return {engine,status:'ranked',order:next,ms:performance.now()-since}
    }catch{return fallback('error')}
    finally{clearTimeout(timer)}
  }))
  return {question,clarification,warnings,candidates:options,baseline,results}
}

/** Require one winner across two independent presentations of the same choices. */
export function consensusLaya(predict:LayaPredict):RankingPlugin{
  return {id:'laya',async rank(input){
    if(input.candidates.length>10)return {order:[],abstain:true}
    const forward=await laya(predict).rank(input)
    if(forward.abstain)return forward
    const reverse=await laya(predict).rank({...input,candidates:[...input.candidates].reverse()})
    if(reverse.abstain||reverse.order[0]!==forward.order[0])return {order:[],abstain:true}
    return forward
  }}
}
