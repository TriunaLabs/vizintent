import {z} from 'zod'
import {AccessDeniedError,bindPolicy,matchesScope,type DataAccess,type ExportFormat} from './access-policy.mjs'
import {summarySource,type SummaryProvider,type SummaryReport} from './summary.mjs'
import type {ExportFile} from './downloads.mjs'
import {endpointURL} from './transport.mjs'
import {ReleaseLimitError} from './release-limit.mjs'
export {ReleaseLimitError}

type Action='read'|'export'
type Decision='allow'|'deny'|'limit'|'aborted'
export type ReleaseState='scheduled'|'open'|'expired'|'revoked'
export interface ReleaseEvent{
  requestId:string
  releaseId:string
  dataset:string
  revision:string
  actor:string|null
  action:Action
  decision:Decision
  startedAt:number
  durationMs:number
}
export interface ReleaseReservation{
  releaseId:string
  actor:string
  action:Action
  limit:number
  expiresAt:number
}
export interface ReportReleaseOptions{
  id:string
  opensAt:number
  expiresAt:number
  readers:readonly string[]
  readLimit:number
  exportLimit:number
  /** The host must atomically test and increment the counter. */
  reserve?:(request:ReleaseReservation)=>boolean|Promise<boolean>
  audit?:(event:ReleaseEvent)=>void|Promise<void>
  clock?:()=>number
}
export interface ReleaseShare{
  id:string
  url:string
  expiresAt:number
}
export interface ReportRelease{
  state():ReleaseState
  open(resolve:DataAccess['resolve'],shareId?:string):SummaryProvider
  issueShare(input:{recipient:string,expiresAt:number,baseURL:string}):ReleaseShare
  revokeShare(id:string):boolean
  revoke():void
}

const ref=z.string().regex(/^[A-Za-z0-9_-]{1,96}$/)
const time=z.int().nonnegative()
const settings=z.strictObject({
  id:ref,opensAt:time,expiresAt:time,readers:z.array(ref).max(10000),
  readLimit:z.int().nonnegative(),exportLimit:z.int().nonnegative()
})
const invite=z.strictObject({recipient:ref,expiresAt:time,baseURL:z.string().min(1).max(2048)})
function deny():never{throw new AccessDeniedError()}

// One counter per release, actor and operation. Links do not mint new allowances.
function localBudget(){
  const used=new Map<string,number>()
  return ({actor,action,limit}:ReleaseReservation)=>{
    const key=actor+':'+action
    const count=used.get(key)??0
    if(count>=limit)return false
    used.set(key,count+1)
    return true
  }
}

/** Create once on a trusted host. Only the reader returned by open belongs in a handler. */
export async function createReportRelease(provider:SummaryProvider,options:ReportReleaseOptions,signal?:AbortSignal):Promise<ReportRelease>{
  const {reserve=localBudget(),audit,clock=Date.now,...config}=options
  const {id,opensAt,expiresAt,readers,readLimit,exportLimit}=settings.parse(config)
  if(typeof reserve!=='function'||typeof clock!=='function'||(audit!==undefined&&typeof audit!=='function'))deny()
  let last=-1
  function now(){
    const t=clock()
    if(!Number.isSafeInteger(t)||t<last)deny()
    return last=t
  }
  if(expiresAt<=opensAt||expiresAt<=now())deny()
  const audience=new Set(readers)
  const links=new Map<string,{recipient:string,expiresAt:number}>()
  const source=summarySource(provider)
  const {dataset,revision}=source.policy
  const snapshot=await source.read(signal)
  signal?.throwIfAborted()
  source.assertAccess()
  if(expiresAt<=now())deny()
  let revoked=false

  function revoke(){
    revoked=true
    links.clear()
  }
  function state():ReleaseState{
    if(revoked)return 'revoked'
    try{
      source.assertAccess()
      const t=now()
      return t<opensAt?'scheduled':t>=expiresAt?'expired':'open'
    }catch{
      revoke()
      return 'revoked'
    }
  }
  function issueShare(input:Parameters<ReportRelease['issueShare']>[0]){
    const link=invite.parse(input)
    const url=endpointURL(new URL(link.baseURL).href)
    if(url.search||!['scheduled','open'].includes(state())||link.expiresAt>expiresAt||
      link.expiresAt<=Math.max(opensAt,now()))deny()
    const key=crypto.randomUUID()
    url.hash='share='+key
    links.set(key,{recipient:link.recipient,expiresAt:link.expiresAt})
    return {id:key,url:url.href,expiresAt:link.expiresAt}
  }

  function open(resolve:DataAccess['resolve'],shareId?:string):SummaryProvider{
    let reader:ReturnType<typeof bindPolicy>|undefined
    try{reader=bindPolicy({policy:source.policy,resolve})}catch{/* Record failed bindings at the attempted operation. */}
    const parsed=ref.safeParse(reader?.user.subject)
    const actor=parsed.success?parsed.data:null

    function check(){
      if(!reader||!actor)deny()
      reader.assertAccess()
      if(state()!=='open'||reader.user.role!==source.role||!matchesScope(reader.scope,source.scope))deny()
      if(shareId===undefined){
        if(!audience.has(actor))deny()
      }else{
        const link=links.get(shareId)
        if(!link||link.recipient!==actor||link.expiresAt<=now())deny()
      }
      return actor
    }

    async function deliver<T>(action:Action,signal:AbortSignal|undefined,prepare:()=>()=>T|Promise<T>):Promise<T>{
      const startedAt=now()
      const requestId=crypto.randomUUID()
      const log=async(decision:Decision)=>{
        try{
          if(audit)await audit({requestId,releaseId:id,dataset,revision,actor,action,decision,
            startedAt,durationMs:now()-startedAt})
        }catch{deny()}
      }
      let decision:Decision='deny'
      let result:T
      try{
        signal?.throwIfAborted()
        const viewer=check()
        const produce=prepare()
        const limit=action==='read'?readLimit:exportLimit
        const ok=limit>0&&await reserve({releaseId:id,actor:viewer,action,limit,expiresAt})
        signal?.throwIfAborted()
        check()
        if(ok===false){decision='limit';throw new ReleaseLimitError()}
        if(ok!==true)deny()
        result=await produce()
        signal?.throwIfAborted()
        check()
      }catch{
        await log(signal?.aborted?'aborted':decision)
        signal?.throwIfAborted()
        if(decision==='limit')throw new ReleaseLimitError()
        deny()
      }
      await log('allow')
      signal?.throwIfAborted()
      check()
      return result
    }
    return {
      assertAccess(){check()},
      summary(signal?:AbortSignal):Promise<SummaryReport>{
        return deliver('read',signal,()=>()=>structuredClone(snapshot))
      },
      exportData(input:{format:ExportFormat},signal?:AbortSignal):Promise<ExportFile>{
        return deliver('export',signal,()=>{
          const encode=source.prepare(input)
          return ()=>encode(snapshot)
        })
      }
    }
  }
  return {state,open,issueShare,revokeShare:key=>links.delete(key),revoke}
}
