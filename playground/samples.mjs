import {examples} from '../examples/decisions.mjs'
import { sparkSamples } from './spark-samples.mjs'
import { sum, rollups, groups } from 'd3'

const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const channels = ['Online','Retail','Wholesale']
const amounts = [
  [33,42,39,54,61,49,58,74,69,82,96,108],
  [22,24,19,27,31,24,32,36,30,39,46,48],
  [11,16,15,19,15,18,21,19,23,29,28,35]
]
const sales = months.flatMap((month,i) => channels.map((Channel,j) => ({
  Month: '2025-' + String(i+1).padStart(2,'0') + '-01', Channel, Revenue: amounts[j][i]*1000
})))
const revenue = {time:'Month', series:'Channel', value:'Revenue'}
const totals = rows => rollups(rows, g => sum(g, r => r.Revenue), r => r.Channel)
  .map(([Channel,Revenue]) => ({Channel,Revenue}))
const split = rows => rows.map(r => ({...r,Period:months[new Date(r.Month).getUTCMonth()]}))
const change = rows => rows.filter(r=>r.Month===rows[0].Month || r.Month===rows.at(-1).Month)
const view = (intent, label, title, fields, facts = [], prepare = null) =>
  ({intent,label,title,fields,facts,prepare})
const product = {category:'Product',value:'Orders'}
const traffic = {from:'Source',to:'Destination',value:'Visitors'}
const pair = {from:'From',to:'To',label:'Action'}
const procedure = {step:'Stage',owner:'Team',order:'Step'}
const network = {from:'Service',to:'Target',label:'Payload'}
const route = {from:'Sender',to:'Recipient',label:'Message',order:'Order'}
const project = {step:'Task',start:'Start',end:'Finish',owner:'Team'}
const jobs = [
  ['Receive order','Sales'], ['Verify payment','Finance'], ['Reserve stock','Warehouse'],
  ['Pack items','Warehouse'], ['Book courier','Shipping'], ['Send receipt','Sales']
].map(([Stage,Team],i)=>({Step:i+1,Stage,Team}))
const calls = [
  ['Customer','Store','Submit order'],['Store','Bank','Authorize card'],
  ['Bank','Store','Approved'],['Store','Warehouse','Reserve stock'],
  ['Warehouse','Store','Reserved'],['Store','Customer','Confirm order']
].map(([Sender,Recipient,Message],i)=>({Order:i+1,Sender,Recipient,Message}))
const policy = [
  ['New','In review','Submit'], ['In review','Accepted','Approve'], ['In review','Revision','Return'],
  ['Revision','In review','Resubmit'], ['Accepted','Published','Release']
].map(([From,To,Action])=>({From,To,Action}))
const platform = [
  ['Web app','Gateway','Request'], ['Mobile app','Gateway','Request'],
  ['Gateway','Identity','Token'], ['Gateway','Orders','Basket'], ['Orders','Database','Order'],
  ['Orders','Mailer','Receipt']
].map(([Service,Target,Payload])=>({Service,Target,Payload}))
const people = [
  ['Studio lead','Design'],['Studio lead','Engineering'],['Studio lead','Research'],
  ['Design','Brand'],['Design','Product'],['Engineering','Platform'],['Engineering','Web']
].map(([Manager,Team])=>({Manager,Team}))
const path = [
  ['Search','Products',430],['Search','Journal',210],['Social','Journal',230],
  ['Social','Products',120],['Direct','Products',310],['Products','Checkout',460],
  ['Products','Exit',400],['Journal','Checkout',80],['Journal','Exit',360]
].map(([Source,Destination,Visitors])=>({Source,Destination,Visitors}))
const tasks = ['Research','Prototyping','User testing','Development','Launch'].map((Task,i)=>({
  Task, Team:['Design','Design','Research','Engineering','Marketing'][i],
  Start:'2025-04-'+['01','04','11','14','26'][i], Finish:'2025-04-'+['06','12','16','27','30'][i]
}))
function automatic(family,id='inputs'){
  const views=examples.filter(e=>e.request.family===family&&e.group===id).map(({request,label,title,expected})=>({
    ...request,label,title,expected,intent:'auto'
  }))
  return {id,name:id==='inputs'?'Pick from inputs':'Monitoring fields',views,rows:views[0].rows}
}

