import * as d from 'd3'
export const ink='#173732', green='#10745e', muted='#536c67', grid='#dbe7e2'
const colors=[green,'#6656b8','#ce721e','#2785a1','#bb4c66','#789038','#3c51a0','#98509c']
export const color=i=>colors[i%colors.length]
export const tint=i=>d.interpolateRgb(color(i),'white')(.88)
export const fmt=n=>typeof n==='number'?d.format(',.4~g')(n):String(n??'—')
export const unique=a=>[...new Set(a)]
export const esc=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
export const pretty=s=>s.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())
export const scale=(v,r,zero=false)=>{
  let [lo,hi]=d.extent(v)
  if(zero){lo=Math.min(lo,0);hi=Math.max(hi,0)}
  if(lo===hi){lo--;hi++}
  return d.scaleLinear([lo,hi],r).nice(5)
}
export const circular=(x,y,r,t)=>[x+Math.sin(t)*r,y-Math.cos(t)*r]
export const poly=points=>d.line()(points)+'Z'
export const tip=s=>s==null?'':'<title>'+esc(s)+'</title>'
export function scene(title,options={}){
  const presentation=options.mode==='presentation'
  const semantics=new Set()
  const nodeMap=new Map((options.nodes??[]).map(n=>[n.id,n]))
  const node=name=>nodeMap.get(name)??{}
  const link=(a,b,label)=>{
    const matches=(options.links??[]).filter(l=>l.from===a&&l.to===b)
    return matches.find(l=>l.label===label)??matches.find(l=>!l.label)??(matches.length===1?matches[0]:undefined)
  }
  const elements=[]
  let height=348,width=760
  const emit=s=>{elements.push(s)}
  const rect=(x,y,w,h,c=green,r=3,desc,stroke='none')=>emit('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+stroke+'">'+tip(desc)+'</rect>')
  const dot=(x,y,r,c=green,desc,opacity=1)=>emit('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+opacity+'">'+tip(desc)+'</circle>')
  const path=(p,fill='none',stroke='none',sw=1.5,desc,opacity=1)=>emit('<path d="'+p+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" opacity="'+opacity+'">'+tip(desc)+'</path>')
  const line=(pts,c=grid,w=1,desc)=>path(d.line()(pts),'none',c,w,desc)
  const text=(x,y,s,anchor='middle',size=13,c=ink,weight=500,max=720)=>{
    const str=String(s??'—')
    if(options.focus===str&&c===ink){c='#a34019';weight=750}
    const fit=str.length*size*.59>max?' textLength="'+max+'" lengthAdjust="spacingAndGlyphs"':''
    emit('<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" fill="'+c+'" font-weight="'+weight+'"'+fit+'>'+esc(str)+'</text>')
  }
  const arrow=(pts,c=muted,w=1.75)=>{
    const [x,y]=pts.at(-1),[a,b]=pts.at(-2)
    const t=Math.atan2(y-b,x-a)
    line(pts,c,w)
    path(poly([[x,y],...[.49,-.49].map(z=>[x-9*Math.cos(t+z),y-9*Math.sin(t+z)])]),c)
  }
  function route(pts,kind='request',active=false){
    const style={request:[muted,''],async:['#166777','7 5'],return:['#655499','3 5'],batch:['#975516','10 4 2 4']}[kind]
    const [c,dash]=style
    semantics.add(kind)
    if(dash)emit('<g stroke-dasharray="'+dash+'">')
    arrow(pts,active?'#ac461a':c,active?2.5:1.9)
    if(dash)emit('</g>')
  }
  const tag=(x,y,w,h,label,i=0,detail='')=>{
    rect(x,y,w,h,tint(i),7,null,color(i))
    text(x+w/2,y+h/2+(detail?-4:5),label,'middle',14,ink,680,w-12)
    if(detail)text(x+w/2,y+h/2+14,detail,'middle',12,muted,520,w-10)
  }
  const legend=(a,y=24,x=30,step=Math.min(158,700/a.length))=>a.forEach((k,i)=>{
    dot(x+step*i,y-4,5,color(i));text(x+11+step*i,y,k,'start',13,ink,560,step-19)
  })
  function axes(x,y,xTitle,yTitle){
    const [left,right]=x.range(),[bottom,top]=y.range()
    for(const n of y.ticks(5)){
      line([[left,y(n)],[right,y(n)]],n===0?muted:grid)
      text(left-10,y(n)+4,fmt(n),'end',12,muted)
    }
    for(const n of x.ticks(7))text(x(n),bottom+19,fmt(n),'middle',12,muted)
    text(left,top-13,yTitle,'start',13,ink,650)
    text((left+right)/2,bottom+43,xTitle,'middle',13,ink,650)
  }
  function frame(heading,kind,count){
    if(!presentation)return
    const contents=elements.splice(0)
    const pad=26
    const W=Math.max(width,760)+pad*2
    const wrap=(s,size)=>{
      const rows=[]
      const limit=Math.floor((W-2*pad)/(.59*size))
      for(const word of (s||'').trim().split(/\s+/)){
        if(rows.length&&rows.at(-1).length+1+word.length<=limit)rows[rows.length-1]+=' '+word
        else if(word)rows.push(word)
      }
      return rows
    }
    const titles=wrap(heading,26),sub=wrap(options.subtitle,15),notes=wrap(options.note,15)
    const top=52+titles.length*32+sub.length*22
    const legend=semantics.size>1||semantics.size===1&&!semantics.has('request')
    const extra=(notes.length?36+notes.length*21:0)+(legend?41:0)
    const H=top+height+extra+16
    rect(0,0,W,H,'#fff',0)
    rect(0,0,6,top,green,0)
    text(pad,23,kind.toUpperCase(),'start',12,green,750,W-235)
    text(W-pad,23,count+(count===1?' RECORD':' RECORDS'),'end',12,muted,630,175)
    titles.forEach((v,i)=>text(pad,55+i*32,v,'start',26,ink,720,W-pad*2))
    sub.forEach((v,i)=>text(pad,52+titles.length*32+i*22,v,'start',15,muted,500,W-pad*2))
    line([[pad,top],[W-pad,top]],grid)
    emit('<g transform="translate('+((W-width)/2)+' '+top+')">')
    emit(contents.join(''))
    emit('</g>')
    let y=top+height
    if(legend){
      const labels={request:'Request',async:'Asynchronous',return:'Response',batch:'Batch transfer'}
      let x=pad
      for(const t of semantics){
        route([[x,y+17],[x+35,y+17]],t)
        text(x+44,y+22,labels[t],'start',14,ink,620)
        x+=178
      }
      y+=41
    }
    if(notes.length){
      rect(pad,y,W-2*pad,24+notes.length*21,'#edf5f1',5)
      rect(pad,y,4,24+notes.length*21,green,2)
      notes.forEach((v,i)=>text(pad+16,y+26+21*i,v,'start',15,ink,550,W-pad*2-32))
    }
    width=W;height=H
  }
  return {options,presentation,frame,node,link,route,rect,dot,path,line,text,arrow,tag,legend,axes,emit,size:(h,w=760)=>{height=h;width=w},
    finish:()=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc(title)+'" font-family="DM Sans Variable,Arial,sans-serif" stroke-linecap="round" stroke-linejoin="round">'+tip(title)+elements.join('')+'</svg>'}
}
