import {diagramOptions} from './diagram.mjs'
import { z } from 'zod'
import { catalog, vocabulary, mappingCatalog, mappingFacts, mappingExample, recommend,
  type MappingRequest, type Request, type MappingResult, type Result } from './index.mjs'
import { profile, type DataProfile } from './profile.mjs'
import { specify, decode, summary, type VisualizationRequest, type VisualizationSpec, type ValidationResult } from './spec.mjs'
import { createVizIntent } from './plugins.mjs'
import { eventExplorer, eventRequest } from './events.mjs'
import { explorerStateSchema, type ExplorerState, type ExplorerSnapshot } from './explorer.mjs'
import { policy, parseRules, type LintReport } from './lint.mjs'

const nonempty=z.string().min(1).regex(/\S/)
const label=nonempty.max(256)
const integer=z.int().nonnegative()
const cell=z.union([z.string(),z.number(),z.boolean(),z.null()])
const data=z.array(z.record(label,cell)).min(1).max(2500).describe('1–2500 flat JSON records. Supply only the necessary columns.')
const fieldProfile=z.strictObject({
  name:label,type:z.enum(['number','temporal','string','boolean','mixed','empty']),
  distinct:integer,missing:integer,min:z.union([z.number(),z.string()]).optional(),
  max:z.union([z.number(),z.string()]).optional(),mean:z.number().optional(),maxLength:integer.optional()
})
const dataProfile=z.strictObject({rowCount:integer,fields:z.array(fieldProfile).min(1)})
const signals=z.strictObject({
  categoryCount:z.int().positive().optional(),timeCount:z.int().positive().optional(),seriesCount:z.int().positive().optional(),
  maxLabelLength:integer.optional(),hasNegative:z.boolean().optional(),hasMissing:z.boolean().optional()
})
const family=z.enum(['charts','diagrams','sparklines'])
const selection={
  family:family.describe('For automatic selection. Omit when using intent.').optional(),
  intent:z.enum(vocabulary().intents).describe('Choose one reader goal instead of family or mapping.').optional(),
  mapping:label.describe('A catalog shape such as charts/three, or auto. Uses mapping roles and facts.').optional(),
  fields:z.record(label,label).describe('Role to actual column name, e.g. {"time":"day","value":"orders"}.').optional(),
  facts:z.array(label).max(100).describe('Confirmed facts from the vocabulary or mapping catalog.').optional(),
  data:data.optional(),rows:data.describe('Alias for data. Supply once.').optional(),
  profile:z.union([signals,dataProfile]).describe('Optional metadata with explicit fields, instead of records.').optional(),
  prefer:label.describe('Preferred eligible visual ID or mapping key.').optional(),
  limit:z.int().min(1).max(20).describe('Maximum ranked candidates, including the winner.').optional()
}
const selectInput=z.strictObject(selection)
const specInput=z.strictObject({...selection,diagram:diagramOptions.optional(),
  title:nonempty.optional(),source:nonempty.describe('Plain source label. No URLs or files are fetched.').optional(),
  width:z.int().min(300).max(4096).optional(),scale:z.enum(['shared','independent']).optional(),unit:z.string().optional(),
  accessibility:z.strictObject({shortDescription:nonempty.optional(),longDescription:nonempty.optional()}).optional(),
  format:z.enum(['json','yaml']).describe('Use yaml to also return a YAML string.').optional()
})
const spec=z.union([z.record(z.string(),z.unknown()),nonempty]).describe('The spec object from vizintent_specify, or its JSON or YAML string.')
const inspect={spec,data:data.optional()}
const contrast=z.array(z.strictObject({foreground:label,background:label,role:z.enum(['text','large-text','graphic'])})).max(40).optional()
const review={...inspect,contrast,artifact:nonempty.describe('Optional SVG or HTML markup for static inspection.').optional()}
const collection=z.enum(['vocabulary','rules','mappings'])
const catalogInput=z.strictObject({
  collection:collection.optional(),family:family.optional(),search:label.optional(),offset:integer.optional(),
  limit:z.int().min(1).max(25).optional(),example:label.describe('Return a built-in sample for a mapping shape, e.g. charts/three.').optional()
})
const stateInput=z.strictObject({
  data:data.max(500).describe('Up to 500 service events with id, time, team, service, type, title and minutes. Omit for the fictional example.').optional(),
  state:explorerStateSchema.optional(),
  types:z.array(z.enum(['Release','Incident','Maintenance'])).nullable().optional(),
  team:label.nullable().optional(),service:label.nullable().optional(),
  query:z.string().optional(),minutes:z.strictObject({min:z.number().optional(),max:z.number().optional()}).nullable().optional(),
  time:z.strictObject({min:label.optional(),max:label.optional()}).nullable().optional(),
  selected:label.nullable().optional(),format:z.enum(['svg','html']).optional()
})
const object=z.looseObject({})
const lintResult=z.looseObject({ok:z.boolean(),summary:object,findings:z.array(object)})
function define(title:string,description:string,input:z.ZodObject,output:z.ZodObject){
  return {title,description,input,output}
}
const profileInput=z.strictObject({data})
const validation=z.strictObject(inspect)
const lintInput=z.strictObject({...review,rules:z.array(policy).max(40).optional()})
const accessInput=z.strictObject(review)
const renderInput=z.strictObject({spec,data,format:z.enum(['svg','html']).optional()})
const tools={
  vizintent_catalog:define('Browse the catalog','Discover valid intents, roles and facts (default). Search rules or 291 mappings. Request a mapping example by shape.',
    catalogInput,z.looseObject({collection:z.string()})),
  vizintent_profile:define('Profile records','Summarize types, coverage, ranges and counts for local data. Returns aggregates without raw records.',
    profileInput,dataProfile),
  vizintent_recommend:define('Recommend a visual','Rank eligible charts, diagrams or sparklines. Supply data or role bindings with confirmed facts. Ask the returned question on needs-input.',
    selectInput,z.looseObject({status:z.enum(['recommended','needs-input']),recommendation:object.nullable(),alternatives:z.array(object),warnings:z.array(z.string())})),
  vizintent_specify:define('Build a visualization plan','Use the same inputs as recommend. Produce a reusable vizintent/1 spec and optional YAML, including reasons and accessible descriptions.',
    specInput,z.strictObject({spec:object,yaml:z.string().optional()})),
  vizintent_validate:define('Validate a plan','Check a visualization plan and optionally verify its field bindings and eligibility against records.',
    validation,z.looseObject({valid:z.boolean()})),
  vizintent_lint:define('Review a visualization','Report design, data and accessibility findings with actionable fixes. Supports declarative JSON policies.',
    lintInput,lintResult),
  vizintent_accessibility:define('Check accessibility','Inspect descriptions, contrast pairs and static markup. Return automated checks and manual review items, without certifying conformance.',
    accessInput,lintResult),
  vizintent_render:define('Render a visualization','Render a validated plan with supplied rows. SVG is the default. HTML includes a table of mapped data.',
    renderInput,z.strictObject({mimeType:z.string(),content:z.string()})),
  vizintent_explore:define('Explore service events','Filter by type, duration, time or text. Drill into a team and service or select an ID. Pass state and the same records to continue. No stored sessions.',
    stateInput,z.looseObject({state:object,total:integer,visible:integer,groups:z.array(object),keys:z.array(z.string())}))
}
export type AgentToolName=keyof typeof tools
type Selection=z.infer<typeof selectInput>
type EventResult=Pick<ExplorerSnapshot,'total'|'groups'|'level'|'keys'|'selected'> & {
  visible:number,state:ExplorerState,spec:VisualizationSpec,artifact?:{mimeType:string,content:string}
}
export interface AgentResults {
  vizintent_catalog:ReturnType<typeof browse>
  vizintent_profile:DataProfile
  vizintent_recommend:(Result|MappingResult)&{exclusionCount:number}
  vizintent_specify:{spec:VisualizationSpec,yaml?:string}
  vizintent_validate:ValidationResult
  vizintent_lint:LintReport
  vizintent_accessibility:LintReport
  vizintent_render:{mimeType:string,content:string}
  vizintent_explore:EventResult
}
function browse({collection='vocabulary',example,search='',offset=0,limit=8,family}:z.infer<typeof catalogInput>){
  if(example)return {collection:'example',request:mappingExample(example)}
  if(collection==='vocabulary')return {collection,...vocabulary(),mappingFacts:mappingFacts()}
  const catalogEntries=collection==='mappings'?mappingCatalog():catalog()
  const matches=catalogEntries.filter(item=>(!family||family===item.family)&&
    JSON.stringify(item).toLowerCase().includes(search.toLowerCase()))
  const items=matches.slice(offset,offset+limit)
  return {collection,total:matches.length,items,next:offset+limit<matches.length?offset+limit:null}
}

