import {examples,prompts,prepare,decisionInput,followups} from './chat-logic.mjs'
import {writeFileSync,readFileSync} from 'node:fs'
const requests=[]
for(const demo of examples){
  const firstQuestion=demo===examples[0]?prompts.goal:demo.question
  const first=prepare({},firstQuestion,demo.rows)
  const qs=new Set([firstQuestion,...followups(first.state)])
  if(demo===examples[0])for(const k of ['goal','limits','alerts','spark','gap','streak'])qs.add(prompts[k])
  for(const question of qs){
    const item=decisionInput(prepare({},question,demo.rows))
    if(item&&!requests.some(r=>r.question===question))requests.push({...item,id:'chat'+requests.length})
  }
}
if(process.argv[3]&&process.argv[4]){
  const [a,b]=process.argv.slice(2,4).map(file=>JSON.parse(readFileSync(file,'utf8')))
  if(a.reversed||!b.reversed||a.version!=='chat-1'||b.version!==a.version||a.revision!==b.revision)throw Error('Incompatible runs')
  const recordings=requests.map(({id,question,choice})=>({question,choice,original:a.predictions[id],reversed:b.predictions[id]}))
  if(recordings.some(r=>!r.original||!r.reversed))throw Error('Incomplete runs')
  writeFileSync(process.argv[4],JSON.stringify({model:a.model,revision:a.revision,laya:a.laya,recordings},null,2)+'\n')
}else{
  writeFileSync(process.argv[2]??'choices.json',JSON.stringify({schema:'vizintent-choices/1',version:'chat-1',requests}))
}
console.log('Prepared',requests.length,'chat decisions')
