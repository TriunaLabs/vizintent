import {rowDownload,type ExportSource} from './downloads.mjs'
import {type ExportFormat,AccessDeniedError,bindAccess,matchesScope,projectRow,type DataAccess} from './access-policy.mjs'
import {z} from 'zod'

const field=z.string().min(1).refine(s=>s.trim()===s&&!['__proto__','prototype','constructor'].includes(s))
const scalar=z.union([z.string(),z.number(),z.boolean()])
const sort=z.strictObject({column:field,direction:z.enum(['asc','desc'])})
const range=z.strictObject({min:z.number().optional(),max:z.number().optional()})
  .refine(r=>r.min===undefined||r.max===undefined||r.min<=r.max,'Reversed range.')
export const dataQuerySchema=z.strictObject({
  page:z.int().positive(),pageSize:z.int().min(1).max(500),sort:sort.nullable(),
  search:z.string().max(500),filters:z.record(field,z.array(scalar)),ranges:z.record(field,range),
  path:z.array(scalar),selected:z.string().nullable()
})
export type DataQuery=z.infer<typeof dataQuerySchema>
export type DataValue=z.infer<typeof scalar>
export type DataRow=Record<string,DataValue|null>
type Column<T>=Extract<keyof T,string>

export interface DataConfig<T extends object>{
  /** Omit only for trusted, unrestricted input. */
  access?:DataAccess
  key:Column<T>
  /** Only these scalar columns can be queried or returned. Include the key. */
  columns:readonly Column<T>[]
  levels?:readonly Column<T>[]
  facets?:readonly Column<T>[]
  search?:readonly Column<T>[]
  /** Numeric columns that can be summed or filtered by interval. */
  measures?:readonly Column<T>[]
  pageSize?:number
  sort?:{column:Column<T>,direction:'asc'|'desc'}
}
export interface MeasureStats{
  count:number
  sum:number
  min:number|null
  max:number|null
  mean:number|null
}
export interface DataGroup{
  value:DataValue
  count:number
  sums:Record<string,number>
  aggregates?:Record<string,MeasureStats>
}
export interface DataPage{
  query:DataQuery
  total:number
  matched:number
  pages:number
  rows:DataRow[]
  level:string|null
  groups:DataGroup[]
  sums:Record<string,number>
  aggregates?:Record<string,MeasureStats>
  selected:DataRow|null
}
/** An application can implement this same contract with server-side aggregation. */
export interface DataProvider extends ExportSource{
  assertAccess?():void
  exportPage?(query:DataQuery,signal?:AbortSignal):DataRow[]|Promise<DataRow[]>
  query(query:DataQuery,signal?:AbortSignal):DataPage|Promise<DataPage>
}
export function dataQuery(patch:Partial<DataQuery>={}):DataQuery{
  return dataQuerySchema.parse({page:1,pageSize:25,sort:null,search:'',filters:{},ranges:{},path:[],selected:null,...patch})
}

function unique(names:readonly string[]){
  if(new Set(names).size!==names.length)throw Error('Duplicate column in a field list.')
  return names.map(name=>field.parse(name))
}
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
function compare(a:DataValue,b:DataValue){
  if(typeof a==='number'&&typeof b==='number')return a-b
  if(typeof a!==typeof b)return typeof a<typeof b?-1:1
  return collator.compare(String(a),String(b))
}

/** Cache just the most recent filtered population and ordering, never every page. */
export function createDataProvider<T extends object>(records:readonly T[],config:DataConfig<NoInfer<T>>){
  const guard='access' in config?bindAccess(config,config.access!):undefined
  let source:ReturnType<typeof localProvider<T>>
  try{
    if(guard){
      const {plan}=guard
      const authorized=records.filter(r=>matchesScope(r,plan.scope)).map(r=>projectRow(r,plan))
      source=localProvider(authorized,plan)
    }else source=localProvider(records,config)
  }catch(error){
    if(guard)throw new AccessDeniedError()
    throw error
  }
  function run(input:DataQuery,signal:AbortSignal|undefined,operation:'query'|'export'|'file'){
    signal?.throwIfAborted()
    if(!guard){
      if(operation!=='query')throw new AccessDeniedError()
      return source.query(input,signal)
    }
    try{
      const q=dataQuerySchema.parse(input)
      guard.check(q,operation)
      return guard.complete(source.query(q,signal),operation)
    }catch{
      if(operation==='file')throw new AccessDeniedError()
      return guard.reject(operation)
    }
  }
  return {
    exportData:rowDownload(guard,run),
    query:(q:DataQuery,signal?:AbortSignal)=>run(q,signal,'query'),
    exportPage:(q:DataQuery,signal?:AbortSignal)=>run(q,signal,'export').rows,
    assertAccess:()=>guard?.assertAccess()
  } satisfies DataProvider
}

