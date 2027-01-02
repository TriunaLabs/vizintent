import type {DiagramMode} from './diagram.mjs'
import { drawing, escapeText as escape } from '#drawing'
import { profile } from './profile.mjs'
import { specify, validate, serialize, type VisualizationRequest, type VisualizationSpec, type SpecFormat } from './spec.mjs'
import { timeKey, type Row } from './index.mjs'

export type RenderFormat = 'svg' | 'html'
export interface RenderOptions { format?: RenderFormat; mode?: DiagramMode }
export type OutputFormat = 'spec' | SpecFormat | RenderFormat

function table(rows:readonly Row[], names:string[]):string {
  const headers = names.map(n=>'<th scope="col">'+escape(n)+'</th>').join('')
  const cells = rows.map(r=>'<tr>'+names.map(n=>{
    const v = r[n]
    return '<td>'+(v == null || !String(v).trim() ? 'Missing' : escape(v))+'</td>'
  }).join('')+'</tr>').join('')
  return '<table><caption>Source values</caption><thead><tr>'+headers+'</tr></thead><tbody>'+cells+'</tbody></table>'
}

function details(spec:VisualizationSpec, rows:readonly Row[], names:string[]) {
  const stats = profile(rows).fields.filter(f=>names.includes(f.name))
  const fields = spec.selection.fields
  const used = (key:string) => fields[key] && names.includes(fields[key]!) ? fields[key] : undefined
  const unit = spec.layout.unit
  const format = (n:unknown) => typeof n === 'number' ? n.toLocaleString('en-US',{maximumSignificantDigits:8}) : String(n)
  const ranges = stats.filter(f=>f.type==='number').slice(0,4).map(f=>{
    const label = f.name + (unit && f.name === used('value') ? ' (' + unit + ')' : '')
    return (f.min === f.max ? 'The value for ' + label + ' is ' + format(f.min)
      : 'The range for ' + label + ' is ' + format(f.min) + ' to ' + format(f.max)) + '.'
  })
  const missing = stats.reduce((n,f)=>n+f.missing,0)
  const time = used('time'), value = used('value'), target = used('target')
  const step = used('step'), order = used('order')
  let observation = ''
  if (time && value && !used('series') && rows.length > 1 && rows.every(r=>timeKey(r[time]) !== undefined)) {
    const sorted = [...rows].sort((a,b)=>timeKey(a[time])! - timeKey(b[time])!)
    const first = sorted[0]!, last = sorted.at(-1)!
    if (typeof first[value] === 'number' && typeof last[value] === 'number' && first[time] !== last[time]) {
      observation = value + ' measured ' + format(first[value]) + ' on ' + first[time] + ' and ' +
        format(last[value]) + ' on ' + last[time] + '.'
      if (target && typeof last[target] === 'number') observation += ' The final target was ' + format(last[target]) + '.'
    }
  } else if (step && order && rows.every(r=>typeof r[order]==='number')) {
    const sorted = [...rows].sort((a,b)=>Number(a[order])-Number(b[order]))
    observation = sorted.length <= 6 ? 'Steps in order include ' + sorted.map(r=>r[step]).join(', ') + '.'
      : 'The process begins with ' + sorted[0]![step] + ' and ends with ' + sorted.at(-1)![step] + '.'
  }
  return [spec.accessibility.longDescription,spec.diagram?.subtitle,spec.diagram?.note,rows.length+(rows.length===1?' record.':' records.'),
    observation,...ranges,missing ? missing+(missing===1?' missing value.':' missing values.') : ''].filter(Boolean).join(' ')
}

