import {z} from 'zod'
import type {DataPage, DataQuery, DataRow, DataValue} from './data-explorer.mjs'

const field=z.string().min(1).max(128).refine(k=>k===k.trim()&&!['constructor','prototype','__proto__'].includes(k))
const list=z.array(field).refine(a=>new Set(a).size===a.length)
const value=z.union([z.string().min(1).max(512).refine(s=>!!s.trim()),z.int()])
const action=z.enum(['read','sort','filter','search','aggregate','drill','select','reveal','export'])
export const fileFormat=z.enum(['csv','json','yaml','html','svg'])
export type ExportFormat=z.infer<typeof fileFormat>
const summary=z.strictObject({
  subject:field,groupBy:field,measures:list.refine(a=>a.length<=12),
  minSubjects:z.int().min(2).max(1000000)
})
const download=z.strictObject({
  formats:z.array(fileFormat).min(1),maxRows:z.int().min(1).max(10000),
  columns:list.refine(a=>a.length>0).optional(),bulk:z.boolean().optional()
})
const grant=z.strictObject({
  summary:summary.optional(),download:download.optional(),
  columns:list,actions:z.array(action),
  where:z.record(field,field).optional(),
  masks:z.record(field,z.enum(['redact','last4'])).optional(),
  purpose:field.optional()
})
export const accessPolicySchema=z.strictObject({
  dataset:field,revision:field,tenant:field,
  fields:z.record(field,z.enum(['public','pii','private'])),
  roles:z.record(field,grant)
})
const identity=z.strictObject({
  dataset:field,role:field,tenant:value,subject:field.optional(),claims:z.record(field,value).optional(),
  purpose:field.optional(),expiresAt:z.int().positive().optional()
})
export type AccessAction=z.infer<typeof action>
export type AccessIdentity=z.infer<typeof identity>
type Policy=z.infer<typeof accessPolicySchema>
type Grant=z.infer<typeof grant>
export type AccessPolicy=Omit<Policy,'roles'>&{
  roles:Record<string,Omit<Grant,'columns'|'actions'|'summary'|'download'>&{
    columns:readonly string[],actions:readonly AccessAction[],
    summary?:Omit<z.infer<typeof summary>,'measures'>&{measures:readonly string[]},
    download?:Omit<z.infer<typeof download>,'formats'|'columns'>&{formats:readonly ExportFormat[],columns?:readonly string[]}
  }>
}
export interface AccessEvent{
  dataset:string
  revision:string
  role:string
  operation:'query'|'export'
  decision:'allow'|'deny'
}
export interface DataAccess{
  policy:AccessPolicy
  /** Trusted, synchronous host state. Return null on logout or revocation. */
  resolve:()=>AccessIdentity|null
  audit?:(event:AccessEvent)=>void
}
export class AccessDeniedError extends Error{
  constructor(){super('Access denied (403).');this.name='AccessDeniedError'}
}
function deny():never{throw new AccessDeniedError()}
type Operation=AccessEvent['operation']
type Scope=Record<string,string|number>
type Masks=NonNullable<Grant['masks']>
export interface AccessPlan{
  key:string
  columns:string[]
  levels:string[]
  facets:string[]
  search:string[]
  measures:string[]
  sortable:string[]
  scope:Scope
  masks:Masks
}
type Config={key:string,columns:readonly string[],levels?:readonly string[],facets?:readonly string[],search?:readonly string[],measures?:readonly string[]}

export function matchesScope(record:object,scope:Scope){
  return Object.entries(scope).every(([k,v])=>Object.hasOwn(record,k)&&(record as Record<string,unknown>)[k]===v)
}
export function maskedValue(value:unknown,mode:Masks[string]):DataValue|null{
  if(value==null)return null
  if(mode==='last4'&&typeof value==='string'&&/^[0-9]{8,32}$/.test(value))return '•••• '+value.slice(-4)
  return '••••'
}
export function projectRow(row:object,plan:Pick<AccessPlan,'columns'|'masks'>):DataRow{
  const source=row as DataRow
  return Object.fromEntries(plan.columns.map(k=>{
    const v=Object.hasOwn(source,k)?source[k]:null
    return [k,Object.hasOwn(plan.masks,k)?maskedValue(v,plan.masks[k]!):v??null]
  }))
}
function scopeFor(policy:Policy,user:AccessIdentity){
  if(user.dataset!==policy.dataset||!Object.hasOwn(policy.roles,user.role))deny()
  const role=policy.roles[user.role]!
  const can=(a:AccessAction)=>role.actions.includes(a)
  if(role.purpose!==undefined&&role.purpose!==user.purpose)deny()
  const scope:Scope={[policy.tenant]:user.tenant}
  for(const [column,claim] of Object.entries(role.where??{})){
    if(column===policy.tenant||!user.claims||!Object.hasOwn(user.claims,claim))deny()
    scope[column]=user.claims[claim]!
  }
  if(role.download&&!can('export'))deny()
  return {role,can,scope}
}

