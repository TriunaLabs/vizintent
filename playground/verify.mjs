import assert from 'node:assert/strict'
import { recommend } from '../skills/vizintent/scripts/index.mjs'
import {checkedKeys,describe,explain,fieldHint,fieldSet,prepareInput,selectionKey} from './inputs.mjs'
import { sets } from './samples.mjs'

let runs=0
for (const [family, datasets] of Object.entries(sets)) {
  assert.equal(new Set(datasets.map(s=>s.id)).size, datasets.length)
  for (const source of datasets) {
    const before=structuredClone(source.rows)
    for (const view of source.views) {
      const {intent,fields,facts,prepare}=view
      const rows=view.rows??(prepare?prepare(source.rows):source.rows)
      const result=recommend(intent==='auto'?{family,fields,facts,rows,limit:4}:{intent,fields,facts,rows})
      if(view.expected)assert.equal(result.recommendation?.id,view.expected,view.label)
      const context=family+'/'+source.id+'/'+intent
      if(source.id==='logs'&&intent==='allowed-transitions'){
        assert.equal(result.status,'needs-input',context)
      } else {
        assert.equal(result.status,'recommended',context)
        for(const candidate of [result.recommendation,...result.alternatives]){
          for(const field of Object.values(candidate.mapping)){
            assert(rows.every(row=>Object.hasOwn(row,field)),context+' missing '+field)
          }
        }
      }
      if(source.id==='revenue'&&intent==='trend')assert.equal(result.recommendation.id,'stacked-area')
      if(source.id==='orders'&&intent==='process')assert.equal(result.recommendation.id,'swimlane')
      if(family==='sparklines'&&intent!=='auto'){
        const expected={'spark-trend':'spark-line','spark-volume':'spark-column',
          'spark-target':'spark-target-line','spark-deviation':'spark-deviation','spark-streak':'spark-win-loss'}
        assert.equal(result.recommendation.id,expected[intent],context)
        assert.equal(result.alternatives.length,2,context)
      }
      assert.deepEqual(source.rows,before,context)
      runs++
    }
  }
}
console.log('Verified '+runs+' playground questions.')

let checks=0
const testedRows=new Set()
for(const [family,sources] of Object.entries(sets)){
  for(const source of sources)for(const view of source.views){
    if(view.intent!=='auto')continue
    const config=fieldSet(family,source,view)
    const baseline=checkedKeys(config,null)
    const {req}=prepareInput(config,baseline)
    assert.equal(selectionKey(config,baseline),null)
    assert.deepEqual(req.rows,view.rows)
    assert.deepEqual(req.fields,view.fields)
    assert.deepEqual(req.facts,view.facts)
    assert.equal(recommend(req).recommendation?.id,view.expected)
    // Verify all subsets of each distinct group of compatible inputs.
    const keys=[...config.roles,...config.evidence]
    if(testedRows.has(config.rows))continue
    testedRows.add(config.rows)
    const saved=structuredClone(config.rows)
    for(let mask=0;mask<2**keys.length;mask++){
      const enabled=new Set(keys.filter((_,i)=>mask&(1<<i)))
      const key=selectionKey(config,enabled)
      assert.deepEqual(checkedKeys(config,key),enabled)
      const {req}=prepareInput(config,enabled)
      const shape=describe(req)
      assert.equal(shape.columns.length,Object.keys(req.fields).length)
      assert(req.rows.every(row=>Object.keys(row).length===shape.columns.length))
      for(const k of keys)assert.equal(!!req.fields[k]||req.facts.includes(k),enabled.has(k))
      const result=recommend(req)
      if(!result.recommendation)assert(fieldHint(req,result),key)
      else {
        for(const c of [result.recommendation,...result.alternatives]){
          assert.ok(explain(req,result,c,shape).includes(c.reasons[0].reason))
          for(const name of Object.values(c.mapping))assert(Object.values(req.fields).includes(name))
        }
      }
      checks++
    }
    assert.deepEqual(config.rows,saved)
  }
}
const imported={custom:true,rows:[{day:1,site:'A',amount:6},{day:1,site:'B',amount:9}]}
const custom=fieldSet('sparklines',imported,{fields:{time:'day',series:'site',value:'amount'},facts:[]})
const reduced=prepareInput(custom,checkedKeys(custom,'time,value,unknown,parts'))
assert.deepEqual(reduced.req.rows,[{day:1,amount:6}])
assert.deepEqual(reduced.req.facts,[])
assert.match(reduced.note,/Showing A only/)
assert.deepEqual(prepareInput(custom,checkedKeys(custom,null)).req.rows,imported.rows)

function change(family,id,label,keys){
  const source=sets[family].find(s=>s.id===id)
  const view=source.views.find(v=>v.label===label)
  const {req}=prepareInput(fieldSet(family,source,view),new Set(keys.split(' ')))
  return recommend(req).recommendation?.id
}
assert.equal(change('charts','inputs','Type × stage','category value'),'bar')
assert.equal(change('charts','inputs','Two measures','x y size'),'bubble')
assert.equal(change('charts','inputs','Date + parts','time series value'),'line')
assert.equal(change('diagrams','inputs','Steps + order','step order owner'),'swimlane')
assert.equal(change('diagrams','inputs','Steps + order','step order owner start end'),'gantt')
assert.equal(change('diagrams','inputs','Endpoints','from to label order messages'),'sequence')
assert.equal(change('sparklines','inputs','Value only','time value low'),undefined)
assert.equal(change('sparklines','inputs','Value only','time value low high'),'spark-range-band')
assert.equal(change('sparklines','inputs','All references','time value stdDev target'),'spark-spread-band')
console.log('Verified '+checks+' interactive input combinations.')
