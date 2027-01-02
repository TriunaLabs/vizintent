import {forms} from '../../skills/vizintent/scripts/mappings/catalog.mjs'
import {scene} from './svg.mjs'
import {distribution,scatter} from './statistics.mjs'
import {bars,matrix,multi,timeline} from './comparison.mjs'
import {connections,treePlot} from './links.mjs'
import {geography} from './geography.mjs'
import {diagram} from './diagram.mjs'

// Project by the selected rule, never by object insertion order or by the
// columns used in another candidate. Shape-specific transforms run after this.
export function render(sample,type,rows,options={}){
  const option=sample.options.find(o=>o.type===type)
  if(!option)throw Error('Unsupported mapping '+sample.id+'/'+type)
  const k=option.requires.filter(key=>!key.startsWith('+'))
  const a=rows.map(r=>k.map(key=>r[key]))
  const id=sample.id
  const g=scene(forms[sample.family][type].title+' · '+sample.title+' · '+a.length+' rows',options)
  switch(type){
    case 'histogram':case 'density':case 'boxplot':case 'violin':case 'ridgeline':case 'beeswarm':
      distribution(g,type,k,a);break
    case 'groupedscatter':
      if(typeof a[0][1]!=='number'){matrix(g,type,id,k,a);break}
      scatter(g,type,k,a);break
    case 'scatter':case 'scatter3d':case 'surface':case 'pca':case 'density2d':case 'joint':case 'bubble':
      scatter(g,type,k,a);break
    case 'lollipop':
      if(k.length>2||typeof a[0][1]==='string'){
        bars(g,type,['pair','value'],a.map(([u,v,n=1])=>[u+' / '+v,n]));break
      }
      bars(g,type,k,a);break
    case 'pie':case 'donut':case 'circularbarplot':case 'polar':case 'wordcloud':case 'bar':case 'barplot':
      bars(g,type,k,a);break
    case 'heatmap':case 'punch':case 'correlogram':matrix(g,type,id,k,a);break
    case 'parallel':case 'spider':case 'grouped':case 'stacked':case 'radar':
      multi(g,type,type==='radar'?'profiles':id,k,a);break
    case 'connectedscatter':
      if(k[1]!=='series'){scatter(g,type,k,a);break}
      timeline(g,type,k,a);break
    case 'area':case 'line':case 'stackedarea':case 'smallareas':case 'streamgraph':
      timeline(g,type,k,a);break
    case 'dendrogram':case 'treemap':case 'sunburst':case 'circularpacking':
      treePlot(g,type,id,k,a);break
    case 'chord':case 'network':case 'arc':case 'bundle':case 'hive':case 'sankey':
      connections(g,type,id,k,a);break
    case 'map':case 'bubblemap':case 'hexbinmap':case 'connection':case 'choropleth':case 'cartogram':
      geography(g,type,k,a);break
    default:diagram(g,type,k,a)
  }
  if(sample.family==='diagrams')g.frame(sample.title,forms.diagrams[type].title,a.length)
  return g.finish()
}
