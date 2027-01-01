import {library as fixtures} from '../../skills/vizintent/scripts/mappings/catalog.mjs'
import {recommend} from '../../skills/vizintent/scripts/index.mjs'
export {forms,guide,gallery,sources} from '../../skills/vizintent/scripts/mappings/catalog.mjs'
export {label,facts} from '../../skills/vizintent/scripts/mappings/model.mjs'

// Project only the checked fields before calling the same public API as npm.
export function select(sample,enabled){
  const active=new Set(enabled)
  const fields=sample.columns.filter(k=>active.has(k))
  const rows=sample.rows.map(row=>Object.fromEntries(fields.map(k=>[k,row[k]])))
  const request={mapping:sample.family+'/'+sample.id,rows,
    fields:Object.fromEntries(fields.map(k=>[k,k])),
    facts:sample.keys.filter(k=>k.startsWith('+')&&active.has(k)).map(k=>k.slice(1))}
  const result=recommend(request)
  const {recommendation,alternatives,exclusions}=result
  const byType=new Map(sample.options.map(o=>[o.type,o]))
  const options=[recommendation,...alternatives,...exclusions].filter(Boolean).map(o=>({
    ...byType.get(o.id),missing:o.missing??[],problems:o.missing?.length===0?o.reasons:[]
  }))
  return {fields,rows,request,options,recommendation:recommendation?.id??null}
}
export const library=fixtures.map(s=>({...s,recommendation:select(s,s.keys).recommendation}))
export const lookup=(family,id)=>library.find(s=>s.family===family&&s.id===id)
export function linkTo(s,type=s.recommendation){
  return '#mappings/'+s.family+'/'+s.id+'/'+type
}
