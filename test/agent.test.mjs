import {test} from 'node:test'
import assert from 'node:assert/strict'
import { callTool, functionTools, listTools, invokeTool } from 'vizintent/agent'
import { mappingCatalog, mappingExample, specify } from 'vizintent'
import { createMcpServer } from 'vizintent/mcp'
import { readFileSync } from 'node:fs'

const data=[{month:'2026-01-01',total:30,private:'INTERNAL'},{month:'2026-02-01',total:51,private:'INTERNAL'}]
const request={intent:'trend',fields:{time:'month',value:'total'},data}

test('agent tools are discoverable and safe to copy, and package versions agree',()=>{
  const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
  assert.equal(specify(request).engine,pkg.version)
  const tools=listTools(),fns=functionTools()
  assert.equal(new Set(tools.map(t=>t.name)).size,9)
  for(const [i,item] of tools.entries()){
    assert.equal(item.inputSchema.additionalProperties,false)
    assert.deepEqual(fns[i].parameters,item.inputSchema)
    assert.equal(fns[i].type,'function')
  }
  tools[0].description='changed'
  assert.notEqual(listTools()[0].description,'changed')
  assert.notEqual(createMcpServer(),createMcpServer())
})

test('a profile can replace records in an agent selection and a portable plan',()=>{
  const profile=callTool('vizintent_profile',{data})
  const input={intent:request.intent,fields:request.fields,profile}
  const rec=callTool('vizintent_recommend',input)
  const {spec,yaml}=callTool('vizintent_specify',{...input,format:'yaml'})
  assert.equal(spec.visualization.id,rec.recommendation.id)
  assert.equal(spec.data.mode,'metadata')
  assert.equal(spec.data.rowCount,2)
  assert(!yaml.includes('INTERNAL'))
  assert(callTool('vizintent_validate',{spec:yaml,data}).valid)
  const changed={...spec,visualization:{...spec.visualization,id:'other'}}
  assert(!callTool('vizintent_validate',{spec:changed}).valid)
  assert.throws(()=>callTool('vizintent_render',{spec:changed,data}))
  const html=callTool('vizintent_render',{spec:yaml,data,format:'html'}).content
  assert.match(html,/<table>/)
  assert(!html.includes('INTERNAL'))
})

test('missing facts preserve a question, an ineligible preference cannot force a plan',()=>{
  const args={intent:'allowed-transitions',fields:{from:'before',to:'after'},facts:['states','observed-events']}
  const r=invokeTool('vizintent_recommend',args)
  assert(!r.isError)
  assert.equal(r.structuredContent.status,'needs-input')
  assert(r.structuredContent.question)
  assert.throws(()=>callTool('vizintent_specify',{...request,prefer:'network'}))
})

test('agents discover the whole mapping catalog and select every example',()=>{
  const entries=[]
  for(let offset=0;offset!==null;){
    const page=callTool('vizintent_catalog',{collection:'mappings',offset,limit:25})
    entries.push(...page.items)
    offset=page.next
  }
  assert.deepEqual(entries,mappingCatalog())
  for(const {key,shape} of entries){
    const {request}=callTool('vizintent_catalog',{example:shape})
    assert.deepEqual(request,mappingExample(shape))
    const result=callTool('vizintent_recommend',{...request,prefer:key})
    assert.equal(result.recommendation.key,key)
  }
})

test('custom JSON rules, accessibility and filtering work with agent input',()=>{
  const {spec}=callTool('vizintent_specify',request)
  const rule={id:'demo.size',metric:'rows',op:'gt',value:1,severity:'warning',message:'Large',fix:'Filter'}
  const report=callTool('vizintent_lint',{spec,data,rules:[rule]})
  assert(report.findings.some(f=>f.id==='custom.demo.size'))
  const r=callTool('vizintent_explore',{types:[],format:'html'})
  assert.equal(r.visible,0)
  assert.equal(r.artifact,undefined)
  assert.throws(()=>callTool('vizintent_explore',{service:'Gateway'}))
  const s=callTool('vizintent_explore',{team:'Data',minutes:{min:10},time:{min:'2026-05-11'}})
  assert(s.visible>0)
  assert.equal(callTool('vizintent_explore',{state:s.state,team:null}).level,'team')
})

test('unknown operations, unsafe keys, invalid values and excessive input fail as tool errors',()=>{
  for(const [name,args] of [
    ['toString',{}],['__proto__',{}],['vizintent_profile',{data:[{nested:{}}]}],
    ['vizintent_profile',{data:[{value:Infinity}]}],['vizintent_profile',{data:Array(2501).fill({x:1})}],
    ['vizintent_profile',{data:[{x:'x'.repeat(262144)}]}],
    ['vizintent_profile',{data:[{constructor:'bad'}]}],['vizintent_profile',{data:[Object.fromEntries(Array.from({length:129},(_,i)=>[i,1]))]}],['vizintent_profile',{data,path:'/tmp/test'}],
    ['vizintent_recommend',{family:'charts',intent:'trend'}],['vizintent_specify',{data,rows:data}],
    ['vizintent_specify',{data,profile:{}}],['vizintent_catalog',{offset:-1}],
    ['vizintent_lint',{spec:{},rules:[{check:'arbitrary'}]}],['vizintent_explore',{state:{schema:'bad'}}]
  ]){
    const r=invokeTool(name,args)
    assert.equal(r.isError,true,name)
    assert(r.content[0].text.length<=600)
    assert.equal(r.structuredContent,undefined)
  }
})
