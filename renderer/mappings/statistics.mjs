import * as d from 'd3'
import {green,muted,grid,ink,color,fmt,pretty,scale,unique,poly} from './svg.mjs'

function groups(keys,data){
  if(keys.length===1)return [[pretty(keys[0]),data.flat()]]
  if(data[0].every(v=>typeof v==='number')&&keys[0]!=='day')
    return keys.map((k,i)=>[pretty(k),data.map(r=>r[i])])
  return Array.from(d.rollup(data,rs=>rs.map(r=>r.at(-1)),r=>r.slice(0,-1).join(' / ')))
}
// Gaussian kernel with a common bandwidth so groups can be compared.
function density(values,domain,bw){
  return d.range(101).map(i=>{
    const x=domain[0]+(domain[1]-domain[0])*i/100
    return [x,d.mean(values,v=>Math.exp(-.5*((v-x)/bw)**2))/(bw*Math.sqrt(2*Math.PI))]
  })
}
export function distribution(g,id,keys,data){
  const {rect,text,dot,line,path,axes}=g
  const sets=groups(keys,data),all=sets.flatMap(([,v])=>v)
  const title=keys.length>1&&sets[0][0]===pretty(keys[0])?'Measurement':pretty(keys.at(-1))
  const x=scale(all,[98,725])
  if(id==='histogram'||id==='density'){
    const bins=d.bin().domain(x.domain()).thresholds(x.ticks(12).filter(t=>t>x.domain()[0]&&t<x.domain()[1]))(all)
    const smooth=density(all,x.domain(),(d.deviation(all)||1)*1.06*all.length**(-.2))
    const hist=id==='histogram'
    const y=scale([0,hist?d.max(bins,b=>b.length):d.max(smooth,b=>b[1])],[288,44])
    axes(x,y,title,hist?'Count':'Estimated density')
    if(hist)bins.forEach(bin=>{
      rect(x(bin.x0)+1,y(bin.length),Math.max(1,x(bin.x1)-x(bin.x0)-2),288-y(bin.length),green,1,bin.x0+'–'+bin.x1+' · '+bin.length)
      if(bin.length)text((x(bin.x0)+x(bin.x1))/2,y(bin.length)-6,bin.length)
    })
    else path(d.area().x(r=>x(r[0])).y0(288).y1(r=>y(r[1]))(smooth),'#ccece0',green,2)
    return
  }
  if(id==='beeswarm'){
    const placed=[]
    for(const n of all.slice().sort(d.ascending)){
      let y=158
      for(let k=0;placed.some(([a,b])=>Math.hypot(a-x(n),b-y)<20);k++)y=158+(k%2?-1:1)*(1+Math.floor(k/2))*21
      placed.push([x(n),y]);dot(x(n),y,9,green,fmt(n))
    }
    line([[98,246],[725,246]])
    for(const n of x.ticks(10))text(x(n),267,fmt(n))
    text(411,303,title+' · '+all.length+' observations')
    return
  }
  const step=sets.length>6?47:Math.min(116,258/sets.length)
  const top=34,bottom=top+sets.length*step
  g.size(bottom+68)
  x.range([152,727])
  for(const n of x.ticks(8)){
    line([[x(n),top-10],[x(n),bottom]])
    text(x(n),bottom+19,fmt(n),'middle',12,muted)
  }
  text(435,bottom+48,title,'middle',13,ink,650)
  const bw=(d.deviation(all)||1)*.35
  const curves=sets.map(([,v])=>density(v,x.domain(),bw))
  const m=d.max(curves,c=>d.max(c,a=>a[1]))
  sets.forEach(([name,v],i)=>{
    const y=top+(i+.5)*step
    const q=p=>d.quantile(v,p)
    text(137,y+4,name,'end',13,ink,620,124)
    const desc=name+' · n = '+v.length+' · median '+fmt(q(.5))
    if(id==='boxplot'){
      const h=Math.min(35,step*.55)
      line([[x(q(0)),y],[x(q(1)),y]],color(i),2)
      for(const p of [0,1])line([[x(q(p)),y-9],[x(q(p)),y+9]],color(i),2)
      rect(x(q(.25)),y-h/2,Math.max(1,x(q(.75))-x(q(.25))),h,color(i),3,desc)
      line([[x(q(.5)),y-h/2],[x(q(.5)),y+h/2]],'white',3)
      if(step>62)text(x(q(.5)),y-h/2-6,fmt(q(.5)))
    }else{
      const ridge=id==='ridgeline',base=y+(ridge?step*.36:0)
      const height=r=>r[1]/m*step*(ridge?.86:.42)
      const area=d.area().x(r=>x(r[0])).y0(r=>base+(ridge?0:height(r))).y1(r=>base-height(r))
      path(area(curves[i]),color(i),color(i),1.4,desc,.78)
      dot(x(q(.5)),base,4,ink,desc)
    }
  })
}

