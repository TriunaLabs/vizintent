import * as d from 'd3'
import {color,ink,muted,fmt,scale,pretty,unique,green,grid,circular,poly} from './svg.mjs'
import {correlations} from './statistics.mjs'

const sum=(rs,i)=>i===undefined?rs.length:d.sum(rs,r=>r[i])
export function bars(g,id,k,a){
  const {rect,text,line,dot}=g
  const data=Array.from(d.group(a,r=>r[0]),([key,rs])=>[key,sum(rs,k.length===1?undefined:1)])
  if(id==='wordcloud'){
    const s=scale(data.map(r=>r[1]),[18,49],true)
    const sorted=data.toSorted((u,v)=>v[1]-u[1])
    g.size(114*Math.ceil(data.length/2)+60)
    sorted.forEach(([key,n],i)=>{
      const x=200+(i%2)*360,y=81+Math.floor(i/2)*114
      text(x,y,key,'middle',s(n),color(i),750,310)
      text(x,y+34,fmt(n),'middle',13,muted)
    })
    text(380,22,'Type size · '+(k.length===1?'frequency':pretty(k[1])))
    return
  }
  if(['pie','donut','circularbarplot','polar'].includes(id)){
    const total=d.sum(data,r=>r[1])
    const pie=['pie','donut'].includes(id)
    const max=d.max(data,r=>r[1])
    const arcs=d.pie().value(r=>pie?r[1]:1).sort(null)(data)
    const cx=pie?250:380,cy=170
    g.emit('<g transform="translate('+cx+' '+cy+')">')
    arcs.forEach((arc,i)=>{
      const [key,n]=arc.data
      const radius=pie?144:118*n/max
      pathArc(arc,i,key,n,radius)
      if(!pie){
        const [x,y]=circular(0,0,142,(arc.startAngle+arc.endAngle)/2)
        text(x,y+5,key+' · '+n,'middle',12,ink,600)
      }
    })
    function pathArc(arc,i,key,n,radius){
      g.path(d.arc().outerRadius(radius).innerRadius(id==='donut'?80:0)(arc),color(i),'white',2,key+' · '+n)
    }
    if(id==='donut'){text(0,-3,fmt(total),'middle',31,ink,700);text(0,22,'total')}
    g.emit('</g>')
    if(pie)data.forEach(([key,n],i)=>{
      const y=172+(i-(data.length-1)/2)*42
      dot(468,y-4,6,color(i));text(486,y,key,'start',15);text(705,y,fmt(n)+' · '+d.format('.1%')(n/total),'end',14,ink,620)
    })
    else text(380,344,pretty(k[0])+' · '+pretty(k[1]))
    return
  }
  const step=Math.min(64,Math.max(32,225/data.length)),bottom=43+step*data.length
  g.size(bottom+48)
  const x=scale(data.map(r=>r[1]),[142,690],true)
  for(const n of x.ticks(7)){
    line([[x(n),38],[x(n),bottom]],n===0?muted:grid)
    text(x(n),bottom+21,fmt(n),'middle',12,muted)
  }
  text(142,22,pretty(k[1]??'count'),'start',14,ink,650)
  data.forEach(([key,n],i)=>{
    const y=43+step*(i+.5)
    text(129,y+5,key,'end',14,ink,550,116)
    if(id==='lollipop'){line([[x(0),y],[x(n),y]],green,3);dot(x(n),y,7)}
    else rect(Math.min(x(0),x(n)),y-step*.29,Math.abs(x(n)-x(0)),step*.58,n<0?color(2):green)
    text(x(n)+(n<0?-12:12),y+4,fmt(n),n<0?'end':'start',13,ink,660)
  })
}

