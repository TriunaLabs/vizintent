// Synthetic, deterministic inputs shared by the CLI examples, tests and playground.
// Each expected result is a regression assertion. It is never passed to recommend().
const examples = []
function add(family, group, label, title, expected, rows, facts=[]) {
  const fields=Object.fromEntries(Object.keys(rows[0]).map(key=>[key,key]))
  examples.push({group,label,title,expected,request:{family,fields,facts,rows}})
}

const stages=['New','Queued','In progress','Review','Done']
const categories=['Access','Billing','Delivery','Exchange','Feedback','Returns','Repair','Warranty']
const typeCounts=[47,36,32,27,25,21,16,10]
const months=Array.from({length:8},(_,i)=>'2026-0'+(i+1)+'-01')
const trend=months.map((time,i)=>({time,value:[36,51,43,65,59,72,81,76][i]}))
const split=months.flatMap((time,i)=>['New','Returning','Partner'].map((series,j)=>({
  time,series,value:[[14,17,13,26,24,33,42,33],[12,23,19,25,18,22,19,23],[10,11,11,14,17,17,20,20]][j][i]
})))
const chart=(...args)=>add('charts','inputs',...args)
chart('8 categories','Requests by type','bar',categories.map((category,i)=>({category,value:typeCounts[i]})))
chart('5 parts of a whole','Share of requests by stage','donut',stages.map((category,i)=>({category,value:[29,24,19,12,16][i]})),['parts'])
chart('Date + count','Monthly requests','line',trend)
chart('Type × stage','Requests by type and stage','heatmap',categories.flatMap((category,i)=>stages.map((series,j)=>({category,series,value:1+(9*i+7*j+i*j)%21}))))
chart('Date + parts','Monthly requests by source','stacked-area',split,['parts'])
chart('Date + series','Monthly requests by source','line',split)
chart('8 parts of a whole','Share of requests by type','treemap',categories.map((category,i)=>({category,value:typeCounts[i]})),['parts'])
chart('Two measures','Hours and material cost','scatter',Array.from({length:22},(_,i)=>({x:2+i,y:10+i*2+(i*7)%15})))
chart('Add a size field','Hours, cost and order size','bubble',Array.from({length:22},(_,i)=>({x:2+i,y:10+i*2+(i*7)%15,size:8+(i*19)%29})))

const measures=[
  ['Value only', [],'line','spark-line'],
  ['Add a target',['target'],'target-line','spark-target-line'],
  ['Two thresholds',['threshold','critical'],'threshold-line','spark-threshold-line'],
  ['Low + high',['low','high'],'range-band','spark-range-band'],
  ['Mean + standard deviation',['stdDev'],'spread-band','spark-spread-band'],
  ['All references',['target','threshold','critical','low','high','stdDev'],'range-band','spark-range-band']
]
const stations=['North','East','South','West']
const readings=[
  [44,51,49,55,58,53,56,65,70,63,55,58,53,49],
  [51,47,46,42,49,53,50,55,60,61,66,64,68,71],
  [63,66,62,55,51,56,null,51,54,50,47,45,48,52],
  [48,44,51,54,48,41,46,44,53,49,46,53,56,61]
]
for(const [label,roles,full,compact] of measures){
  for(const family of ['charts','sparklines']){
    const spark=family==='sparklines'
    const rows=(spark?stations:stations.slice(0,1)).flatMap((series,j)=>readings[j].map((value,i)=>{
      const refs={target:52,threshold:60,critical:67,low:43+j,high:i<7?57+j:60+j,stdDev:[4,7,5,9,7,4,5][(i+j)%7]}
      const row={time:'2026-04-'+String(i+1).padStart(2,'0'),...(spark?{series}:{}),value}
      for(const role of roles)row[role]=refs[role]
      return row
    }))
    add(family,spark?'inputs':'monitor',label,'Mean wait time in minutes'+(spark?' by station':''),spark?compact:full,rows)
  }
}

const diagram=(...args)=>add('diagrams','inputs',...args)
const steps=['Receive order','Check stock','Pack order','Dispatch','Send receipt']
const teams=['Sales','Stock','Stock','Shipping','Sales']
const jobs=steps.map((step,i)=>({step,order:i+1}))
diagram('Steps + order','Order processing','process',jobs)
diagram('Add owners','Handoffs between teams','swimlane',jobs.map((r,i)=>({...r,owner:teams[i]})))
diagram('Add start + end','Planned work by team','gantt',steps.map((step,i)=>({step,owner:teams[i],start:months[i],end:months[i+2]})))
const links=[['Client','Gateway','Request'],['Gateway','Inventory','Reserve'],['Inventory','Gateway','Reserved'],['Gateway','Client','Confirmation']]
const edges=links.map(([from,to])=>({from,to}))
const labeled=links.map(([from,to,label])=>({from,to,label}))
diagram('Endpoints','Service connections','network',edges)
diagram('Add components','Service architecture','architecture',edges,['components'])
diagram('Add payloads','Data exchanged by services','data-flow',labeled,['payloads'])
diagram('Ordered messages','Reservation messages','sequence',labeled.map((r,i)=>({...r,order:i+1})),['messages'])
const states=[{from:'Received',to:'Review',label:'Submit'},{from:'Review',to:'Approved',label:'Accept'},{from:'Review',to:'Returned',label:'Revise'}]
diagram('Branch conditions','Review decisions','flowchart',states,['branching'])
diagram('Observed events','Recorded review transitions','state-diagram',states,['states','observed-events'])
diagram('Authoritative rules','Permitted review transitions','state-diagram',states,['states','authoritative-rules'])
export {examples}
