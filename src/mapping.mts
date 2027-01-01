import { version as engineVersion } from './version.mjs'
import { library, forms } from './mappings/catalog.mjs'
import { facts as conditions } from './mappings/model.mjs'
import type { Row } from './index.mjs'

export type MappingFamily = 'charts' | 'diagrams'
export interface MappingRequest {
  /** Shape key, e.g. charts/three, or auto to match named fields across shapes. */
  mapping: string
  family?: MappingFamily
  fields?: Readonly<Record<string,string>>
  rows?: readonly Row[]
  facts?: readonly string[]
  prefer?: string
  limit?: number
}
type ValueType = 'string' | 'number' | 'boolean' | 'date'
type Shape = {
  id:string, family:MappingFamily, title:string, keys:string[], columns:string[], rows:Row[],
  options:{type:string,requires:string[]}[], storyUrl?:string
}
type Form = { title:string, why:string, watch:string, url:string }
export interface MappingRule {
  key: string
  shape: string
  family: MappingFamily
  id: string
  title: string
  question: string
  fields: Record<string,ValueType>
  facts: string[]
  why: string
  caution: string
  source: string
  order: number
}
export interface MappingCandidate extends MappingRule {
  mapping: Record<string,string>
  specificity: number
  reasons: string[]
}
export interface MappingResult {
  version: string
  status: 'recommended' | 'needs-input'
  recommendation: MappingCandidate | null
  alternatives: MappingCandidate[]
  exclusions: { key:string, id:string, missing:string[], reasons:string[] }[]
  warnings: string[]
  question?: string
}
const shapes = library as unknown as Shape[]
const byKey = new Map(shapes.map(s=>[s.family+'/'+s.id,s]))
const labels:Record<string,string> = conditions
const absent=(v:unknown)=>v==null || (typeof v==='string'&&!v.trim())
const isObject=(v:unknown):v is Row=>!!v && typeof v==='object' && !Array.isArray(v)
const isDate=(v:unknown)=>typeof v==='string' && /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v
const rules:MappingRule[] = shapes.flatMap(s=>s.options.map(({type,requires},order)=>{
  const form=(forms as unknown as Record<MappingFamily,Record<string,Form>>)[s.family][type]!
  const shape=s.family+'/'+s.id
  const fields:Record<string,ValueType>={}
  for(const k of requires.filter(k=>!k.startsWith('+'))){
    const value=s.rows.find(r=>!absent(r[k]))?.[k]
    fields[k]=isDate(value)?'date':typeof value as ValueType
  }
  return {key:shape+'/'+type,shape,family:s.family,id:type,title:form.title,question:s.title,
    fields,facts:requires.filter(k=>k.startsWith('+')).map(k=>k.slice(1)),
    why:form.why,caution:form.watch,source:form.url,order}
}))

