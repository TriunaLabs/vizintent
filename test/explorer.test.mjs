import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createVizIntent, explorerStateJSONSchema, validate} from 'vizintent'
import {eventExplorer as plugin, eventRequest as request} from 'vizintent/examples/events'

function fixture(options, data=request.data){
  const app=createVizIntent()
  const remove=app.registerExplorer(plugin)
  const plan=app.specify({...request,data})
  return {session:app.explore(plan,data,options),plan,app,remove}
}

test('explorer plans describe roles without records and require the registered version',()=>{
  const {app,plan,remove,session}=fixture()
  const meta=app.specify({family:'explorers'})
  assert.equal(meta.data.mode,'metadata')
  assert.deepEqual(meta.explorer,plugin.explorer)
  assert.equal(app.explore(meta,request.data).snapshot().total,55)
  assert.equal(explorerStateJSONSchema.properties.schema.const,'vizintent-view/1')
  for(const fmt of ['json','yaml']){
    const text=app.serialize(plan,fmt)
    assert(!text.includes('EV-1001'))
    assert.deepEqual(app.parseSpec(text,fmt),plan)
  }
  assert(!validate(plan).valid)
  assert(!app.validate({...plan,explorer:{...plan.explorer,levels:[]}}).valid)
  assert(!app.validate({...plan,explorer:undefined}).valid)
  assert(!app.validate({...plan,plugin:undefined}).valid)
  assert(app.lint(plan,request.data).ok)
  assert(remove())
  assert.throws(()=>session.render(),/registered/)
  assert.throws(()=>app.explore(plan,request.data),/Missing plugin/)
})

test('ordinary static plugins in the explorers family still render',()=>{
  const app=createVizIntent()
  const {explorer,...legacy}=plugin
  assert.throws(()=>app.registerExplorer(legacy),/contract/)
  app.registerVisualization(legacy)
  const spec=app.specify(request)
  assert.match(app.render(spec,request.data),/<svg/)
  assert.throws(()=>app.explore(spec,request.data),/interactive/)
})

test('registration rejects unsupported fields, wrong types, repeated roles and unsafe motion settings',()=>{
  const app=createVizIntent()
  for(const bad of [{key:'nothing'},{key:'time'},{levels:['team','team']},{ranges:['team']},{facets:['unknown']},
    {search:['constructor']},{motion:{duration:-3,easing:'linear'}},{motion:{duration:100,easing:'jump'}},{url:'bad'}]){
    assert.throws(()=>app.registerExplorer({...plugin,explorer:{...plugin.explorer,...bad}}))
  }
  assert.throws(()=>app.registerExplorer({...plugin,family:'charts'}),/family/)
  assert.deepEqual(app.plugins(),[])
  app.registerExplorer(plugin)
  assert.throws(()=>app.specify({...request,data:[request.data[0],request.data[0]]}),/unique/)
  for (const invalid of [{minutes:-1},{time:'2026-02-30'},{type:'unrecognized'}]){
    assert.throws(()=>app.specify({...request,data:[{...request.data[0],...invalid}]}))
  }
})

test('combined facets, search, inclusive ranges and drill levels are deterministic',()=>{
  const {session:s}=fixture()
  const rows=request.data
  s.filter('type',['Release','Incident'])
  s.filter('team',['Platform','Payments'])
  s.search('  GateWAY ')
  s.range('time',{min:'2026-05-11',max:'2026-05-15T23:59:59Z'})
  const result=s.range('minutes',{min:5,max:90})
  const matches=rows.filter(r=>r.type!=='Maintenance'&&r.service==='Gateway'&&r.time.slice(0,10)<='2026-05-15')
  assert(matches.length>0)
  assert.deepEqual(result.rows,matches)
  assert.deepEqual(result.groups,[{value:'Platform',count:matches.length}])
  assert.throws(()=>s.drill('Payments'),/visible/)
  assert.equal(s.drill('Platform').level,'service')
  assert.equal(s.drill('Gateway').level,null)
  assert.throws(()=>s.drill('Gateway'))
  assert.deepEqual(s.select(matches[0].id).selected,matches[0])
  const empty=s.filter('type',[])
  assert.equal(empty.rows.length,0)
  assert.equal(empty.selected,null)
  assert.equal(empty.state.path.length,2)
  assert.throws(()=>s.render(),/No records/)
  assert(s.filter('type',null).rows.length>=matches.length)
  assert.equal(s.back().level,'service')
  assert.equal(s.back(0).level,'team')
  assert.deepEqual(s.reset().rows,rows)
  assert.deepEqual(s.range('time',{min:rows[0].time,max:rows[0].time}).rows,[rows[0]])
  assert.equal(s.range('time',null).rows.length,55)
})

