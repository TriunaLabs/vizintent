import { z } from 'zod'
import { parse } from '#documents'
import type { DefaultTreeAdapterMap } from 'parse5'
import { timeKey, type Row } from './index.mjs'
import { profile, type DataProfile } from './profile.mjs'
import { validate, type VisualizationSpec, type ValidationResult } from './spec.mjs'
import { render } from './render.mjs'

export type Severity = 'error' | 'warning' | 'review'
export interface Issue { severity:Severity, message:string, fix:string }
export interface Finding extends Issue {
  id:string
  category:'data'|'visualization'|'accessibility'|'custom'|'spec'
  criterion?:string
}
export interface ContrastPair {
  foreground:string
  background:string
  role:'text'|'large-text'|'graphic'
}
export interface ContrastResult extends ContrastPair {
  ratio:number
  minimum:number
  passes:boolean
}
export interface LintReport {
  ok:boolean
  scope:'metadata'|'records'
  artifact:'svg'|'html'|'none'
  summary:Record<Severity,number>
  findings:Finding[]
  contrast:ContrastResult[]
  rules:string[]
}
export interface LintContext {
  spec:VisualizationSpec
  rows?:readonly Row[]
  profile?:DataProfile
}
export interface LintRule {
  id:string
  check:(context:LintContext)=>Issue | readonly Issue[] | null
}
const name = z.string().trim().min(1)
const issue = z.strictObject({severity:z.enum(['error','warning','review']),message:name,fix:name})
export const ruleId = z.string().regex(/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/)
export const policy = issue.extend({
  id:ruleId,
  family:name.optional(), visual:name.optional(),
  metric:z.enum(['rows','categories','series','missing','width','unit','source']),
  op:z.enum(['gt','lt','eq']),
  value:z.number().nonnegative()
})
export type PolicyRule = z.infer<typeof policy>
export interface LintOptions {
  rules?:readonly (LintRule|PolicyRule)[]
  contrast?:readonly ContrastPair[]
  /** Optional SVG or HTML export to inspect in place of a fresh render. */
  artifact?:string
}

export function parseRules(input:unknown): PolicyRule[] {
  const rules = z.array(policy).parse(input)
  if (new Set(rules.map(r=>r.id)).size !== rules.length) throw Error('Duplicate rule ID.')
  return rules
}

function luminance(hex:string) {
  if (typeof hex !== 'string' || !/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(hex)) throw Error('Use opaque #RGB or #RRGGBB colors.')
  const full = hex.length===4 ? hex.slice(1).split('').map(c=>c+c).join('') : hex.slice(1)
  const channel = (i:number) => {
    const v = parseInt(full.slice(i,i+2),16)/255
    return v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4
  }
  return 0.2126*channel(0)+0.7152*channel(2)+0.0722*channel(4)
}

export function contrastRatio(foreground:string,background:string):number {
  const a = luminance(foreground), b = luminance(background)
  return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)
}

export function checkContrast({foreground,background,role}:ContrastPair):ContrastResult {
  if (!['text','large-text','graphic'].includes(role)) throw Error('Specify a valid contrast role.')
  const ratio = contrastRatio(foreground,background)
  const minimum = role==='text' ? 4.5 : 3
  return {foreground,background,role,ratio,minimum,passes:ratio>=minimum}
}

type Element = DefaultTreeAdapterMap['element']
type Node = DefaultTreeAdapterMap['node']
function elements(node:Node):Element[] {
  const out:Element[] = [], stack = [node]
  while(stack.length) {
    const next = stack.pop()!
    if ('tagName' in next) out.push(next)
    if ('childNodes' in next) for (let i=next.childNodes.length-1;i>=0;i--) stack.push(next.childNodes[i]!)
  }
  return out
}
const attr = (el:Element,k:string) => el.attrs.find(a=>a.name===k)?.value.trim()
const readable = (el:Element) => elements(el).some(n=>n.childNodes.some(c=>'value' in c && c.value.trim()))
type Add = (id:string, severity:Severity, message:string, fix:string, criterion?:string)=>void

