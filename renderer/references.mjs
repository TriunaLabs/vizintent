import {area,extent,groups,line,scaleLinear,union} from 'd3'

const ink='#156e5c', violet='#7061b5', rust='#a33824', muted='#546960'
const measured=p=>Number.isFinite(p?.value)
const key=v=>typeof v==='number'?v:Date.parse(v)
const short=n=>Number(n.toPrecision(4)).toLocaleString('en-US',{maximumSignificantDigits:4})

export function reference(id,fields) {
  const range=id.endsWith('range-band'), spread=id.endsWith('spread-band')
  const threshold=id.endsWith('threshold-line'), critical=threshold&&!!fields.critical
  const band=range||spread
  const lower=p=>spread?p.value-p.stdDev:p.low
  const upper=p=>spread?p.value+p.stdDev:p.high
  const bounds=p=>band?[lower(p),upper(p)]:threshold?(critical?[p.threshold,p.critical]:[p.threshold]):[p.target]
  const legend=range?'Shading = supplied range':spread?'Shading = mean ± 1 SD':
    threshold?(critical?'Dashed = warning · Dotted = critical':'Dashed = threshold'):'Dashed = target'
  function status(p){
    if(!measured(p))return '—'
    if(spread)return '±'+short(p.stdDev)
    if(range)return p.value<p.low?'Low':p.value>p.high?'High':'Inside'
    if(threshold)return critical&&p.value>=p.critical?'Critical':p.value>=p.threshold?'Warning':'Below'
    return short(p.value-p.target)
  }
  const details=p=>range?'Range '+p.low+' to '+p.high:spread?'SD '+p.stdDev:
    threshold?'Threshold '+p.threshold+(critical?' · Critical '+p.critical:''):'Target '+p.target
  function draw(points,x,y,el){
    const path=line().defined(measured).x((_,i)=>x(i))
    const stroke=(fn,color,dash,width)=>el('path',{d:path.y(p=>y(fn(p)))(points),
      fill:'none',stroke:color,'stroke-dasharray':dash,'stroke-width':width,'stroke-linejoin':'round'})
    if(band){
      const ribbon=area().defined(measured).x((_,i)=>x(i)).y0(p=>y(lower(p))).y1(p=>y(upper(p)))
      el('path',{d:ribbon(points),fill:range?'#deeee8':'#ebe7fa'})
      for(const edge of [lower,upper])stroke(edge,range?'#629485':violet,'3 3',1.1)
    }else{
      stroke(p=>threshold?p.threshold:p.target,violet,'6 4',1.7)
      if(critical)stroke(p=>p.critical,rust,'2 3',2)
    }
    // A run with just one measurement has no line segment to show its limits.
    points.forEach((p,i)=>{
      if(measured(p)&&!measured(points[i-1])&&!measured(points[i+1])){
        for(const n of bounds(p))el('circle',{cx:x(i),cy:y(n),r:2.3,fill:violet})
      }
    })
  }
  return {legend,bounds,draw,status,details,column:spread?'SD':range?'Range':'Level'}
}

export function drawMonitor(id,rows,fields,{svg,W,frame,el,label,line:rule,tip,trim,date}) {
  const ref=reference(id,fields)
  const series=groups(rows,p=>p.series??fields.value)
  const times=[...union(rows.map(p=>key(p.time)))].sort((a,b)=>a-b)
  const values=rows.filter(measured).flatMap(p=>[p.value,...ref.bounds(p)])
  const [lo,hi]=extent(values)
  const pad=(hi-lo||Math.abs(hi)||1)*.1
  const x=scaleLinear().domain(extent(times)).range([53,W-12])
  const height=series.length===1?276:200
  frame(W,36+series.length*height)
  label(2,16,'Solid = '+trim(fields.value,18),{fill:ink,'font-weight':650,'font-size':12})
  label(W<530?2:W-3,W<530?33:16,ref.legend,{fill:muted,'text-anchor':W<530?'start':'end','font-size':12})
  const summary=[]
  for(const [j,[name,data]] of series.entries()){
    const byTime=new Map(data.map(p=>[key(p.time),p]))
    const points=times.map(t=>byTime.get(t))
    const top=42+j*height, bottom=top+height-41
    const y=scaleLinear().domain([lo-pad,hi+pad]).nice(5).range([bottom,top+19])
    if(fields.series)label(3,top+5,trim(name,35),{'font-weight':700})
    for(const t of y.ticks(5)){
      rule(52,y(t),W-9,y(t),{stroke:'#dce6e1'})
      label(45,y(t)+4,short(t),{'text-anchor':'end','font-size':11,fill:muted})
    }
    ref.draw(points,i=>x(times[i]),y,el)
    el('path',{d:line().defined(measured).x((_,i)=>x(times[i])).y(p=>y(p.value))(points),
      stroke:ink,fill:'none','stroke-width':2.6,'stroke-linejoin':'round'})
    const step=Math.ceil(times.length/Math.max(2,Math.floor((W-45)/87)))
    times.forEach((t,i)=>{
      const p=points[i], cx=x(t)
      const when=typeof rows[0].time==='number'?String(t):new Date(t).toISOString().slice(0,10)
      if(i%step===0)label(cx,bottom+19,trim(date(when),13),{'font-size':11,'text-anchor':cx>W-48?'end':'middle',fill:muted})
      if(measured(p))el('circle',{cx,cy:y(p.value),r:3.8,fill:ink,stroke:'white','stroke-width':1})
      else label(cx,(bottom+top)/2,'×',{'text-anchor':'middle',fill:muted})
      const detail=name+' · '+(p?.time??when)+' · '+(measured(p)?fields.value+' '+p.value+' · '+ref.details(p):'Missing')
      summary.push(detail)
      const l=i?(cx+x(times[i-1]))/2:50, r=i===times.length-1?W:(cx+x(times[i+1]))/2
      tip(el('rect',{x:l,width:r-l,y:top,height:bottom-top,fill:ink,'fill-opacity':0,class:'monitor-point'}),detail)
    })
  }
  svg.attr('aria-label',svg.attr('aria-label')+' '+ref.legend+'. '+summary.join('. '))
}