function svgText(spec:VisualizationSpec, rows:readonly Row[], description:string, customSVG?:string):string {
  const title = escape(spec.accessibility.shortDescription)
  const desc = escape(description)
  let raw:string
  if (customSVG !== undefined) raw = customSVG
  else if (spec.visualization.family === 'alternatives' && spec.visualization.id === 'sentence') {
    if (rows.length !== 1) throw Error('A single fact needs one row.')
    const sentence = Object.entries(rows[0]!).map(([k,v])=>k+' '+(v??'Missing')).join(', ') + '.'
    const width = Math.max(300, sentence.length * 10 + 28)
    raw = '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 '+width+' 64"><text font-family="sans-serif" font-size="16" x="12" y="39">'+escape(sentence)+'</text></svg>'
  } else raw = drawing(spec,rows)
  // Avoid duplicate IDs across inline graphics. Markup is generated here,
  // never accepted from the spec or the source data.
  const match = /^<svg ([^>]+)>(?:<title>[^<]*<\/title>)?/.exec(raw)
  if (!match || / (?:d|points|x|x1|x2|y|y1|y2|width|height|r|transform)="[^"]*(?:NaN|Infinity|undefined)| (?:width|height|r)="-/.test(raw))
    throw Error('Unable to lay out this dataset. Check dimensions, missing values and the selected mapping.')
  const attrs = match[1]!.replace(/ (?:aria-label|width|height|style)="[^"]*"/g,'')
  const bounds = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(attrs)
  if (!bounds) throw Error('Missing SVG dimensions.')
  const width = spec.layout.width
  const height = Math.max(1,Math.round(width * Number(bounds[2]) / Number(bounds[1])))
  return '<svg '+attrs+' width="'+width+'" height="'+height+'" aria-label="'+title+'"><title>'+title+
    '</title><desc>'+desc+'</desc>'+raw.slice(match[0].length)
}

export function render(plan:VisualizationSpec, data:readonly object[], options:RenderOptions = {}):string {
  const format = options.format ?? 'svg'
  if (format !== 'svg' && format !== 'html') throw Error('Choose svg or html.')
  if (!Array.isArray(data) || !data.length) throw Error('Provide records to render this plan.')
  const result = validate(options.mode===undefined?plan:{...plan,diagram:{...plan.diagram,mode:options.mode}},data)
  if (!result.valid) throw Error(result.errors.join('\n'))
  return exportVisual(result.spec,data as readonly Row[],format)
}

export function exportVisual(spec:VisualizationSpec, rows:readonly Row[], format:RenderFormat, customSVG?:string):string {
  if (format !== 'svg' && format !== 'html') throw Error('Choose svg or html.')
  const {visualization:visual, encoding} = spec
  const mapped = new Set(Object.values(encoding))
  const names = [...new Set(rows.flatMap(Object.keys))].filter(k=>visual.family === 'alternatives' || mapped.has(k))
  const description = details(spec,rows,names)
  const svg = svgText(spec,rows,description,customSVG)
  const title = escape(visual.title)
  const output = format === 'svg' ? svg :
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<title>'+title+'</title><style>body{margin:2rem auto;max-width:65rem;padding:0 1rem;color:#173732;font:1rem/1.55 system-ui}'+
    'h1{font-size:1.6rem}figure{margin:0}svg{max-width:100%;height:auto}figcaption{margin:1rem 0;white-space:pre-line}'+
    'summary{cursor:pointer;color:#116451;font-weight:600}details{overflow:auto}table{border-collapse:collapse;width:100%}'+
    'caption{text-align:left;padding:1rem 0}th,td{text-align:left;border-bottom:1px solid #d5dfdc;padding:.45rem .75rem}'+
    'th{background:#edf6f2}</style></head><body><main><h1>'+title+'</h1><figure>'+svg+
    '<figcaption>'+escape(description)+'</figcaption></figure><details><summary>View data table</summary>'+
    table(rows,names)+'</details></main></body></html>'
  // Replace disallowed XML control characters, preserving valid Unicode.
  return output.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu,'\uFFFD')
}

export function visualize<T extends object = Row>(input:VisualizationRequest<T> & {output?:'spec'}):VisualizationSpec
export function visualize<T extends object = Row>(input:VisualizationRequest<T> & {output:SpecFormat|RenderFormat}):string
export function visualize<T extends object = Row>(input:VisualizationRequest<T> & {output?:OutputFormat}):VisualizationSpec|string {
  const {output='spec', ...request} = input
  const spec = specify<T>(request as VisualizationRequest<T>)
  if (output === 'spec') return spec
  if (output === 'svg' || output === 'html') return render(spec, input.data ?? input.rows ?? [], {format:output})
  return serialize(spec,output)
}