function normalize({data,rows,profile:p,...rest}:Selection) {
  if(data && rows)throw Error('Use data or rows once.')
  const records=data??rows
  if(records && p)throw Error('Supply records or a profile.')
  if(rest.mapping && (rest.intent||p))throw Error('Use a mapping with fields or rows, without intent or profile.')
  if(rest.family && rest.intent)throw Error('Choose a family or an intent.')
  if(p && 'rowCount' in p && !rest.fields)throw Error('Bind fields when using an aggregate data profile.')
  if(records)profile(records)
  return {...rest,...(p?{profile:p}:{}),...(records?{rows:records}:{})}
}
function rank(args:Selection) {
  const {profile:p,...req}=normalize(args)
  req.limit??=3
  const result=req.mapping?recommend(req as MappingRequest):
    recommend({...req,profile:summary(p,req.fields??{})} as Request)
  const exclusionCount=result.exclusions.length
  result.exclusions.splice(12)
  return {...result,exclusionCount}
}
const read=(input:z.infer<typeof spec>)=>typeof input==='string'?decode(input,'yaml'):input
const mime=(format:'svg'|'html')=>format==='svg'?'image/svg+xml':'text/html'

function explore(input:z.infer<typeof stateInput>):EventResult{
  const {data=eventRequest.data,state,types,team,service,time,minutes,query,selected,format}=input
  const app=createVizIntent()
  app.registerExplorer(eventExplorer)
  const plan=app.specify({...eventRequest,data,source:input.data?'data':eventRequest.source})
  const session=app.explore(plan,data)
  if(state)session.restore(state)
  if(types!==undefined)session.filter('type',types)
  if(time!==undefined)session.range('time',time)
  if(minutes!==undefined)session.range('minutes',minutes)
  if(query!==undefined)session.search(query)
  if(team!==undefined){
    session.back(0)
    if(team!==null)session.drill(team)
  }
  if(service!==undefined){
    if(!session.save().path.length)throw Error('Choose a team before drilling into a service.')
    session.back(1)
    if(service!==null)session.drill(service)
  }
  if(selected!==undefined)session.select(selected)
  const {total,groups,level,keys,selected:record}=session.snapshot()
  const artifact=format&&keys.length?{mimeType:mime(format),content:session.render({format})}:undefined
  return {spec:plan,state:session.save(),total,visible:keys.length,groups,level,keys,selected:record,...(artifact?{artifact}:{})}
}
type HandlerMap = { [Name in AgentToolName]:(args:unknown)=>AgentResults[Name] }
const handlers:HandlerMap={
  vizintent_catalog:args=>browse(catalogInput.parse(args)),
  vizintent_profile:args=>profile(profileInput.parse(args).data),
  vizintent_recommend:args=>rank(selectInput.parse(args)),
  vizintent_specify(args){
    const {format,...options}=specInput.parse(args)
    const plan=specify(normalize(options) as VisualizationRequest)
    return format==='yaml'?{spec:plan,yaml:registry.serialize(plan,'yaml')}:{spec:plan}
  },
  vizintent_validate(args){
    const {spec,data}=validation.parse(args)
    return registry.validate(read(spec),data)
  },
  vizintent_lint(args){
    const {spec,data,rules,contrast,artifact}=lintInput.parse(args)
    return registry.lint(read(spec),data,{rules:parseRules(rules??[]),contrast,artifact})
  },
  vizintent_accessibility(args){
    const {spec,data,contrast,artifact}=accessInput.parse(args)
    return registry.checkAccessibility(read(spec),data,{contrast,artifact})
  },
  vizintent_render(args){
    const {spec,data,format='svg'}=renderInput.parse(args)
    const checked=registry.validate(read(spec),data)
    if(!checked.valid)throw Error(checked.errors.join(' '))
    return {mimeType:mime(format),content:registry.render(checked.spec,data,{format})}
  },
  vizintent_explore:args=>explore(stateInput.parse(args))
}
const registry=createVizIntent()
registry.registerExplorer(eventExplorer)

