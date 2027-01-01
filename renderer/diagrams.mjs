import { graphlib, layout } from '@dagrejs/dagre'
import {line as path, curveBasis, scaleLinear, extent, groups} from 'd3'

export function drawDiagram(id,rows,{frame,W,H,el,line,label,tip,color,trim,legend}){
  const shades=['#e0f2ec','#eceafb','#fceadb','#e6eff9','#fae6ec']
  const dark=['#155847','#52459b','#86420f','#1d5487','#86334c']
  const center={'text-anchor':'middle','font-weight':600}
  const box=(x,y,w,h,i=0,style={})=>el('rect',{x,y,width:w,height:h,rx:9,fill:shades[i%5],stroke:color(i%5),...style})
  const marker=el('marker',{id:'end',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto'},el('defs'))
  el('path',{d:'M0 0 L10 5 L0 10 Z',fill:'#4a665d'},marker)
  const arrow=d=>el('path',{d,stroke:'#4a665d','stroke-width':1.65,'marker-end':'url(#end)',fill:'none'})
  rows.sort((a,b)=>String(a.order).localeCompare(String(b.order),'en',{numeric:true}))
  const names=Array.from(new Set(rows.flatMap(r=>[r.from,r.to])))
  const word=(x,y,v,max=20,attrs={})=>tip(label(x,y,trim(v,max),{...center,...attrs}),String(v))
  if(id==='swimlane'){
    const owners=Array.from(new Set(rows.map(r=>r.owner)))
    if(W<620){
      const w=Math.max(W,owners.length*70+18),step=(w-18)/owners.length
      frame(w,rows.length*62+46)
      owners.forEach((s,i)=>{
        box(10+i*step,0,step-3,rows.length*62+46,i,{stroke:'none','fill-opacity':.72})
        word(8+step*(i+.5),21,s,Math.floor(step/7.6),{fill:dark[i%5],'font-size':11})
      })
      let prev
      rows.forEach((r,i)=>{
        const j=owners.indexOf(r.owner),x=8+step*(j+.5),y=57+i*62
        if(i)arrow('M'+prev+','+(y-43)+'V'+(y-31)+'H'+x+'V'+(y-20))
        box(x-step/2+4,y-19,step-8,38,j,{fill:'white'})
        const [first,...rest]=String(r.step).split(' ')
        word(x,y-2,first,Math.floor(step/7),{'font-size':11})
        word(x,y+12,rest.join(' '),Math.floor(step/7),{'font-size':11})
        prev=x
      })
      return
    }
    const side=110, w=Math.max(W,side+rows.length*114+15),cell=(w-side-15)/rows.length
    const rh=Math.max(75,H/owners.length), h=owners.length*rh
    frame(w,h)
    owners.forEach((owner,i)=>{
      box(0,i*rh+2,w,rh-4,i,{fill:shades[i%5],stroke:'none','fill-opacity':.68})
      word(14,i*rh+rh/2+4,owner,13,{'text-anchor':'start',fill:dark[i%5]})
    })
    line(side,0,side,h,{stroke:'#adbfbb','stroke-dasharray':'4 4'})
    let last
    rows.forEach((r,i)=>{
      const j=owners.indexOf(r.owner), x=side+cell*(i+.5), y=rh*(j+.5)
      const half=Math.min(61,cell/2-10)
      if(last) {
        const [a,b]=last
        arrow('M'+(a+half)+' '+b+'H'+((a+x)/2)+'V'+y+'H'+(x-half-1))
      }
      box(x-half,y-24,half*2,48,j,{fill:'#fff','stroke-width':1.4})
      const words=String(r.step).split(' '), split=words.length>1
      word(x,y+(split?-2:4),split?words[0]:r.step,Math.floor(half/3.8),{fill:dark[j%5]})
      if(split)word(x,y+13,words.slice(1).join(' '),Math.floor(half/3.8),{fill:dark[j%5]})
      el('circle',{cx:x,cy:y-24,r:10,fill:dark[j%5]})
      label(x,y-20,i+1,{...center,'font-size':11,fill:'white'})
      last=[x,y]
    })
  }else if(id==='sequence'){
    const w=Math.max(W,names.length*100),cw=w/names.length,h=75+rows.length*49
    const actorWidth=Math.min(124,cw-10)
    frame(w,h)
    const pos=n=>cw*(.5+names.indexOf(n))
    names.forEach((s,i)=>{
      const x=pos(s)
      box(x-actorWidth/2,4,actorWidth,34,i)
      word(x,26,s,Math.floor((actorWidth-8)/7.2),{fill:dark[i%5]})
      line(x,38,x,h,{stroke:'#a2b6b1','stroke-dasharray':'5 4'})
    })
    rows.forEach(({from,to,label:msg},i)=>{
      const x=pos(from),z=pos(to),y=80+i*49
      if(x===z)arrow('M'+x+','+y+'h40v14h-40')
      else arrow('M'+x+','+y+'H'+z)
      word((x+z)/2,y-7,msg,Math.max(15,Math.floor(Math.abs(x-z)/7)),{'paint-order':'stroke',stroke:'white','stroke-width':4})
    })
  }else if(id==='process'||id==='journey'){
    const vertical=W<640||rows.length>6, w=vertical?W:Math.max(W,rows.length*118), h=vertical?rows.length*76:H
    frame(w,h)
    rows.forEach((r,i)=>{
      const cw=w/rows.length,x=vertical?w/2:(i+.5)*cw,y=vertical?38+i*76:h*.48,half=vertical?130:cw/2-12
      if(i)arrow(vertical?'M'+x+' '+(y-52)+'V'+(y-25):'M'+(x-cw+half)+' '+y+'H'+(x-half-1))
      box(x-half,y-24,2*half,48,i)
      word(x,y+4,r.step,Math.floor(half/3.7),{fill:dark[i%5]})
      if(!vertical)word(x,y-36,String(i+1).padStart(2,'0'),3,{fill:dark[i%5]})
      if(id==='journey')word(x,y+39,r.label,Math.floor(half/3.9))
    })
  }else if(id==='timeline'||id==='gantt'){
    const w=Math.max(530,W), gantt=id==='gantt', h=Math.max(245,rows.length*47+52)
    frame(w,h)
    const t=v=>typeof v==='number'?v:Date.parse(v)
    const x=scaleLinear(extent(rows.flatMap(r=>gantt?[t(r.start),t(r.end)]:[t(r.time)])),[160,w-45])
    const num=typeof (rows[0].time??rows[0].start)==='number'
    const ticks=x.ticks(5)
    for(const tick of ticks){
      line(x(tick),30,x(tick),h)
      word(x(tick),20,num?tick:new Date(tick).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}),14,{fill:'#57685f'})
    }
    rows.forEach((r,i)=>{
      const y=59+i*47
      word(3,y+4,r.step,18,{'text-anchor':'start'})
      if(gantt)tip(box(x(t(r.start)),y-11,Math.max(x(t(r.end))-x(t(r.start)),3),22,i,{rx:5,fill:color(i)}),r.step+' · '+r.start+' – '+r.end)
      else tip(el('circle',{cx:x(t(r.time)),cy:y,r:8,fill:color(i)}),r.time)
    })
  }else if(id==='quadrant'){
    const x=scaleLinear(extent(rows,r=>r.x),[82,W-82]),y=scaleLinear(extent(rows,r=>r.y),[H-48,36])
    line(W/2,5,W/2,H);line(0,H/2,W,H/2)
    rows.forEach((r,i)=>{el('circle',{cx:x(r.x),cy:y(r.y),r:5,fill:color(i)});word(x(r.x),y(r.y)+20,r.category)})
  }else if(id==='fishbone'){
    const w=Math.max(650,W,180*rows.length)
    frame(w,H)
    arrow('M5 150H'+(w-140))
    word(w-70,155,rows[0].to,17)
    rows.forEach((r,i)=>{
      const x=100+150*i,y=i%2?256:46
      line(x,y,x+56,150,{stroke:color(i),'stroke-width':2})
      word(x,y-18,r.category,17);word(x,y,r.from,17)
    })
  }else{
    if(rows.length>60)throw Error('Choose a smaller neighborhood of up to 60 links to preview.')
    const tree=['tree','org-chart'].includes(id)
    const graph=new graphlib.Graph({multigraph:true})
    graph.setGraph({rankdir:tree||W<540||id==='data-flow'||id==='flowchart'?'TB':'LR',ranksep:tree?56:42,nodesep:34,marginx:12,marginy:12})
    graph.setDefaultEdgeLabel(()=>({}))
    for(const s of names)graph.setNode(s,{width:Math.min(162,Math.max(93,String(s).length*8+34)),height:46})
    rows.forEach((r,i)=>{
      const txt=id==='architecture'?'':String(r.label??'')
      graph.setEdge(r.from,r.to,{width:txt?Math.min(130,txt.length*7+14):0,height:txt?21:0,labelpos:'c',text:txt},String(i))
    })
    layout(graph)
    const {width,height}=graph.graph(),w=Math.max(W,width),h=Math.max(H,height)
    frame(w,h)
    const dx=(w-width)/2,dy=(h-height)/2
    for(const edge of graph.edges()){
      const v=graph.edge(edge)
      arrow(path().x(p=>p.x+dx).y(p=>p.y+dy).curve(curveBasis)(v.points))
    }
    for(const edge of graph.edges()){
      const v=graph.edge(edge)
      if(v.text)word(v.x+dx,v.y+dy+4,v.text,17,{'font-size':12,'paint-order':'stroke',stroke:'white','stroke-width':5,fill:'#566963'})
    }
    for(const s of names){
      const {x,y,width:b}=graph.node(s)
      const n=graph.inEdges(s).length===0?0:graph.outEdges(s).length===0?2:1
      box(x+dx-b/2,y+dy-23,b,46,n,{rx:id==='state-diagram'?23:9,'stroke-width':1.4})
      word(x+dx,y+dy+4,s,Math.floor((b-12)/8),{fill:dark[n]})
    }
  }
}
