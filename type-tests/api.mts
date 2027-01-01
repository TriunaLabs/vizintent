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
