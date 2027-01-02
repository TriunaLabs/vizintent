import * as d from 'd3'
import {sankey,sankeyLinkHorizontal} from 'd3-sankey'
import {color,green,muted,ink,grid,unique,fmt,circular,pretty} from './svg.mjs'

function links(shape,a){
  if(shape==='matrix')return a.flatMap(([name,...v])=>v.flatMap((value,i)=>value?[{source:name,target:a[i][0],value}]:[]))
  return Array.from(d.rollup(a,rows=>d.sum(rows,r=>r[2]??1),r=>r[0],r=>r[1]),([source,out])=>
    Array.from(out,([target,value])=>({source,target,value}))).flat()
}
export function connections(g,id,shape,k,a){
  const {line,path,text,dot,rect}=g
  if(id==='bundle'){
    const groups=new Map(a.flatMap(([from,p,to,q])=>[[from,p],[to,q]]))
    const root=d.hierarchy({children:Array.from(d.group(Array.from(groups),pair=>pair[1]),([name,ns])=>({name,children:ns.map(([name])=>({name}))}))})
    d.cluster().size([Math.PI*2,126])(root)
    const xy=n=>circular(380,173,n.y,n.x)
    const names=new Map(root.leaves().map(n=>[n.data.name,n]))
    const curve=d.line().curve(d.curveBundle.beta(.85))
    for(const [from,,to] of a)path(curve(names.get(from).path(names.get(to)).map(xy)),'none',green,3,from+' → '+to,.8)
    root.leaves().forEach(n=>{
      const [x,y]=xy(n)
      dot(x,y,7,color(root.children.indexOf(n.parent)))
      text(x+(x<380?-14:14),y+4,n.parent.data.name+' / '+n.data.name,x<380?'end':'start')
    })
    return
  }
  if(id==='hive'){
    const nodes=new Map()
    for(const [name,,group,rank] of a)nodes.set(name,{group,rank})
    for(const [,name] of a)if(!nodes.has(name))nodes.set(name,{group:'Destinations',rank:1})
    const groups=unique(Array.from(nodes.values(),n=>n.group))
    groups.forEach((category,i)=>{
      const items=Array.from(nodes.entries()).filter(([,n])=>n.group===category).sort((a,b)=>a[1].rank-b[1].rank)
      const t=i*Math.PI*2/groups.length
      line([[380,177],circular(380,177,135,t)],muted,2)
      text(...circular(380,177,157,t),category)
      items.forEach(([key,n],j)=>{
        n.pos=circular(380,177,35+88*(j+1)/items.length,t)
        text(n.pos[0]+13,n.pos[1]-8,key,'start',13,ink,600)
      })
    })
    for(const [from,to] of a)path('M'+nodes.get(from).pos+'Q380 177 '+nodes.get(to).pos,'none',green,2)
    nodes.forEach(n=>dot(...n.pos,6,color(groups.indexOf(n.group))))
    return
  }
  const edges=links(shape,a)
  const names=unique(edges.flatMap(e=>[e.source,e.target]))
  if(id==='arc'){
    const x=d.scalePoint(names,[66,690])
    for(const {source,target,value} of edges){
      const u=x(source),v=x(target),y=240
      const h=Math.min(399,Math.abs(v-u)*.92)
      path('M'+u+' '+y+'Q'+(u+v)/2+' '+(y-h)+' '+v+' '+y,'none',color(names.indexOf(source)),1+Math.sqrt(value),source+' → '+target+' · '+value,.76)
      dot(v,226,3,color(names.indexOf(source)))
    }
    names.forEach((name,i)=>{dot(x(name),240,10,color(i));text(x(name),272,name)})
    text(380,317,'Arc color · source node','middle',13,muted)
    return
  }
  if(id==='sankey'){
    g.emit('<g stroke-linecap="butt">')
    // For adjacency matrices, put sender and receiver in different columns
    // so reciprocal links do not create a circular Sankey layout.
    if(shape==='matrix')for(const e of edges)e.target='To '+e.target
    const nodes=unique(edges.flatMap(e=>[e.source,e.target])).map(name=>({name}))
    const graph=sankey().nodeId(n=>n.name).nodeWidth(15).nodePadding(22).extent([[119,24],[633,321]])({nodes,links:edges})
    for(const link of graph.links){
      path(sankeyLinkHorizontal()(link),'none',color(link.source.index),Math.max(link.width,1),
        link.source.name+' → '+link.target.name+' · '+link.value,.37)
    }
    for(const n of graph.nodes){
      const left=n.x0<370
      rect(n.x0,n.y0,n.x1-n.x0,n.y1-n.y0,color(n.index),2)
      text(left?n.x0-9:n.x1+9,(n.y0+n.y1)/2+4,n.name+' · '+fmt(n.value),left?'end':'start',13,ink,630,109)
    }
    g.emit('</g>')
    return
  }
  if(id==='chord'){
    const matrix=names.map(()=>names.map(()=>0))
    for(const e of edges)matrix[names.indexOf(e.source)][names.indexOf(e.target)]+=e.value
    const chords=d.chordDirected().padAngle(.07)(matrix)
    const arc=d.arc().innerRadius(117).outerRadius(130)
    g.emit('<g transform="translate(380 174)">')
    const ribbon=d.ribbonArrow().radius(115).padAngle(.015)
    for(const c of chords)path(ribbon(c),color(c.source.index),'white',.65,
      names[c.source.index]+' → '+names[c.target.index]+' · '+c.source.value,.62)
    for(const r of chords.groups){
      path(arc(r),color(r.index))
      const [x,y]=circular(0,0,148,(r.startAngle+r.endAngle)/2)
      text(x,y+5,names[r.index],Math.abs(x)<38?'middle':x>0?'start':'end')
    }
    g.emit('</g>')
    return
  }
  const nodes=names.map((name,i)=>({name,x:380+140*Math.cos(i*2*Math.PI/names.length),y:163+119*Math.sin(i*2*Math.PI/names.length)}))
  d.forceSimulation(nodes).force('edge',d.forceLink(edges).id(n=>n.name).distance(150))
    .force('charge',d.forceManyBody().strength(-1000)).force('center',d.forceCenter(380,160)).stop().tick(120)
  const fx=d.scaleLinear(d.extent(nodes,n=>n.x),[116,641]),fy=d.scaleLinear(d.extent(nodes,n=>n.y),[50,274])
  nodes.forEach(n=>n.pos=[fx(n.x),fy(n.y)])
  for(const e of edges){
    const [x,y]=e.source.pos,[u,v]=e.target.pos,t=Math.atan2(v-y,u-x)
    g.arrow([[x,y],[u-15*Math.cos(t),v-15*Math.sin(t)]],muted,1+Math.sqrt(e.value))
  }
  nodes.forEach((n,i)=>{dot(...n.pos,13,color(i));text(n.pos[0],n.pos[1]+32,n.name,'middle',14,ink,650)})
}

