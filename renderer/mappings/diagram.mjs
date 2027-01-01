import * as d from 'd3'
import {graph,swim,messages} from './graph.mjs'
import {color,tint,green,ink,grid,muted,unique,poly,pretty,fmt,circular,scale} from './svg.mjs'

function board(g,columns,items,heading=''){
  const {text,rect,tag}=g
  const w=720/columns.length,n=d.max(columns,c=>items.get(c)?.length??0)
  g.size(91+75*n)
  columns.forEach((name,j)=>{
    const x=20+w*j
    rect(x+4,12,w-8,67+75*n,'#f4f8f6',8)
    rect(x+4,12,w-8,6,color(j))
    text(x+w/2,45,name,'middle',16,ink,680,w-20)
    items.get(name)?.forEach(([key,detail,blocked],i)=>{
      tag(x+16,65+i*75,w-32,57,key,blocked?4:j,detail)
    })
  })
}
function stages(g,headings,labels,cells){
  const {text,rect}=g
  const w=598/headings.length
  g.size(86+62*labels.length)
  headings.forEach((key,j)=>text(150+(j+.5)*w,37,key,'middle',15,ink,650,w-10))
  labels.forEach((name,i)=>{
    text(138,93+i*62,name,'end',14,muted,620,120)
    headings.forEach((key,j)=>{
      const value=cells(i,j)
      rect(150+j*w,61+i*62,w-5,54,value==null?'#f2f4f2':tint(i))
      text(150+(j+.5)*w-2,93+i*62,value??'Unknown','middle',14,ink,610,w-10)
    })
  })
}
export function diagram(g,id,k,a){
  const {text,line,arrow,rect,dot,tag,path}=g
  switch(id){
    case 'architecture':case 'flowchart':case 'state':case 'er':case 'tree':case 'org-chart':
    case 'dependency':case 'uml-class':case 'schedule-network':case 'sbgn':case 'data-flow':
    case 'dp-integration':case 'requirement-traceability':case 'db-schema':
      return graph(g,id,k,a)
    case 'process':case 'swimlane':case 'procedure-chart':return swim(g,id,k,a)
    case 'sequence':return messages(g,a)
    case 'architecture-delta':{
      g.size(80+78*a.length)
      for(const [i,title] of ['Before','After'].entries())text(164+400*i,34,title,'middle',15,ink,680)
      a.forEach(([name,before,after],j)=>{
        const y=61+78*j
        for(const [i,target] of [before,after].entries()){
          const x=15+400*i
          tag(x,y,130,46,name,0);arrow([[x+130,y+23],[x+171,y+23]])
          tag(x+171,y,145,46,target,i&&before!==after?2:1)
        }
        text(372,y+5,before===after?'Same':'Changed','middle',12,before===after?muted:color(4),650)
      })
      return
    }
    case 'it-state':case 'high-level':case 'deployment':case 'nested':case 'kanban':{
      const groups=d.group(a,r=>r[id==='kanban'?1:0])
      const items=new Map()
      groups.forEach((rows,name)=>{
        const cards=rows.map(r=>{
          if(id==='kanban')return [r[0],r[3]?'Blocked':'In queue',r[3]]
          if(id==='deployment')return [r[1]+' · '+r[2],r[3]+' replicas · port '+r[4]]
          return [r[1],r[2]==null?'':pretty(k[2])+' · '+r[2]]
        })
        items.set(id==='kanban'?name+' · '+rows.length+'/'+rows[0][2]:name,cards)
      })
      board(g,Array.from(items.keys()),items)
      return
    }
    case 'timeline':case 'gantt':{
      const tasks=id==='gantt'
      const dates=a.flatMap(r=>r.slice(1).map(v=>new Date(v)))
      const x=d.scaleUtc(d.extent(dates),[166,697])
      const format=d.utcFormat('%b %d')
      g.size(100+a.length*53)
      a.slice().sort((r,s)=>d.ascending(r[1],s[1])).forEach(([name,from,to],i)=>{
        const y=68+i*53
        text(139,y+4,name,'end',14,ink,660)
        line([[166,y],[697,y]])
        if(tasks){
          const w=x(new Date(to))-x(new Date(from))
          rect(x(new Date(from)),y-13,w,26,color(i),5,from+' → '+to)
          text(x(new Date(from))+w/2,y+4,Math.round((Date.parse(to)-Date.parse(from))/86400000)+'d','middle',12,'white')
        }else{
          dot(x(new Date(from)),y,7,color(i))
          text(x(new Date(from)),y-13,format(new Date(from)))
        }
      })
      const base=72+a.length*53
      x.ticks(6).forEach(v=>text(x(v),base,format(v),'middle',12,muted))
      text(165,23,d.utcFormat('%Y')(dates[0]),'start',14,ink,660)
      return
    }
    case 'git-graph':{
      const commits=unique(a.map(r=>r[1]).concat(a.map(r=>r[0])))
      const branches=unique(a.map(r=>r[2]))
      const x=d.scalePoint(commits,[139,698]),y=d.scalePoint(branches,[89,246])
      const branch=n=>a.find(r=>r[0]===n)?.[2]??branches[0]
      branches.forEach(b=>text(89,y(b)+4,b,'end'))
      a.forEach(([n,p,b])=>arrow([[x(p),y(branch(p))],[x(n)-16,y(b)]],color(branches.indexOf(b)),2.6))
      commits.forEach(c=>{dot(x(c),y(branch(c)),12,color(branches.indexOf(branch(c))));text(x(c),y(branch(c))-22,c)})
      return
    }
    case 'quadrant':case 'wardley':{
      const w=id==='wardley'
      const entries=w?a.map(([,name,vis,mat,dep])=>[name,mat,vis,dep]):a
      const high=w?4:10,low=w?1:0
      const x=d.scaleLinear([low,high],[108,667]),y=d.scaleLinear([low,high],[268,67])
      if(!w)for(let i=0;i<4;i++)rect(108+i%2*280,67+Math.floor(i/2)*101,278,99,tint(i))
      g.axes(x,y,w?'Maturity':'Effort',w?'Visibility · '+a[0][0]:'Impact')
      if(w)for(const [,u,v,dep] of entries){
        const target=entries.find(r=>r[0]===dep)
        if(target)arrow([[x(u),y(v)],[x(target[1])-8,y(target[2])-8]])
      }
      entries.forEach(([name,u,v,dep],i)=>{
        dot(x(u),y(v),7,color(i))
        const loose=dep&&!entries.some(r=>r[0]===dep)
        text(x(u)+(u===high?-12:12),y(v)-8,name+(loose?' → '+dep:''),u===high?'end':'start',14,ink,620)
      })
      return
    }
    case 'steps':case 'loop':{
      const rows=a.slice().sort((r,s)=>r[1]-s[1])
      const w=714/rows.length
      if(id==='steps')g.size(182)
      const loop=id==='loop'
      const points=rows.map((_,i)=>loop?[380+221*Math.sin(2*Math.PI*i/rows.length),170-122*Math.cos(2*Math.PI*i/rows.length)]:[23+w*(i+.5),90])
      const half=loop?68:w/2-20
      points.forEach(([x,y],i)=>{
        if(!loop&&i===points.length-1)return
        const [u,v]=points[(i+1)%points.length],dx=u-x,dy=v-y
        const t=1/Math.max(Math.abs(dx)/half,Math.abs(dy)/30)
        arrow([[x,y],[u-dx*t,v-dy*t]])
      })
      points.forEach(([x,y],i)=>tag(x-half,y-30,half*2,60,rows[i][0],i,'Step '+rows[i][1]))
      return
    }
    case 'layers':case 'medallion':{
      const rows=a.map(r=>typeof r[0]==='number'?r:[r[1],r[0],...r.slice(2)]).sort((r,s)=>r[0]-s[0])
      g.size(36+rows.length*82)
      rows.forEach(([level,name,check,audience],i)=>{
        const y=22+i*82
        rect(100,y,560,70,tint(i),6)
        dot(140,y+35,18,color(i));text(140,y+40,level,'middle',15,'white',680)
        text(183,y+41,name,'start',17,ink,700)
        if(check)text(635,y+41,check+' · '+audience,'end',14,muted)
      })
      return
    }
    case 'exploded':{
      let y=42
      const rows=a.slice().sort((r,s)=>r[1]-s[1])
      for(const [part,level,depth] of rows){
        const h=depth*3
        path(poly([[150,y],[330,y+30],[455,y],[455,y+h],[330,y+30+h],[150,y+h]]),color(level))
        path(poly([[150,y],[285,y-28],[455,y],[330,y+30]]),tint(level),color(level))
        line([[462,y],[512,y]],muted)
        text(527,y+4,level+'. '+part+' · '+depth,'start',15)
        y+=65+h
      }
      g.size(y-9)
      return
    }
    case 'axonometric-plan':{
      const pt=(x,y)=>[398+36*(x-y),16+17*(x+y)]
      a.forEach(([name,x,y,w,h],i)=>{
        const p=[pt(x,y),pt(x+w,y),pt(x+w,y+h),pt(x,y+h)]
        const lower=([u,v])=>[u,v+14]
        for(const j of [1,2])path(poly([p[j],p[j+1],lower(p[j+1]),lower(p[j])]),color(i))
        path(poly(p),tint(i),color(i))
        const [cx,cy]=pt(x+w/2,y+h/2)
        text(cx,cy,name,'middle',15,ink,670);text(cx,cy+17,w+' × '+h)
      })
      return
    }
    case 'venn':{
      const [left,right]=unique(a.map(r=>r[1]))
      const values=name=>new Set(a.filter(r=>r[1]===name).map(r=>r[0]))
      const l=values(left),r=values(right)
      dot(302,185,136,color(0),left,.21);dot(458,185,136,color(1),right,.21)
      text(264,34,left+' · '+l.size);text(496,34,right+' · '+r.size)
      const buckets=[[...l].filter(v=>!r.has(v)),[...l].filter(v=>r.has(v)),[...r].filter(v=>!l.has(v))]
      buckets.forEach((v,i)=>{
        text(235+145*i,151,v.length,'middle',24,ink,720)
        v.forEach((s,j)=>text(235+145*i,183+21*j,s))
      })
      return
    }
    case 'pyramid':{
      const max=d.max(a,r=>r[2])
      a.slice().sort((r,s)=>r[1]-s[1]).forEach(([name,order,count],i)=>{
        const w=count/max*470,y=34+i*96
        rect(393-w/2,y,w,78,color(i))
        text(133,y+43,order+' · '+name,'end',15);text(393,y+44,count,'middle',18,'white',670)
        text(653,y+44,d.format('.0%')(count/max),'start')
      })
      return
    }
    case 'waterfall':{
      const rows=a.slice().sort((r,s)=>r[1]-s[1])
      rows.push(['Total',0,d.sum(rows,r=>r[2])])
      const ends=Array.from(d.cumsum(rows.slice(0,-1),r=>r[2]))
      const y=scale(ends,[286,36],true),w=680/rows.length
      line([[40,y(0)],[720,y(0)]],muted)
      rows.forEach(([name,,delta],i)=>{
        const total=i===rows.length-1,start=total?0:ends[i-1]??0,end=start+delta
        const top=y(Math.max(start,end)),x=40+i*w
        rect(x+10,top,w-20,Math.abs(y(start)-y(end)),total?color(1):delta<0?color(4):green)
        if(!total)line([[x+w-10,y(end)],[x+w+10,y(end)]],muted)
        text(x+w/2,top-8,(i&&!total&&delta>0?'+':'')+delta)
        text(x+w/2,311,name)
      })
      return
    }
    case 'dp-security-matrix':{
      const cols=unique(a.map(r=>r[1])),roles=unique(a.map(r=>r[0]))
      stages(g,cols,roles,(i,j)=>a.find(([r,c])=>r===roles[i]&&c===cols[j])?.[2])
      return
    }
    case 'fishbone':{
      const groups=Array.from(d.group(a,r=>r[1]))
      arrow([[36,166],[577,166]],ink,3)
      tag(577,138,156,56,a[0][0],4)
      groups.forEach(([name,rs],i)=>{
        const sign=i%2?-1:1,x=140+i*172,y=166-sign*125
        line([[x,166],[x-64,y]],color(i),2)
        text(x-64,y-sign*11,name,'middle',15,color(i),660)
        rs.forEach(([,,cause],j)=>{
          const val=(j+1)/(rs.length+1)
          line([[x-64*val,166-sign*125*val],[x-64*val-58,166-sign*125*val]],color(i))
          text(x-64*val-31,161-sign*125*val,cause,'middle',13)
        })
      })
      return
    }
    case 'journey':{
      const entries=a.slice().sort((r,s)=>r[1]-s[1])
      const x=d.scalePoint(entries.map(r=>r[0]),[130,681])
      const y=scale(entries.map(r=>r[3]),[265,119],true)
      entries.forEach(([stage,order,action,score],i)=>{
        tag(x(stage)-70,15,140,59,order+' · '+stage,i,action)
        line([[x(stage),85],[x(stage),275]])
        text(x(stage),y(score)-17,score)
      })
      line(entries.map(([s,,,v])=>[x(s),y(v)]),green,3)
      entries.forEach(([s,,,v],i)=>dot(x(s),y(v),7,color(i)))
      text(395,309,'Sentiment by stage')
      return
    }
    case 'service-blueprint':case 'event-modeling':case 'story-map':{
      if(id==='story-map'){
        const items=a.slice().sort((r,s)=>r[3]-s[3])
        const names=unique(items.map(r=>r[0])),releases=unique(items.map(r=>r[2]))
        stages(g,names,releases,(i,j)=>items.find(r=>r[0]===names[j]&&r[2]===releases[i])?.[1])
      }else{
        const bp=id==='service-blueprint',idx=bp?1:0,first=idx+1
        const rows=a.slice().sort((r,s)=>r[idx]-s[idx])
        stages(g,rows.map(r=>bp?r[0]:'Stage '+r[0]),k.slice(first).map(pretty),(i,j)=>rows[j][first+i])
        if(bp)line([[16,181],[744,181]],green,2)
      }
      return
    }
    case 'unit-grid':{
      const [name,n]=a[0]
      for(let i=0;i<100;i++)rect(103+i%10*30,26+Math.floor(i/10)*30,26,26,i<n?green:grid,4)
      text(551,134,name,'middle',16)
      text(551,201,n+'%','middle',53,ink,700)
      text(551,236,n+' of 100')
      return
    }
    case 'packet-structure':{
      const end=d.max(a,r=>r[1]+r[2])
      const x=d.scaleLinear([0,end],[35,725])
      g.size(225)
      if(!Number.isSafeInteger(end))throw Error('Use integer bit offsets and lengths within the safe integer range.')
      for(let i=0;i<=end;i+=Math.max(1,Math.ceil(end/192)))line([[x(i),60],[x(i),i%4===0?42:51]],muted)
      a.forEach(([field,start,bits],i)=>{
        const w=x(start+bits)-x(start)
        rect(x(start),67,w-2,85,tint(i),4,null,color(i))
        text(x(start),34,start)
        text(x(start)+w/2,103,field,'middle',15,ink,680,w-7)
        text(x(start)+w/2,129,bits+' bits','middle',13,muted)
      })
      text(x(end),34,end)
      text(380,191,'Bit offset · '+end+' bits total')
      return
    }
    case 'slope':case 'bump':{
      const bump=id==='bump'
      const names=unique(a.map(r=>r[0])),ts=bump?unique(a.map(r=>r[1])):['Before','After']
      const x=d.scalePoint(ts,[145,624])
      const y=scale(bump?a.map(r=>r[2]):a.flatMap(r=>r.slice(1)),bump?[70,286]:[286,70])
      ts.forEach(t=>{text(x(t),32,bump?'Week '+t:t);line([[x(t),54],[x(t),301]])})
      names.forEach((n,i)=>{
        const vals=bump?ts.map(t=>a.find(r=>r[0]===n&&r[1]===t)[2]):a.find(r=>r[0]===n).slice(1)
        const pts=ts.map((t,j)=>[x(t),y(vals[j])])
        line(pts,color(i),3)
        pts.forEach(([u,v],j)=>{
          dot(u,v,7,color(i))
          if(j===0)text(u-15,v+5,n+'  '+vals[j],'end',15)
          else if(j===ts.length-1)text(u+15,v+5,vals[j]+'  '+n,'start',15)
          else text(u,v-13,vals[j])
        })
      })
      return
    }
    default:throw Error('Missing diagram '+id)
  }
}
