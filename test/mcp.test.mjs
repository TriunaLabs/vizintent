import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { fileURLToPath } from 'node:url'
import { listTools, functionTools, callTool } from 'vizintent/agent'

const request={family:'charts',fields:{category:'store',value:'orders'},data:[
  {store:'North',orders:23},{store:'West',orders:19},{store:'South',orders:41}
]}

test('MCP client discovers and calls all nine tools over stdio', {timeout:60000}, async()=>{
  const client=new Client({name:'vizintent-verifier',version:'1.0.0'})
  const errors=[]
  client.onerror=err=>errors.push(err.message)
  const cli=process.env.VIZINTENT_TEST_BIN??fileURLToPath(new URL('../skills/vizintent/scripts/mcp-cli.mjs',import.meta.url))
  const transport=new StdioClientTransport({command:process.execPath,args:[cli],stderr:'pipe'})
  try{
    await client.connect(transport)
    assert.equal(client.getServerVersion().version,'0.12.0')
    const {tools}=await client.listTools()
    assert.equal(tools.length,9)
    assert.deepEqual(tools.map(t=>t.name),listTools().map(t=>t.name))
    assert.deepEqual(tools.map(t=>t.name),functionTools().map(t=>t.name))
    assert(tools.every(t=>t.inputSchema.type==='object' && t.outputSchema.type==='object' && t.annotations.readOnlyHint && !t.annotations.openWorldHint))
    const seen=new Set()
    async function run(name,args={}){
      const tool='vizintent_'+name
      const r=await client.callTool({name:tool,arguments:args})
      assert(!r.isError,r.content[0].text.slice(0,300))
      assert.deepEqual(JSON.parse(r.content[0].text),r.structuredContent)
      assert.deepEqual(r.structuredContent,JSON.parse(JSON.stringify(callTool(tool,args))))
      seen.add(tool)
      return r.structuredContent
    }
    const v=await run('catalog')
    assert(v.intents.includes('compare'))
    const p=await run('profile',{data:request.data})
    assert.equal(p.rowCount,3)
    assert(!JSON.stringify(p).includes('North'))
    const rec=await run('recommend',request)
    assert.equal(rec.status,'recommended')
    const {spec,yaml}=await run('specify',{...request,format:'yaml'})
    assert.equal(rec.recommendation.id,spec.visualization.id)
    assert.equal((await run('validate',{spec:yaml,data:request.data})).valid,true)
    const check={spec,data:request.data}
    assert((await run('lint',check)).ok)
    const contrast=[{role:'text',foreground:'#888',background:'#fff'}]
    assert(!(await run('accessibility',{...check,contrast})).ok)
    assert.match((await run('render',check)).content,/<svg/)
    assert.match((await run('render',{...check,format:'html'})).content,/<table>/)
    const first=await run('explore',{types:['Incident'],team:'Payments'})
    assert.equal(first.visible,3)
    const second=await run('explore',{state:first.state,service:'Billing',format:'svg'})
    assert.equal(second.visible,1)
    assert.match(second.artifact.content,/<svg/)
    assert.equal(seen.size,9)
    for(const item of [{name:'vizintent_profile',arguments:{data:[]}},{name:'unsupported',arguments:{}},{name:'vizintent_render',arguments:{url:'example'}}]){
      assert((await client.callTool(item)).isError)
    }
    assert.equal((await run('explore')).visible,55)
    const {resources}=await client.listResources()
    assert.equal(resources.length,2)
    for(const {uri} of resources){
      const {contents}=await client.readResource({uri})
      assert.equal(JSON.parse(contents[0].text).type,'object')
    }
    await assert.rejects(client.readResource({uri:'file:///missing'}))
    const {prompts}=await client.listPrompts()
    assert.equal(prompts.length,2)
    for(const {name} of prompts){
      const r=await client.getPrompt({name,arguments:{question:'Compare orders'}})
      assert.match(r.messages[0].content.text,/Compare orders/)
    }
    await assert.rejects(client.getPrompt({name:prompts[0].name,arguments:{}}))
    assert.deepEqual(errors,[])
  }finally{await client.close()}
})