// Average-linkage agglomeration of the measure columns for the numeric tree.
function cluster(k,a){
  const cols=d.transpose(a)
  let pool=k.map((name,i)=>({name,ids:[i]}))
  const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
  while(pool.length>1){
    const pairs=d.pairs(pool)
    for(let i=0;i<pool.length;i++)for(let j=i+2;j<pool.length;j++)pairs.push([pool[i],pool[j]])
    const children=d.least(pairs,([u,v])=>d.mean(u.ids,i=>d.mean(v.ids,j=>dist(cols[i],cols[j]))))
    pool=pool.filter(n=>!children.includes(n))
    pool.push({name:'',children,ids:children.flatMap(n=>n.ids)})
  }
  return d.hierarchy(pool[0])
}
function hierarchy(shape,k,a){
  if(shape==='multi')return cluster(k,a)
  if(shape==='transfers'){
    const edges=new Map(a.map(([par,name])=>[name,par]))
    const names=unique(a.flat())
    return d.stratify().id(n=>n.name).parentId(n=>edges.get(n.name))(names.map(name=>({name})))
  }
  const weight=typeof a[0].at(-1)==='number'
  const root={name:'All',children:[]}
  for(const row of a){
    let node=root
    for(const name of row.slice(0,weight?-1:row.length)){
      let child=node.children.find(c=>c.name===name)
      if(!child){child={name,children:[],value:0};node.children.push(child)}
      node=child
    }
    node.value+=weight?row.at(-1):1
  }
  return d.hierarchy(root).sum(n=>n.value).sort((a,b)=>b.value-a.value)
}
export function treePlot(g,id,shape,k,a){
  const {text,path,rect,dot,line}=g
  const root=hierarchy(shape,k,a)
  const hue=n=>root.children.indexOf(n.ancestors().at(-2))
  const title=n=>n.ancestors().reverse().slice(1).map(n=>n.data.name).join(' / ')+' · '+fmt(n.value)
  if(id==='dendrogram'){
    d.cluster().size([302,516])(root)
    for(const {source:p,target:n} of root.links())line([[42+p.y,22+p.x],[42+p.y,22+n.x],[42+n.y,22+n.x]],muted,2)
    for(const n of root.descendants()){
      dot(42+n.y,22+n.x,6,n===root?ink:color(hue(n)))
      text(54+n.y,22+n.x+(n.children?-9:4),n.data.name,'start',14)
    }
    return
  }
  if(id==='treemap'){
    d.treemap().size([726,314]).paddingInner(4).paddingTop(n=>n.depth?22:0)(root)
    for(const n of root.descendants().slice(1)){
      const x=n.x0+17,y=n.y0+16,w=n.x1-n.x0,h=n.y1-n.y0
      if(n.children){text(x+3,y+15,n.data.name,'start',13,ink,670);continue}
      rect(x,y,w,h,color(hue(n)),4,title(n))
      text(x+w/2,y+h/2-3,n.data.name,'middle',16,'white',660,w-6)
      text(x+w/2,y+h/2+18,fmt(n.value),'middle',14,'white')
    }
    return
  }
  if(id==='circularpacking'){
    d.pack().size([436,330]).padding(6)(root)
    for(const n of root.descendants()){
      dot(n.x+10,n.y+9,n.r,n.children?'#e6f0ec':color(hue(n)),title(n))
      if(!n.children)text(n.x+10,n.y+14,n.data.name,'middle',13,'white',640,n.r*1.7)
    }
  }else{
    d.partition().size([Math.PI*2,145])(root)
    g.emit('<g transform="translate(225 174)">')
    for(const n of root.descendants().slice(1)){
      const arc=d.arc().startAngle(n.x0).endAngle(n.x1).innerRadius(n.y0).outerRadius(n.y1)
      path(arc(),color(hue(n)),'white',2,title(n),n.children?.66:1)
      const [x,y]=arc.centroid()
      text(x,y+4,n.data.name,'middle',12,'white',620,55)
    }
    g.emit('</g>')
  }
  root.leaves().forEach((n,i)=>{
    dot(455,76+i*53,6,color(hue(n)))
    text(472,81+i*53,title(n),'start',15)
  })
}
