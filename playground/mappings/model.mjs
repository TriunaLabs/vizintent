// Each option describes a projection of an example. A leading + denotes
// a fact about the data that cannot be inferred from the column names.
export const facts = {
  parts:'The values are parts of one total',
  sum:'Values can be added across groups',
  order:'Row order traces a path',
  common:'Measures use a common scale',
  cycle:'Categories follow a cycle',
  nested:'Each child belongs to one parent',
  share:'The value is a share out of 100',
  shape:'Region boundaries are available',
  policy:'These transitions come from a policy',
  reporting:'The edges are reporting lines',
  flow:'Amounts measure transfers',
  loop:'The final step feeds the first',
  dependency:'Links represent prerequisites',
  branches:'Outcomes control the next step',
  overlap:'Items can belong to both sets',
  cause:'These are possible causes of one effect',
  clock:'The values measure time in the same units',
  rank:'Lower numbers indicate a higher rank',
  compare:'The same identifiers link both snapshots',
  levels:'Layers have a defined order',
  rules:'The entries are confirmed permissions',
  bands:'Axes have agreed cutoffs',
  repeat:'Rows are individual observations',
  density:'There are enough observations to estimate density',
  volume:'Area represents a nonnegative quantity'
}
export function sample(id,group,title,keys,values,rules,story) {
  const columns=keys.split(' ')
  const rows=values.map(row=>{
    if(columns.length!==row.length)throw Error('Column count in '+id)
    return Object.fromEntries(columns.map((k,i)=>[k,row[i]]))
  })
  const options=rules.trim().split(/\s+/).flatMap(part=>{
    const [keys,types]=part.split(':')
    const requires=keys.split(',')
    return types.split(',').map(type=>({type,requires}))
  })
  return {id,group,title,columns,rows,options,story}
}
export function definitions(lines){
  return Object.fromEntries(lines.trim().split('\n').map(line=>{
    const [id,title,why,watch]=line.split('|')
    return [id,{title,why,watch}]
  }))
}
export const label=k=>k.startsWith('+')?facts[k.slice(1)]:k.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase())
export const keysOf=s=>[...s.columns,...new Set(s.options.flatMap(o=>o.requires.filter(k=>k.startsWith('+'))))]
export function select(sample,enabled) {
  const available=new Set(enabled)
  const fields=sample.columns.filter(k=>available.has(k))
  const rows=sample.rows.map(row=>Object.fromEntries(fields.map(k=>[k,row[k]])))
  const options=sample.options.map(({type,requires})=>{
    const missing=requires.filter(k=>!available.has(k))
    return {type,requires,missing}
  })
  // More evidence takes precedence. Equal matches keep the curated order.
  options.sort((a,b)=>a.missing.length-b.missing.length||b.requires.length-a.requires.length)
  return {fields,rows,options,recommendation:options.find(o=>!o.missing.length)?.type??null}
}