test('saved state replays without rows and invalid operations are atomic',()=>{
  const {session:s}=fixture()
  s.filter('type',['Incident'])
  s.drill('Payments')
  s.select(s.snapshot().keys[0])
  const state=s.save(), encoded=JSON.stringify(state)
  assert(!encoded.includes('rows')&&!encoded.includes('minutes'))
  const replay=fixture().session
  assert.deepEqual(replay.restore(JSON.parse(encoded)),s.snapshot())
  for(const bad of [{plugin:{...state.plugin,version:'other'}},{schema:'wrong'},{rows:[]},
    {selected:'nope'},{path:[{role:'service',value:'Checkout'}]},{path:[{role:'team',value:'Nothing'}]},
    {filters:{title:['API']}},{ranges:{minutes:{min:15,max:5}}},{filters:{type:[42]}}]){
    assert.throws(()=>s.restore({...state,...bad}))
    assert.deepEqual(s.save(),state)
  }
  for(const fn of [()=>s.select('missing'),()=>s.range('minutes',{}),()=>s.range('time',{min:'oops'}),
      ()=>s.range('time',{min:12}),()=>s.range('team',null),()=>s.filter('unknown',null),()=>s.back(4)]){
    assert.throws(fn)
    assert.deepEqual(s.save(),state)
  }
})

test('observable transitions report stable identities after state commits and respect reduced motion',()=>{
  const log=[],changes=[]
  const {session:s}=fixture({onChange:({view})=>{changes.push(view.keys.length);view.rows.length=0}})
  const off=s.onMotion(e=>log.push(e))
  const stop=s.subscribe(({action,previous,view})=>{
    assert.equal(previous.selected,null)
    assert.equal(action,'filter')
    assert.deepEqual(view,s.snapshot())
    assert.throws(()=>s.reset(),/inside hooks/)
  })
  const one=s.filter('type',['Incident'])
  stop()
  s.filter('type',['Incident'])
  s.select(one.keys[0])
  s.reset()
  assert.deepEqual(changes,[17,17,55])
  assert.equal(log[0].exited.length,38)
  assert.deepEqual(log[0].retained,one.keys)
  assert.equal(log[1].selected,one.keys[0])
  assert.equal(log[2].previous,one.keys[0])
  assert.deepEqual(log[2].entered,log[0].exited)
  assert.equal(log[2].duration,260)
  s.setReducedMotion(true)
  s.search('Billing')
  assert.equal(log.length,3)
  s.setReducedMotion(false)
  off()
  s.reset()
  assert.equal(log.length,3)
  assert.equal(changes.length,5)
})

test('column aliases, output escaping, visible-only exports and snapshot isolation',()=>{
  const app=createVizIntent()
  app.registerExplorer(plugin)
  const fields=Object.fromEntries(Object.keys(plugin.accepts).map(k=>[k,'external_'+k]))
  const data=request.data.slice(0,5).map(row=>({...Object.fromEntries(Object.entries(row).map(([k,v])=>[fields[k],v])),extra:'PRIVATE_UNBOUND'}))
  data[0].external_id='a" onclick="oops'
  data[0].external_title='<script>bad()</script>'
  const plan=app.specify({...request,data,fields})
  const s=app.explore(plan,data)
  s.search('bad()')
  data[0].external_title='mutated'
  const snapshot=s.select(data[0].external_id)
  assert.equal(snapshot.selected.extra,undefined)
  snapshot.selected.external_title='changed'
  assert.equal(s.snapshot().selected.external_title,'<script>bad()</script>')
  const html=s.render({format:'html'})
  assert.match(html,/&lt;script&gt;/)
  assert.doesNotMatch(html,/PRIVATE_UNBOUND|<script>|EV-1002|" onclick="/)
  assert.match(html,/data-key="event-a&quot;/)
  assert.match(html,/1 record/)
  assert.match(s.render(),/r="11"/)
})

test('a separate plugin can explore numeric keys and booleans without a motion contract',()=>{
  const app=createVizIntent()
  app.registerExplorer({...plugin,id:'test-switches',validate:undefined,
    accepts:{key:'number',enabled:'boolean'},explorer:{key:'key',levels:['enabled'],facets:['enabled'],search:[],ranges:[]},
    render:({view})=>({height:40,marks:[{type:'text',x:10,y:20,text:view.selected,fill:'#333'}]})})
  const data=[{key:0,enabled:false},{key:1,enabled:true}]
  const s=app.explore(app.specify({family:'explorers',data}),data,{onMotion:()=>assert.fail()})
  assert.throws(()=>s.search('unused'))
  s.filter('enabled',[false])
  s.drill(false)
  s.select(0)
  assert.match(s.render(),/>0<\/text>/)
})
