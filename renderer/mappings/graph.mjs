import {graphlib,layout} from '@dagrejs/dagre'
import * as d from 'd3'
import {grid,muted,ink,color,tint,green,pretty,unique,poly} from './svg.mjs'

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
// Aligned system boundaries keep multiple components in the same service tier.
// Use the general graph layout when the input has skip links, cycles or missing groups.
function boundaries(g,rows){
  const names=unique(rows.flatMap(r=>r.slice(0,2)))
  const groups=Array.from(d.group(names,n=>g.node(n).group))
  const rank=name=>groups.findIndex(([k])=>k===g.node(name).group)
  if(groups.length<2||groups.some(([key])=>!key)||rows.some(([a,b])=>rank(b)!==rank(a)+1))return false
  const card=157,gap=104,H=88,h=74+Math.max(...groups.map(([,list])=>list.length))*H
  const width=groups.length*(card+gap)-gap+52
  const pos=new Map()
  g.size(h,width)
  groups.forEach(([key,list],i)=>{
    const x=26+i*(card+gap)
    g.rect(x-12,10,card+24,h-20,'#f2f6f5',8,null,'#d8e5df')
    g.text(x,38,String(i+1).padStart(2,'0')+'   '+key.toUpperCase(),'start',13,muted,710,card)
    g.line([[x,51],[x+card,51]],grid)
    list.forEach((n,j)=>pos.set(n,[x,58+(h-68-list.length*H)/2+j*H+H/2]))
  })
  const labels=[]
  for(const [from,to,label] of rows){
    const [x,y]=pos.get(from),[u,v]=pos.get(to)
    const mid=x+card+gap/2
    const a=x+card,b=u
    const t=g.link(from,to,label)
    const start=y+Math.sign(v-y)*12,end=v+Math.sign(y-v)*12
    g.route([[a,start],[a+15,start],[b-15,end],[b,end]],t?.kind)
    if(label)labels.push([mid,(start+end)/2,label])
  }
  for(const [x,y,label] of labels){
    const w=Math.min(87,String(label).length*7+10)
    g.rect(x-w/2,y-12,w,23,'white',4,null,'#d8e5df')
    g.text(x,y+4,label,'middle',12,ink,650,w-6)
  }
  for(const [name,[x,y]] of pos){
    const active=g.options.focus===name
    const c=active?'#a4401d':green
    g.rect(x,y-33,card,66,active?'#fff1e7':'white',6,null,active?c:'#90aba1')
    g.rect(x,y-20,4,40,c,2)
    g.text(x+14,y-3,name,'start',16,ink,710,card-23)
    g.text(x+14,y+17,g.node(name).detail??'','start',13,muted,510,card-23)
  }
  return true
}

