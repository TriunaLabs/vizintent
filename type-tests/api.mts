import { render, visualize, specify, profile, serialize, type VisualizationSpec } from 'vizintent'

interface Sale { day: string, amount: number, goal?: number | null }
const data: Sale[] = [{ day:'2026-04-01', amount:10, goal:11 }]
const spec:VisualizationSpec = specify<Sale>({ family:'charts', fields:{ time:'day', value:'amount', target:'goal' }, data })
serialize(spec, 'yaml')
specify({ intent:'trend', fields:{ time:'day', value:'amount' }, profile:profile(data) })
// @ts-expect-error invalid column
specify({ family:'charts', data, fields:{ value:'amt' } })
// @ts-expect-error a numeric measure cannot bind to a text field
specify<Sale>({ family:'charts', data, fields:{ target:'day' } })
// @ts-expect-error mapping must reference a real column
specify({ mapping:'auto', rows:data, fields:{ x:'unknown' } })

const html:string = render(spec,data,{format:'html'})
const svg:string = visualize({data, fields:{ time:'day',value:'amount' },family:'charts',output:'svg'})
// @ts-expect-error invalid format
render(spec,data,{format:'xxx'})
// @ts-expect-error invalid column in inline calls
visualize({data,fields:{ value:'missing' },family:'charts',output:'svg'})

import { createVizIntent, lint, checkContrast, type VisualizationPlugin, type LintReport } from 'vizintent'
const report:LintReport=lint(spec,data,{contrast:[{role:'text',foreground:'#000',background:'#fff'}]})
const host=createVizIntent()
host.registerRule({id:'team.limit',check:ctx=>ctx.spec.layout.width>600 ? {severity:'warning',message:'Too wide',fix:'Narrow the plot'} : null})
const plugin:VisualizationPlugin={
  id:'example.dot',version:'1',title:'Dot',family:'charts',accepts:{value:'number'},
  recommend:()=> 'Single reading',caution:'Use positive numbers.',
  describe:()=>({shortDescription:'One dot',longDescription:'Radius encodes amount.'}),
  render:({rows})=>({height:200,marks:[{type:'circle',cx:100,cy:100,r:Number(rows[0].amount),fill:'#222'}]})
}
host.registerVisualization(plugin)
const custom:VisualizationSpec=host.specify({family:'charts',prefer:plugin.id,data,fields:{value:'amount'}})
host.render(custom,data)
// @ts-expect-error only named contrast roles
checkContrast({role:'label',foreground:'#fff',background:'#000'})
// @ts-expect-error unknown policy metric
host.registerRule({id:'x',metric:'unknown',op:'gt',value:1,severity:'error',message:'x',fix:'x'})

import {goalBars,goalRequest} from 'vizintent/examples/goal-bars'
host.registerVisualization(goalBars)
host.lint(host.specify(goalRequest),goalRequest.data)

import { eventExplorer, eventRequest } from 'vizintent/examples/events'
import type { ExplorerSession, ExplorerState, MotionEvent } from 'vizintent'
host.registerExplorer(eventExplorer)
const session:ExplorerSession=host.explore(host.specify(eventRequest),eventRequest.data,{reducedMotion:true})
session.filter('type',['Release'])
session.range('minutes',{min:15})
session.onMotion((motion:MotionEvent)=>motion.entered.join(','))
session.subscribe(({view})=>view.keys)
const saved:ExplorerState=session.save()
session.restore(saved)
// @ts-expect-error missing contract
host.registerExplorer(plugin)
// @ts-expect-error invalid range type
session.range('minutes',{min:true})
// @ts-expect-error selection is a string or numeric key
session.select(false)

import {listTools, functionTools, callTool, invokeTool, type AgentToolName} from 'vizintent/agent'
const tool:AgentToolName=listTools()[0].name
invokeTool(tool,{})
functionTools()[0].parameters
const agentPlan:VisualizationSpec=callTool('vizintent_specify',{intent:'trend',data}).spec
callTool('vizintent_render',{spec:agentPlan,data}).content.toLowerCase()
// @ts-expect-error tool dispatch accepts only known names
callTool('unknown',{})