function compile(config:Config,policy:Policy,user:AccessIdentity){
  const {key,columns}=config
  const {role,can,scope}=scopeFor(policy,user)
  if(role.summary||!can('read'))deny()
  const masks=role.masks??{}
  const visible=role.columns
  const clear=(k:string)=>visible.includes(k)&&policy.fields[k]==='public'
  for(const k of visible){
    if(!columns.includes(k)||!Object.hasOwn(policy.fields,k)||policy.fields[k]==='private'||k===policy.tenant)deny()
    if(policy.fields[k]==='pii'&&!Object.hasOwn(masks,k)&&(!can('reveal')||!role.purpose||!user.expiresAt))deny()
  }
  for(const k of Object.keys(masks))if(!visible.includes(k)||policy.fields[k]!=='pii')deny()
  if(!clear(key))deny()
  const levels:string[]=[]
  for(const k of config.levels??[]){
    if(!can('aggregate')||!clear(k))break
    levels.push(k)
  }
  const plan:AccessPlan={
    key,columns:columns.filter(k=>visible.includes(k)),scope,masks,levels,
    sortable:can('sort')?visible.filter(clear):[],
    measures:can('aggregate')?(config.measures??[]).filter(clear):[],
    facets:can('filter')?(config.facets??[]).filter(clear):[],
    search:can('search')?(config.search??[]).filter(clear):[]
  }
  const files=role.download
  const exported=files?.columns??plan.columns
  if(files&&exported.some(k=>!visible.includes(k)||!clear(k)&&!Object.hasOwn(masks,k)))deny()
  return {can,plan,files,exported}
}

/** Bind one provider to one trusted identity and policy revision. Never change its scope in place. */
export function bindPolicy(access:DataAccess){
  try{
    const policy=accessPolicySchema.parse(access.policy)
    const read=()=>{
      const user=identity.parse(access.resolve())
      if(user.expiresAt!==undefined&&user.expiresAt<=Date.now())deny()
      return user
    }
    const user=read()
    const {role,can,scope}=scopeFor(policy,user)
    const stamp=JSON.stringify(user),rules=JSON.stringify(policy)
    let revoked=false
    function assertAccess(){
      if(!revoked){
        try{
          if(JSON.stringify(read())===stamp&&JSON.stringify(accessPolicySchema.parse(access.policy))===rules)return
        }catch{/* Any invalid or missing context invalidates this binding. */}
        revoked=true
      }
      deny()
    }
    function report(operation:Operation,decision:AccessEvent['decision']){
      try{access.audit?.({dataset:policy.dataset,revision:policy.revision,role:user.role,operation,decision})}
      catch{deny()}
    }
    function reject(operation:Operation):never{
      report(operation,'deny')
      deny()
    }
    return {role,can,scope,policy,user,assertAccess,report,reject}
  }catch{deny()}
}

export function bindAccess(config:Config,access:DataAccess){
  try{
    const {policy,user,assertAccess,report,reject}=bindPolicy(access)
    const {can,plan,files,exported}=compile(config,policy,user)
    function check(q:DataQuery,op:Operation|'file'){
      assertAccess()
      if((op!=='query'&&!can('export'))||
        (q.sort&&!plan.sortable.includes(q.sort.column))||
        (q.selected!==null&&!can('select'))||
        (q.path.length&&(!can('drill')||q.path.length>plan.levels.length))||
        (q.search.trim()&&!plan.search.length)||
        Object.keys(q.filters).some(k=>!plan.facets.includes(k))||
        Object.keys(q.ranges).some(k=>!can('filter')||!plan.measures.includes(k)))deny()
    }
    function complete(page:DataPage,op:Operation|'file'){
      assertAccess()
      const exact=(obj:object,names:string[])=>Object.keys(obj).length===names.length&&names.every(k=>Object.hasOwn(obj,k))
      if(page.level!==(plan.levels[page.query.path.length]??null))deny()
      for(const totals of [page,...page.groups]){
        if(!exact(totals.sums,plan.measures)||totals.aggregates&&!exact(totals.aggregates,plan.measures))deny()
      }
      for(const row of page.selected?[...page.rows,page.selected]:page.rows){
        if(!exact(row,plan.columns))deny()
        for(const [k,mask] of Object.entries(plan.masks)){
          const v=row[k]
          if(v!==null&&v!=='••••'&&!(mask==='last4'&&typeof v==='string'&&/^•••• [0-9]{4}$/.test(v)))deny()
        }
        for(const k of plan.columns)if(Object.hasOwn(plan.scope,k)&&row[k]!==plan.scope[k])deny()
      }
      if(page.selected&&String(page.selected[plan.key])!==page.query.selected)deny()
      if(op==='export'&&files){
        if(page.rows.length>files.maxRows)deny()
        page.rows=page.rows.map(row=>Object.fromEntries(exported.map(k=>[k,row[k]!])))
      }
      if(op!=='file')report(op,'allow')
      assertAccess()
      return page
    }
    return {plan,check,complete,assertAccess,reject,report,files,exported}
  }catch{deny()}
}
