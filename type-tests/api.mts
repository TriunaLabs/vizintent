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