// Normalize category pairs, wide numeric records and adjacency matrices
// to a rectangular panel. A missing combination stays empty.
export function pivot(shape,k,a,id){
  const wide=['multi','profiles','matrix'].includes(shape)&&k.length>=3
  if(id==='correlogram')return {names:k,series:k,values:correlations(a)}
  if(wide){
    const start=shape==='multi'?0:1
    return {names:a.map((r,i)=>start?r[0]:'Row '+(i+1)),series:k.slice(start).map(pretty),values:a.map(r=>r.slice(start))}
  }
  if(k.length===1||k.length===2&&typeof a[0][1]==='number'&&shape!=='cross-counts'){
    const groups=d.group(a,r=>r[0])
    return {names:Array.from(groups.keys()),series:[pretty(k[1]??'count')],values:Array.from(groups.values(),rs=>[sum(rs,k.length===1?undefined:1)])}
  }
  const names=unique(a.map(r=>r[0])),series=unique(a.map(r=>r[1]))
  const roll=d.rollup(a,rs=>sum(rs,k.length===2?undefined:2),r=>r[0],r=>r[1])
  return {names,series,values:names.map(n=>series.map(s=>roll.get(n)?.get(s)))}
}
export function matrix(g,id,shape,k,a){
  const {names,series,values}=pivot(shape,k,a,id)
  const {text,line,rect,dot}=g
  const cell=Math.min(62,480/series.length,Math.max(19,295/names.length))
  const w=Math.min(148,550/series.length),left=(760-w*series.length)/2+40
  const end=48+cell*names.length
  g.size(end+55)
  const flat=values.flat().filter(Number.isFinite)
  const correlation=id==='correlogram',circles=['punch','groupedscatter'].includes(id)
  const [min,max]=correlation?[-1,1]:d.extent(flat)
  const ramp=correlation?t=>d.interpolateBrBG(t):t=>d.interpolateBuGn(.06+.88*t)
  const size=d.scaleSqrt([0,max],[0,Math.min(cell,w)*.42])
  series.forEach((s,j)=>text(left+w*(j+.5),32,s,'middle',14,ink,650,w-6))
  values.forEach((row,i)=>{
    const y=48+cell*(i+.5)
    text(left-10,y+4,names[i],'end',13,ink,550,left-18)
    row.forEach((v,j)=>{
      const x=left+w*(j+.5),norm=max===min?.5:(v-min)/(max-min)
      const desc=names[i]+' / '+series[j]+' · '+fmt(v)
      if(circles){
        line([[x-w/2,y],[x+w/2,y]])
        if(v!=null){dot(x,y,size(v),color(j),desc,.85);text(x+size(v)+5,y+4,fmt(v),'start',12)}
      }else{
        const c=v==null?'#f4f5f3':ramp(norm)
        rect(x-w/2+1,y-cell/2+1,w-2,cell-2,c,3,desc)
        text(x,y+4,v==null?'—':correlation?v.toFixed(2):fmt(v),'middle',13,d.lab(c).l<55?'white':ink,590,w-7)
      }
    })
  })
  text(380,end+29,(circles?'Circle area':'Cell color')+' · '+(correlation?'correlation':pretty(k.length>2&&!['profiles','multi','matrix'].includes(shape)?k.at(-1):k.length===2?'count':'value'))+' · '+fmt(min)+' to '+fmt(max),'middle',13,muted)
}
export function multi(g,id,shape,k,a){
  const {names,series,values}=pivot(shape,k,a,id)
  const {text,rect,line,dot,path}=g
  if(id==='grouped'||id==='stacked'){
    const band=650/names.length
    const peak=id==='stacked'?d.max(values,r=>d.sum(r)):d.max(values.flat())
    const y=scale([0,peak],[288,55])
    g.legend(series)
    for(const t of y.ticks(5)){line([[65,y(t)],[715,y(t)]]);text(54,y(t)+5,fmt(t),'end')}
    values.forEach((row,i)=>{
      let base=0
      text(65+band*(i+.5),315,names[i])
      row.forEach((v,j)=>{
        const w=band*.77/(id==='stacked'?1:row.length)
        const x=65+band*(i+.115)+(id==='stacked'?0:w*j)
        rect(x,y(base+v),w-2,y(base)-y(base+v),color(j),2,names[i]+' / '+series[j]+' · '+fmt(v))
        if(id==='stacked')base+=v
      })
    })
    return
  }
  const max=d.max(values.flat())
  if(id==='parallel'){
    const x=i=>85+i*590/(series.length-1)
    const scales=series.map((_,j)=>scale(values.map(r=>r[j]),[282,53]))
    scales.forEach((s,i)=>{
      line([[x(i),53],[x(i),282]],muted)
      text(x(i),311,series[i])
      for(const n of s.ticks(4))text(x(i)-8,s(n)+4,fmt(n),'end',12)
    })
    if(names.length<=6)g.legend(names)
    values.forEach((row,i)=>path(d.line()(row.map((n,j)=>[x(j),scales[j](n)])),'none',names.length>6?green:color(i),2,names[i]+' · '+row.join(', '),names.length>6?.34:.94))
    return
  }
  const points=(j,r)=>circular(305,174,r,j*2*Math.PI/series.length)
  for(const r of [30,60,90,120])path(poly(series.map((_,j)=>points(j,r))),'none',grid)
  series.forEach((s,j)=>{
    line([[305,174],points(j,120)])
    const [x,y]=points(j,145)
    text(x,y+5,s)
  })
  values.forEach((row,i)=>{
    const pts=row.map((v,j)=>points(j,120*v/max))
    path(poly(pts),color(i),'none',1,null,.08);path(poly(pts),'none',color(i),2.6)
    pts.forEach((p,j)=>dot(...p,4,color(i),names[i]+' · '+series[j]+' '+row[j]))
    dot(545,99+i*32,6,color(i));text(561,104+i*32,names[i],'start',15)
  })
  text(545,86+names.length*32+28,'Scale · 0–'+max,'start',13,muted)
}
export function timeline(g,id,k,a){
  const {text,path,line,dot}=g
  const long=k[1]==='series',times=unique(a.map(r=>r[0]))
  const series=long?unique(a.map(r=>r[1])):k.slice(1).map(pretty)
  const groups=d.group(a,r=>r[0])
  const rows=times.map(t=>{
    const group=groups.get(t)
    return long?series.map(s=>group.find(r=>r[1]===s)?.[2]):k.slice(1).map((_,i)=>d.sum(group,r=>r[i+1]))
  })
  const x=d.scalePoint(times,[74,712])
  const stack=['stackedarea','streamgraph'].includes(id)
  const layers=stack?d.stack().keys(d.range(series.length)).offset(id==='streamgraph'?d.stackOffsetSilhouette:d.stackOffsetNone)(rows):[]
  const small=id==='smallareas'
  const y=scale(stack?layers.flat(2):rows.flat(),[small?105:285,small?20:55],stack||id==='area'||small)
  if(!small)g.legend(series)
  else g.size(series.length*120+40)
  const base=small?120*series.length:285
  times.forEach(t=>text(x(t),base+24,t))
  for(const n of y.ticks(small?3:5)){
    if(id==='streamgraph')break
    line([[74,y(n)],[712,y(n)]])
    text(59,y(n)+5,fmt(n),'end')
  }
  series.forEach((s,j)=>{
    const shift=small?120*j:0
    if(small)text(73,shift+16,s,'start',13,color(j),650)
    const pts=times.map((t,i)=>[x(t),y(rows[i][j])+shift])
    if(stack){
      path(d.area().x((_,i)=>x(times[i])).y0(p=>y(p[0])).y1(p=>y(p[1]))(layers[j]),color(j),'white',1,s+' · '+rows.map(r=>r[j]).join(', '))
    }else{
      if(id==='area'||small)path(d.area().y0(y(0)+shift).y1(p=>p[1])(pts),color(j),'none',1,s,.18)
      line(pts,color(j),3)
      pts.forEach((p,i)=>dot(...p,4,color(j),s+' / '+times[i]+' · '+rows[i][j]))
    }
  })
  if(!small)text(392,334,pretty(k[0])+(id==='streamgraph'?' · thickness shows contribution':''),'middle',13,muted)
}
