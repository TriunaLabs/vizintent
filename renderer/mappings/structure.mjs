import * as d from 'd3'
import {ink,muted,green,grid,unique,tint,color,pretty} from './svg.mjs'
import {graph} from './graph.mjs'

// Use explicit links only. An inventory by itself does not imply traffic.
export function infrastructure(g,id,k,rows){
  const deployment=id==='deployment'
  const names=rows.map(r=>r[deployment?2:1])
  const uniqueNames=new Set(names)
  const links=g.options.links??[]
  if(links.length){
    if(uniqueNames.size!==names.length)throw Error('Use unique service names to attach connections.')
    if(links.some(l=>!uniqueNames.has(l.from)||!uniqueNames.has(l.to)))throw Error('Unknown service in diagram links.')
  }
  if(links.length){
    const meta=new Map(rows.map(([zone,host,service,count,port])=>[
      deployment?service:host,{group:zone,detail:deployment?host+' · '+count+'× · :'+port:'Store · '+service}
    ]))
    const node=name=>({...meta.get(name),...g.node(name)})
    const connected=new Set(links.flatMap(l=>[l.from,l.to]))
    const pairs=links.map(l=>[l.from,l.to,l.label??l.kind])
    for(const name of names)if(!connected.has(name))pairs.push([name,null,''])
    graph({...g,node},'platform',k,pairs)
    return
  }
  const groups=Array.from(d.group(rows,r=>r[0]))
  const step=deployment?105:85
  const H=92+d.max(groups,([,rs])=>rs.length)*step
  const W=Math.max(760,groups.length*192)
  const w=(W-28)/groups.length
  g.size(H,W)
  groups.forEach(([zone,items],j)=>{
    const x=14+j*w
    g.rect(x+4,14,w-8,H-28,'#f3f7f6',7,null,grid)
    g.text(x+20,42,zone,'start',16,ink,700,w-44)
    items.forEach(([,name,detail,n,port],i)=>{
      const y=58+i*step
      g.rect(x+15,y,w-30,step-10,'white',5,null,'#b8ccc5')
      g.text(x+29,y+23,name,'start',13,muted,630,w-54)
      g.text(x+29,y+47,detail,'start',16,ink,650,w-54)
      if(deployment)g.text(x+29,y+72,n+' replicas · port '+port,'start',13,green,610,w-54)
    })
  })
}

export function nested(g,rows){
  const groups=Array.from(d.group(rows,r=>r[0],r=>r[1]))
  const W=Math.max(760,groups.length*240),w=(W-28)/groups.length
  const heights=groups.map(([,rooms])=>67+d.sum([...rooms],([,rs])=>49+rs.length*29))
  const H=Math.max(...heights)+28
  g.size(H,W)
  groups.forEach(([site,rooms],i)=>{
    const x=14+i*w
    g.rect(x+4,14,w-8,heights[i],tint(i),9,null,color(i))
    g.text(x+24,47,site,'start',18,ink,710,w-50)
    let y=63
    for(const [room,items] of rooms){
      g.rect(x+18,y,w-36,40+29*items.length,'white',5,null,grid)
      g.text(x+32,y+25,room,'start',15,ink,680,w-72)
      items.forEach((r,j)=>{
        if(r[2]===undefined)return
        g.rect(x+32,y+34+j*29,w-64,24,tint(i),3)
        g.text(x+43,y+51+j*29,r[2],'start',14,ink,550,w-86)
      })
      y+=49+items.length*29
    }
  })
}

export function gridView(g,id,k,a){
  const bp=id==='service-blueprint',story=id==='story-map',access=id==='dp-security-matrix'
  const rows=a.slice().sort((r,s)=>access?0:r[story?3:bp?1:0]-s[story?3:bp?1:0])
  const names=access?unique(rows.map(r=>r[1])):story?unique(rows.map(r=>r[0])):rows.map(r=>bp?r[0]:'Stage '+r[0])
  const roles=access?unique(rows.map(r=>r[0])):story?unique(rows.map(r=>r[2])):k.slice(bp?2:1).map(pretty)
  const W=Math.max(760,names.length*(g.presentation?155:125)+160),w=(W-157)/names.length
  const values=(i,j)=>access?rows.filter(r=>r[0]===roles[i]&&r[1]===names[j]).map(r=>r[2]):
    story?rows.filter(r=>r[0]===names[j]&&r[2]===roles[i]).map(r=>r[1]):[rows[j][i+(bp?2:1)]]
  const ranks=unique(rows.map(r=>r[2]))
  names.forEach((name,j)=>g.text(142+(j+.5)*w,35,name,'middle',16,ink,670,w-10))
  let y=54
  roles.forEach((role,i)=>{
    if(bp&&i===2){
      g.text(18,y+18,'Line of visibility','start',13,green,640)
      g.line([[143,y+13],[W-20,y+13]],green,2)
      y+=32
    }
    const cells=names.map((_,j)=>values(i,j))
    const h=Math.max(1,...cells.map(c=>c.length))*49+12
    g.text(126,y+h/2+4,role,'end',14,ink,650,111)
    cells.forEach((values,j)=>{
      const x=142+j*w
      if(!values.length)g.rect(x,y,w-6,h-4,'#f1f4f3',5)
      const items=values.length?values:[access?'Unknown':'—']
      items.forEach((v,n)=>{
        const top=y+n*49
        const shade=access?ranks.indexOf(v):i
        const warn=access&&/^(deny|admin)$/i.test(v)
        if(values.length)g.rect(x,top,w-6,46,access&&/^deny$/i.test(v)?'#f6e5da':tint(shade),4,null,warn?'#92502c':'none')
        g.text(x+(w-6)/2,top+28,v,'middle',14,ink,620,w-17)
      })
      if(id==='event-modeling'&&i<roles.length-1)g.arrow([[x+w/2,y+47],[x+w/2,y+h+10]],muted)
    })
    y+=h+(id==='event-modeling'?12:0)
  })
  g.size(y+12,W)
}

export function packet(g,a){
  const end=d.max(a,r=>r[1]+r[2])
  if(!Number.isSafeInteger(end)||a.some(([,s,n])=>!Number.isSafeInteger(s)||!Number.isSafeInteger(n)))throw Error('Use integer bit offsets and lengths within the safe integer range.')
  // Keep large user offsets bounded. Split fields that cross a word boundary.
  const span=end>512?Math.ceil(end/16):32
  const words=Math.ceil(end/span)
  g.size(134*words+55)
  for(let i=0;i<words;i++){
    const y=36+134*i,lo=i*span,hi=lo+span
    const x=d.scaleLinear([lo,hi],[40,720])
    for(let t=0;t<=32;t++){
      const px=x(lo+t*span/32)
      g.line([[px,y+5],[px,y+(t%8===0?-7:0)]],muted)
      if(t%8===0)g.text(px,y-13,Math.round(lo+t*span/32))
    }
    a.forEach(([field,start,bits],j)=>{
      const from=Math.max(start,lo),to=Math.min(start+bits,hi)
      if(to<=from)return
      const w=x(to)-x(from)
      g.rect(x(from),y+12,Math.max(.1,w-2),82,tint(j),3,null,color(j))
      g.text(x(from)+w/2,y+46,field,'middle',14,ink,680,Math.max(1,w-6))
      g.text(x(from)+w/2,y+69,(to-from)+' bits','middle',13,muted,540,Math.max(1,w-6))
    })
  }
  g.text(380,134*words+26,'Bit offset · '+end+' bits total')
}
