import { z } from 'zod'
import { timeKey, type Row } from './index.mjs'
import type { VisualizationSpec } from './spec.mjs'
import type { RenderOptions } from './render.mjs'
import type { VisualizationPlugin } from './plugins.mjs'

const role = z.string().regex(/^[a-zA-Z][\w-]*$/).refine(s=>!['constructor','prototype','__proto__'].includes(s))
const roles = z.array(role).refine(a=>new Set(a).size===a.length,'Do not repeat a role.')
const scalar = z.union([z.string(),z.number(),z.boolean()])
const bound = z.union([z.number(),z.string()])
const interval = z.strictObject({min:bound.optional(),max:bound.optional()})
const motion = z.strictObject({duration:z.int().min(0).max(5000),easing:z.enum(['linear','ease-in','ease-out','ease-in-out'])})

/** Describes capabilities in terms of field roles, never source column names. */
export const explorerDefinition = z.strictObject({
  key:role, levels:roles, facets:roles, ranges:roles, search:roles, motion:motion.optional()
})
export type ExplorerContract = {
  key:string
  levels:readonly string[]
  facets:readonly string[]
  ranges:readonly string[]
  search:readonly string[]
  motion?:z.infer<typeof motion>
}
export type ExplorerPlugin = VisualizationPlugin & {family:'explorers',explorer:ExplorerContract}
export type ExplorerValue = z.infer<typeof scalar>
export type ExplorerRange = z.infer<typeof interval>
export const explorerStateSchema = z.strictObject({
  schema:z.literal('vizintent-view/1'),
  plugin:z.strictObject({id:z.string().min(1),version:z.string().min(1)}),
  filters:z.record(role,z.array(scalar)),ranges:z.record(role,interval),
  query:z.string(),path:z.array(z.strictObject({role,value:scalar})),
  selected:z.string().nullable()
})
export const explorerStateJSONSchema=z.toJSONSchema(explorerStateSchema,{target:'draft-2020-12'})
export type ExplorerState = z.infer<typeof explorerStateSchema>
export interface ExplorerSnapshot {
  state:ExplorerState
  total:number
  rows:Row[]
  keys:string[]
  level:string|null
  groups:{value:ExplorerValue,count:number}[]
  selected:Row|null
}
export type ExplorerAction = 'filter'|'range'|'search'|'drill'|'back'|'select'|'reset'|'restore'
export interface ExplorerChange {
  action:ExplorerAction
  previous:ExplorerState
  view:ExplorerSnapshot
}
export interface MotionEvent {
  action:ExplorerAction
  duration:number
  easing:NonNullable<ExplorerContract['motion']>['easing']
  entered:string[]
  retained:string[]
  exited:string[]
  previous:string|null
  selected:string|null
}
export interface ExplorerOptions {
  reducedMotion?:boolean
  onMotion?:(transition:MotionEvent)=>void
  onChange?:(change:ExplorerChange)=>void
}

export function checkContract(plugin:VisualizationPlugin) {
  if (!plugin.explorer) return
  if (plugin.family!=='explorers') throw Error('An explorer contract needs the explorers family.')
  const {key,levels,facets,ranges,search}=explorerDefinition.parse(plugin.explorer)
  for (const k of [key,...levels,...facets,...ranges,...search])
    if (!Object.hasOwn(plugin.accepts,k)) throw Error('Unknown explorer role '+k)
  if (!['string','number'].includes(plugin.accepts[key]!)) throw Error('Expected a string or numeric identity.')
  if (ranges.some(k=>!['number','date'].includes(plugin.accepts[k]!))) throw Error('Range roles must be numbers or dates.')
}
export function checkKeys(rows:readonly Row[],key:string) {
  if (new Set(rows.map(row=>String(row[key]))).size!==rows.length) throw Error('Explorer keys must be unique.')
}