export function graph(g,id,k,rows){
  if(id==='architecture'&&g.presentation&&boundaries(g,rows))return

  const {text,rect,line,path,arrow,dot,tag}=g
  const tree=['tree','org-chart','uml-class','db-schema'].includes(id)
  const G=new graphlib.Graph({multigraph:true})
  G.setGraph({rankdir:tree?'TB':'LR',nodesep:31,ranksep:tree?48:46,marginx:10,marginy:12})
  const nodes=new Map(),edges=[]
  const node=(key,lines=[],style='',name=key)=>{
    if(!nodes.has(key))nodes.set(key,{name,lines,style})
    else if(lines.length||style)Object.assign(nodes.get(key),{lines,style,name})
    return key
  }
  const seenEdges=new Set()
  const edge=(a,b,caption='',critical=false)=>{
    if(a==null||b==null)return
    const signature=JSON.stringify([a,b,caption])
    if(seenEdges.has(signature))return
    seenEdges.add(signature)
    node(a);node(b)
    edges.push({a,b,caption,critical})
  }
  let footer=''
  if(id==='schedule-network'){
    const {tasks,duration}=schedule(rows)
    for(const t of tasks.values()){
      node(t.name,[t.days+(t.days===1?' day':' days')+' · start '+t.start,'Float '+t.slack,...(g.presentation?['Finish '+t.end+' · latest '+(t.latest+t.days)]:[])],t.slack===0?'critical':'')
      t.before.forEach(p=>edge(p,t.name,'',t.slack===0&&tasks.get(p).end===t.start))
    }
    footer='Critical path in green · '+duration+' days'
  }else if(id==='db-schema'){
    for(const [name,fields] of d.group(rows,r=>r[0])){
      node(name,fields.map(([,col,ty,key])=>col+' · '+ty+' · '+key),'entity')
      for(const [,col,,key,ref] of fields)if(key==='FK')edge(name,ref.split('.')[0],col+' → '+ref)
    }
  }else if(id==='er'){
    for(const [name,members] of d.group(rows,r=>r[0])){
      node(name,unique(members.map(r=>r[1])),'entity')
      for(const [, ,target,count] of members)edge(name,target,count)
    }
  }else if(id==='uml-class'){
    for(const [name,members] of d.group(rows,r=>r[0])){
      const properties=unique(members.map(r=>r[1])),methods=unique(members.map(r=>r[2]))
      node(name,[...properties,...methods],'entity')
      nodes.get(name).split=properties.length
      for(const [,,,parent] of members)edge(parent,name,'inherits')
    }
  }else if(id==='dp-integration'||id==='sbgn'||id==='requirement-traceability'){
    const seen=new Set()
    for(const [a,b,c] of rows){
      const p=node('a:'+a,[id==='sbgn'?'Compound':pretty(k[0])],'',a)
      const q=node('b:'+b,[pretty(k[1])],id==='sbgn'?'process':'',b)
      const r=node((id==='sbgn'?'a:':'c:')+(c??a),[id==='sbgn'?'Compound':pretty(k[2])],c==null?'gap':'',c??'Missing')
      for(const [u,v] of [[p,q],[q,r]]){
        const key=u+'→'+v
        if(!seen.has(key)){edge(u,v);seen.add(key)}
      }
    }
  }else{
    const conditions=d.group(rows,r=>r[0])
    for(const [u,v,a,b] of rows){
      if(v==null&&id==='platform'){node(u);continue}
      if(id==='flowchart'&&conditions.get(u).length>1)node(u,[],'decision')
      if(id==='dependency')edge(v,u)
      else edge(u,v,[a,b].filter(x=>x!=null).join(' · '))
    }
  }
  nodes.forEach(({name,lines,style},key)=>{
    const meta=g.node(name)
    if((g.presentation||id==='platform')&&!['decision','entity'].includes(style)){
      if(meta.detail)lines.push(meta.detail)
      if(meta.group)lines.push(meta.group)
      if(id==='state'||id==='flowchart'){
        if(!edges.some(e=>e.b===key))lines.push('Start')
        else if(!edges.some(e=>e.a===key))lines.push('End')
      }
    }
    const w=Math.max(105,Math.min(210,Math.max(...[name,...lines].map(t=>String(t).length))*8+32))
    G.setNode(key,{width:style==='decision'?w+44:w,height:style==='decision'?91:48+lines.length*22})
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
    // Dagre terminates edges at rectangular bounds. Intersect the same ray
    // with the decision diamond so that angled branches touch its outline.
    for(const [key,index] of [[a,0],[b,pts.length-1]]){
      if(nodes.get(key).style!=='decision')continue
      const {x,y,width,height}=G.node(key)
      const dx=pts[index][0]-x,dy=pts[index][1]-y
      const ratio=2*(Math.abs(dx)/width+Math.abs(dy)/height)
      if(ratio>0)pts[index]=[x+dx/ratio,y+dy/ratio]
    }
    const info=g.link(nodes.get(a).name,nodes.get(b).name,caption)
    if(info||id==='data-flow'&&g.options.links?.length)g.route(pts,info?.kind)
    else if(tree&&id!=='db-schema'&&id!=='uml-class')line(pts,muted,1.75)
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
    const focus=g.options.focus===name
    if(style==='decision')path(poly([[left,y],[x,top],[left+w,y],[x,top+h]]),focus?'#fff1e7':tint(j),focus?'#ae461c':color(j))
    else if(style==='entity'){
      rect(left,top,w,h,'white',6,null,focus?'#ae461c':color(j));rect(left,top,w,31,focus?'#fff1e7':tint(j),6)
    }else rect(left,top,w,h,focus?'#fff3eb':g.presentation&&id!=='schedule-network'&&style!=='gap'?'#f4f8f7':tint(j),id==='state'||(id==='sbgn'&&style!=='process')?h/2:7,null,focus?'#ad431b':g.presentation&&id!=='schedule-network'&&style!=='gap'?'#73938a':color(j))
    text(x,lines.length?top+21:y+5,name,'middle',15,ink,700,w-13)
    const split=nodes.get(key).split
    if(split)line([[left+2,top+35+split*21],[left+w-2,top+35+split*21]],grid)
    lines.forEach((s,j)=>text(x,top+49+j*21,s,'middle',13,muted,550,w-14))
  })
  g.emit('</g>')
  if(footer)text(width/2,height-12,footer,'middle',14,green,660)
}
export function swim(g,id,k,a){
  const {rect,text,tag}=g
  const rows=a.slice().sort((a,b)=>a[1]-b[1])
  const owners=unique(rows.map(r=>r[2]))
  const show=g.presentation
  const stride=show?165:136, h=id==='swimlane'?86:108
  const width=122+stride*rows.length
  g.size(h*owners.length+68,width)
  owners.forEach((name,i)=>{
    const top=46+i*h
    rect(12,top,width-24,h-4,i%2?'#f1f5f4':'#f7f9f8',5)
    rect(12,top,4,h-4,green,2)
    text(28,top+h/2+4,name,'start',15,ink,670,80)
  })
  let prev
  rows.forEach(([action,order,owner,output,kind],i)=>{
    const x=113+i*stride,y=44+(owners.indexOf(owner)+.5)*h
    const left=x+18,right=x+stride-18
    text(x+stride/2,28,'STEP '+String(order).padStart(2,'0'),'middle',12,muted,680)
    if(prev){
      const [px,py,prior]=prev
      const transfer=g.link(prior,action)
      const pts=py===y?[[px,y],[left,y]]:[[px,py],[x,py],[x,y],[left,y]]
      if(transfer)g.route(pts,transfer.kind)
      else g.arrow(pts,py===y?muted:green,2)
      if(show&&transfer?.label&&py!==y){
        const mid=(y+py)/2
        rect(x-46,mid-11,92,22,'white',4,null,grid)
        text(x,mid+4,transfer.label,'middle',12,ink,640,84)
      }
    }
    const highlighted=g.options.focus===action
    if(id==='procedure-chart'){
      rect(left,y-38,right-left,76,'white',5,null,'#aac3bb')
      text(x+stride/2,y-17,action,'middle',15,ink,700,right-left-8)
      text(x+stride/2,y+3,output,'middle',13,muted,540,right-left-8)
      rect(left+6,y+11,right-left-12,21,tint(0),3)
      text(x+stride/2,y+26,kind,'middle',13,green,650,right-left-16)
    }else tag(left,y-27,right-left,54,action,highlighted?2:0,output)
    prev=[right,y,action]
  })
}
export function messages(g,a){
  const {rect,text,line,tag}=g
  const actors=unique(a.flatMap(([s,t])=>[s,t]))
  const W=Math.max(760,actors.length*184)
  const x=d.scalePoint(actors,[90,W-90])
  const rows=a.slice().sort((r,s)=>r[3]-s[3])
  const H=90+rows.length*60
  g.size(H,W)
  actors.forEach(s=>{
    tag(x(s)-70,12,140,42,s,g.options.focus===s?2:0)
    g.emit('<g stroke-dasharray="5 5">')
    line([[x(s),54],[x(s),H-20]],'#98afa7',1.5)
    g.emit('</g>')
    if(g.presentation){
      const activity=rows.flatMap(([u,v],i)=>u===s||v===s?[i]:[])
      rect(x(s)-5,92+activity[0]*60,10,(activity.at(-1)-activity[0])*60+25,'#daebe6',2,null,'#86aca1')
    }
  })
  rows.forEach(([s,t,msg,order],i)=>{
    const y=105+i*60,sign=x(s)<x(t)?1:-1,offset=g.presentation?5:0
    const kind=g.link(s,t,msg)?.kind??'request'
    const start=x(s)+sign*offset,end=x(t)-sign*offset
    g.route(s===t?[[x(s),y],[x(s)+50,y],[x(s)+50,y+20],[x(s),y+20]]:[[start,y],[end,y]],kind)
    const w=Math.min(s===t?150:Math.abs(start-end)-6,String(msg).length*8+47)
    const mid=(start+end)/2
    rect(mid-w/2,y-25,w,21,'white',4)
    text(mid,y-10,order+' · '+msg,'middle',14,ink,590,w-4)
  })
}