function standardized(data){
  const mu=d.mean,sd=d.deviation
  const cols=d.transpose(data).map(a=>{
    const mean=mu(a),dev=sd(a)||1
    return a.map(n=>(n-mean)/dev)
  })
  return d.transpose(cols)
}
const product=(a,b)=>d.sum(a,(v,i)=>v*b[i])
export function correlations(data){
  const cols=d.transpose(standardized(data))
  return cols.map(a=>cols.map(b=>product(a,b)/Math.max(1,a.length-1)))
}
// Deterministic power iteration and deflation of the covariance matrix.
export function project(data){
  const z=standardized(data),cov=correlations(data),trace=d.sum(cov,(r,i)=>r[i])
  const components=[0,1].map(axis=>{
    let v=cov.map((_,i)=>Number(i===axis))
    for(let j=0;j<80;j++){
      const next=cov.map(r=>product(v,r)),norm=Math.hypot(...next)||1
      v=next.map(n=>n/norm)
    }
    const lambda=Math.max(0,product(v,cov.map(r=>product(v,r))))
    cov.forEach((r,i)=>r.forEach((n,j)=>r[j]=n-lambda*v[i]*v[j]))
    return {v,share:Math.round(lambda/(trace||1)*100)}
  })
  return {data:z.map(r=>components.map(c=>product(r,c.v))),labels:components.map((c,i)=>'PC '+(i+1)+' · '+c.share+'%')}
}
export function scatter(g,id,keys,data){
  const {text,line,path,dot,axes,rect}=g
  if(id==='pca'){
    const pc=project(data);keys=pc.labels;data=pc.data
  }
  if(id==='scatter3d'||id==='surface'){
    const [u,v,w]=d.transpose(data).map((c,i)=>scale(c,[0,1]))
    const xy=([a,b,c])=>[105+u(a)*366+v(b)*150,236+u(a)*73-v(b)*79-w(c)*141]
    const origin=xy([u.invert(0),v.invert(0),w.invert(0)])
    const ends=[[471,309],[255,157],[105,95]]
    ends.forEach((p,i)=>{
      line([origin,p],muted)
      const s=[u,v,w][i]
      text(p[0],p[1]+(i===0?21:-10),pretty(keys[i])+' · '+s.domain().map(fmt).join('–'))
    })
    if(id==='surface'){
      const xs=unique(data.map(r=>r[0])).sort(d.ascending),ys=unique(data.map(r=>r[1])).sort(d.descending)
      const point=(a,b)=>data.find(r=>r[0]===a&&r[1]===b)
      xs.slice(1).forEach((a,i)=>ys.slice(1).forEach((b,j)=>{
        const face=[point(a,b),point(xs[i],b),point(xs[i],ys[j]),point(a,ys[j])]
        if(face.every(Boolean))path(poly(face.map(xy)),d.interpolateBuGn(.2+.72*w(d.mean(face,r=>r[2]))),'white',1,face.map(r=>r.join(', ')).join(' / '))
      }))
    }else data.forEach(r=>{
      const p=xy(r)
      line([p,xy([r[0],r[1],w.invert(0)])],grid)
      dot(...p,5,green,r.join(' · '),.8)
    })
    return
  }
  const original=data.map(r=>r[0])
  const grouped=id==='groupedscatter',labels=grouped?unique(data.map(r=>r[0])):[]
  if(grouped){
    g.legend(labels)
    data=data.map(r=>r.slice(1));keys=keys.slice(1)
  }
  const joint=id==='joint'
  const x=scale(data.map(r=>r[0]),[joint?128:82,708])
  const y=scale(data.map(r=>r[1]),[288,joint?89:62])
  axes(x,y,pretty(keys[0]),pretty(keys[1]))
  if(id==='density2d'){
    const contours=d.contourDensity().x(r=>x(r[0])).y(r=>y(r[1])).size([752,326]).bandwidth(14).thresholds(12)(data)
    contours.forEach((c,i)=>path(d.geoPath()(c),d.interpolateBuGn((i+1)/contours.length),'white',.65,'Density '+fmt(c.value)))
    return
  }
  if(joint)for(const [i,s] of [x,y].entries()){
    const bins=d.bin().domain(s.domain()).thresholds(s.ticks(24).filter(t=>t>s.domain()[0]&&t<s.domain()[1]))(data.map(r=>r[i]))
    const max=d.max(bins,b=>b.length)
    for(const b of bins){
      const a=s(b.x0),z=s(b.x1),size=42*b.length/max
      if(i===0)rect(a,48-size,Math.max(0,z-a-1),size,color(1),1)
      else rect(47-size,z,size,Math.max(0,a-z-1),color(1),1)
    }
  }
  if(id==='connectedscatter')line(data.map(([a,b])=>[x(a),y(b)]),green,2)
  const radius=d.scaleSqrt([0,d.max(data,r=>r[2])||1],[0,20])
  if(id==='bubble')text(708,28,'Circle area · '+pretty(keys[2]),'end',13,muted)
  data.forEach((r,i)=>{
    const a=x(r[0]),b=y(r[1])
    dot(a,b,id==='bubble'?radius(r[2]):data.length>500?2:5,grouped?color(labels.indexOf(original[i])):green,r.map(fmt).join(' · '),data.length>500?.28:.72)
    if(id==='connectedscatter')text(a,b-11,i+1)
  })
}
