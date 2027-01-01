import {reference} from './references.mjs'
import {area,extent,groups,line as trace,min,pairs,scaleLinear,union} from 'd3'

const green='#16755f', rust='#b34a38', ink='#1c3730', muted='#526960', violet='#6d64b4'
const stamp=t=>typeof t==='number'?t:Date.parse(t)
const known=p=>Number.isFinite(p?.value)
const format=new Intl.NumberFormat('en-US',{maximumSignificantDigits:5,notation:'compact'})
const number=n=>Number.isFinite(n)?format.format(n):'—'
const signed=n=>n>0?'+'+number(n):number(n)
const end={'text-anchor':'end'}, middle={'text-anchor':'middle'}
const heading={fill:muted,'font-size':12,'font-weight':600}

function streak(points){
  const last=points.at(-1)
  if(!known(last))return '—'
  const sign=Math.sign(last.value-last.target)
  if(!sign)return 'Tie'
  let count=0
  for(let i=points.length-1;i>=0;i--){
    const p=points[i]
    if(!known(p)||Math.sign(p.value-p.target)!==sign)break
    count++
  }
  return count+(sign>0?' above':' below')
}

export function drawSparklines(id,rows,fields,perRow,{svg,frame,W,el,line,label,tip,trim}){
  const ref=['spark-threshold-line','spark-range-band','spark-spread-band'].includes(id)?reference(id,fields):null
  const win=id==='spark-win-loss', delta=id==='spark-deviation'
  const target=id==='spark-target-line', compare=win||delta||target
  const bars=delta||win||id==='spark-column', fill=id==='spark-area'
  const numeric=typeof rows[0].time==='number'
  const periods=[...union(rows.map(r=>stamp(r.time)))].sort((a,b)=>a-b)
  const sets=groups(rows,r=>r.series??fields.value)
  const small=W<550, rowH=small?79:60, top=small?52:34
  const start=small?7:Math.min(163,Math.round(W*.21)), stop=small?W-7:W-201
  const lastX=W-109, statX=W-43, foot=top+sets.length*rowH
  const time=t=>numeric?String(t):new Date(t).toISOString()
  const day=t=>numeric?String(t):new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
  const firstDay=day(periods[0]), lastDay=day(periods.at(-1))
  const range=!numeric&&firstDay===lastDay?firstDay+' · '+periods.length+' readings':
    (numeric?trim(fields.time,11)+' ':'')+firstDay+' – '+lastDay
  const withGaps=rows.some(p=>!known(p))||sets.length*periods.length>rows.length
  const mode=win?'Equal marks':sets.length===1?'':perRow?'Separate scales':'Shared scale'
  const legend=ref?ref.legend:win?'Above / below target · Dash = tie':delta?'Actual − target · Dash = tie':
    target?'Dashed line = target':bars||fill?'Zero baseline':'Change since first period'
  const footnote=legend+(withGaps?' · × = missing':'')
  frame(W,foot+(small?48:34))
  svg.style('font-variant-numeric','tabular-nums')
  const groupLabel=fields.series||'Measure'
  const statLabel=ref?ref.column:win?'Streak':compare?'vs. target':'Change'
  const maxName=Math.floor(((small?lastX-70:start)-12)/8.4)
  tip(label(3,20,trim(groupLabel,maxName),heading),groupLabel)
  label(small?3:start,small?42:20,range,{...heading,'font-size':small?11:12})
  label(lastX,20,'Latest',{...heading,...end})
  label(statX,20,statLabel,{...heading,...middle})
  line(0,top,W,top)
  const span=periods.at(-1)-periods[0]
  const minStep=min(pairs(periods,(a,b)=>b-a))
  const step=(stop-start)*minStep/(span+minStep)
  const inset=bars?step/2:0
  const x=scaleLinear().domain(extent(periods)).range([start+inset,stop-inset])
  const barWidth=Math.min(25,step*.74)
  const metric=p=>win?Math.sign(p.value-p.target):delta?p.value-p.target:p.value
  function domain(data){
    if(win)return [-1,1]
    const values=data.filter(known).map(metric)
    if(bars||fill)values.push(0)
    if(ref)for(const p of data)if(known(p))values.push(...ref.bounds(p))
    if(target)for(const p of data)if(known(p))values.push(p.target)
    return extent(values)
  }
  const common=domain(rows)
  const description=[]
  for(const [j,[key,items]] of sets.entries()){
    const byTime=new Map(items.map(p=>[stamp(p.time),p]))
    const points=periods.map(t=>byTime.get(t))
    const first=points[0], latest=points.at(-1)
    const diff=known(latest)&&(compare||known(first))?latest.value-(compare?latest.target:first.value):null
    const change=ref?ref.status(latest):win?streak(points):signed(diff)
    const sign=ref?(['High','Low','Critical','Warning'].includes(change)?-1:0):diff>0?1:diff<0?-1:0
    const rowY=top+j*rowH
    const textY=rowY+(small?19:rowH/2+5)
    const y=scaleLinear().domain(perRow?domain(items):common).range([rowY+rowH-10,rowY+(small?32:10)])
    const base=y(0)
    line(0,rowY+rowH,W,rowY+rowH,{stroke:'#e4eae7'})
    tip(label(3,textY,trim(key,maxName),{'font-size':14,'font-weight':650,fill:ink}),key)
    label(lastX,textY,number(latest?.value),{...end,'font-size':14,'font-weight':650})
    el('rect',{x:statX-39,y:textY-17,width:78,height:24,rx:7,fill:sign>0?'#e6f5ee':sign<0?'#fcece6':'#edf1f0'})
    label(statX,textY-1,change,{...middle,'font-weight':700,'font-size':12.5,fill:sign>0?'#11634d':sign<0?'#9b392b':muted})
    if(bars||fill)line(start,base,stop,base,{stroke:'#b2c3bd'})
    if(!bars){
      if(ref)ref.draw(points,i=>x(periods[i]),y,el)
      const generator=trace().defined(known).x((_,i)=>x(periods[i]))
      if(fill){
        const areaPath=area().defined(known).x((_,i)=>x(periods[i])).y0(base).y1(p=>y(p.value))
        el('path',{d:areaPath(points),fill:'#c1e8d9'})
      }
      if(target)el('path',{d:generator.y(p=>y(p.target))(points),fill:'none',stroke:violet,
        'stroke-width':1.7,'stroke-dasharray':'5 4'})
      el('path',{d:generator.y(p=>y(p.value))(points),fill:'none',stroke:green,'stroke-width':2.35,
        'stroke-linejoin':'round','stroke-linecap':'round'})
    }
    const summary=[]
    for(const [i,t] of periods.entries()){
      const p=points[i], cx=x(t)
      const cy=known(p)?y(metric(p)):rowY+(small?50:30)
      const tied=known(p)&&metric(p)===0
      if(!known(p)){
        label(cx,cy+4,'×',{...middle,fill:muted})
      }else if(bars){
        if(tied)line(cx-barWidth*.4,base,cx+barWidth*.4,base,{stroke:ink,'stroke-width':3})
        else el('rect',{x:cx-barWidth/2,y:Math.min(cy,base),width:barWidth,height:Math.abs(cy-base),
          fill:metric(p)<0?rust:green,rx:Math.min(2,barWidth/4)})
      }else{
        const tail=i===points.length-1
        if(tail||!known(points[i-1])||!known(points[i+1])){
          el('circle',{cx,cy,r:tail?4.6:2.6,fill:green,stroke:'white','stroke-width':tail?1.5:1})
          if(target)el('circle',{cx,cy:y(p.target),r:2,fill:violet})
        }
      }
      const when=numeric?fields.time+' '+t:p?.time??time(t)
      const detail=when+' · '+(known(p)?fields.value+' '+p.value:'Missing')+
        (ref&&known(p)?' · '+ref.details(p):compare&&known(p)?' · '+fields.target+' '+p.target+' ('+signed(p.value-p.target)+')':'')
      summary.push(detail)
      const l=i?(cx+x(periods[i-1]))/2:start-3
      const r=i===periods.length-1?stop+3:(cx+x(periods[i+1]))/2
      tip(el('rect',{x:l,y:rowY+(small?26:1),width:r-l,height:small?50:rowH-2,rx:3,
        fill:ink,'fill-opacity':0,class:'reading','data-period':i,'data-row':j}),key+' · '+detail)
    }
    description.push(key+' — Latest '+(latest?.value??'missing')+', '+statLabel+' '+change+'. '+summary.join('. '))
  }
  label(3,foot+21,footnote,{...heading,'font-size':small?11:12})
  label(small?3:W-3,foot+(small?38:21),mode,{...heading,...(small?{}:end)})
  svg.attr('aria-label',svg.attr('aria-label')+' '+mode+'. '+footnote+'. '+description.join('. '))
}
