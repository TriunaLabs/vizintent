// Compact demo index. Keep numeric columns in the worker and materialize only a page.
import {orderCount,orderLevels,sampleOrder,regions,channels,products} from '../skills/vizintent/scripts/orders.mjs'

const categories={region:regions,channel:channels,product:products}
const fields={
  region:new Uint8Array(orderCount+1),channel:new Uint8Array(orderCount+1),
  product:new Uint8Array(orderCount+1),month:new Uint8Array(orderCount+1),
  units:new Uint8Array(orderCount+1),revenue:new Uint16Array(orderCount+1)
}
for(let i=1;i<=orderCount;i++){
  const row=sampleOrder(i)
  fields.region[i]=regions.indexOf(row.region)
  fields.channel[i]=channels.indexOf(row.channel)
  fields.product[i]=products.indexOf(row.product)
  fields.month[i]=row.month
  fields.units[i]=row.units
  fields.revenue[i]=row.revenue
}

function stats(){
  return {count:0,sum:0,min:null,max:null,mean:null}
}
function totals(){
  return {count:0,aggregates:{units:stats(),revenue:stats()},sums:{units:0,revenue:0}}
}
function add(s,v){
  s.count++
  s.sum+=v
  if(s.min===null||s.min>v)s.min=v
  if(s.max===null||s.max<v)s.max=v
}
function push(group,id){
  group.count++
  add(group.aggregates.units,fields.units[id])
  add(group.aggregates.revenue,fields.revenue[id])
}
function finish(group){
  for(const [k,s] of Object.entries(group.aggregates)){
    s.mean=s.count?s.sum/s.count:null
    group.sums[k]=s.sum
  }
  return group
}

let cached,sorted,lastSort
function population(q,scope){
  const tests=Object.entries(q.filters).filter(([,values])=>values.length)
    .map(([k,values])=>[fields[k],new Set(values.map(v=>categories[k]?categories[k].indexOf(v):v))])
  q.path.forEach((v,n)=>{
    const k=orderLevels[n]
    tests.push([fields[k],new Set([categories[k].indexOf(v)])])
  })
  const ranges=Object.entries(q.ranges).map(([k,r])=>[fields[k],r.min??-Infinity,r.max??Infinity])
  const groups=[],summary=totals(),ids=new Uint32Array(orderCount)
  const level=orderLevels[q.path.length]??null
  const text=q.search.trim()
  next:for(let id=1;id<=orderCount;id++){
    for(const [data,values] of tests)if(!values.has(data[id]))continue next
    for(const [data,min,max] of ranges)if(data[id]<min||data[id]>max)continue next
    if(text&&!String(id).includes(text))continue
    ids[summary.count]=id
    push(summary,id)
    if(level){
      const i=fields[level][id]
      groups[i]??={...totals(),value:categories[level][i]}
      push(groups[i],id)
    }
  }
  return {scope,ids:ids.subarray(0,summary.count),summary:finish(summary),level,groups:groups.filter(Boolean).map(finish)}
}
function query(q){
  const {search,filters,ranges,path,sort,pageSize}=q
  const scope=JSON.stringify({search,filters,ranges,path})
  if(scope!==cached?.scope){
    cached=population(q,scope)
    lastSort=undefined
  }
  const {ids,summary,level,groups}=cached
  const order=JSON.stringify(sort)
  if(lastSort!==order){
    const data=sort&&fields[sort.column],dir=sort?.direction==='desc'?-1:1
    sorted=data?ids.slice().sort((a,b)=>dir*(data[a]-data[b])||a-b):dir===1?ids:ids.slice().reverse()
    lastSort=order
  }
  const pages=Math.ceil(ids.length/pageSize)
  q.page=Math.min(Math.max(1,pages),q.page)
  const start=(q.page-1)*pageSize
  const rows=Array.from(sorted.subarray(start,start+pageSize),sampleOrder)
  const selected=q.selected!==null&&String(Number(q.selected))===q.selected&&ids.includes(Number(q.selected))?sampleOrder(Number(q.selected)):null
  if(!selected)q.selected=null
  return {query:q,total:orderCount,matched:ids.length,pages,rows,level,groups,selected,
    sums:summary.sums,aggregates:summary.aggregates}
}
self.onmessage=({data})=>{
  try{self.postMessage({page:query(data)})}
  catch{self.postMessage({error:true})}
}