function localProvider<T extends object>(records:readonly T[],config:DataConfig<NoInfer<T>>){
  const key:string=config.key
  const columns=unique(config.columns)
  const measures=unique(config.measures??[])
  const facets=unique(config.facets??[])
  const levels=unique(config.levels??[])
  const search=unique(config.search??[])
  const bound=new Set(columns)
  const numeric=new Set(measures)
  const required=new Set([...levels,key])
  for(const name of [key,...measures,...levels,...facets,...search])
    if(!bound.has(name))throw Error('Unbound column '+name)
  const ids=new Set<string>()
  const rows:DataRow[]=[]
  const terms:string[]=[]
  for(const record of records){
    const row:DataRow={}
    for(const name of columns){
      const v=Object.hasOwn(record,name)?(record as Record<string,unknown>)[name]:null
      if(v==null){
        if(required.has(name))throw Error('Missing key or level in '+name)
        row[name]=null
        continue
      }
      if(typeof v==='number'? !Number.isFinite(v):numeric.has(name)||typeof v!=='string'&&typeof v!=='boolean')
        throw Error('Invalid scalar or measure in '+name)
      row[name]=v as DataValue
    }
    const id=String(row[key])
    if(!id.trim()||typeof row[key]==='boolean'||ids.has(id))throw Error('Expected a unique numeric or text key.')
    ids.add(id)
    rows.push(row)
    if(search.length)terms.push(search.map(c=>row[c]??'').join('\n').toLowerCase())
  }

  const empty=():Record<string,number>=>Object.fromEntries(measures.map(k=>[k,0]))
  const stats=():Record<string,MeasureStats>=>Object.fromEntries(measures.map(k=>
    [k,{count:0,sum:0,mean:null,min:null,max:null}]))
  function add(s:MeasureStats,value:number){
    s.sum+=value
    s.count++
    s.min=Math.min(s.min??value,value)
    s.max=Math.max(s.max??value,value)
  }
  function population(q:DataQuery){
    if(q.path.length>levels.length)throw Error('Too many drill levels.')
    const facetsInUse=Object.entries(q.filters).map(([k,values])=>{
      if(!facets.includes(k))throw Error('Unknown facet '+k)
      return {key:k,set:new Set(values)}
    })
    const ranges=Object.entries(q.ranges)
    for(const [k] of ranges)if(!numeric.has(k))throw Error('Unknown measure '+k)
    const needle=q.search.trim().toLowerCase()
    if(needle&&!search.length)throw Error('No searchable columns.')
    const level=levels[q.path.length]??null
    const groups=new Map<DataValue,DataGroup>()
    const sums=empty(),aggregates=stats()
    const matches:DataRow[]=[]
    for(let i=0;i<rows.length;i++){
      const row=rows[i]!
      if(needle&&!terms[i]!.includes(needle))continue
      if(q.path.some((v,n)=>row[levels[n]!]!==v))continue
      if(facetsInUse.some(({key,set})=>set.size&&!set.has(row[key] as DataValue)))continue
      if(ranges.some(([k,r])=>{
        const n=row[k]
        return typeof n!=='number'||r.min!==undefined&&n<r.min||r.max!==undefined&&n>r.max
      }))continue
      matches.push(row)
      let group:DataGroup|undefined
      if(level){
        const value=row[level] as DataValue
        group=groups.get(value)
        if(!group){group={value,count:0,sums:empty(),aggregates:stats()};groups.set(value,group)}
        group.count++
      }
      for(const k of measures){
        const v=row[k]
        if(typeof v!=='number')continue
        add(aggregates[k]!,v)
        if(group)add(group.aggregates![k]!,v)
      }
    }
    for(const totals of [{aggregates,sums},...groups.values()]){
      for(const k of measures){
        const value=totals.aggregates![k]!
        if(!Number.isFinite(value.sum))throw Error('Non-finite aggregate.')
        value.mean=value.count?value.sum/value.count:null
        totals.sums[k]=value.sum
      }
    }
    return {matches,level,groups:[...groups.values()],sums,aggregates}
  }
  let cached:ReturnType<typeof population>|undefined
  let lastScope='',lastSort='',ordered:DataRow[]=[]
  function query(input:DataQuery,signal?:AbortSignal):DataPage{
    signal?.throwIfAborted()
    const q=dataQuerySchema.parse(input)
    const {search,filters,ranges,path,sort}=q
    if(sort&&!bound.has(sort.column))throw Error('Unknown sort column.')
    const scope=JSON.stringify({search,filters,ranges,path})
    if(!cached||scope!==lastScope){
      cached=population(q)
      lastScope=scope
      lastSort=''
    }
    const {matches,groups,sums,level,aggregates}=cached
    const order=JSON.stringify(sort)
    if(lastSort!==order){
      ordered=sort?[...matches].sort((l,r)=>{
        const a=l[sort.column],b=r[sort.column]
        if(a==null||b==null)return a==null?(b==null?0:1):-1
        return (sort.direction==='desc'?-1:1)*compare(a,b)
      }):matches
      lastSort=order
    }
    const pages=Math.ceil(ordered.length/q.pageSize)
    q.page=Math.min(q.page,Math.max(1,pages))
    const start=(q.page-1)*q.pageSize
    const selected=q.selected===null?null:matches.find(r=>String(r[key])===q.selected)??null
    if(!selected)q.selected=null
    return structuredClone({query:q,total:rows.length,matched:matches.length,pages,level,groups,sums,aggregates,
      rows:ordered.slice(start,start+q.pageSize),selected})
  }
  return {query} satisfies DataProvider
}