type Draw = (rows:Row[],state:ExplorerState,options:RenderOptions)=>string
export function startExplorer(plan:VisualizationSpec,plugin:ExplorerPlugin,records:readonly object[],draw:Draw,options:ExplorerOptions={}) {
  const contract=plugin.explorer
  const fields=plan.selection.fields
  const names=Object.values(fields)
  // Expose only the bound columns in views, details and callbacks.
  const rows=records.map(row=>Object.fromEntries(names.map(k=>[k,(row as Row)[k]])) as Row)
  const read=(row:Row,k:string)=>row[fields[k]!] as ExplorerValue
  const key=(r:Row)=>String(read(r,contract.key))
  const initial:ExplorerState={schema:'vizintent-view/1',plugin:{...plan.plugin!},filters:{},ranges:{},query:'',path:[],selected:null}
  const onChange=new Set<NonNullable<ExplorerOptions['onChange']>>()
  const onMotion=new Set<NonNullable<ExplorerOptions['onMotion']>>()
  if (options.onChange) onChange.add(options.onChange)
  if (options.onMotion) onMotion.add(options.onMotion)
  let reduced=options.reducedMotion??false
  let notifying=false

  function compareValue(k:string,v:ExplorerValue) {
    const date=plugin.accepts[k]==='date'
    const n=date && typeof v==='string' ? timeKey(v) : !date && typeof v==='number' ? v : undefined
    if(n===undefined || !Number.isFinite(n)) throw Error('Invalid range value for '+k)
    return n
  }
  function valid(k:string,v:ExplorerValue) {
    const type=plugin.accepts[k]
    if (type==='date') compareValue(k,v)
    else if (typeof v!==type) throw Error('Wrong value type for '+k)
  }
  function compute(state:ExplorerState,strict=false):ExplorerSnapshot {
    if (state.plugin.id!==plugin.id || state.plugin.version!==plugin.version) throw Error('Explorer plugin version or ID mismatch.')
    const filters=Object.entries(state.filters).map(([k,values])=>{
      if (!contract.facets.includes(k)) throw Error('Unsupported facet '+k)
      values.forEach(v=>valid(k,v))
      const set=new Set(values)
      return (r:Row)=>set.has(read(r,k))
    })
    for (const [k,bounds] of Object.entries(state.ranges)) {
      if (!contract.ranges.includes(k)) throw Error('Unsupported range '+k)
      if (bounds.min===undefined && bounds.max===undefined) throw Error('Provide at least one range bound.')
      const min=bounds.min===undefined ? -Infinity : compareValue(k,bounds.min)
      const max=bounds.max===undefined ? Infinity : compareValue(k,bounds.max)
      if (min>max) throw Error('Minimum exceeds maximum for '+k)
      filters.push(row=>{
        const n=compareValue(k,read(row,k))
        return n>=min && n<=max
      })
    }
    const query=state.query.trim().toLowerCase()
    if (query) {
      if (!contract.search.length) throw Error('Search is disabled for this explorer.')
      filters.push(row=>contract.search.some(k=>String(read(row,k)).toLowerCase().includes(query)))
    }
    let branch=rows
    for (const [depth,{role,value}] of state.path.entries()) {
      if (contract.levels[depth]!==role) throw Error('Invalid drill path.')
      valid(role,value)
      branch=branch.filter(r=>read(r,role)===value)
      if (!branch.length) throw Error('Unknown drill group.')
    }
    const subset=branch.filter(r=>filters.every(fn=>fn(r)))
    const level=contract.levels[state.path.length]??null
    const counts=new Map<ExplorerValue,number>()
    if (level) for(const r of subset){
      const v=read(r,level)
      counts.set(v,(counts.get(v)??0)+1)
    }
    const selected=state.selected===null?null:subset.find(r=>key(r)===state.selected)??null
    if (!selected && state.selected!==null) {
      if (strict) throw Error('Selected key is outside the visible rows.')
      state.selected=null
    }
    return {state,total:rows.length,rows:subset,keys:subset.map(key),level,
      groups:Array.from(counts,([value,count])=>({value,count})),selected}
  }
  let current=compute(structuredClone(initial))
  const snapshot=()=>structuredClone(current)
  function commit(action:ExplorerAction,input:unknown):ExplorerSnapshot {
    if (notifying) throw Error('Do not dispatch explorer actions inside hooks.')
    const next=compute(explorerStateSchema.parse(input),action==='select'||action==='restore')
    const before=current
    if (JSON.stringify(next.state)===JSON.stringify(before.state)) return snapshot()
    current=next
    notifying=true
    try {
      for (const callback of [...onChange]) callback({action,previous:structuredClone(before.state),view:snapshot()})
      if (contract.motion?.duration && !reduced && onMotion.size) {
        const old=new Set(before.keys),visible=new Set(next.keys)
        const transition:MotionEvent={action,...contract.motion,
          entered:next.keys.filter(k=>!old.has(k)),retained:next.keys.filter(k=>old.has(k)),
          exited:before.keys.filter(k=>!visible.has(k)),previous:before.state.selected,selected:next.state.selected}
        for(const callback of [...onMotion])callback(structuredClone(transition))
      }
    } finally { notifying=false }
    return snapshot()
  }
  return {
    snapshot,
    save:()=>structuredClone(current.state),
    restore:(state:unknown)=>commit('restore',state),
    reset:()=>commit('reset',initial),
    filter(k:string,values:readonly ExplorerValue[]|null){
      if(!contract.facets.includes(k))throw Error('Unsupported facet '+k)
      const filters={...current.state.filters}
      if(values===null)delete filters[k]
      else {
        if(!Array.isArray(values))throw Error('Supply a list of values or null.')
        filters[k]=[...new Set(values)]
      }
      return commit('filter',{...current.state,filters})
    },
    range(k:string,bounds:ExplorerRange|null){
      if(!contract.ranges.includes(k))throw Error('Unsupported range '+k)
      const ranges={...current.state.ranges}
      if(bounds===null)delete ranges[k]
      else ranges[k]=bounds
      return commit('range',{...current.state,ranges})
    },
    search:(query:string)=>commit('search',{...current.state,query}),
    drill(value:ExplorerValue){
      const {level,groups,state}=current
      if (!level || !groups.some(g=>g.value===value)) throw Error('Choose a visible group.')
      return commit('drill',{...state,path:[...state.path,{role:level,value}]})
    },
    back(depth=Math.max(current.state.path.length-1,0)){
      const path=current.state.path
      if (!Number.isInteger(depth)||depth<0||depth>path.length) throw Error('Invalid drill depth.')
      return commit('back',{...current.state,path:path.slice(0,depth)})
    },
    select:(id:string|number|null)=>commit('select',{...current.state,selected:id===null?null:String(id)}),
    subscribe(fn:NonNullable<ExplorerOptions['onChange']>){ onChange.add(fn);return ()=>onChange.delete(fn) },
    onMotion(fn:NonNullable<ExplorerOptions['onMotion']>){ onMotion.add(fn);return ()=>onMotion.delete(fn) },
    setReducedMotion(value:boolean){reduced=value},
    render(options:RenderOptions={}){
      if (!current.rows.length) throw Error('No records match this view.')
      return draw(structuredClone(current.rows),structuredClone(current.state),options)
    }
  }
}
export type ExplorerSession = ReturnType<typeof startExplorer>