export const mappingCatalog=():MappingRule[]=>structuredClone(rules)
export const mappingFacts=():Record<string,string>=>({...labels})
export function mappingExample(shape:string):MappingRequest & {rows:Row[],fields:Record<string,string>,facts:string[]} {
  const s=byKey.get(shape)
  if(!s)throw new TypeError('Unknown mapping shape '+shape)
  return {mapping:shape,fields:Object.fromEntries(s.columns.map(k=>[k,k])),
    facts:s.keys.filter(k=>k.startsWith('+')).map(k=>k.slice(1)),rows:structuredClone(s.rows)}
}
function check(ok:unknown,message:string):asserts ok{
  if(!ok)throw new TypeError(message)
}
function validate(input:MappingRequest) {
  check(isObject(input),'Expected a mapping request.')
  for(const k of Object.keys(input))check(['mapping','family','fields','facts','rows','prefer','limit'].includes(k),'Unknown request key '+k)
  check(typeof input.mapping==='string'&&(input.mapping==='auto'||byKey.has(input.mapping)),'Unknown mapping shape. Use mappingCatalog().')
  const family=input.family
  check(family===undefined||family==='charts'||family==='diagrams','Invalid mapping family.')
  check(!family||input.mapping==='auto'||byKey.get(input.mapping)?.family===family,'Family and mapping disagree.')
  if(input.limit!==undefined)check(Number.isInteger(input.limit)&&input.limit>0,'Expected a positive limit.')
  if(input.prefer!==undefined)check(typeof input.prefer==='string','Expected a visual id or rule key.')
  if(input.facts!==undefined)check(Array.isArray(input.facts)&&input.facts.every(k=>typeof k==='string'&&Object.hasOwn(labels,k)),'Unknown mapping fact. Use mappingFacts().')
  if(input.rows!==undefined)check(Array.isArray(input.rows)&&input.rows.every(isObject),'Expected an array of objects.')
  if(input.fields!==undefined){
    check(isObject(input.fields),'Expected role-to-column mappings.')
    const scope=byKey.get(input.mapping)
    for(const [k,v] of Object.entries(input.fields)){
      check(scope?scope.columns.includes(k):shapes.some(s=>s.columns.includes(k)),'Unknown mapping field '+k)
      check(typeof v==='string'&&v.trim(),'Expected a column name for '+k)
    }
  }
}
const nonnegative = new Set(['bubble','bubblemap','cartogram','sankey','chord','pie','donut','treemap','circularpacking','sunburst','pyramid','punch','circularbarplot','polar','unit-grid','stacked','stackedarea','streamgraph','wordcloud','schedule-network'])
function problems(rule:MappingRule,rows:readonly Row[],fields:Record<string,string>){
  const errors:string[]=[]
  const names=Object.keys(rule.fields)
  const last=names.at(-1)
  for(const k of names){
    const col=fields[k]!
    const values=rows.map(row=>Object.hasOwn(row,col)?row[col]:null).filter(v=>!absent(v))
    const type=rule.fields[k]!
    if(!values.length){errors.push('No usable values for '+col+'.'); continue}
    if(!values.every(v=>type==='date'?isDate(v):type==='number'?Number.isFinite(v):typeof v===type)){
      errors.push('Expected '+type+' values in '+col+'.'); continue
    }
    if(type!=='number')continue
    const nums=values as number[]
    if((k===last&&nonnegative.has(rule.id)||rule.facts.includes('parts')||rule.id==='stackedarea'||rule.id==='streamgraph')&&nums.some(n=>n<0))errors.push('Negative values in '+col+'.')
    if((k==='latitude'||k.endsWith('Lat'))&&nums.some(n=>Math.abs(n)>90))errors.push('Latitude out of range.')
    if((k==='longitude'||k.endsWith('Lon'))&&nums.some(n=>Math.abs(n)>180))errors.push('Longitude out of range.')
    if(rule.id==='unit-grid'&&nums.some(n=>!Number.isInteger(n)||n>100))errors.push('Expected a whole count out of 100.')
    if(rule.id==='bubble'&&k===last&&nums.some(n=>n<=0))errors.push('Bubble size must be positive.')
  }
  const value=(r:Row,k:string)=>r[fields[k]!]
  if(rule.id==='gantt'&&rows.some(r=>String(value(r,'start'))>String(value(r,'end'))))errors.push('A task ends before it begins.')
  if(rule.id==='packet-structure'&&rows.some(r=>Number(value(r,'bits'))<=0||Number(value(r,'offset'))<0))errors.push('Invalid bit range.')
  if(rule.id==='venn'&&new Set(rows.map(r=>value(r,last!))).size!==2)errors.push('This mapping compares two sets.')
  if(rule.id==='schedule-network'){
    const done=new Set<unknown>()
    for(let i=0;i<rows.length;i++){
      const before=done.size
      for(const task of new Set(rows.map(r=>value(r,'task')))){
        if(rows.every(r=>value(r,'task')!==task||absent(value(r,'predecessor'))||done.has(value(r,'predecessor'))))done.add(task)
      }
      if(done.size===before)break
    }
    if(rows.some(r=>!done.has(value(r,'task'))))errors.push('Missing or cyclic predecessors.')
  }
  return errors
}

export function recommendMapping(input:MappingRequest):MappingResult {
  validate(input)
  const {mapping,rows,facts=[],prefer}=input
  const available=new Set<string>()
  if(rows)for(const row of rows)for(const name of Object.keys(row))if(!absent(row[name]))available.add(name)
  const candidates:MappingCandidate[]=[]
  const exclusions:MappingResult['exclusions']=[]
  const warnings:string[]=[]
  const enabled=new Set(facts)
  for(const rule of rules){
    if(mapping!=='auto'&&mapping!==rule.shape||input.family&&input.family!==rule.family)continue
    const missing:string[]=[],reasons:string[]=[],fields:Record<string,string>={}
    for(const k of Object.keys(rule.fields)){
      const name=input.fields?(Object.hasOwn(input.fields,k)?input.fields[k]:undefined):k
      if(!name||rows&&!available.has(name)||!rows&&!input.fields)missing.push(k)
      else fields[k]=name
    }
    for(const fact of rule.facts)if(!enabled.has(fact))missing.push('+'+fact)
    if(new Set(Object.values(fields)).size!==Object.keys(fields).length)reasons.push('Use a different column for each role.')
    if(!missing.length&&rows)reasons.push(...problems(rule,rows,fields))
    if(missing.length||reasons.length){
      exclusions.push({id:rule.id,key:rule.key,missing,reasons:[...missing.map(k=>k.startsWith('+')?'Confirm '+labels[k.slice(1)]+'.':'Add '+k+'.'),...reasons]})
      continue
    }
    candidates.push({...rule,mapping:fields,specificity:Object.keys(fields).length+rule.facts.length,
      reasons:[rule.why,...rule.facts.map(k=>labels[k]!)]})
  }
  candidates.sort((a,b)=>b.specificity-a.specificity)
  const index=candidates.findIndex(c=>prefer===c.key||prefer===c.id)
  if(prefer&&index===-1)warnings.push('Preference is ineligible. Check exclusions.')
  if(index>0)candidates.unshift(candidates.splice(index,1)[0]!)
  if(!rows)warnings.push('Metadata only. Verify field types and values before drawing.')
  const best=candidates[0]??null
  return structuredClone({version:engineVersion,status:best?'recommended':'needs-input',recommendation:best,
    alternatives:candidates.slice(1,input.limit??candidates.length),exclusions,warnings,
    ...(!best?{question:'Which required columns or facts can you supply? See exclusions.'}:{})})
}
