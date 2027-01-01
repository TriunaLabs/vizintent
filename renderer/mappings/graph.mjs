import {graphlib,layout} from '@dagrejs/dagre'
import * as d from 'd3'
import {muted,ink,color,tint,green,pretty,unique,poly} from './svg.mjs'

// Forward and reverse passes compute earliest times and total float once
// per task, even when several rows declare different predecessors.
export function schedule(rows){
  const tasks=new Map()
  for(const [name,dep,days] of rows){
    if(!tasks.has(name))tasks.set(name,{name,days,before:new Set(),after:new Set()})
    const t=tasks.get(name)
    if(t.days!==days)throw Error('Conflicting task duration for '+name)
    if(dep!=null)t.before.add(dep)
  }
  const pending=new Set(tasks.values()),ordered=[]
  while(pending.size){
    const ready=Array.from(pending).filter(t=>Array.from(t.before).every(p=>tasks.get(p)?.end!=null))
    if(!ready.length)throw Error('Check prerequisites for a cycle or unknown task.')
    for(const t of ready){
      t.start=Math.max(0,...Array.from(t.before,p=>tasks.get(p).end))
      t.end=t.start+t.days
      t.before.forEach(p=>tasks.get(p).after.add(t.name))
      ordered.push(t);pending.delete(t)
    }
  }
  const duration=Math.max(...ordered.map(t=>t.end))
  for(const t of ordered.reverse()){
    t.latest=Math.min(duration,...Array.from(t.after,s=>tasks.get(s).latest))-t.days
    t.slack=t.latest-t.start
  }
  return {tasks,duration}
}
export function graph(g,id,k,rows){
  const {text,rect,line,path,arrow,dot,tag}=g
  const tree=['tree','org-chart','uml-class','db-schema'].includes(id)
  const G=new graphlib.Graph({multigraph:true})
  G.setGraph({rankdir:tree?'TB':'LR',nodesep:31,ranksep:tree?48:46,marginx:10,marginy:12})
  const nodes=new Map(),edges=[]
  const node=(key,lines=[],style='',name=key)=>{
    if(!nodes.has(key))nodes.set(key,{name,lines,style})
    else if(lines.length)nodes.get(key).lines=lines
    return key
  }
  const edge=(a,b,caption='',critical=false)=>{
    if(a==null||b==null)return
    node(a);node(b)
    edges.push({a,b,caption,critical})
  }
  let footer=''
  if(id==='schedule-network'){
    const {tasks,duration}=schedule(rows)
    for(const t of tasks.values()){
      node(t.name,[t.days+(t.days===1?' day':' days')+' · start '+t.start,'Float '+t.slack],t.slack===0?'critical':'')
      t.before.forEach(p=>edge(p,t.name,'',t.slack===0&&tasks.get(p).end===t.start))
    }
    footer='Critical path in green · '+duration+' days'
  }else if(id==='db-schema'){
    for(const [name,fields] of d.group(rows,r=>r[0])){
      node(name,fields.map(([,col,ty,key])=>col+' · '+ty+' · '+key),'entity')
      for(const [,col,,key,ref] of fields)if(key==='FK')edge(name,ref.split('.')[0],col+' → '+ref)
    }
  }else if(id==='er'){
    for(const [name,att,target,count] of rows){node(name,[att],'entity');edge(name,target,count)}
  }else if(id==='uml-class'){
    for(const [name,property,op,parent] of rows){node(name,[property,op],'entity');edge(parent,name,'inherits')}
  }else if(id==='dp-integration'||id==='sbgn'||id==='requirement-traceability'){
    const seen=new Set()
    for(const [a,b,c] of rows){
      const p=node('a:'+a,[pretty(k[0])],'',a)
      const q=node('b:'+b,[pretty(k[1])],id==='sbgn'?'process':'',b)
      const r=node('c:'+(c??a),[pretty(k[2])],c==null?'gap':'',c??'Missing')
      for(const [u,v] of [[p,q],[q,r]]){
        const key=u+'→'+v
        if(!seen.has(key)){edge(u,v);seen.add(key)}
      }
    }
  }else{
    const conditions=d.group(rows,r=>r[0])
    for(const [u,v,a,b] of rows){
      if(id==='flowchart'&&conditions.get(u).length>1)node(u,[],'decision')
      if(id==='dependency')edge(v,u)
      else edge(u,v,[a,b].filter(x=>x!=null).join(' · '))
    }
  }
  nodes.forEach(({name,lines,style},key)=>{
    const w=Math.max(105,Math.min(210,Math.max(...[name,...lines].map(t=>String(t).length))*8+32))
    G.setNode(key,{width:w,height:style==='decision'?85:48+lines.length*22})
  })
  edges.forEach(({a,b,caption},i)=>G.setEdge(a,b,{width:caption?caption.length*7.8+12:0,height:caption?21:0,labelpos:'c'},String(i)))
  layout(G)
  const W=G.graph().width,H=G.graph().height
  const width=Math.max(716,W+24),height=Math.max(247,H+60)
  g.size(height,width)
  g.emit('<g transform="translate('+((width-W)/2)+' '+((height-H)/2-(footer?15:0))+')">')
  edges.forEach(({a,b,caption,critical},i)=>{
    const e=G.edge(a,b,String(i))
    const pts=e.points.map(p=>[p.x,p.y])
    if(tree&&id!=='db-schema')line(pts,muted,1.75)
    else arrow(pts,critical?green:muted,critical?3:1.8)
    if(caption){
      rect(e.x-e.width/2,e.y-12,e.width,24,'white')
      text(e.x,e.y+4,caption,'middle',13,ink,550,e.width-3)
    }
  })
  let i=0
  nodes.forEach(({name,lines,style},key)=>{
    const {x,y,width:w,height:h}=G.node(key),left=x-w/2,top=y-h/2
    const j=style==='gap'?4:id==='schedule-network'?(style==='critical'?0:1):i++%4
    if(style==='decision')path(poly([[left,y],[x,top],[left+w,y],[x,top+h]]),tint(j),color(j))
    else if(style==='entity'){
      rect(left,top,w,h,'white',6,null,color(j));rect(left,top,w,31,tint(j),6)
    }else rect(left,top,w,h,tint(j),id==='state'||(id==='sbgn'&&style!=='process')?h/2:7,null,color(j))
    text(x,lines.length?top+21:y+5,name,'middle',15,ink,700,w-13)
    lines.forEach((s,j)=>text(x,top+49+j*21,s,'middle',13,muted,550,w-14))
  })
  g.emit('</g>')
  if(footer)text(width/2,height-12,footer,'middle',14,green,660)
}
export function swim(g,id,k,a){
  const {rect,text,arrow,tag,dot}=g
  const rows=a.slice().sort((a,b)=>a[1]-b[1])
  const owners=unique(rows.map(r=>r[2])),width=620/rows.length
  const step=id==='swimlane'?78:103
  g.size(step*owners.length+58)
  owners.forEach((name,i)=>{
    rect(12,36+i*step,736,step-5,tint(i),7)
    text(25,36+(i+.5)*step,name,'start',14,ink,660,90)
  })
  let prev
  rows.forEach(([action,order,owner,output,kind],i)=>{
    const x=119+i*width,y=34+(owners.indexOf(owner)+.5)*step
    text(x+width/2,23,'Step '+order,'middle',13,muted)
    if(prev){
      const [px,py]=prev
      arrow([[px,py],[x,py],[x,y],[x+9,y]])
    }
    const sub=[output,kind].filter(Boolean).join(' · ')
    tag(x+9,y-27,width-18,54,action,owners.indexOf(owner),sub)
    prev=[x+width-9,y]
  })
}
export function messages(g,a){
  const {rect,text,arrow,tag,line}=g
  const actors=unique(a.flatMap(([s,t])=>[s,t]))
  const x=d.scalePoint(actors,[98,662])
  g.size(90+a.length*59)
  actors.forEach((s,i)=>{tag(x(s)-66,14,132,38,s,i);line([[x(s),52],[x(s),66+a.length*59]],color(i),1.5)})
  a.slice().sort((a,b)=>a[3]-b[3]).forEach(([s,t,msg,order],i)=>{
    const y=98+i*59
    arrow([[x(s),y],[x(t),y]],color(actors.indexOf(s)),2)
    text((x(s)+x(t))/2,y-9,order+' · '+msg,'middle',14)
  })
}
