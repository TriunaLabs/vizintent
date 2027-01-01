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
export function scene(title){
  const elements=[]
  let height=348,width=760
  const emit=s=>{elements.push(s)}
  const rect=(x,y,w,h,c=green,r=3,desc,stroke='none')=>emit('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+stroke+'">'+tip(desc)+'</rect>')
  const dot=(x,y,r,c=green,desc,opacity=1)=>emit('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+opacity+'">'+tip(desc)+'</circle>')
  const path=(p,fill='none',stroke='none',sw=1.5,desc,opacity=1)=>emit('<path d="'+p+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" opacity="'+opacity+'">'+tip(desc)+'</path>')
  const line=(pts,c=grid,w=1,desc)=>path(d.line()(pts),'none',c,w,desc)
  const text=(x,y,s,anchor='middle',size=13,c=ink,weight=500,max=720)=>{
    const str=String(s??'—')
    const fit=str.length*size*.57>max?' textLength="'+max+'" lengthAdjust="spacingAndGlyphs"':''
    emit('<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" fill="'+c+'" font-weight="'+weight+'"'+fit+'>'+esc(str)+'</text>')
  }
  const arrow=(pts,c=muted,w=1.75)=>{
    const [x,y]=pts.at(-1),[a,b]=pts.at(-2)
    const t=Math.atan2(y-b,x-a)
    line(pts,c,w)
    path(poly([[x,y],...[.49,-.49].map(z=>[x-9*Math.cos(t+z),y-9*Math.sin(t+z)])]),c)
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
  return {rect,dot,path,line,text,arrow,tag,legend,axes,emit,size:(h,w=760)=>{height=h;width=w},
    finish:()=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc(title)+'" font-family="DM Sans Variable,Arial,sans-serif" stroke-linecap="round" stroke-linejoin="round">'+tip(title)+elements.join('')+'</svg>'}
}