// Inspect the semantics of a VizIntent export. Never mount or execute foreign markup.
function auditMarkup(markup:string,add:Add):LintReport['artifact'] {
  const tree = parse(markup)
  const nodes = elements(tree)
  const tag = (name:string)=>nodes.filter(n=>n.tagName===name)
  const html = /^\s*(?:<!doctype\s+html|<html\b)/i.test(markup) || tag('figure').length>0
  const svgs = tag('svg')
  if (!svgs.length) add('export.svg','error','No SVG graphic found.','Supply a complete SVG or HTML export.','1.1.1')
  for (const svg of svgs) {
    const direct = (name:string)=>svg.childNodes.some(n=>'tagName' in n && n.tagName===name && readable(n))
    const refs = (k:string)=>attr(svg,k)?.split(/\s+/).some(id=>nodes.some(n=>attr(n,'id')===id && readable(n)))
    if (!attr(svg,'aria-label') && !refs('aria-labelledby') && !direct('title'))
      add('svg.name','error','An SVG has no accessible name.','Add a meaningful title or reference a visible label.','1.1.1')
    if (!direct('desc') && !refs('aria-describedby') && !tag('figcaption').some(readable))
      add('svg.description','warning','No linked explanation found.','Add a description, text equivalent or figure caption.','1.1.1')
    if (attr(svg,'role')!=='img') add('svg.role','review','The graphic lacks an explicit image role.','Check its reading order and accessible role.','1.3.1')
  }
  if (html) {
    if (!tag('head').some(h=>h.childNodes.some(c=>'tagName'in c && c.tagName==='title' && readable(c))))
      add('html.title','error','The page has no title.','Describe the purpose in the document title.','2.4.2')
    if (!attr(tag('html')[0]!,'lang')) add('html.language','error','No document language declared.','Set the main language on the html element.','3.1.1')
    if (!tag('table').length) add('html.values','review','No source table found.','Ensure a text equivalent provides the important values.','1.1.1')
    for (const table of tag('table')) {
      const parts = elements(table)
      if (!parts.some(n=>n.tagName==='th' && readable(n)) || !parts.some(n=>n.tagName==='caption' && readable(n)))
        add('table.headers','warning','Table headers or caption are missing.','Label the table and associate headers with cells.','1.3.1')
    }
  }
  return html?'html':'svg'
}

function auditText(value:unknown,add:Add) {
  const labels = (value as Partial<VisualizationSpec> | null)?.accessibility
  const short = typeof labels?.shortDescription==='string' ? labels.shortDescription.trim() : ''
  const long = typeof labels?.longDescription==='string' ? labels.longDescription.trim() : ''
  if (!short) add('text.name','error','No short description.','Name the subject and purpose of the graphic.','1.1.1')
  else if (/^(?:chart|graph|diagram|image|visualization|untitled)$/i.test(short))
    add('text.generic','warning','The accessible name is generic.','Identify the subject of the graphic.','1.1.1')
  if (!long) add('text.detail','error','No long description.','Explain what the reader should compare or follow.','1.1.1')
  else if (short.toLowerCase()===long.toLowerCase()) add('text.repeated','warning','Both descriptions say the same thing.','Explain the encodings and the essential information.','1.1.1')
  add('text.equivalence','review','Check the text equivalent in context.','Verify the takeaway, units, uncertainty and important relationships.','1.1.1')
  add('color.meaning','review','Check whether color carries meaning alone.','Use labels, shapes, patterns or line styles for important distinctions.','1.4.1')
}

