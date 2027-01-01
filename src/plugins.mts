import { z } from 'zod'
import { recommend, catalog, mappingCatalog, timeKey, type Request, type MappingRequest, type Row } from './index.mjs'
import { asRule, ruleId, runLint, type LintRule, type PolicyRule, type LintOptions } from './lint.mjs'
import { specify, schema, validate, encode, decode, type ValidationResult, type VisualizationSpec, type Accessibility,
  type VisualizationRequest, type SpecFormat } from './spec.mjs'
import { render, exportVisual, type RenderOptions } from './render.mjs'
import { profile } from './profile.mjs'
import { escapeText } from '#drawing'

// A small typed drawing vocabulary keeps markup and data separate, including
// across JSON round trips. Only installed code can define a renderer.
const num = z.number()
const color = z.string().regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i)
const xy = {x:num, y:num}
const mark = z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('rect'),...xy,width:num.nonnegative(),height:num.nonnegative(),fill:color}),
  z.strictObject({type:z.literal('circle'),cx:num,cy:num,r:num.nonnegative(),fill:color}),
  z.strictObject({type:z.literal('line'),x1:num,y1:num,x2:num,y2:num,stroke:color,strokeWidth:num.positive()}),
  z.strictObject({type:z.literal('text'),...xy,text:z.string(),fill:color,size:num.positive().optional(),anchor:z.enum(['start','middle','end']).optional()})
])
const scene = z.strictObject({height:num.positive(),marks:z.array(mark).min(1)})
export type Mark = z.infer<typeof mark>
export interface PluginContext {
  fields: Readonly<Record<string,string>>
  facts: readonly string[]
  rows?: readonly Row[]
  width:number
  intent?:string
}
export interface VisualizationPlugin {
  id:string
  version:string
  title:string
  family:'charts'|'diagrams'|'sparklines'|'explorers'
  accepts:Record<string,'number'|'string'|'boolean'|'date'>
  requires?:readonly string[]
  caution:string
  /** Return a selection reason or null when the request does not fit. */
  recommend:(input:PluginContext)=>string|null
  validate?:(input:PluginContext)=>readonly string[]
  describe:(input:PluginContext)=>Accessibility
  render:(input:PluginContext & {rows:readonly Row[]})=>{height:number,marks:readonly Mark[]}
}

export interface EngineRequest {
  family?:VisualizationPlugin['family']
  intent?:string
  mapping?:string
  fields?:Record<string,string>
  facts?:readonly string[]
  prefer?:string
  data?:readonly object[]
  rows?:readonly object[]
  title?:string
  source?:string
  accessibility?:Partial<Accessibility>
  width?:number
  scale?:'shared'|'independent'
  unit?:string
}

export interface PreferenceRule {
  id:string
  family?:string
  intent?:string
  /** Apply only when the original recommendation has this ID. */
  visual?:string
  prefer:string
  reason:string
}

function svg(plugin:VisualizationPlugin,ctx:PluginContext & {rows:readonly Row[]}) {
  const {height,marks} = scene.parse(plugin.render(structuredClone(ctx)))
  const body = marks.map(m=>{
    const attrs = Object.entries(m).filter(([k])=>k!=='type'&&k!=='text').map(([k,v])=>{
      const name = k==='anchor'?'text-anchor':k==='size'?'font-size':k==='strokeWidth'?'stroke-width':k
      return ' '+name+'="'+escapeText(v)+'"'
    }).join('')
    return '<'+m.type+attrs+'>'+(m.type==='text'?escapeText(m.text):'')+'</'+m.type+'>'
  }).join('')
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 '+ctx.width+' '+height+'" font-family="Arial,sans-serif">'+body+'</svg>'
}

function evaluate(plugin:VisualizationPlugin, ctx:PluginContext):string {
  const bound = new Set<string>()
  for (const [role,type] of Object.entries(plugin.accepts)) {
    const column = ctx.fields[role]
    if (!Object.hasOwn(ctx.fields,role) || !column?.trim()) throw Error('Missing field '+role)
    if (bound.has(column)) throw Error('Duplicate binding '+column)
    bound.add(column)
    if (ctx.rows && !ctx.rows.every(row=>{
      const v = row[column]
      return Object.hasOwn(row,column) && (type==='date' ? typeof v==='string' && timeKey(v)!==undefined :
        typeof v===type && (type!=='number' || Number.isFinite(v)) && (type!=='string' || !!String(v).trim()))
    })) throw Error('Expected '+type+' in '+column)
  }
  for (const fact of plugin.requires ?? []) if (!ctx.facts.includes(fact)) throw Error('Missing fact '+fact)
  const problems = plugin.validate?.(structuredClone(ctx))
  if (problems?.length) throw Error(problems.join(' '))
  const reason = plugin.recommend(structuredClone(ctx))
  if (!reason?.trim()) throw Error('Plugin does not support this request.')
  return reason
}

