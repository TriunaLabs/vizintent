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
