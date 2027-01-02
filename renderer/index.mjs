import { draw } from './charts.mjs'
import { render as drawMapping } from './mappings/render.mjs'
import { esc } from './mappings/svg.mjs'
import { library } from '../skills/vizintent/scripts/mappings/catalog.mjs'

export const escapeText = esc

// The shared browser drawing routines only use these selection operations.
// Write an isolated SVG tree in Node without a window, emulated DOM or globals.
class Mark {
  attributes = new Map()
  children = []
  styles = new Map()
  value = ''
  constructor(name) { this.name = name }
  attr(key,value) {
    if (arguments.length === 1) return this.attributes.get(key)
    if (value != null) this.attributes.set(key,value)
    return this
  }
  style(key,value) {
    if (value != null) this.styles.set(key,value)
    return this
  }
  append(name) {
    const child = new Mark(name)
    this.children.push(child)
    return child
  }
  text(value) { this.value = value ?? ''; return this }
  node() {
    if (this.styles.size) this.attr('style',Array.from(this.styles,([k,v])=>k+':'+v).join(';'))
    const attrs = Array.from(this.attributes,([k,v])=>' '+k+'="'+esc(v)+'"').join('')
    return '<'+this.name+attrs+'>'+esc(this.value)+this.children.map(n=>n.node()).join('')+'</'+this.name+'>'
  }
}

export function drawing(spec, rows) {
  const { selection, visualization, layout } = spec
  if ('mapping' in selection) {
    const shape = library.find(s=>s.family+'/'+s.id === selection.mapping)
    // Only the catalog's role ordering and transform are reused. No sample values.
    const records = rows.map(row=>Object.fromEntries(Object.entries(selection.fields).map(([key,name])=>{
      let value = row[name]
      if (value == null || typeof value === 'string' && !value.trim()) {
        if (!(shape.id === 'schedule-network' && key === 'predecessor' ||
              shape.id === 'requirement-traceability' && key === 'test'))
          throw Error('Missing '+name+'. Supply complete values for this mapping.')
        value = null
      }
      return [key,value]
    })))
    return drawMapping({...shape,title:visualization.title},visualization.id,records,spec.diagram)
  }
  const candidate = {...visualization,reasons:[{reason:spec.decision.reasons[0]}]}
  return draw(candidate,{rows,fields:selection.fields},layout.width,layout.unit,layout.scale==='independent',new Mark('svg'))
}