export const sets = {
  sparklines: [...sparkSamples,automatic('sparklines')],
  charts: [
    {id:'revenue', name:'Store revenue', rows:sales, unit:'USD', views:[
      view('trend','Trend over time','Monthly revenue by channel',revenue,['parts']),
      view('compare','Compare groups','Channel sales by month',{category:'Period',series:'Channel',value:'Revenue'},['parts'],split),
      view('composition','Share of total','Annual revenue mix',{category:'Channel',value:'Revenue'},['parts'],totals),
      view('rank','Rank categories','Revenue by channel',{category:'Channel',value:'Revenue'},[],totals),
      view('change','Change between dates','January vs. December',revenue,[],change),
      view('matrix','Find patterns','Revenue by month and channel',{category:'Period',series:'Channel',value:'Revenue'},[],split)
    ]},
    automatic('charts'),automatic('charts','monitor'),
    {id:'orders', name:'Product orders', rows:['Headphones','Speakers','Keyboards','Microphones','Cameras','Displays','Cables','Stands'].map((Product,i)=>({Product,Orders:[843,625,495,380,695,341,520,224][i]})),views:[
      view('rank','Rank products','Orders by product',product),
      view('composition','Share of total','Product mix',product,['parts']),
      view('compare','Compare groups','Compare orders',product),
      view('lookup','Exact values','Order counts',product)
    ]},
    {id:'campaigns',name:'Ad campaigns',rows:Array.from({length:24},(_,i)=>({Campaign:'Ad '+(i+1),Spend:20+i*7,Orders:11+i*4+Math.round(Math.sin(i*7)*13+Math.cos(i*4)*7),Clicks:60+((i*37)%150)})),views:[
      view('relationship','See correlation','Spend vs. orders',{x:'Spend',y:'Orders',size:'Clicks'}),
      view('rank','Rank campaigns','Orders by campaign',{category:'Campaign',value:'Orders'})
    ]},
    {id:'duration', name:'Delivery times', unit:'minutes',rows:Array.from({length:84},(_,i)=>({Zone:['Central','South','West'][i%3],Minutes:Math.round(20+8*(i%3)+Math.sin(i*7)*6+Math.cos(i*8)*5+(i%9))})),views:[
      view('distribution','Compare distributions','Delivery time by zone',{category:'Zone',value:'Minutes'},['observations']),
      view('distribution','Overall distribution','All delivery times',{value:'Minutes'},['observations']),
      view('compare','Compare averages','Mean delivery time',{category:'Zone',value:'Minutes'},[],rows=>groups(rows,r=>r.Zone).map(([Zone,g])=>({Zone,Minutes:Math.round(sum(g,r=>r.Minutes)/g.length)})))
    ]},
    {id:'traffic', name:'Website journeys', rows:path, views:[
      view('flow','Show volume','Visitor flow',traffic,['measured-flow']),
      view('connections','Trace connections','Page connections',traffic),
      view('rank','Rank paths','Most visited paths',{category:'Path',value:'Visitors'},[],rows=>rows.map(r=>({Path:r.Source+' → '+r.Destination,Visitors:r.Visitors})))
    ]},
    {id:'budget',name:'Budget changes',unit:'USD',rows:['Opening','Sales','Hiring','Supplies','Refunds','New clients'].map((Entry,i)=>({Entry,Amount:[22000,14000,-7000,-3000,-2200,9500][i],Order:i+1})),views:[
      view('change','Explain the balance','Budget movements',{order:'Order',category:'Entry',value:'Amount'},['deltas']),
      view('compare','Compare amounts','Signed contributions',{category:'Entry',value:'Amount'})
    ]}
  ],
  diagrams: [
    {id:'orders', name:'Order fulfillment',rows:jobs, views:[
      view('process','Show the process','Order fulfillment',procedure,['handoffs']),
      view('handoffs','Show ownership','Who handles each step?',procedure,['handoffs']),
      view('chronology','Order the steps','From order to receipt',procedure),
      view('lookup','Exact values','Process checklist',procedure)
    ]},
    automatic('diagrams'),
    {id:'platform', name:'App architecture', rows:platform, views:[
      view('architecture','Explain the system','Store architecture',network,['components','payloads']),
      view('data-flow','Follow the data','Data exchanged by service',network,['payloads']),
      view('connections','Trace connections','Service connections',network,['components'])
    ]},
    {id:'approval',name:'Review workflow',rows:policy,views:[
      view('allowed-transitions','Allowed transitions','Publication rules',pair,['states','authoritative-rules']),
      view('decisions','Follow decisions','Review decisions',pair,['branching']),
      view('process','Show the process','Editorial review',pair,['states','branching'])
    ]},
    {id:'logs',name:'Observed events',rows:policy.slice(0,3),views:[
      view('observed-transitions','Observed transitions','Recorded transitions',pair,['states','observed-events']),
      view('allowed-transitions','Allowed transitions','Can we infer the rules?',pair,['states','observed-events'])
    ]},
    {id:'checkout',name:'Checkout messages',rows:calls,views:[
      view('sequence','Order the messages','Checkout sequence',route,['messages']),
      view('connections','Trace connections','Checkout participants',route),
      view('process','Show the process','Message exchange',route,['messages'])
    ]},
    {id:'team',name:'Studio team',rows:people,views:[
      view('reporting','Show reporting lines','Studio organization',{from:'Manager',to:'Team'},['reporting-lines','hierarchical']),
      view('hierarchy','Show the hierarchy','Team hierarchy',{from:'Manager',to:'Team'},['hierarchical','reporting-lines'])
    ]},
    {id:'schedule',name:'Project plan',rows:tasks,views:[
      view('schedule','Show duration','Design sprint',project),
      view('chronology','Show start dates','Project milestones',{step:'Task',time:'Start'})
    ]}
  ]
}
