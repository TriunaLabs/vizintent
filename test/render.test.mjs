import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mappingCatalog,mappingExample,specify,render,visualize,serialize,parseSpec } from 'vizintent'
import { sets } from '../playground/samples.mjs'

test('render all catalog specs directly from mapped values with renamed columns',()=>{
  for (const rule of mappingCatalog()){
    const sample=mappingExample(rule.shape)
    const fields=Object.fromEntries(Object.keys(sample.fields).map(k=>[k,'column '+k]))
    const data=sample.rows.map(row=>Object.fromEntries(Object.keys(fields).map(k=>[fields[k],row[k]])))
    const spec=specify({mapping:rule.shape,fields,data,facts:sample.facts,prefer:rule.id})
    const svg=render(spec,data)
    assert.match(svg,/^<svg .*<desc>.*<\/desc>.*<text /s,rule.key)
    assert.doesNotMatch(svg,/undefined|NaN|Infinity/,rule.key)
  }
})

test('server rendering covers the original selector families',()=>{
  for(const [family,sources] of Object.entries(sets))for(const source of sources)for(const view of source.views){
    const {intent,fields,facts,prepare}=view
    if(intent==='allowed-transitions' && source.id==='logs') continue
    const data=view.rows??(prepare?prepare(source.rows):source.rows)
    const request={...intent==='auto'?{family}:{intent},fields,facts,data}
    const spec=specify(request)
    const output=render(spec,data)
    assert.match(output,/^<svg .*<title>.*<desc>/s,source.id+' '+intent)
  }
})

test('metadata plans render real records, overrides, safe labels and only selected columns',()=>{
  const fields={category:'Name',value:'Units'}
  const input={intent:'compare',fields,title:'</title><script>alert(1)</script>',width:510,
    accessibility:{shortDescription:'Sales & totals',longDescription:'A < B & C'}}
  const plan=parseSpec(serialize(specify(input),'yaml'))
  const data=[{Name:'<img onerror=alert(1)>',Units:30,hidden:'PRIVATE'},{Name:'West',Units:16}]
  const html=render(plan,data,{format:'html'})
  assert.match(html,/<title>Sales &amp; totals<\/title><desc>A &lt; B &amp; C/)
  assert.match(html,/<td>West<\/td><td>16<\/td>/)
  assert.match(html,/width="510"/)
  assert.doesNotMatch(html,/<script|<img|PRIVATE|hidden/)
  assert.equal(render(plan,data),visualize({...input,data,output:'svg'}))
  assert.throws(()=>render(plan,[{Name:'West',Units:'abc'}]))
  assert.throws(()=>render(plan,[]))
  assert.throws(()=>render({...plan,encoding:{x:'hidden'}},data))
})

test('fresh data changes geometry and accessible summaries',()=>{
  const request={mapping:'charts/three',fields:{x:'a',y:'b',size:'c'},facts:['volume']}
  const plan=specify(request)
  const data=[{a:2,b:8,c:60},{a:9,b:4,c:16},{a:5,b:2,c:30}]
  const original=render(plan,data)
  data[1].c=44
  const revised=render(plan,data)
  assert.notDeepEqual(original.match(/<circle[^>]+>/g),revised.match(/<circle[^>]+>/g))
  assert.match(revised,/range for c is 30 to 60/)
})

test('text descriptions use actual ordered readings only after binding data',()=>{
  const input={family:'sparklines',fields:{time:'day',value:'orders',target:'goal'}}
  const plan=specify(input)
  const data=[{day:'2026-04-02',orders:1234,goal:900},{day:'2026-04-01',orders:32,goal:90}]
  assert.doesNotMatch(plan.accessibility.longDescription,/final target/)
  const svg=render(plan,data)
  assert.match(svg,/orders measured 32 on 2026-04-01 and 1,234 on 2026-04-02/)
  assert.match(svg,/final target was 900/)
  assert.equal(data[0].orders,1234)
})
