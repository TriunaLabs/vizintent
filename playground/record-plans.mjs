import {readFileSync,writeFileSync} from 'node:fs'
import {checkedRows} from '../skills/vizintent/scripts/sources.mjs'
import {ollamaPlanner,planValidator} from '../skills/vizintent/scripts/planner.mjs'
const columns=checkedRows(JSON.parse(readFileSync(new URL('./shop.json',import.meta.url))))
const questions=["Which region generated the most revenue?","Show total revenue by month.","Only include the West region.","Use a sparkline for that trend.","Compare total orders by region.","What is the average revenue per region?"]
const planner=ollamaPlanner({model:'qwen2.5:7b',fetch:(url,o)=>{
 const req=JSON.parse(o.body)
 Object.assign(req.options,{num_ctx:2048,num_gpu:0})
 return fetch(url,{...o,body:JSON.stringify({...req,keep_alive:'2m'})})
}})
const entries=[]
for(const [i,question] of questions.entries()){
 const previous=(i>0&&i<4)?entries[i-1]:undefined
 const plan=planValidator.parse(await planner({columns,question,previous},AbortSignal.timeout(160000)))
 console.log(JSON.stringify(plan))
 entries.push({question,plan})
 writeFileSync(process.argv[2]||'plans.json',JSON.stringify(entries,null,2)+'\n')
}
