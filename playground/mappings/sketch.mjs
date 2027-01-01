// Original schematic marks for recognizing a form. These have no numeric
// axes and are intentionally separate from the playground's data renderers.
const green='#147864',mint='#7ec7ae',pale='#d7eee6',purple='#8171c9',lilac='#dfdaf7',gold='#e99946',ink='#234943'
const colors=[green,purple,gold,mint]
const each=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const path=(d,fill='none',stroke='none',w=2)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>'
const line=(d,c=green,w=2)=>path(d,'none',c,w)
const rect=(x,y,w,h,fill=green,r=3)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>'
const dot=(x,y,r=4,c=green)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
const text=(x,y,s,c=ink,n=10)=>'<text x="'+x+'" y="'+y+'" font-size="'+n+'" font-weight="650" fill="'+c+'" text-anchor="middle">'+s+'</text>'
const rotate=(a,s,x=108,y=58)=>'<g transform="rotate('+a+' '+x+' '+y+')">'+s+'</g>'
const bars=[24,51,73,42,63,35,52]
const pts=[[26,84],[52,56],[68,67],[84,36],[102,62],[127,45],[159,27],[169,48],[190,24]]
const dots=(size=3,c=green)=>pts.map(([x,y],i)=>dot(x,y,size||[6,10,5,9,13,5,10,6,4][i],c||colors[i%3])).join('')
const matrix=(kind)=>each(28,i=>{
  const x=17+i%7*26,y=15+Math.floor(i/7)*22
  const q=(i*i+Math.floor(i/5)*3)%5
  if(kind==='punch')return dot(x+12,y+10,q*1.7+2,[green,purple][i%2])
  if(kind==='access')return rect(x,y,23,18,q===0?lilac:pale)+text(x+11,y+13,q===0?'×':'✓',q===0?purple:green,12)
  return rect(x,y,23,19,[pale,mint,'#47ab8a','#288977','#16594d'][q])
})
const tree=(org=false)=>line('M108 29V38H53V52M108 38H163V52M53 66V76H29V88M53 76H77V88M163 66V76H139V88M163 76H187V88',ink)+
  [[108,20],[53,57],[163,57],[29,94],[77,94],[139,94],[187,94]].map(([x,y],i)=>org?rect(x-19,y-10,38,20,i===0?green:i<3?purple:mint,5)+dot(x,y-3,3,'white')+rect(x-6,y+2,12,4,'white'):dot(x,y,10,i===0?green:i<3?purple:mint)).join('')
const ring=hole=>path('M108 58V12A46 46 0 0 1 142 89Z',green)+path('M108 58L142 89A46 46 0 0 1 64 45Z',purple)+path('M108 58L64 45A46 46 0 0 1 108 12Z',gold)+(hole?dot(108,58,hole,'#f7faf8'):'')
const trend='M16 87L47 57L77 70L106 28L137 50L168 46L200 17'
const islands=path('M45 19L84 10L103 21L126 14L184 31L170 47L178 64L150 71L136 98L104 90L76 105L63 77L27 65L38 40Z',pale,mint,1.5)
const labels=(a,b,c)=>text(45,29,a,green)+text(109,29,b,purple)+text(172,29,c,green)
const arcs=()=>line('M28 91Q70 -31 113 91M75 91Q129 -57 187 91',purple,3)+line('M28 91Q108 -71 187 91M75 91Q109 15 147 91',green,3)+each(5,i=>dot(28+40*i,91,7,colors[i%3]))
const arrow=(x,y,n=20)=>line('M'+x+' '+y+'h'+n+'l-5 -4m5 4l-5 4',ink)
const chain=(c=green)=>each(3,i=>rect(14+i*67,42,52,33,i===1?purple:c,6)+text(40+i*67,63,i+1,'white',13)+(i<2?arrow(66+67*i,58,14):''))
const triad=(a,b,c)=>each(3,i=>rect(12+68*i,37,55,44,[pale,lilac,pale][i],6)+text(39+68*i,62,[a,b,c][i])+(i<2?arrow(67+68*i,59,12):''))
const graph=()=>line('M23 52L79 20L119 79L184 26L191 86L119 79L23 52L67 94L79 20L184 26M67 94L119 79',mint,3)+
  [[23,52],[79,20],[119,79],[184,26],[191,86],[67,94]].map(([x,y],i)=>dot(x,y,i===2?12:8,colors[i%3])).join('')