import { createMcpServer } from 'vizintent/mcp'
import { evaluationPrompts, runEvaluations, runReference, gradeAnswer, type EvaluationAnswer } from 'vizintent/evals'
createMcpServer().close()
const proposed:EvaluationAnswer = {decision:'review',findings:[]}
gradeAnswer('large-text', proposed).checks[0].pass
runReference('target-svg').artifact?.toUpperCase()
runEvaluations('holdout').byTask.author.total
evaluationPrompts('development')[0].prompt
// @ts-expect-error the split is an enumerated value
runEvaluations('training')
// @ts-expect-error prompts exclude the answer key
evaluationPrompts()[0].expected
// @ts-expect-error clarification requires a question
const incomplete:EvaluationAnswer = {decision:'clarify'}

import {compareRecommendations, laya, type RankingPlugin} from 'vizintent/ranking'
import {compareRankings, rankingRequests, benchmarkPlugin} from 'vizintent/benchmarks'
const ranker:RankingPlugin = {id:'example', rank:({candidates})=>({order:candidates.map(c=>c.key)})}
const model = laya(async (_question, _choice)=>({choice:'A', probabilities:{A:.55,B:.45}}))
const comparison=await compareRecommendations({question:'Where are the peaks?',request:{family:'sparklines',rows:data.map(row=>({...row}))},plugins:[ranker,model]})
comparison.baseline.order[0].toUpperCase()
compareRankings({family:'diagrams'}).summary.laya.top1
rankingRequests({split:'holdout'}).requests[0].choice.criteria
benchmarkPlugin(ranker,{family:'charts'})
// @ts-expect-error the ranker cannot return unknown objects instead of candidate keys
const broken:RankingPlugin = {id:'broken',rank:({candidates})=>({order:candidates})}
// @ts-expect-error only the three catalog families have ranking cases
compareRankings({family:'map'})

import {createConversation,ollamaPlanner,tableSource,type ConversationTurn} from 'vizintent/conversation'
import {sqliteSource} from 'vizintent/sqlite'
const conversation=createConversation({
  sources:[tableSource('data',[{day:1,value:5}]),sqliteSource({id:'store',file:'store.db',table:'sales',columns:['day','value']})],
  planner:ollamaPlanner({model:'qwen2.5:7b'})
})
const turn:ConversationTurn=await conversation.send('Show the trend',{source:'data'})
if(turn.status==='rendered')turn.svg.toUpperCase()
// @ts-expect-error source names are host IDs, not arbitrary query objects
conversation.send('Plot',{source:{sql:'SELECT 1'}})

import {createDataExplorer,createDataProvider,renderDataTable,dataQuery,type DataProvider} from 'vizintent/data-explorer'
import {sampleAccounts,accountConfig} from 'vizintent/examples/accounts'
const accounts=sampleAccounts(10)
const grid=createDataExplorer(accounts,accountConfig)
const gridPage=grid.sort('revenue','desc')
renderDataTable(gridPage,{key:'id',columns:[{field:'account',label:'Account'},{label:'History',series:['Jan','Feb']}]})
const provider:DataProvider=createDataProvider(accounts,accountConfig)
await provider.query(dataQuery({pageSize:10}))
// @ts-expect-error Column must exist on the input record.
grid.sort('nonexistent')
// @ts-expect-error Field configuration cannot introduce a column.
createDataExplorer(accounts,{key:'id',columns:['id','fake']})

import {createQueryHandler,createQuerySession,httpProvider,type QuerySession,type DataPage} from 'vizintent/query'
import {sqliteProvider,type SQLiteProviderOptions} from 'vizintent/query-sqlite'
import {sampleOrder,orderFields} from 'vizintent/examples/orders'
const config:SQLiteProviderOptions={file:'demo.db',table:'orders',key:'id',columns:orderFields,scope:{tenant:42}}
const endpoint=createQueryHandler(async request=>request.headers.has('authorization')?sqliteProvider(config):null)
const queries:QuerySession=createQuerySession(httpProvider({url:'https://example.org/query',fetch:(url,init)=>endpoint(new Request(url,init))}))
const result:DataPage=await queries.select(sampleOrder(1).id)
result.aggregates?.revenue?.mean?.toFixed(2)
// @ts-expect-error pages are numeric
queries.page('2')
// @ts-expect-error clients cannot set a provider scope
queries.update({scope:{tenant:42}})
// @ts-expect-error resolver must return a provider or null
createQueryHandler(()=>true)

