export const questions = {
  'spark-trend': 'Spot the trend',
  'spark-volume': 'Compare volume',
  'spark-target': 'Check against target',
  'spark-deviation': 'Measure the gap',
  'spark-streak': 'Find streaks'
}

function sample(id, name, subject, columns, data, period) {
  const [time, series, value, target] = columns
  const rows = data.flatMap(([key, goal, values]) => values.map((v,i)=>({
    [time]:period(i), [series]:key, [value]:v, [target]:Array.isArray(goal)?goal[i]:goal
  })))
  const by=' by '+series.toLowerCase()
  const benchmark=target==='Conceded'?'goals conceded':target.toLowerCase()
  const titles=[subject+by,value+' per '+(time==='Date'?'day':time.toLowerCase())+by,
    value+' vs. '+benchmark,(id==='matches'?'Goal difference':'Distance from '+benchmark)+by,
    (id==='matches'?'Winning and losing streaks':'Runs above or below '+benchmark)+by]
  const views = Object.entries(questions).map(([intent,label],i)=>({
    intent,label,fields:{time,series,value,target},facts:['additive'],
    title:titles[i]
  }))
  return {id,name,rows,views,unit:value}
}
const day = (index,interval=1)=>new Date(Date.UTC(2026,3,1+interval*index)).toISOString().slice(0,10)

export const sparkSamples = [
  sample('orders','Daily store orders','Daily orders',['Date','Store','Orders','Goal'],[
    ['Harbor',80,[46,51,48,60,58,64,52,58,69,72,64,78,72,83,88,78,81,93,89,96,104]],
    ['Midtown',75,[92,85,94,81,77,86,72,79,74,83,78,65,71,62,55,68,63,53,61,49,55]],
    ['Riverside',65,[59,68,57,64,73,60,70,59,62,71,63,56,66,61,71,60,69,59,65,58,65]],
    ['West End',60,[40,51,63,68,86,90,81,76,61,45,38,50,44,62,76,81,90,79,76,71,66]],
    ['Uptown',55,[66,59,63,55,47,51,38,32,43,39,44,52,50,62,67,56,63,70,66,83,88]]
  ],i=>day(i)),
  sample('signups','Weekly signups','Signups',['Week','Channel','Signups','Target'],[
    ['Search',[50,50,50,50,60,60,60,60,70,70,70,70],[51,54,49,57,64,61,73,64,55,63,72,83]],
    ['Social',[40,40,40,40,40,40,40,40,45,45,45,45],[44,52,50,43,null,40,36,34,47,38,37,41]],
    ['Referral',[20,20,20,20,20,20,25,25,25,25,25,25],[11,15,12,20,18,23,21,26,33,31,28,34]],
    ['Email',[15,15,15,15,15,15,15,15,20,20,20,20],[15,18,11,13,18,24,12,14,21,18,23,null]]
  ],i=>day(i,7)),
  sample('matches','Match results','Goals',['Match','Team','Goals','Conceded'],[
    ['Kestrels',[2,1,3,1,2,0,4,2,1,0,2,1],[1,1,2,3,2,2,1,1,3,1,3,2]],
    ['Foxes',[1,0,1,3,2,0,0,1,3,2,1,2],[2,2,1,3,1,1,3,2,1,1,0,1]],
    ['Otters',[2,1,2,1,1,2,4,1,0,3,1,2],[2,3,1,0,2,3,1,2,1,1,3,2]],
    ['Herons',[0,2,1,0,2,1,0,1,1,2,2,1],[3,3,4,0,1,3,2,2,2,0,2,3]]
  ],i=>i+1)
]
