import * as d from 'd3'
import { sankey, sankeyLinkHorizontal } from 'd3-sankey'
import { drawMonitor } from './references.mjs'
import { drawSparklines } from './sparklines.mjs'
import { drawDiagram } from './diagrams.mjs'

export const palette = ['#207964','#8f87dd','#f6a15e','#447cb8','#c75464','#84b2aa','#b57d38','#6c6989']
export const date = v => typeof v==='string' && /^\d{4}-\d\d-\d\d/.test(v)
  ? new Date(v).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}) : String(v)
export const trim = (v,n=23) => String(v).length > n ? String(v).slice(0,n-1)+'…' : String(v)
const unique = values => Array.from(new Set(values))
const nf = new Intl.NumberFormat('en-US',{maximumFractionDigits:2})
const axis = '#52635f'
const present = v => v!=null && String(v).trim()!==''

export function draw(candidate, req, width, unit='', perRow=false, root) {
  const id = candidate.id
  const orig = req.rows
  const rows = orig.map(row=>Object.fromEntries(Object.entries(req.fields).map(([role,field])=>[role,row[field]])))
  if (!rows.length) throw Error('Add data to see a preview.')
  const W=Math.max(300,Math.round(width)), H=W<540?270:300
  const svg=(root??d.create('svg')).attr('xmlns','http://www.w3.org/2000/svg').attr('role','img')
    .attr('aria-label',candidate.title+' · '+candidate.reasons[0].reason).attr('fill','#20332e')
    .attr('font-family','"DM Sans Variable", Arial, sans-serif').attr('font-size',13)
  function frame(w,h) {
    svg.attr('viewBox',[0,0,w,h].join(' ')).attr('width',w).attr('height',h)
    svg.style('min-width',w>W?w+'px':null)
  }
  frame(W,H)
  const el=(kind,attrs={},g=svg)=>{
    const item=g.append(kind)
    for(const [key,val] of Object.entries(attrs)) item.attr(key,val)
    return item
  }
  const label=(x,y,text,attrs={},g)=>el('text',{x,y,...attrs},g).text(text)
  const line=(x1,y1,x2,y2,attrs={})=>el('line',{x1,y1,x2,y2,stroke:'#dce3df',...attrs})
  function tip(item,text) {
    item.attr('data-tip',text)
    item.append('title').text(text)
    return item
  }
  const color=i=>palette[i%palette.length]
  const currency=unit==='USD'?'$':''
  const fmt=n=>present(n)?currency+nf.format(n)+(unit && !currency?' '+unit:''):'Missing'
  const short=n=>currency+(Math.abs(n)>=1000?d.format('~s')(n):nf.format(n))
  const groups=unique(rows.map(r=>r.series)).filter(present)
  const cats=unique(rows.map(r=>r.category)).filter(present)
  function legend(arr,x=0){
    let y=13
    for (const [i,s] of arr.entries()) {
      const name=trim(s,25)
      const w=35+name.length*7.5
      if (x+w>W && x) {x=0; y+=22}
      el('rect',{x,y:y-10,width:11,height:11,rx:3,fill:color(i)})
      tip(label(x+17,y,name,{fill:axis,'font-weight':550}),s)
      x+=w
    }
    return y+20
  }
  const left=54,right=W-15,bottom=H-30
  function scale(values,top=22,percent=false,end=bottom) {
    const y=d.scaleLinear().domain([Math.min(0,d.min(values)??0),Math.max(0,d.max(values)??0)||1]).nice(5).range([end,top])
    for(const t of y.ticks(5)){
      line(left,y(t),right,y(t),t===0?{stroke:'#9cb0ab'}:{'stroke-dasharray':'3 4'})
      label(left-10,y(t)+4,percent?Math.round(t*100)+'%':short(t),{'text-anchor':'end',fill:axis,'font-size':12})
    }
    return y
  }
  function xLabels(values,pos,format=String,space=56){
    const count=Math.max(1,Math.floor((right-left)/space)),step=Math.ceil(values.length/count)
    values.forEach((v,i)=>{if(i%step===0)tip(label(pos(v),H-7,trim(format(v),Math.floor(space/7)),{'text-anchor':'middle',fill:axis,'font-size':12}),format(v))})
  }
  function timeChart(){
    const times = unique(rows.map(r=>r.time).filter(present)).sort((a,b)=>typeof a==='number'?a-b:Date.parse(a)-Date.parse(b))
    const series=groups.length?groups:[undefined]
    const lookup = d.index(rows,r=>r.time,r=>r.series)
    const val=(t,g)=>lookup.get(t)?.get(g)?.value
    const nums=rows.map(r=>r.value).filter(present)
    const stamp=t=>typeof t==='number'?t:Date.parse(t)
    const fmtTime=t=>typeof t==='number'?String(t):new Date(t).toLocaleDateString('en-US',{
      month:'short',timeZone:'UTC',...(times.every(t=>t.endsWith('-01')) ? (times[0].slice(0,4)!==times.at(-1).slice(0,4)?{year:'2-digit'}:{}) : {day:'numeric'})})
    if(id==='small-multiples'){
      const cols=Math.min(series.length,W<520?1:series.length===4?2:3), cw=W/cols, ch=cols===1?150:220
      frame(W,ch*Math.ceil(series.length/cols))
      const y=d.scaleLinear([Math.min(0,d.min(nums)),Math.max(1,d.max(nums))],[ch-32,39])
      const x=d.scaleLinear(d.extent(times,stamp),[6,cw-19])
      series.forEach((s,i)=>{
        const group=el('g',{transform:'translate('+i%cols*cw+','+Math.floor(i/cols)*ch+')'})
        label(6,18,trim(s,18),{'font-weight':650},group)
        label(cw-20,18,short(val(times.at(-1),s)??0),{'text-anchor':'end'},group)
        label(6,ch-10,fmtTime(times[0]),{},group)
        label(cw-20,ch-10,fmtTime(times.at(-1)),{'text-anchor':'end'},group)
        const path=d.line().defined(t=>present(val(t,s))).x(t=>x(stamp(t))).y(t=>y(val(t,s)))
        el('line',{x1:6,x2:cw-19,y1:y(0),y2:y(0),stroke:'#bacac6'},group)
        el('path',{d:path(times),stroke:color(i),fill:'none','stroke-width':3},group)
        times.filter(t=>present(val(t,s))).forEach(t=>tip(el('circle',{cx:x(stamp(t)),cy:y(val(t,s)),r:4,fill:color(i)},group),s+' · '+date(t)+' · '+fmt(val(t,s))))
      })
      return
    }
    const stacked=id==='stacked-area'
    if(stacked && times.some(t=>series.some(s=>!present(val(t,s))))) throw Error('Stacking needs a value for each period and series. Fill the gaps or choose a line chart.')
    const top=groups.length?legend(groups)+10:20
    const x=d.scaleLinear(d.extent(times,stamp),[left+4,right-4])
    const xp=t=>x(stamp(t))
    const y=scale(stacked?times.map(t=>d.sum(series,s=>val(t,s))):nums,top)
    xLabels(times,xp,fmtTime,W<520?48:53)
    const floors=times.map(()=>0)
    series.forEach((s,i)=>{
      const points=times.map((t,j)=>{
        const low=floors[j],value=val(t,s)
        if(stacked)floors[j]+=value
        return {t,value,low,high:low+value}
      })
      const filled=stacked||id==='area'
      const p=filled?d.area().y0(p=>y(p.low)).y1(p=>y(p.high)):d.line().y(p=>y(p.high))
      p.defined(p=>present(p.value)).x(p=>xp(p.t))
      el('path',{d:p(points),fill:filled?color(i):'none',stroke:filled?'#fff':color(i),'stroke-width':filled?1.2:3,'stroke-linejoin':'round'})
      if(!filled) points.filter(p=>present(p.value)).forEach(p=>el('circle',{cx:xp(p.t),cy:y(p.high),r:4.5,fill:color(i),stroke:'white','stroke-width':2}))
    })
    times.forEach((t,i)=>{
      const a=i?(xp(times[i-1])+xp(t))/2:left,b=i+1<times.length?(xp(times[i+1])+xp(t))/2:right
      const hot=el('g',{class:'cursor'})
      el('line',{x1:xp(t),x2:xp(t),y1:top,y2:bottom,stroke:'#253831','stroke-dasharray':'4 3',opacity:0},hot)
      tip(el('rect',{x:a,y:top,width:b-a,height:bottom-top,fill:'transparent'},hot),date(t)+'\n'+series.map(s=>(s??req.fields.value)+'   '+fmt(val(t,s))).join('\n'))
    })
  }
  function bars(){
    const horizontal=id==='bar'||id==='lollipop'
    const stacked=id==='stacked-bar'||id==='percent-bar', normalized=id==='percent-bar'
    const data=rows.filter(r=>present(r.value))
    if(horizontal){
      if(req.intent==='rank')data.sort((a,b)=>b.value-a.value)
      const h=Math.max(H,data.length*36+15),step=(h-15)/data.length
      frame(W,h)
      const gutter=Math.min(W*.4,Math.max(...data.map(r=>String(r.category).length*8+16)))
      const x=d.scaleLinear([Math.min(0,d.min(data,r=>r.value)),Math.max(0,d.max(data,r=>r.value))||1],[gutter,W-64])
      data.forEach((r,i)=>{
        const y=8+step*(i+.5),v=x(r.value),l=id==='lollipop',height=l?3:Math.min(36,step*.64)
        tip(label(gutter-11,y+4,trim(r.category,Math.floor((gutter-8)/7)),{'text-anchor':'end'}),r.category)
        tip(el('rect',{x:Math.min(v,x(0)),y:y-height/2,width:Math.abs(v-x(0)),height,rx:3,fill:r.value<0?color(2):color(0)}),r.category+' · '+fmt(r.value))
        if(l)el('circle',{cx:v,cy:y,r:7,fill:color(0)})
        label(Math.max(v,x(0))+11,y+4,short(r.value),{'font-weight':600})
      })
      line(x(0),0,x(0),h)
      return
    }
    if(id==='waterfall')data.sort((a,b)=>a.order-b.order)
    const totals=d.rollup(data,g=>d.sum(g,r=>r.value),r=>r.category)
    const x=d.scaleBand(cats,[left,right]).padding(.2)
    const base=new Map()
    let balance=0
    const marks=data.map(r=>{
      const amount=normalized?r.value/totals.get(r.category):r.value
      const start=stacked?base.get(r.category)??0:id==='waterfall'?balance:0
      base.set(r.category,start+amount)
      balance=start+amount
      return {r,start,end:balance}
    })
    const show=groups.length>0 && id!=='column'
    const y=scale(marks.flatMap(m=>[m.start,m.end]),show?legend(groups):18,normalized)
    const bw=x.bandwidth()/(id==='grouped-bar'?groups.length:1)
    for(const {r,start,end} of marks){
      const i=show?groups.indexOf(r.series):r.value<0?2:0
      const pos=x(r.category)+(id==='grouped-bar'?i*bw:0)
      tip(el('rect',{x:pos,y:Math.min(y(start),y(end)),height:Math.abs(y(start)-y(end)),width:Math.max(1,bw-1),fill:color(i),rx:stacked?0:2}),[r.category,r.series,fmt(r.value)].filter(present).join(' · '))
    }
    xLabels(cats,c=>x(c)+x.bandwidth()/2,String,cats.length>8?42:80)
  }
  function matrix(){
    const cw=(right-90)/cats.length, ch=(bottom-6)/groups.length
    const tint=d.scaleSequential(d.extent(rows,r=>r.value),d.interpolateRgb('#e0f4e9','#0c5b4e'))
    for(const r of rows){
      if(!present(r.value))continue
      const x=90+cats.indexOf(r.category)*cw,y=groups.indexOf(r.series)*ch
      const fill=tint(r.value)
      tip(el('rect',{x,y,width:Math.max(1,cw-3),height:ch-3,rx:5,fill}),r.category+' · '+r.series+' · '+fmt(r.value))
      if(cw>43&&ch>22)label(x+cw/2-1,y+ch/2+3,short(r.value),{fill:d.lab(fill).l>57?'#112a24':'white','text-anchor':'middle','font-size':11})
    }
    groups.forEach((s,i)=>label(0,(i+.5)*ch+3,trim(s,11)))
    xLabels(cats,c=>90+(cats.indexOf(c)+.5)*cw,String,Math.max(42,Math.min(cw,96)))
  }
  function shares(){
    const total=d.sum(rows,r=>r.value)
    const proportion=r=>d.format('.1%')(r.value/total)
    if(id==='treemap'){
      const root=d.hierarchy({children:groups.length?Array.from(d.group(rows,r=>r.series),([series,children])=>({series,children})):rows})
        .sum(r=>r.value).sort((a,b)=>b.value-a.value)
      d.treemap().size([W,H]).paddingInner(3)(root)
      root.leaves().forEach(({x0,y0,x1,y1,data:r},i)=>{
        const n=groups.length?groups.indexOf(r.series):i
        const bg=color(n), name=[r.series,r.category].filter(present).join(' · ')
        tip(el('rect',{x:x0,y:y0,width:x1-x0,height:y1-y0,fill:bg,rx:4}),name+' · '+fmt(r.value))
        if(x1-x0<55||y1-y0<43)return
        const style={fill:d.lab(bg).l<50?'#fff':'#172521','font-weight':600}
        label(x0+8,y0+19,trim(name,Math.floor((x1-x0-16)/8)),style)
        label(x0+8,y0+37,proportion(r),style)
      })
    }else{
      const wide=W>470, radius=wide?130:87, cx=wide?W*.29:W/2, cy=wide?H/2:94
      const arcs=d.pie().value(r=>r.value).sort(null)(rows)
      const path=d.arc().innerRadius(radius*.63).outerRadius(radius).padAngle(.018).cornerRadius(3)
      frame(W,Math.max(H,(wide?0:200)+rows.length*32))
      arcs.forEach((a,i)=>{
        tip(el('path',{d:path(a),transform:'translate('+cx+','+cy+')',fill:color(i)}),a.data.category+' · '+fmt(a.value))
        const x=wide?W*.57:0,y=(wide?H/2-(rows.length-1)*16:207)+i*32
        el('circle',{cx:x+6,cy:y-4,r:5,fill:color(i)})
        label(x+22,y,trim(a.data.category,Math.floor((W-x-96)/8)))
        label(W-6,y,proportion(a.data),{'text-anchor':'end','font-weight':700})
      })
      label(cx,cy+6,short(total),{'text-anchor':'middle','font-size':20,'font-weight':650})
    }
  }
  function distribution(){
    const data=rows.filter(r=>present(r.value))
    if(id==='histogram'){
      const bins=d.bin().thresholds(12)(data.map(r=>r.value)).filter(b=>b.x0<b.x1)
      if(!bins.length)throw Error('A histogram needs a range of different values.')
      const counts=d.scaleLinear([0,d.max(bins,b=>b.length)],[bottom,16])
      const x=d.scaleLinear([bins[0].x0,bins.at(-1).x1],[left,right])
      for(const b of bins){
        tip(el('rect',{x:x(b.x0),y:counts(b.length),width:Math.max(1,x(b.x1)-x(b.x0)-2),height:bottom-counts(b.length),rx:2,fill:color(0)}),b.length+' observations')
        label((x(b.x0)+x(b.x1))/2,counts(b.length)-4,b.length,{'text-anchor':'middle'})
      }
      xLabels(bins.map(b=>b.x0).concat(bins.at(-1).x1),x)
    } else {
      const y=scale(data.map(r=>r.value))
      const x=d.scaleBand(cats,[left,right]).padding(.45)
      for(const [name,items] of d.group(data,r=>r.category)){
        const values=items.map(r=>r.value).sort(d.ascending)
        const [a,q,m,u,z]=[0,.25,.5,.75,1].map(t=>d.quantileSorted(values,t))
        const middle=x(name)+x.bandwidth()/2
        line(middle,y(z),middle,y(a),{stroke:color(0)})
        tip(el('rect',{x:x(name),y:y(u),height:y(q)-y(u),width:x.bandwidth(),fill:color(0),rx:3}),name+' · n = '+values.length+'\nMin / Q1 / median / Q3 / max\n'+[a,q,m,u,z].map(nf.format).join(' / '))
        line(x(name),y(m),x(name)+x.bandwidth(),y(m),{stroke:'white','stroke-width':3})
        for(const v of [a,z])line(middle-9,y(v),middle+9,y(v),{stroke:color(0),'stroke-width':2})
      }
      xLabels(cats,c=>x(c)+x.bandwidth()/2)
    }
  }
  function scatter(){
    const x=d.scaleLinear(d.extent(rows,r=>r.x),[left+10,right-14]).nice()
    const y=scale(rows.map(r=>r.y),40)
    const radius=d.scaleSqrt([0,d.max(rows,r=>r.size)],[0,15])
    xLabels(x.ticks(W<500?4:7),x)
    label(5,13,'↑ '+req.fields.y,{fill:axis})
    label(W-5,13,req.fields.x+' →',{'text-anchor':'end',fill:axis})
    for(const r of rows){
      if(!present(r.x)||!present(r.y))continue
      tip(el('circle',{cx:x(r.x),cy:y(r.y),r:id==='bubble'?radius(r.size):6,fill:color(Math.max(0,groups.indexOf(r.series))),opacity:.82,stroke:'white'}),[r.category,r.series,req.fields.x+' '+r.x,req.fields.y+' '+r.y,r.size?req.fields.size+' '+r.size:''].filter(present).join(' · '))
    }
  }
  function flows(){
    const nodes=unique(rows.flatMap(r=>[r.from,r.to])).map(name=>({name}))
    const links=rows.map(r=>({source:r.from,target:r.to,value:r.value}))
    sankey().nodeWidth(12).nodePadding(28).nodeId(n=>n.name).extent([[2,12],[W-2,H-12]])({nodes,links})
    links.forEach(l=>tip(el('path',{d:sankeyLinkHorizontal()(l),stroke:color(l.source.index),'stroke-opacity':.36,'stroke-width':l.width,fill:'none'}),l.source.name+' → '+l.target.name+' · '+fmt(l.value)))
    for(const n of nodes){
      const end=n.x1>W*.68
      el('rect',{x:n.x0,y:n.y0,width:n.x1-n.x0,height:n.y1-n.y0,fill:color(n.index),rx:2})
      label(end?n.x0-6:n.x1+6,(n.y0+n.y1)/2+4,trim(n.name,15),{'text-anchor':end?'end':'start','paint-order':'stroke',stroke:'white','stroke-width':4,'font-weight':650})
    }
  }
  function table(){
    const keys=Object.keys(orig[0]),cw=Math.max(142,W/keys.length)
    frame(cw*keys.length,(orig.length+1)*32)
    ;[Object.fromEntries(keys.map(k=>[k,k])),...orig].forEach((r,j)=>{
      el('rect',{x:0,y:j*32,width:cw*keys.length,height:31,fill:j?j%2?'white':'#f4f7f5':'#e3efea'})
      keys.forEach((k,i)=>tip(label(i*cw+10,j*32+21,trim(r[k]??'—',Math.floor((cw-16)/8)),{'font-weight':j?400:700}),String(r[k]??'—')))
    })
  }
  if(candidate.family==='sparklines')drawSparklines(id,rows,req.fields,perRow,{svg,frame,W,el,line,label,tip,trim})
  else if(['range-band','target-line','threshold-line','spread-band'].includes(id))
    drawMonitor(id,rows,req.fields,{svg,W,frame,el,label,line,tip,trim,date})
  else if(candidate.family==='diagrams')drawDiagram(id,rows,{frame,W,H,el,line,label,tip,color,trim,legend})
  else if(['stacked-area','line','small-multiples','slope','area'].includes(id))timeChart()
  else if(['donut','treemap'].includes(id))shares()
  else if(id==='heatmap')matrix()
  else if(id==='bubble'||id==='scatter')scatter()
  else if(id==='histogram'||id==='box-plot')distribution()
  else if(id==='sankey')flows()
  else if(id==='table')table()
  else bars()
  return svg.node()
}