import {diagramTypes,diagramExample,type DiagramMode,type DiagramOptions} from 'vizintent'
const layoutMode:DiagramMode='presentation'
const architectureExample=diagramExample(diagramTypes()[0]!,layoutMode)
const customDiagram:DiagramOptions={mode:'compact',links:[{from:'Orders',to:'Queue',kind:'async'}]}
const diagramSpec=specify({...architectureExample,diagram:customDiagram})
render(diagramSpec,architectureExample.rows,{mode:layoutMode})
// @ts-expect-error intentional bad mode
diagramExample('architecture','poster')
// @ts-expect-error links use an explicit vocabulary
const badLink:DiagramOptions={links:[{from:'a',to:'b',kind:'surprise'}]}
void badLink

import {createAccessProvider, type AccessPolicy,type DataAccess,type AccessIdentity} from 'vizintent/access'
const policy:AccessPolicy={dataset:'accounts',tenant:'tenant',revision:'1',
  fields:{id:'public',phone:'pii'},roles:{analyst:{columns:['id','phone'],actions:['read'],masks:{phone:'last4'}}}}
const actor:AccessIdentity={dataset:'accounts',tenant:'north',role:'analyst'}
const access:DataAccess={policy,resolve:()=>actor,audit:event=>console.log(event.decision)}
const scoped=createDataExplorer([{tenant:'north',id:1,phone:'2025550182'}],{key:'id',columns:['id','phone'],access})
scoped.exportPage().map(r=>r.phone)
sqliteProvider({...config,access})
createAccessProvider({key:'id',columns:['id'],access},async plan=>{throw Error(plan.key)})
queries.clear()
// @ts-expect-error the resolver is synchronous
const badAccess:DataAccess={policy,resolve:async()=>actor}
void badAccess

import {createSummaryExplorer,createSummaryProvider,createExportHandler,createSummaryHandler,
  createSummaryAdapter,requestExport,httpSummaryProvider,type SummaryReport,type ExportRequest} from 'vizintent/reports'
import {sqliteSummaryProvider} from 'vizintent/query-sqlite'
const rollup:AccessPolicy={dataset:'sales',tenant:'tenant',revision:'17',fields:{group:'public',user:'private',value:'public'},
 roles:{viewer:{columns:['group','value'],actions:['aggregate','export'],
  summary:{groupBy:'group',measures:['value'],subject:'user',minSubjects:5},download:{formats:['json'],maxRows:5}}}}
const summaryAccess={...access,policy:rollup}
const summaryView=createSummaryExplorer([],summaryAccess)
const summary:SummaryReport=summaryView.snapshot()
summary.groups.map(g=>g.subjects)
createSummaryHandler(()=>createSummaryProvider([],summaryAccess))
createExportHandler(()=>sqliteSummaryProvider({file:'demo.db',table:'sales',access:summaryAccess}))
createExportHandler(()=>sqliteProvider({...config,access}))
createSummaryAdapter(summaryAccess,plan=>[{label:plan.groupBy,subjects:5,measures:{value:{sum:10,subjects:5}}}])
const download:ExportRequest={format:'json'}
await requestExport({url:'https://example.test/export'},download)
await httpSummaryProvider({url:'https://example.test/summary'}).summary()
await scoped.exportData({format:'csv',all:true})
// @ts-expect-error aggregate access has no detail method
summaryView.select('1')
// @ts-expect-error aggregate output has no individual records
summary.rows
// @ts-expect-error filenames are server owned
await summaryView.exportData({format:'json',filename:'data.txt'})

import {createReportRelease,type ReleaseEvent,type ReportReleaseOptions,type ReleaseShare} from 'vizintent/releases'
const decisions:ReleaseEvent[]=[]
const releaseOptions:ReportReleaseOptions={
  id:'weekly',opensAt:Date.now(),expiresAt:Date.now()+60000,readers:['ref_A'],
  readLimit:5,exportLimit:1,reserve:async ({limit})=>limit>0,audit:event=>{decisions.push(event)}
}
const release=await createReportRelease(createSummaryProvider([],summaryAccess),releaseOptions)
const link:ReleaseShare=release.issueShare({recipient:'ref_B',expiresAt:releaseOptions.expiresAt,baseURL:'https://example.test/view'})
const reader=release.open(summaryAccess.resolve,link.id)
createSummaryHandler(()=>reader)
createExportHandler(()=>reader)
release.revokeShare(link.id)
// @ts-expect-error a reader cannot grant access to someone else
reader.issueShare({})
// @ts-expect-error only trusted resolvers can bind a reader
release.open('ref_A')
