import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createVizIntent,diagramTypes,diagramExample,mappingExample,specify,render,validate,serialize,parseSpec,visualize} from 'vizintent'
import {callTool} from 'vizintent/agent'

const drawing=(id,rows,diagram)=>render(specify({...mappingExample('diagrams/'+id),rows,diagram,prefer:id}),rows)
const visible=svg=>svg.slice(svg.indexOf('</desc>')+7)

test('54 original examples render deterministically in two distinct layouts and survive JSON and YAML',()=>{
  const ids=diagramTypes()
  assert.equal(new Set(ids).size,54)
  const app=createVizIntent()
  for(const id of ids){
    const example=diagramExample(id)
    const original=structuredClone(example)
    assert.ok(example.rows.length>0&&example.diagram.note&&example.diagram.subtitle,id)
    const spec=specify(example)
    assert.equal(spec.visualization.id,id)
    assert.equal(spec.diagram.mode,'presentation')
    assert.equal(app.specify(example).diagram.mode,'presentation')
    const expanded=render(spec,example.rows)
    assert.equal(render(spec,example.rows),expanded)
    const compact=render(spec,example.rows,{mode:'compact'})
    assert.equal(compact,visualize({...diagramExample(id,'compact'),output:'svg'}))
    assert.notEqual(expanded,compact,id)
    assert.ok(visible(expanded).includes(example.title),id)
    for(const svg of [expanded,compact]){
      assert.match(svg,/^<svg .*<title>.*<desc>.*<text /s)
      assert.doesNotMatch(svg,/NaN|Infinity|undefined|(?:width|height|r)="-/,id)
    }
    assert.match(render(spec,example.rows,{format:'html'}),/<table>/)
    for(const format of ['json','yaml']){
      const parsed=parseSpec(serialize(spec,format),format)
      assert.deepEqual(parsed,spec)
      assert.equal(render(parsed,example.rows),expanded)
    }
    assert.deepEqual(example,original)
  }
  assert.throws(()=>diagramExample('not-a-type'))
  assert.throws(()=>diagramExample('bar','bad'))
})

test('ER and UML keep distinct members and deduplicate identical associations',()=>{
  const er=drawing('er',['name','memberNumber','email'].map(attribute=>({entity:'Reader',attribute,related:'Loan',multiplicity:'1 to many'})))
  for(const name of ['name','memberNumber','email'])assert.ok(er.includes('>'+name+'<'))
  assert.equal(er.match(/>1 to many</g).length,1)
  const uml=drawing('uml-class',[{className:'Book',parent:'Item',property:'title',method:'loan()'},
    {className:'Book',parent:'Item',property:'recordId',method:'validate()'},
    {className:'Book',parent:'Item',property:'title',method:'renew()'}])
  for(const name of ['title','recordId','loan()','validate()','renew()','inherits'])
    assert.equal(uml.split('>'+name+'<').length,2,name)
})
test('Kanban cards report their actual status and distinguish blocked work',()=>{
  const svg=drawing('kanban',[{item:'Invoice',status:'Done',limit:3,blocked:false},
    {item:'Scan',status:'Review',limit:2,blocked:false},{item:'Sign',status:'Review',limit:2,blocked:true}])
  assert.doesNotMatch(svg,/In queue/)
  for(const name of ['Done','Review','Blocked'])assert.ok(svg.includes('>'+name+'<'))
})
test('typed connections, semantic lanes, multi-story cells and project calculations',()=>{
  const picture=id=>{const e=diagramExample(id);return render(specify(e),e.rows)}
  assert.match(picture('sequence'),/Response/)
  assert.match(picture('architecture'),/Asynchronous/)
  assert.match(picture('process'),/Manifest/)
  assert.match(picture('schedule-network'),/Critical path in green · 11 days/)
  assert.match(picture('service-blueprint'),/Line of visibility/)
  assert.match(picture('story-map'),/Find store.*Check stock/s)
  assert.match(picture('flowchart'),/<path [^>]*Z" fill="[^"]+" stroke="[^"]+" /)
  assert.match(picture('packet-structure'),/64 bits total/)
  assert.match(picture('nested'),/Chilled.*Frozen/s)
  const e=diagramExample('architecture')
  const spec=callTool('vizintent_specify',{...e,format:'yaml'})
  assert.deepEqual(parseSpec(spec.yaml).diagram,e.diagram)
  e.diagram.nodes[0].detail='Changed'
  assert.notEqual(diagramExample('architecture').diagram.nodes[0].detail,'Changed')
})
test('legacy plans remain compact, sample annotations stay out of custom data, options are strict and escaped',()=>{
  const data=[{client:'Web',service:'API',transport:'JSON',private:'Restricted'}]
  const req={mapping:'diagrams/architecture',fields:{component:'client',peer:'service',interface:'transport'},data}
  const old=specify(req)
  assert.equal(old.diagram,undefined)
  const svg=render(old,data)
  assert.doesNotMatch(svg,/Restricted|Gateway|Warehouse|Storefront/)
  assert.equal(svg,render(old,data,{mode:'compact'}))
  const plan=specify({...req,diagram:{mode:'presentation',note:'<img src=x>',nodes:[{id:'Web',detail:'<script>'}]}})
  const html=render(plan,data,{format:'html'})
  assert.doesNotMatch(html,/<img|<script|Restricted/)
  assert.match(html,/&lt;img/)
  for(const diagram of [{mode:'poster'},{nodes:[{id:'x',script:'no'}]},{extra:true},{links:[{from:'a',to:'b',kind:'no'}]}])
    assert.equal(validate({...old,diagram}).valid,false)
  assert.throws(()=>render(old,data,{mode:'invalid'}))
  assert.throws(()=>specify({...mappingExample('charts/three'),diagram:{mode:'presentation'}}))
})
