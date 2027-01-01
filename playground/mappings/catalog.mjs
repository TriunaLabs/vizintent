import {chartSamples,chartForms} from './charts.mjs'
import {diagramSamples,diagramForms} from './diagrams.mjs'
import {keysOf,select} from './model.mjs'

export const sources={
  charts:{name:'From Data to Viz',authors:'Yan Holtz and Conor Healy',url:'https://www.data-to-viz.com/',revision:'b832d153f9502543eb8dbf24ae060dd92baa4474'},
  diagrams:{name:'Diagram Design',authors:'Cathryn Lavery',url:'https://github.com/cathrynlavery/diagram-design/',revision:'d11bed3ec1e1da14d7c35999b493090a4f28f69a'}
}
const special={boxplot:'caveat/boxplot',spider:'caveat/spider',pie:'caveat/pie',connection:'story/MapConnection',bundle:'graph/edge_bundling'}
export const gallery='violin density histogram boxplot ridgeline scatter heatmap correlogram bubble connectedscatter density2d barplot spider wordcloud parallel lollipop circularbarplot treemap venn donut pie dendrogram circularpacking sunburst line area stackedarea streamgraph map choropleth hexbinmap cartogram connection bubblemap chord network sankey arc bundle'.split(' ')
export const guide='architecture architecture-delta it-state flowchart sequence state er steps timeline git-graph swimlane quadrant radar polar loop nested tree org-chart layers exploded axonometric-plan venn pyramid bar waterfall treemap heatmap line gantt scatter high-level process medallion data-flow dp-integration dp-security-matrix sankey fishbone wardley kanban journey service-blueprint deployment dependency uml-class story-map db-schema sbgn requirement-traceability event-modeling unit-grid schedule-network packet-structure procedure-chart'.split(' ')
for(const [key,form] of Object.entries(chartForms)){
  form.url=sources.charts.url+(gallery.includes(key)?(special[key]??'graph/'+key)+'.html':'')
}
for(const form of Object.values(diagramForms)){
  form.url=sources.diagrams.url+'blob/main/skills/diagram-design/references/type-'+form.reference+'.md'
}
export const forms={charts:chartForms,diagrams:diagramForms}
function prepare(family,items){
  return items.map(item=>{
    const storyUrl=item.story?sources.charts.url+'story/'+item.story+'.html':undefined
    const keys=keysOf(item)
    const {recommendation}=select(item,keys)
    return {...item,family,keys,storyUrl,recommendation}
  })
}
export const library=[...prepare('charts',chartSamples),...prepare('diagrams',diagramSamples)]
export const lookup=(family,id)=>library.find(s=>s.family===family&&s.id===id)
export function linkTo(s,type=s.recommendation){
  return '#mappings/'+s.family+'/'+s.id+'/'+type
}