const layered=(lift=0)=>each(3,i=>path('M37 '+(78-i*(17+lift))+'l66 -22l75 20l-66 24Z',[purple,green,mint][i],'white',1.5))
function marks(id){
  switch(id){
    case 'bar':case 'barplot':case 'histogram':
      return (id==='histogram'?[12,21,44,75,66,39,23,29,15]:bars).map((h,i)=>rect(16+i*(id==='histogram'?21:27),99-h,id==='histogram'?20:20,h,i===3?purple:green,2)).join('')
    case 'lollipop':return bars.map((h,i)=>rect(25+i*27,98-h,2,h,mint)+dot(26+i*27,98-h,6)).join('')
    case 'density':case 'ridgeline':
      return each(id==='density'?1:3,i=>path('M12 '+(id==='density'?94:57+i*24)+'c23 0 30 -'+(id==='density'?100:52)+' 57 -'+(id==='density'?64:30)+'s37 '+(17-i*18)+' 65 -1S161 '+(id==='density'?57:29)+' 205 '+(id==='density'?94:57+i*24)+'Z',[pale,lilac,mint][i],[green,purple,green][i]))
    case 'boxplot':return each(4,i=>line('M'+(36+48*i)+' 15v85m-9 0h18m-18 -85h18',green)+rect(22+48*i,25+(i*17)%30,28,33,i===2?lilac:mint)+rect(22+48*i,40+(i*17)%30,28,3,ink))
    case 'violin':return each(4,i=>path('M'+(37+47*i)+' 10c-3 21 -24 25 -'+(8+i*2)+' 49s-7 28 '+(8+i*2)+' 46c15 -18 -7 -24 '+(8+i*2)+' -46s-5 -28 -'+(8+i*2)+' -49Z',i===2?lilac:pale,i===2?purple:green)+dot(37+47*i,37+i*10,3,ink))
    case 'joint':return dots()+bars.map((v,i)=>rect(24+25*i,17-v*.18,20,v*.18,mint,1)+rect(4,23+11*i,v*.18,8,purple,1)).join('')
    case 'pca':return line('M12 58H204M108 10V106',mint)+dots(4,null)+line('M108 58L145 21m-7 0h7v7M108 58L60 31m6 -1l-6 1l2 6',ink)
    case 'scatter':return dots(4)
    case 'groupedscatter':return dots(4,null)+each(6,i=>dot(35+24*i,32+11*i,4,purple))
    case 'scatter3d':return line('M19 19V81L143 108L198 73M19 81L70 53L198 73V17M19 19L70 4L198 17M70 4V53',mint)+dots(4,null)
    case 'surface':return each(8,i=>path('M12 '+(37+i*7)+'q26 -24 60 0t70 -11t57 0v6q-29 -36 -57 0t-70 11t-60 0Z',i<4?mint:lilac,i<4?green:purple,1.3))
    case 'bubble':return dots(0,null)
    case 'connectedscatter':return line('M26 84L52 56L102 62L68 67L84 36L127 45L159 27L169 48L190 24')+dots(4,purple)
    case 'density2d':return each(4,i=>'<ellipse transform="rotate(-25 109 57)" cx="109" cy="57" rx="'+(80-i*21)+'" ry="'+(32-i*8)+'" fill="'+[pale,mint,green,ink][i]+'"/>')
    case 'heatmap':case 'punch':return matrix(id)
    case 'correlogram':return each(25,i=>dot(60+24*(i%5),16+Math.floor(i/5)*21,i%6===0?10:3+(i*5)%7,i%6===0?ink:i%2?mint:purple))
    case 'spider':case 'radar':return each(5,i=>rotate(i*72,line('M108 58V8',mint)))+path('M108 12L147 46L124 82L81 95L92 52Z',pale,green)+line('M108 36L134 50L137 98L94 78L64 44Z',purple,3)
    case 'parallel':return each(5,i=>rect(18+44*i,13,2,90,mint))+each(4,i=>line('M'+Array.from({length:5},(_,j)=>[19+j*44,19+(i*23+j*j*41+i*j*7)%78].join(' ')).join('L'),colors[i],2.5))
    case 'wordcloud':return text(106,67,'Forest',green,32)+text(135,35,'River',purple,18)+text(66,91,'Grove',ink,19)+text(55,32,'Trail',ink,15)+text(143,88,'Meadow',green,13)
    case 'circularbarplot':case 'polar':return each(18,i=>rotate(20*i,rect(104,64,8,12+bars[i%7]*.45,colors[i%3],1)))+dot(108,58,15,'#f7faf8')
    case 'treemap':return rect(16,14,93,89,green)+rect(112,14,87,38,purple)+rect(112,55,47,48,mint)+rect(162,55,37,48,gold)
    case 'venn':return '<g fill-opacity=".55">'+dot(83,58,45,mint)+dot(132,58,45,purple)+'</g>'
    case 'pie':return ring(0)
    case 'donut':return ring(25)
    case 'sunburst':return ring(0)+dot(108,58,27,pale)+dot(108,58,12,green)+line('M108 31V12M81 55L63 54M97 83L91 101M131 71L149 81M128 40L145 29','white',3)
    case 'dendrogram':return line('M21 58H58V32H117V20H190M117 32V44H190M58 58V84H146V72H190M146 84V96H190',green,3)+each(4,i=>dot(190,[20,44,72,96][i],5,purple))
    case 'circularpacking':return dot(108,58,53,pale)+dot(87,48,26,green)+dot(132,41,17,purple)+dot(126,78,22,mint)+dot(89,87,10,gold)
    case 'line':return line(trend,green,4)+dot(200,17,5,purple)
    case 'area':return path(trend+'V100H16Z',pale)+line(trend,green,3)
    case 'stackedarea':case 'streamgraph':return each(3,i=>{
      const base=i=>bars.map((h,j)=>[13+j*31,(id==='streamgraph'?56+(i-1.5)*(11+h*.26):101-i*(10+h*.25))].join(' '))
      return path('M'+base(i).concat(base(i+1).reverse()).join('L')+'Z',[green,mint,purple][i],'white',1)
    })
    case 'smallareas':return each(3,i=>'<g transform="translate(0 '+(i*33+4)+') scale(1 .30)">'+path(trend+'V100H16Z',colors[i])+'</g>')
    case 'map':case 'bubblemap':return islands+[[56,49],[84,30],[74,79],[122,78],[142,34],[160,55]].map(([x,y],i)=>dot(x,y,id==='map'?3:i*1.6+4,colors[i%3])).join('')
    case 'hexbinmap':return islands+each(24,i=>path('M'+(53+(i%6)*18+(Math.floor(i/6)%2)*9)+' '+(30+Math.floor(i/6)*16)+'l8 4v9l-8 4l-8 -4v-9Z',colors[(i*i+Math.floor(i/3))%4],'white',1))
    case 'choropleth':return islands+path('M45 19L84 10L103 21L102 59L38 40Z',mint)+path('M103 21L126 14L184 31L170 47L102 59Z',green)+path('M102 59L150 71L136 98L104 90L76 105Z',purple)
    case 'cartogram':return rect(42,10,45,42,mint)+rect(42,55,63,54,green)+rect(90,14,35,36,gold)+rect(108,53,78,45,purple)+rect(128,29,25,21,green)
    case 'connection':return islands+line('M50 55Q94 -19 165 47M50 55Q104 17 126 84',purple,3)+dot(50,55)+dot(165,47)+dot(126,84)
    case 'network':return graph()
    case 'arc':return arcs()
    case 'chord':return ring(39)+line('M73 34Q119 76 144 32M66 63Q118 34 116 99',mint,9)+line('M106 16Q99 63 149 64M125 21Q88 51 77 87',purple,6)
    case 'bundle':return each(18,i=>rotate(20*i,dot(108,10,4,colors[Math.floor(i/5)])+line('M108 15Q108 50 125 62T108 100',i%2?purple:green,1.4)))
    case 'hive':return each(3,i=>rotate(i*120,line('M108 57V8',ink)+dot(108,21,4,colors[i])+dot(108,39,4,colors[i])+line('M108 21Q113 54 139 76',colors[i],3)))
    case 'sankey':return path('M22 15C77 15 50 30 99 30S148 14 193 14V37C148 37 147 53 99 53S69 38 22 38Z',mint)+path('M22 71C63 71 60 53 99 53S146 75 193 75V91C146 91 148 69 99 69S64 87 22 87Z',lilac)+rect(16,15,9,23)+rect(16,71,9,16,purple)+rect(95,29,10,41,ink)+rect(190,14,9,23)+rect(190,75,9,16,purple)

    case 'grouped':case 'stacked':return each(4,i=>each(3,j=>rect(18+i*47+(id==='grouped'?11*j:0),99-(id==='grouped'?bars[i+j]:bars.slice(i,i+j+1).reduce((s,n)=>s+n,0)*.45),id==='grouped'?10:32,id==='grouped'?bars[i+j]:bars[i+j]*.45-1,colors[j],1)))
    case 'architecture':return line('M59 56H124M124 28V87M124 28H157M124 87H157',ink)+rect(14,40,52,32,green)+rect(84,40,32,32,purple)+rect(148,12,52,32,mint)+rect(148,71,52,32,mint)
    case 'architecture-delta':return text(50,16,'Before')+text(166,16,'After')+rect(20,26,58,20,mint)+rect(20,80,58,20,green)+line('M49 46V80M165 46V80')+rect(136,26,58,20,mint)+rect(136,80,58,20,green)+rect(136,53,58,20,purple)+arrow(91,62,29)
    case 'it-state':return labels('Sales','Office','Service')+each(3,i=>rect(17+64*i,36,55,62,pale)+each(2+i%2,j=>rect(24+64*i,43+j*17,41,12,colors[(i+j)%3])))
    case 'flowchart':return rect(12,45,40,25)+arrow(52,57,18)+path('M70 57L98 27L126 57L98 87Z',lilac,purple)+line('M126 57H140V24H161M140 57V91H161',ink)+rect(160,12,42,24,mint)+rect(160,79,42,24,gold)
    case 'sequence':return each(3,i=>rect(35+i*72,24,2,79,mint)+rect(15+i*72,8,42,20,colors[i]))+arrow(36,42,72)+arrow(108,60,72)+line('M180 80H36l7 5m-7 -5l7 -5',purple)
    case 'state':return line('M28 58Q108 -23 188 58Q108 141 28 58',green)+line('M112 13l7 5l-7 5M104 92l-7 6l7 5')+dot(34,58,19,mint)+dot(181,58,19,purple)+arrow(57,58,101)
    case 'er':case 'uml-class':case 'db-schema':return each(2,i=>rect(12+119*i,17,73,83,pale)+rect(12+119*i,17,73,22,i?purple:green)+text(49+119*i,32,i?'Book':'Loan','white')+
      (id==='uml-class'?text(48+119*i,57,i?'title':'due')+line('M'+(13+i*119)+' 68h70',mint)+text(49+i*119,85,i?'read()':'close()'):each(3,j=>rect(23+i*119,48+j*16,50-j*9,6,i?purple:green)))+
      (id==='db-schema'?text(19+i*119,56,i?'K':'F',ink,8):''))+line(id==='uml-class'?'M85 48H118l-7 -6v12l7 -6':'M85 52H104V68H131l-7 -5m7 5l-7 5',ink)+(id==='er'?text(96,46,'1')+text(117,84,'N'):'')
    case 'steps':return chain()
    case 'timeline':return line('M10 58H206M30 58V28M75 58V88M117 58V28M180 58V88')+each(4,i=>dot([30,75,117,180][i],58,6,colors[i])+rect([10,55,97,160][i],i%2?83:15,40,16,colors[i]))
    case 'git-graph':return line('M19 36H199',green,3)+line('M48 36L78 81H130L163 36',purple,3)+each(5,i=>dot(19+i*44,36,6))+dot(78,81,6,purple)+dot(130,81,6,purple)
    case 'swimlane':return each(3,i=>rect(10,10+33*i,196,30,[pale,lilac,'#f6e6ce'][i])+rect(22+57*i,15+i*33,47,20,colors[i]))+line('M69 25H85V43M126 58H144V76',ink)
    case 'quadrant':return each(4,i=>rect(16+i%2*94,11+Math.floor(i/2)*48,90,45,[pale,lilac,lilac,pale][i]))+dots()
    case 'loop':return each(4,i=>rotate(i*90,line('M108 14Q153 13 152 58l-5 -7m5 7l4 -7',ink)+dot(108,14,10,colors[i])))+dot(108,58,13,pale)
    case 'nested':return each(3,i=>rect(13+21*i,10+13*i,190-i*42,96-i*26,[pale,mint,green][i],8))
    case 'tree':case 'org-chart':return tree(id==='org-chart')
    case 'layers':return each(3,i=>rect(28,16+30*i,160,26,colors[i]))
    case 'exploded':return layered(5)+line('M103 8V20M111 96V110',ink)
    case 'axonometric-plan':return path('M19 58L110 14L196 54L103 100Z',pale,green)+path('M19 58V41L110 3V14Z',mint)+path('M110 3L196 39V54L110 14Z',green)+line('M65 36L151 76M60 79L151 33',purple,4)
    case 'pyramid':return each(4,i=>path('M'+(21+i*19)+' '+(12+i*24)+'h'+(174-i*38)+'l-16 20h-'+(142-i*38)+'Z',colors[i]))
    case 'waterfall':return rect(17,63,30,40)+rect(55,22,30,41,mint)+rect(93,22,30,17,gold)+rect(131,39,30,12,gold)+rect(169,51,30,52,purple)
    case 'gantt':return each(4,i=>rect(14,15+i*24,188,18,pale)+rect([14,45,77,139][i],15+i*24,[52,78,55,63][i],18,colors[i]))
    case 'high-level':return rect(17,10,182,95,pale,8)+rect(25,17,166,20,green)+each(3,i=>rect(25+56*i,44,54,24,purple))+rect(25,76,166,20,mint)
    case 'process':return triad('Desk','Stock','Ship')+each(3,i=>rect(27+i*68,87,24,7,colors[i]))
    case 'medallion':return triad('Bronze','Silver','Gold')
    case 'data-flow':return triad('Send','Store','Read')+text(74,29,'ID',purple)+text(144,29,'Data',purple)
    case 'dp-integration':return line('M53 22H66V94H53M53 58H160M160 22H149V94H160',ink)+each(3,i=>rect(12,12+i*36,42,20,mint)+rect(161,12+i*36,42,20,purple))+rect(83,33,50,50,green,12)
    case 'dp-security-matrix':return matrix('access')
    case 'fishbone':return line('M14 58H168')+each(3,i=>line('M'+(24+i*43)+' 25l25 33l-25 33',purple,3)+dot(24+i*43,25,6,mint)+dot(24+i*43,91,6,mint))+rect(164,42,41,32)
    case 'wardley':return line('M17 11V101H201M17 11l-4 7m4 -7l4 7M201 101l-6 -4m6 4l-6 4',ink)+line('M47 19L89 53L136 37L165 82M89 53L165 82',mint,3)+dot(47,19,7)+dot(89,53,7,purple)+dot(136,37,7)+dot(165,82,7,purple)
    case 'kanban':return each(3,i=>rect(12+66*i,10,59,96,pale)+rect(12+66*i,10,59,12,colors[i])+each(3-i,j=>rect(19+66*i,30+j*25,44,19,'white')+rect(24+66*i,37+j*25,25,4,colors[i])))
    case 'journey':return each(5,i=>rect(13+39*i,13,34,17,[green,purple][i%2]))+line('M30 62L69 91L108 71L147 51L186 61',purple,3)+each(5,i=>dot(30+39*i,[62,91,71,51,61][i],7,green))
    case 'service-blueprint':return each(4,i=>each(3,j=>rect(15+48*i,[14,40,80][j],41,19,[green,mint,purple][j])))+line('M13 69H205',ink)
    case 'deployment':return each(2,i=>rect(10+101*i,14,94,88,i?lilac:pale,9)+rect(17+101*i,25,80,66,i?purple:green,6)+each(3,j=>rect(25+101*i,35+j*17,64,12,'white')))
    case 'dependency':case 'schedule-network':return line('M29 57L98 22L182 57L98 93L29 57',green,3)+each(4,i=>dot([29,98,182,98][i],[57,22,57,93][i],14,colors[i])+text([29,98,182,98][i],[61,26,61,97][i],id==='dependency'?'ABCD'[i]:[3,2,1,4][i]+'d',i<2?'white':ink))
    case 'story-map':return each(5,i=>rect(13+39*i,11,34,22,green)+each(1+i%3,j=>rect(13+39*i,41+22*j,34,18,j?lilac:mint)))+line('M10 61H205',purple)
    case 'sbgn':return dot(26,58,18,mint)+arrow(44,58,46)+rect(91,42,32,32,ink,0)+arrow(123,58,46)+dot(187,58,18,purple)
    case 'requirement-traceability':return each(3,i=>rect(16,11+i*36,42,23,mint)+line('M58 '+(22+i*36)+'L88 '+(i===2?84:33))+ (i<2?rect(88,22+i*51,40,23,green)+rect(159,11+i*36,42,23,lilac)+line('M128 33L159 '+(22+i*36),purple):text(178,98,'?',purple,18)))
    case 'event-modeling':return triad('Act','Event','View')
    case 'unit-grid':return each(100,i=>rect(59+i%10*10,9+Math.floor(i/10)*10,8,8,i<68?green:pale,2))
    case 'packet-structure':return rect(16,30,42,32,purple)+rect(60,30,42,32,mint)+rect(104,30,96,32,green)+rect(16,64,184,32,pale)+text(22,23,'0')+text(65,23,'4')+text(109,23,'8')+text(190,23,'15')
    case 'procedure-chart':return line('M30 58H183',ink)+dot(30,58,16,green)+rect(67,42,32,32,purple,1)+path('M115 42h12a16 16 0 0 1 0 32h-12Z',gold)+path('M164 41h37l-18 35Z',mint)
    case 'slope':case 'bump':return each(3,i=>line('M26 '+(21+35*i)+(id==='slope'?'L190 '+(22+(i+1)%3*35):'L108 '+(21+(i+1)%3*35)+'L190 '+(21+(i+2)%3*35)),colors[i],3)+dot(26,21+35*i,5,colors[i])+dot(190,21+(i+(id==='slope'?1:2))%3*35,5,colors[i]))
    case 'beeswarm':return each(12,i=>each(1+Math.round(5*Math.sin(i/11*Math.PI)),j=>dot(26+i*15,58+(j-Math.round(5*Math.sin(i/11*Math.PI))*.5)*12,5,colors[i%3])))
    default:throw Error('Unknown illustration '+id)
  }
}
export function sketch(id){
  return '<svg aria-hidden="true" viewBox="0 0 216 116" fill="none" stroke-linejoin="round" stroke-linecap="round">'+marks(id)+'</svg>'
}