function planPlugin(plugin:VisualizationPlugin, request:EngineRequest, rows?:readonly Row[]):VisualizationSpec {
  const {id,family,title,version,caution} = plugin
  const fields = Object.fromEntries(Object.keys(plugin.accepts).map(k=>[k,request.fields?request.fields[k]!:k]))
  const ctx:PluginContext = {fields,rows,width:request.width??760,facts:request.facts??[],intent:request.intent}
  const reason = evaluate(plugin,ctx)
  return schema.parse({
    schema:'vizintent/1',engine:'0.7.0',plugin:{id,version},
    visualization:{family,id,title:request.title??title},
    data:{source:request.source??'data',mode:rows?'observed':'metadata',...(rows?{rowCount:rows.length}:{})},
    selection:{intent:request.intent??id,fields,facts:ctx.facts},
    encoding:fields,layout:{width:ctx.width,unit:request.unit??'',scale:request.scale??'shared'},
    accessibility:{...plugin.describe(structuredClone(ctx)),...request.accessibility},
    decision:{reasons:[reason],alternatives:[],caution,warnings:rows?[]:['Verify the field types when records arrive.']}
  })
}

const definition = z.strictObject({
  id:ruleId,version:z.string().trim().min(1),title:z.string().trim().min(1),family:z.enum(['charts','sparklines','diagrams','explorers']),
  accepts:z.record(z.string().regex(/^[a-zA-Z][\w-]*$/),z.enum(['number','boolean','string','date'])),
  requires:z.array(z.string().min(1)).optional(),caution:z.string().trim().min(1),
  recommend:z.function(),validate:z.function().optional(),describe:z.function(),render:z.function()
})
const preference = z.strictObject({
  id:ruleId,family:z.string().optional(),intent:z.string().optional(),visual:z.string().optional(),
  prefer:z.string().min(1),reason:z.string().trim().min(1)
})