function metrics(ctx:LintContext) {
  const {spec,profile:p} = ctx
  const field = (role:string) => p?.fields.find(f=>f.name===spec.selection.fields[role])
  const used = new Set(Object.values(spec.encoding))
  const mapped = p?.fields.filter(f=>used.has(f.name))
  return {
    rows:p?.rowCount ?? spec.data.rowCount,
    categories:field('category')?.distinct, series:field('series')?.distinct,
    missing:mapped?.reduce((sum,f)=>sum+f.missing,0),
    width:spec.layout.width, unit:Number(!!spec.layout.unit.trim()),source:Number(spec.data.source!=='data')
  }
}

function inspect(ctx:LintContext,add:Add,quality:Add) {
  const {spec,rows,profile:p} = ctx
  const {id} = spec.visualization
  const {fields} = spec.selection
  const {missing,categories,series,width} = metrics(ctx)
  if (missing) add('missing','warning',missing+' missing cells in encoded fields.','Show gaps explicitly or complete the records.')
  if (rows && spec.data.rowCount!==undefined && spec.data.rowCount!==rows.length)
    add('row-count','warning','The stored row count differs from the bound data.','Regenerate the plan and review its descriptions.')
  if (spec.data.mode==='metadata' && !rows)
    add('unverified','review','The plan is based on metadata.','Bind records to verify coverage, types and values.')
  if (series && series>6 && !['small-multiples','heatmap'].includes(id))
    quality('series','warning',series+' series compete for attention.','Try small multiples or a filtered view.')
  const slices = ['pie','donut'].includes(id)
  if (slices && (categories ?? rows?.length ?? 0)>6)
    quality('slices','warning','More than six slices make comparisons difficult.','Consider ranked bars or group minor categories.')
  if (categories && categories*38>width && ['column','grouped-bar','stacked-bar'].includes(id))
    quality('crowding','warning','Available width is tight for the category labels.','Increase width or try horizontal bars.')
  if (id.includes('spread-band'))
    quality('spread','review','A standard deviation describes spread.','Confirm the central value is a mean and identify the band as one standard deviation.')
  if (!rows || !p) return
  if (spec.visualization.family==='diagrams') {
    const {from,to,step,order,start,end}=fields
    if (from && to && rows.some(r=>r[from]!=null && r[from]===r[to]))
      quality('self-link','review','A connection returns to the same node.','Confirm the loop represents a real event and can be seen.')
    if (step && order && new Set(rows.map(r=>r[order])).size!==rows.length)
      quality('step-order','warning','Several steps have the same position.','Show parallel work explicitly or provide distinct positions.')
    if (start && end && rows.some(r=>timeKey(r[start])!==undefined && timeKey(r[start])===timeKey(r[end])))
      quality('milestone','review','A task begins and ends at the same time.','Check whether this milestone needs a visible marker.')
  }
  if (spec.visualization.family==='sparklines' && spec.layout.scale==='independent' && (series??0)>1)
    quality('independent-scales','review','The rows use independent scales.','Label the scales and compare shapes only, or use a common scale for magnitudes.')
  if (slices || id==='percent-bar') {
    const value = fields.value ?? Object.values(spec.encoding).find(name=>p.fields.some(f=>f.name===name && f.type==='number'))
    if (value && !rows.some(r=>Number(r[value])>0)) add('total','error','Shares require a positive total.','Check the measure or display the raw values.')
  }
  if (fields.time && fields.value && (['line','area','stacked-area','small-multiples','target-line','threshold-line','range-band','spread-band'].includes(id) || spec.visualization.family==='sparklines')) {
    const keys = rows.map(r=>JSON.stringify([timeKey(r[fields.time!]) ?? r[fields.time!],fields.series ? r[fields.series] : null]))
    if (new Set(keys).size!==keys.length) add('duplicate-period','error','Repeated observations for a period and series.','Aggregate explicitly or add a series field.')
  }
  if (fields.low && fields.high && Object.values(spec.encoding).includes(fields.low) && rows.some(r=>typeof r[fields.low!]==='number' && typeof r[fields.high!]==='number' && Number(r[fields.low!])>Number(r[fields.high!])))
    add('bounds','error','A lower bound exceeds an upper bound.','Correct the interval or swap the field roles.')
}