type ObjectSchema={type:'object',properties?:Record<string,unknown>,required?:string[],[key:string]:unknown}
function objectSchema(schema:z.ZodObject):ObjectSchema {
  const {$schema,...plain}=z.toJSONSchema(schema,{target:'draft-2020-12'})
  return plain as ObjectSchema
}
export function listTools(){
  return (Object.keys(tools) as AgentToolName[]).map(name=>{
    const {title,description,input,output}=tools[name]
    return {name,title,description,inputSchema:objectSchema(input),outputSchema:objectSchema(output),
      annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}
  })
}

/** Function-calling definitions for agent runtimes that accept JSON Schema parameters. */
export function functionTools(){
  return listTools().map(({name,description,inputSchema})=>({type:'function' as const,name,description,parameters:inputSchema,strict:false as const}))
}

function checkSize(value:unknown,max:number,part:string){
  const bytes=new TextEncoder().encode(JSON.stringify(value)).length
  if(bytes>max)throw Error(part+' exceeds '+max+' bytes. Narrow the request or use the library directly.')
}

/** The same allowlisted, stateless dispatcher runs in Node, browsers and MCP. */
export function callTool<Name extends AgentToolName>(name:Name,args:unknown):AgentResults[Name] {
  if(!Object.hasOwn(tools,name))throw Error('Unknown VizIntent tool. Use tools/list.')
  checkSize(args,262144,'Input')
  if(args && typeof args==='object'){
    const input=args as Record<string,unknown>
    for(const rows of [input.data,input.rows]){
      if(!Array.isArray(rows))continue
      const columns=new Set<string>()
      for(const row of rows)if(row&&typeof row==='object'){
        for(const k of Object.keys(row)){
          if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid column name.')
          columns.add(k)
        }
        if(columns.size>128)throw Error('Use up to 128 distinct columns.')
      }
    }
  }
  const result=handlers[name](args)
  tools[name].output.parse(result)
  checkSize(result,1048576,'Result')
  return result
}
export function invokeTool(name:string,args:unknown) {
  try {
    const result=callTool(name as AgentToolName,args)
    const text=JSON.stringify(result)
    return {content:[{type:'text' as const,text}],structuredContent:JSON.parse(text) as Record<string,unknown>}
  }catch(error){
    const detail=error instanceof z.ZodError ? error.issues.slice(0,4).map(i=>i.path.join('.')+' '+i.message).join(' ').trim():
      error instanceof Error?error.message:'Invalid tool call.'
    return {isError:true as const,content:[{type:'text' as const,text:detail.slice(0,600)}]}
  }
}
