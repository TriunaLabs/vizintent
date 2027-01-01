import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { lint, checkAccessibility, contrastRatio, checkContrast, createVizIntent, specify, serialize, parseSpec,
  render, validate, parseRules, mappingCatalog, mappingExample } from 'vizintent'
import {goalBars,goalRequest} from '../examples/goal-bars.mjs'

const {data}=goalRequest
const spec=specify(goalRequest)
const ids=r=>r.findings.map(f=>f.id)
const rule={id:'org.limit',severity:'warning',metric:'rows',op:'gt',value:3,message:'Many rows',fix:'Reduce rows.'}
const contrast={foreground:'#777',background:'#fff',role:'text'}

test('WCAG sRGB thresholds use unrounded contrast and distinguish graphics from text',()=>{
  assert.equal(contrastRatio('#000','#fff'),21)
  assert.equal(contrastRatio('#abc','#aabbcc'),1)
  assert.equal(checkContrast(contrast).passes,false)
  assert.equal(checkContrast({...contrast,foreground:'#767676'}).passes,true)
  assert.equal(checkContrast({...contrast,role:'graphic'}).minimum,3)
  assert.equal(checkContrast({...contrast,role:'large-text'}).passes,true)
  assert.equal(checkContrast({...contrast,foreground:'#959595',role:'graphic'}).passes,false)
  assert.throws(()=>contrastRatio('#f008','#fff'))
  assert.throws(()=>checkContrast({...contrast,role:'large-ish'}))
})

test('inspect the SVG and HTML export and keep human checks separate',()=>{
  const actual=checkAccessibility(spec,data)
  assert.equal(actual.artifact,'html')
  assert(actual.ok && actual.summary.review>0)
  assert.equal(actual.summary.warning,0)
  const broken=checkAccessibility(spec,data,{artifact:'<html><body><svg></svg><table></table></body></html>',contrast:[contrast]})
  assert(!broken.ok)
  for(const id of ['svg.name','svg.description','svg.role','table.headers','html.title','html.language','contrast.text'])
    assert(ids(broken).includes('accessibility.'+id),id)
  assert.equal(checkAccessibility(spec,undefined,{artifact:render(spec,data)}).artifact,'svg')
  const bad=lint({...spec,accessibility:{shortDescription:'',longDescription:''}},data)
  assert(ids(bad).includes('accessibility.text.name'))
  assert(ids(bad).includes('accessibility.text.detail'))
  assert(ids(lint({...spec,accessibility:{shortDescription:'Chart',longDescription:'Chart'}})).includes('accessibility.text.generic'))
})

test('rules can be data-only, scoped to a family and reused with metadata alone',()=>{
  const meta=specify({family:'charts',fields:goalRequest.fields})
  assert.equal(lint(meta).artifact,'none')
  assert(ids(lint(meta)).includes('data.unverified'))
  assert(!ids(lint(meta,undefined,{rules:[rule]})).includes('custom.org.limit'))
  assert(ids(lint(spec,data,{rules:[rule]})).includes('custom.org.limit'))
  assert(!ids(lint(spec,data,{rules:[{...rule,family:'diagrams'}]})).includes('custom.org.limit'))
  assert.throws(()=>parseRules([rule,rule]))
  assert.throws(()=>parseRules([{...rule,check:'arbitrary'}]))
  assert.throws(()=>parseRules([{...rule,metric:'bogus'}]))
})

test('quality checks detect sparse data, stale plans and duplicate periods',()=>{
  assert(ids(lint(spec,data.slice(1))).includes('data.row-count'))
  const samples=[{time:1,value:1},{time:2,value:null},{time:3,value:3}]
  const plan=specify({intent:'trend',fields:{time:'time',value:'value'},rows:samples})
  assert(ids(lint(plan,samples)).includes('data.missing'))
  assert(!lint(plan,[...samples,samples[0]]).ok)
  assert(!lint({...plan,encoding:{bad:'fake'}},samples).ok)
})

test('custom policies and trusted hooks are isolated and cannot weaken built-ins',()=>{
  const app=createVizIntent(), other=createVizIntent()
  const remove=app.registerRule({id:'test.rule',check:ctx=>{
    ctx.rows[0].Store='changed'
    return {severity:'error',message:'Stop',fix:'Check'}
  }})
  assert.throws(()=>app.registerRule({...rule,id:'test.rule'}))
  const report=app.lint(spec,data)
  assert(!report.ok && ids(report).includes('custom.test.rule'))
  assert.equal(data[0].Store,'North')
  assert(other.lint(spec,data).ok)
  assert(remove())
  app.registerRule({...rule,id:'test.rule'})
  assert(!remove())
  assert(!app.lint(spec,data,{contrast:[contrast]}).ok)
})

test('registered preferences only promote supported candidates',()=>{
  const app=createVizIntent()
  const original=app.recommend(goalRequest).recommendation.id
  app.registerPreference({id:'team.design',family:'charts',prefer:'bar',reason:'Labels need space.'})
  const spec=app.specify(goalRequest)
  assert.equal(spec.visualization.id,'bar')
  assert.match(spec.decision.reasons[0],/team.design/)
  assert.equal(app.specify({...goalRequest,prefer:original}).visualization.id,original)
  assert.throws(()=>app.specify({...goalRequest,prefer:'donut'}))
  const fresh=createVizIntent()
  fresh.registerPreference({id:'team.pie',prefer:'donut',reason:'Use shares.'})
  assert.equal(fresh.specify(goalRequest).visualization.id,original)
})