/** Registrations belong to one engine. No global mutations or code in plans. */
export function createVizIntent() {
  const plugins = new Map<string,VisualizationPlugin>()
  const rules = new Map<string,LintRule>()
  const preferences = new Map<string,PreferenceRule>()
  const reserved = new Set([...catalog(),...mappingCatalog()].map(r=>r.id))
  function registerVisualization(plugin:VisualizationPlugin) {
    definition.parse(plugin)
    if (!Object.keys(plugin.accepts).length) throw Error('Declare at least one field role.')
    if (plugins.has(plugin.id) || reserved.has(plugin.id)) throw Error('Duplicate visualization '+plugin.id)
    const id=plugin.id
    const entry={...plugin,accepts:{...plugin.accepts},requires:[...plugin.requires??[]]}
    plugins.set(id,entry)
    return () => plugins.get(id)===entry && plugins.delete(id)
  }
  function registerRule(input:LintRule|PolicyRule) {
    const rule=asRule(input)
    if (rules.has(rule.id)) throw Error('Duplicate rule '+rule.id)
    rules.set(rule.id,rule)
    return () => rules.get(rule.id)===rule && rules.delete(rule.id)
  }
  function registerPreference(input:PreferenceRule) {
    const rule=preference.parse(input)
    if (preferences.has(rule.id)) throw Error('Duplicate preference '+rule.id)
    preferences.set(rule.id,rule)
    return () => preferences.get(rule.id)===rule && preferences.delete(rule.id)
  }

  function choose(input:EngineRequest) {
    if (input.rows!==undefined && input.data!==undefined) throw Error('Choose data or rows.')
    if (input.family && input.intent || input.intent && input.mapping) throw Error('Conflicting selection modes.')
    if (input.facts && (!Array.isArray(input.facts) || !input.facts.every(f=>typeof f==='string'))) throw Error('Expected an array of facts.')
    const {title,source,unit,width,scale,accessibility,data,rows:records,prefer,...selection} = input
    const rows = (data??records) as readonly Row[]|undefined
    if (rows!==undefined) profile(rows)
    const plans = new Map<string,VisualizationSpec>()
    const exclusions:{id:string,reasons:string[]}[] = []
    const add=(key:string,plan:VisualizationSpec)=>plans.set(key,plan)
    if (input.family!=='explorers') {
      const request = {...selection,rows}
      try {
        const base = 'mapping' in request ? recommend(request as MappingRequest) : recommend({...request,limit:1000} as Request)
        for (const candidate of [base.recommendation,...base.alternatives]) {
          if (!candidate) continue
          const key = 'key' in candidate ? candidate.key : candidate.id
          add(key,specify({...request,title,source,unit,width,scale,accessibility,prefer:key} as VisualizationRequest))
        }
        for(const e of base.exclusions) exclusions.push({id:'key' in e?e.key:e.id,reasons:e.reasons})
      } catch (err) {
        if (input.mapping || plugins.size===0) throw err
        exclusions.push({id:'core',reasons:[(err as Error).message]})
      }
    }
    if (!input.mapping) for (const key of [...plugins.keys()].sort()) {
      const plugin = plugins.get(key)!
      if (input.family && plugin.family!==input.family) continue
      try { add(key,planPlugin(plugin,input,rows)) }
      catch (err) { exclusions.push({id:key,reasons:[(err as Error).message]}) }
    }
    const original = plans.values().next().value
    const keyFor = (id:string) => plans.get(id) ?? [...plans.values()].find(p=>p.visualization.id===id)
    const policy = [...preferences.values()].find(r=>
      (!r.family || r.family===original?.visualization.family) && (!r.visual || r.visual===original?.visualization.id) &&
      (!r.intent || r.intent===input.intent || original && 'intent'in original.selection && r.intent===original.selection.intent) && keyFor(r.prefer))
    const winner = prefer ? keyFor(prefer) : policy ? keyFor(policy.prefer) : original
    if (winner) {
      if (!prefer && policy) winner.decision.reasons.unshift(policy.id+' — '+policy.reason)
      winner.decision.alternatives = [...plans].filter(([,p])=>p!==winner).map(([key])=>key)
    }
    return {winner,plans,exclusions}
  }
  function makeSpec(input:EngineRequest):VisualizationSpec {
    const {winner,exclusions} = choose(input)
    if (!winner) throw Error(input.prefer ? 'Ineligible preference '+input.prefer+'. '+(exclusions.find(e=>e.id===input.prefer)?.reasons.join(' ')??'') : 'No eligible visual. Inspect the exclusions.')
    return winner
  }
  function select(input:EngineRequest) {
    const {winner,plans,exclusions} = choose(input)
    const candidate = (p:VisualizationSpec)=>({...p.visualization,reasons:p.decision.reasons,mapping:p.encoding})
    return {
      status:winner?'recommended' as const:'needs-input' as const,
      recommendation:winner?candidate(winner):null,
      alternatives:[...plans.values()].filter(p=>p!==winner).map(candidate),exclusions
    }
  }
  function pluginInput(spec:VisualizationSpec,rows?:readonly object[]):PluginContext {
    const s=spec.selection
    return {fields:s.fields,rows:rows as readonly Row[]|undefined,facts:s.facts,width:spec.layout.width,
      intent:'intent' in s && s.intent!==spec.plugin?.id?s.intent:undefined}
  }
  function verify(value:unknown,rows?:readonly object[]):ValidationResult {
    const parsed=schema.safeParse(value)
    if (!parsed.success || !parsed.data.plugin) return validate(value,rows)
    const spec=parsed.data, plugin=plugins.get(parsed.data.plugin.id)
    const invalid=(message:string):ValidationResult=>({valid:false,errors:[message]})
    if (!plugin || plugin.version!==parsed.data.plugin.version) return invalid('Missing plugin or version mismatch for '+parsed.data.plugin.id)
    if (plugin.id!==spec.visualization.id || plugin.family!==spec.visualization.family || !('intent' in spec.selection))
      return invalid('Plugin and visualization disagree.')
    const keys=Object.keys(plugin.accepts)
    if (keys.length!==Object.keys(spec.encoding).length || keys.length!==Object.keys(spec.selection.fields).length ||
      keys.some(k=>!Object.hasOwn(spec.encoding,k) || spec.selection.fields[k]!==spec.encoding[k]))
      return invalid('Plugin field bindings disagree.')
    try {
      if (rows!==undefined) profile(rows)
      evaluate(plugin,pluginInput(spec,rows))
      return {valid:true,spec}
    } catch (err) { return invalid((err as Error).message) }
  }
  function checked(value:unknown,rows?:readonly object[]):VisualizationSpec {
    const result=verify(value,rows)
    if (!result.valid) throw Error(result.errors.join(' '))
    return result.spec
  }
  function draw(value:VisualizationSpec,rows:readonly object[],options:RenderOptions={}) {
    if (!value.plugin) return render(value,rows,options)
    if (!rows?.length) throw Error('Provide records.')
    const spec=checked(value,rows)
    const body=svg(plugins.get(spec.plugin!.id)!,{...pluginInput(spec),rows:rows as readonly Row[]})
    return exportVisual(spec,rows as readonly Row[],options.format??'svg',body)
  }
  const host={validate:verify,render:draw}
  return {
    registerVisualization,registerRule,registerPreference,
    plugins:()=>[...plugins.keys()].sort(),
    recommend:select,specify:makeSpec,validate:verify,render:draw,
    serialize:(spec:VisualizationSpec,format:SpecFormat='json')=>encode(checked(spec),format),
    parseSpec:(input:string,format:SpecFormat='yaml')=>checked(decode(input,format)),
    lint:(value:unknown,rows?:readonly object[],options:LintOptions={})=>runLint(value,rows,
      {...options,rules:[...rules.values(),...options.rules??[]]},host),
    checkAccessibility:(value:unknown,rows?:readonly object[],options:Omit<LintOptions,'rules'>={})=>runLint(value,rows,options,host,true)
  }
}
export type VizIntentEngine = ReturnType<typeof createVizIntent>