/** Local controller. Changing the population or sort starts at page one. */
export function createDataExplorer<T extends object>(records:readonly T[],config:DataConfig<NoInfer<T>>){
  const provider=createDataProvider(records,config)
  const initial=dataQuery({pageSize:config.pageSize??25,sort:config.sort??null})
  let current=provider.query(initial)
  const snapshot=()=>{provider.assertAccess();return structuredClone(current)}
  function restore(input:DataQuery){
    current=provider.query(input)
    return snapshot()
  }
  function update(patch:Partial<DataQuery>){
    const restart=['search','filters','ranges','path','sort','pageSize'].some(k=>Object.hasOwn(patch,k))
    return restore({...current.query,...restart?{page:1,selected:null}:{},...patch})
  }
  return {
    snapshot,save:()=>snapshot().query,restore,update,
    exportPage:()=>provider.exportPage(current.query),
    exportData:(input:{format:ExportFormat,all?:boolean},signal?:AbortSignal)=>
      provider.exportData({...input,query:{...current.query,selected:null}},signal),
    reset:()=>restore(initial),
    page:(page:number)=>update({page,selected:null}),
    pageSize:(pageSize:number)=>update({pageSize}),
    sort:(column:Column<T>,direction:'asc'|'desc'='asc')=>update({sort:{column,direction}}),
    search:(search:string)=>update({search}),
    filter(column:Column<T>,values:readonly DataValue[]){
      const filters={...current.query.filters,[column]:[...values]}
      if(!values.length)delete filters[column]
      return update({filters})
    },
    range(column:Column<T>,min?:number,max?:number){
      const ranges={...current.query.ranges,[column]:{min,max}}
      if(min===undefined&&max===undefined)delete ranges[column]
      return update({ranges})
    },
    drill(value:DataValue){
      provider.assertAccess()
      if(!current.groups.some(g=>g.value===value))throw Error('Select a visible group.')
      return update({path:[...current.query.path,value]})
    },
    back:(depth=Math.max(0,current.query.path.length-1))=>{
      if(!Number.isInteger(depth)||depth<0||depth>current.query.path.length)throw Error('Invalid drill depth.')
      return update({path:current.query.path.slice(0,depth)})
    },
    select:(value:string|number|null)=>update({selected:value==null?null:String(value)})
  }
}

export {renderDataTable,inlineSparkline,type TableColumn} from './data-table.mjs'