export function asRule(input:LintRule|PolicyRule):LintRule {
  if ('check' in input) {
    ruleId.parse(input.id)
    if (typeof input.check!=='function') throw Error('Expected a rule function.')
    return {id:input.id,check:input.check}
  }
  const rule = policy.parse(input)
  return {id:rule.id,check:ctx=>{
    if (rule.family && ctx.spec.visualization.family!==rule.family || rule.visual && ctx.spec.visualization.id!==rule.visual) return null
    const n = metrics(ctx)[rule.metric]
    if (n===undefined) return null
    const hit = rule.op==='gt' ? n>rule.value : rule.op==='lt' ? n<rule.value : n===rule.value
    return hit ? {message:rule.message,fix:rule.fix,severity:rule.severity} : null
  }}
}

export interface Host {
  validate:(value:unknown,rows?:readonly object[])=>ValidationResult
  render:(spec:VisualizationSpec,rows:readonly object[],options:{format:'html'})=>string
}

export function runLint(value:unknown,data:readonly object[]|undefined,options:LintOptions,host:Host,accessOnly=false):LintReport {
  const report:LintReport = {ok:true,scope:data===undefined?'metadata':'records',artifact:'none',
    summary:{error:0,warning:0,review:0},findings:[],contrast:[],rules:[]}
  const record = (category:Finding['category']):Add => (id,severity,message,fix,criterion)=>{
    report.findings.push({id:category+'.'+id,category,severity,message,fix,...criterion?{criterion}:{}})
    report.summary[severity]++
    if (severity==='error') report.ok=false
  }
  const access = record('accessibility')
  const result = host.validate(value,data)
  auditText(value,access)
  for (const pair of options.contrast ?? []) {
    const contrast = checkContrast(pair)
    report.contrast.push(contrast)
    if (!contrast.passes)
      access('contrast.'+pair.role,'error',pair.foreground+' against '+pair.background+' falls below '+contrast.minimum+':1.',
        'Increase the contrast of this '+pair.role+' pair.', pair.role==='graphic'?'1.4.11':'1.4.3')
  }
  access('contrast.context','review','Verify contrast at the final size.','Check actual adjacent colors, text size, backgrounds and transparency. Only supplied pairs are measured.','1.4.3')
  let markup = options.artifact
  if (result.valid && data!==undefined && markup===undefined) {
    try { markup = host.render(result.spec,data,{format:'html'}) }
    catch (e) { record('visualization')('render','error',(e as Error).message,'Resolve the rendering error and run the review again.') }
  }
  if (markup!==undefined) report.artifact=auditMarkup(markup,access)
  if (!result.valid) {
    for (const message of result.errors) record('spec')('invalid','error',message,'Correct the plan or its bindings before rendering.')
    return report
  }
  if (accessOnly) return report
  const ctx:LintContext = {spec:result.spec,...data ? {rows:data as readonly Row[],profile:profile(data)} : {}}
  inspect(ctx,record('data'),record('visualization'))
  for (const input of options.rules ?? []) {
    const rule = asRule(input)
    if (report.rules.includes(rule.id)) throw Error('Duplicate rule ID '+rule.id)
    report.rules.push(rule.id)
    const findings = rule.check(structuredClone(ctx))
    if (findings===null) continue
    for (const finding of Array.isArray(findings)?findings:[findings]) {
      const {severity,message,fix} = issue.parse(finding)
      record('custom')(rule.id,severity,message,fix)
    }
  }
  return report
}

export function lint(spec:unknown, rows?:readonly object[], options:LintOptions={}):LintReport {
  return runLint(spec,rows,options,{validate,render})
}
export function checkAccessibility(spec:unknown, rows?:readonly object[], options:Omit<LintOptions,'rules'>={}):LintReport {
  return runLint(spec,rows,options,{validate,render},true)
}
