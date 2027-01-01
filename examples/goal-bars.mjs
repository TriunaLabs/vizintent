/** A local plugin. Draw one bullet bar and its labeled goal per category. */
export const goalBars = {
  id:'team.goal-bars', version:'1.0.0', title:'Goal bars', family:'charts',
  accepts:{category:'string',value:'number',target:'number'},
  caution:'Use the same units for every value and target.',
  recommend:({intent})=>!intent || intent==='compare' ? 'Compare each observation with its own goal on a common scale.' : null,
  validate({rows,fields:f}){
    if(!rows) return []
    const errors=[]
    if(rows.some(r=>r[f.value]<0 || r[f.target]<0)) errors.push('Use nonnegative values and goals.')
    if(new Set(rows.map(r=>r[f.category])).size!==rows.length) errors.push('Provide one row per category.')
    return errors
  },
  describe({fields:f}){
    return {shortDescription:f.value+' against '+f.target+' by '+f.category,
      longDescription:'Bars show '+f.value+'. Each dark tick marks '+f.target+' on the same scale. The right column lists both numbers.'}
  },
  render({rows,fields:f,width}){
    const max=rows.reduce((n,r)=>Math.max(n,r[f.value],r[f.target]),0)||1
    const left=Math.min(width*.24,144), right=width-Math.min(137,width*.32)
    const scale=n=>(right-left)*n/max
    const marks=[]
    const label=(x,y,text,anchor='start',size=15)=>marks.push({type:'text',x,y,text,anchor,size,fill:'#193a34'})
    label(8,23,f.category)
    label(width-8,23,f.value+' / '+f.target,'end',13)
    rows.forEach((r,i)=>{
      const y=i*52+56, goal=left+scale(r[f.target])
      label(8,y+5,r[f.category])
      marks.push({type:'rect',x:left,y:y-10,width:right-left,height:20,fill:'#e4eee9'},
        {type:'rect',x:left,y:y-10,width:scale(r[f.value]),height:20,fill:'#14745d'},
        {type:'line',x1:goal,y1:y-16,x2:goal,y2:y+16,stroke:'#152e29',strokeWidth:3})
      label(width-8,y+5,r[f.value]+' / '+r[f.target],'end')
    })
    return {height:rows.length*52+39,marks}
  }
}

export const goalRequest={
  family:'charts',title:'Weekly orders by store',fields:{category:'Store',value:'Orders',target:'Goal'},
  data:[{Store:'North',Orders:86,Goal:90},{Store:'East',Orders:112,Goal:95},
    {Store:'South',Orders:71,Goal:80},{Store:'West',Orders:103,Goal:100}]
}