test('visual plugins participate in ranking, metadata, validation, export and review',()=>{
  const app=createVizIntent()
  const off=app.registerVisualization(goalBars)
  assert.throws(()=>app.registerVisualization(goalBars))
  assert.throws(()=>app.registerVisualization({...goalBars,id:'line'}))
  app.registerPreference({id:'org.goals',prefer:goalBars.id,reason:'Show targets.'})
  const choice=app.recommend(goalRequest)
  assert.equal(choice.recommendation.id,goalBars.id)
  const plan=app.specify({...goalRequest,data:undefined})
  assert.equal(plan.plugin.version,'1.0.0')
  assert.equal(plan.data.mode,'metadata')
  assert.equal(validate(plan,data).valid,false)
  assert(app.validate(plan,data).valid)
  assert(!app.validate({...plan,plugin:{...plan.plugin,version:'2'}},data).valid)
  assert(!app.validate({...plan,encoding:{...plan.encoding,target:'Orders'}},data).valid)
  const yaml=app.serialize(plan,'yaml')
  assert.throws(()=>parseSpec(yaml))
  assert.deepEqual(app.parseSpec(yaml),plan)
  const html=app.render(plan,data,{format:'html'})
  assert(html.includes('<table>') && html.includes('86 / 90'))
  assert(app.lint(plan,data).ok)
  assert.equal(app.checkAccessibility(plan,data).artifact,'html')
  assert(app.render(plan,[{...data[0],Store:'<script>'}]).includes('&lt;script&gt;'))
  assert.throws(()=>app.render(plan,[{...data[0],Goal:-1}]))
  assert.throws(()=>app.render(plan,[{...data[0],Goal:'11'}]))
  const missing={...goalRequest,fields:{value:'Orders',category:'Store'}}
  assert.notEqual(app.recommend(missing).recommendation.id,goalBars.id)
  assert.throws(()=>app.specify({...missing,prefer:goalBars.id}))
  off()
  assert.throws(()=>app.render(plan,data))
})

test('plugins require explicit evidence, enforce version and reject unsafe output',()=>{
  const app=createVizIntent()
  app.registerVisualization({...goalBars,requires:['comparable'],render:()=>({height:4,marks:[{type:'script'}]})})
  const missing={...goalRequest,prefer:goalBars.id}
  assert.throws(()=>app.specify(missing))
  const plan=app.specify({...missing,facts:['comparable']})
  assert.throws(()=>app.render(plan,data))
  assert(!app.lint(plan,data).ok)
})

test('all existing mappings still round trip and lint without structural failures',()=>{
  for(const rule of mappingCatalog()){
    const input=mappingExample(rule.shape)
    const spec=specify({...input,prefer:rule.key})
    const plan=parseSpec(serialize({...spec,engine:'0.6.0'}))
    const r=lint(plan,input.rows)
    assert(r.ok,rule.key+' '+JSON.stringify(r.findings.filter(f=>f.severity==='error')))
  }
})

test('CI exit codes for lint, strict, WCAG and invalid settings',()=>{
  const exec=(args,input=goalRequest)=>spawnSync(process.execPath,['skills/vizintent/scripts/cli.mjs',...args,'-'],{input:JSON.stringify(input),encoding:'utf8'})
  const flags=['--lint','--rules=examples/policies/report.json']
  const ok=exec(flags)
  assert.equal(ok.status,0,ok.stderr)
  assert(ids(JSON.parse(ok.stdout)).includes('custom.team.source'))
  assert.equal(exec([...flags,'--strict']).status,1)
  assert.equal(exec(['--wcag'],spec).status,0)
  assert.equal(exec(['--lint'],{...spec,accessibility:{}}).status,1)
  assert.equal(exec(['--lint','--no-such-option']).status,2)
})

test('diagram and sparkline review covers ambiguous ordering and independent scales',()=>{
  const tasks=[{step:'Ship',order:1},{step:'Pack',order:1}]
  const taskPlan=specify({family:'diagrams',data:tasks})
  assert(ids(lint(taskPlan,tasks)).includes('visualization.step-order'))
  const readings=[{series:'a',time:1,value:5},{series:'a',time:2,value:7},{series:'b',time:1,value:100},{series:'b',time:2,value:70}]
  const spark=specify({family:'sparklines',scale:'independent',data:readings})
  assert(ids(lint(spark,readings)).includes('visualization.independent-scales'))
})
test('invalid claims and mark attributes cannot be supplied through a plugin plan',()=>{
  const app=createVizIntent()
  app.registerVisualization({...goalBars,render:()=>({height:50,marks:[{type:'text',x:4,y:12,fill:'#000',text:'name',onload:'test'}]})})
  const p=app.specify({...goalRequest,prefer:goalBars.id})
  assert.throws(()=>app.render(p,data))
  assert.throws(()=>app.serialize({...p,plugin:{...p.plugin,version:'2'}}))
})
