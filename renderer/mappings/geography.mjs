import * as d from 'd3'
import {feature} from 'topojson-client'
import atlas from 'us-atlas/states-10m.json' with {type:'json'}
import {color,fmt,scale,muted,ink,green,poly} from './svg.mjs'
const codes={WA:'53',OR:'41',CA:'06',NV:'32'}
const geometries=atlas.objects.states.geometries.filter(g=>Object.values(codes).includes(g.id))
const states=feature(atlas,{type:'GeometryCollection',geometries}).features

export function geography(g,id,k,a){
  const {dot,text,path,axes,line}=g
  if(['choropleth','cartogram'].includes(id)){
    const project=d.geoMercator().fitExtent([[80,12],[470,320]],{type:'FeatureCollection',features:states})
    const region=d.geoPath(project)
    const [lo,hi]=d.extent(a,r=>r[1])
    const radius=d.scaleSqrt([0,hi],[0,66])
    const fill=d.scaleSequential([lo,hi],t=>d.interpolateBuGn(.24+.68*t))
    const nodes=a.map(([key,n])=>{
      if(!Object.hasOwn(codes,key))throw Error('Supported boundaries are WA, OR, CA and NV.')
      const f=states.find(s=>s.id===codes[key])
      const [x,y]=region.centroid(f)
      return {key,n,x,y,f,r:radius(n)}
    })
    const cart=id==='cartogram'
    if(cart){
      d.forceSimulation(nodes).force('collision',d.forceCollide(n=>n.r+4))
        .force('x',d.forceX(n=>n.x).strength(.35)).force('y',d.forceY(n=>n.y).strength(.35))
        .stop().tick(100)
      const dx=245-d.mean(nodes,n=>n.x),min=d.min(nodes,n=>n.y-n.r),max=d.max(nodes,n=>n.y+n.r)
      nodes.forEach(n=>{n.x+=dx;n.y+=162-(min+max)/2})
    }
    text(464,65,cart?'Circle area · population':'Region fill · rate','start',17,ink,650)
    nodes.forEach(({f,x,y,key,n,r},i)=>{
      const c=cart?color(i):fill(n)
      const desc=f.properties.name+' · '+fmt(n)
      if(cart)dot(x,y,r,c,desc)
      else path(region(f),c,'white',2,desc)
      text(x,y+4,key,'middle',12,d.lab(c).l>62?ink:'white',690)
      dot(470,101+i*43,7,c)
      text(489,106+i*43,f.properties.name,'start',15)
      text(693,106+i*43,fmt(n),'end',15,ink,650)
    })
    text(380,341,'2017 U.S. Census Bureau boundaries via US Atlas','middle',12,muted)
    return
  }
  const routes=id==='connection'
  const points=routes?a.flatMap(r=>[r.slice(0,2),r.slice(2)]):a
  // Local equirectangular projection with longitude corrected at mean latitude.
  const lon=d.mean(points,r=>r[0]),lat=d.mean(points,r=>r[1]),cos=Math.cos(lat*Math.PI/180)
  const radius=Math.max(d.max(points,r=>Math.abs(r[0]-lon)*cos),d.max(points,r=>Math.abs(r[1]-lat))*2.45)*1.2
  const x=d.scaleLinear([lon-radius/cos,lon+radius/cos],[90,710])
  const y=d.scaleLinear([lat-radius/2.45,lat+radius/2.45],[290,37])
  axes(x,y,'Longitude (°)','Latitude (°)')
  x.ticks(7).forEach(t=>line([[x(t),37],[x(t),290]]))
  if(routes){
    a.forEach(([x1,y1,x2,y2],i)=>{
      g.arrow([[x(x1),y(y1)],[x(x2),y(y2)]],color(i),2.5)
      dot(x(x1),y(y1),5,color(i),x1+', '+y1+' → '+x2+', '+y2)
    })
    return
  }
  if(id==='hexbinmap'){
    // Convert to the nearest axial cell on a pointy-top hexagonal grid.
    const r=20,dx=Math.sqrt(3)*r,dy=1.5*r
    const cells=new Map()
    for(const [u,v] of a){
      const px=x(u),py=y(v),j=Math.round(py/dy)
      const centers=[j-1,j,j+1].map(b=>[dx*(Math.round(px/dx-b/2)+b/2),dy*b])
      const pt=d.least(centers,([cx,cy])=>Math.hypot(px-cx,py-cy))
      const key=pt.join('/')
      cells.set(key,{pt,n:(cells.get(key)?.n??0)+1})
    }
    const peak=d.max(cells.values(),c=>c.n)
    for(const {pt:[cx,cy],n} of cells.values()){
      const c=d.interpolateBuGn(.2+.74*n/peak)
      path(poly(d.range(6).map(j=>[cx+r*Math.sin(j*Math.PI/3),cy+r*Math.cos(j*Math.PI/3)])),c,'white')
      text(cx,cy+4,n,'middle',13,d.lab(c).l>58?ink:'white',620)
    }
    text(710,24,'Observations per hexagon','end',13,muted)
  }else{
    const size=d.scaleSqrt([0,d.max(a,r=>r[2])||1],[0,15])
    if(id==='bubblemap')text(710,24,'Circle area · visits','end',13,muted)
    for(const [u,v,n] of a.slice().sort((a,b)=>b[2]-a[2]))dot(x(u),y(v),n==null?5:size(n),green,[u,v,n].filter(t=>t!=null).join(' · '),.63)
  }
}
