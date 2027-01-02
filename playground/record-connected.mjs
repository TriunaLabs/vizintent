import {readFileSync,writeFileSync} from 'node:fs'
import {createConversation,tableSource} from '../skills/vizintent/scripts/conversation.mjs'
import {laya} from '../skills/vizintent/scripts/ranking.mjs'
const origin='http://127.0.0.1:'+(process.argv[3]||4187)
const plans=JSON.parse(readFileSync(process.argv[2],'utf8')).slice(0,6)
const rows=JSON.parse(readFileSync(new URL('./shop.json',import.meta.url)))
const entries=[]
let record
const chat=createConversation({
  sources:[tableSource('shop',rows)],
  planner:ctx=>{
    record.previous=ctx.previous?.question
    return record.plan
  },
  ranker:laya(async(question,choice)=>{
    const r=await fetch(origin+'/_laya/rank',{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify({question,choice})})
    if(!r.ok)throw Error('Check local LAYA')
    record.choice=choice
    record.answer=await r.json()
    return record.answer
  })
})
for(const [i,{question,plan}] of plans.entries()){
  if(!i||i>=4)chat.reset()
  record={question,plan}
  const result=await chat.send(question)
  if(result.status!=='rendered')throw Error(result.text)
  console.log(i,result.engine,result.chosen.title,result.text,result.comparison.results[0].status)
  if(['error','timeout','invalid'].includes(result.comparison.results[0].status))throw Error('Check local LAYA')
  entries.push(record)
}
writeFileSync(new URL('./connected-recordings.json',import.meta.url),JSON.stringify(entries,null,2)+'\n')
