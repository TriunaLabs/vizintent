import assert from 'node:assert/strict'
import { verifyIndex } from './docs.mjs'
await verifyIndex()
import { forms,guide,gallery,library,lookup } from './catalog.mjs'
import { select,label } from './catalog.mjs'
import { render } from '../../renderer/mappings/render.mjs'
import { schedule } from '../../renderer/mappings/graph.mjs'
import { correlations,project } from '../../renderer/mappings/statistics.mjs'

assert.equal(new Set(library.map(s=>s.family+'/'+s.id)).size,library.length)
assert.equal(new Set(gallery).size,39)
assert.equal(new Set(guide).size,54)
for(const id of guide) assert.equal(lookup('diagrams',id)?.recommendation,id)
for(const id of gallery) assert.ok(forms.charts[id]?.url.includes('.html'),id)
const stories='AdjacencyMatrix GPSCoordWithValue GPSCoordWithoutValue MapConnection NestedValueForConnection NestedValueForLinks OneCatSevOrderedNum OneNum OneNumOneCat OneNumOneCatSeveralObs OneNumSevCatSubgroupOneObsPerGroup OneNumSevCatSubgroupSevObsPerGroup RegionWithValue SevCatOneNumNestedOneObsPerGroup SeveralIndepLists SeveralNum ThreeNum TwoNum TwoNumOrdered'.split(' ')
for(const story of stories)assert.ok(library.some(s=>s.story===story),story)
for(const [family,index] of Object.entries(forms)){
  for(const [key,{why,watch,title,url}] of Object.entries(index)){
    assert.ok(why&&watch&&title&&url.startsWith('https://'),key)
    assert.ok(library.some(s=>s.family===family&&s.options.some(o=>o.type===key)),key)
  }
}
let runs=0,pairs=0
for(const s of library){
  assert.equal(new Set(s.keys).size,s.keys.length)
  assert.equal(new Set(s.options.map(o=>o.type)).size,s.options.length,s.id)
  const original=structuredClone(s)
  for(const {type,requires} of s.options){
    assert.ok(forms[s.family][type],type)
    assert.ok(requires.some(k=>s.columns.includes(k)))
    for(const k of requires)assert.ok(s.keys.includes(k)&&label(k),s.id+' '+k)
    const only=select(s,requires)
    const svg=render(s,type,only.rows)
    assert.match(svg,/^<svg/)
    assert.match(svg,/<text /)
    assert.doesNotMatch(svg,/NaN|undefined|Infinity|(?:width|height|r)="-/,s.id+' '+type)
    assert.equal(svg,render(s,type,only.rows))
    pairs++
  }
  for(const k of s.keys)assert.ok(s.options.some(o=>o.requires.includes(k)),k)
  for(let mask=0;mask<2**s.keys.length;mask++){
    const enabled=s.keys.filter((k,i)=>mask&(1<<i))
    const {fields,rows,options,recommendation}=select(s,enabled)
    assert.deepEqual(Object.keys(rows[0]),fields)
    const matches=s.options.filter(o=>o.requires.every(k=>enabled.includes(k)))
    const most=Math.max(...matches.map(o=>o.requires.length))
    assert.equal(recommendation,matches.find(o=>o.requires.length===most)?.type??null,s.id)
    for(const item of options){
      assert.deepEqual(item.missing,item.requires.filter(k=>!enabled.includes(k)))
    }
    runs++
  }
  assert.deepEqual(s,original)
}
const pick=(family,id,exclude)=>{const s=lookup(family,id);return select(s,s.keys.filter(k=>!exclude.includes(k))).recommendation}
assert.equal(pick('diagrams','swimlane',['owner']),'steps')
assert.equal(pick('diagrams','state',['+policy','+branches']),null)
assert.equal(pick('diagrams','schedule-network',['days']),'dependency')
assert.equal(pick('charts','three',['size']),'scatter')
assert.equal(pick('charts','places',['visits']),'map')
assert.equal(pick('charts','regions',['+shape']),'barplot')
assert.equal(pick('charts','series',['+parts']),'line')
const taskGraph=schedule([['A',null,3],['B','A',2],['C','A',4],['D','B',1],['D','C',1]])
assert.equal(taskGraph.duration,8)
assert.equal(taskGraph.tasks.get('B').slack,2)
assert.throws(()=>schedule([['A','B',3],['B','A',2]]),/cycle/)
const antiCorrelated=[[1,3],[2,2],[3,1]]
assert.deepEqual(correlations(antiCorrelated),[[1,-1],[-1,1]])
assert.deepEqual(project(antiCorrelated).labels,['PC 1 · 100%','PC 2 · 0%'])
const samples=lookup('charts','samples')
const wordcloud=lookup('charts','groups')
assert.match(render(samples,'boxplot',[{region:'A',value:1},{region:'A',value:5}]),/median 3/)
assert.notEqual(render(samples,'violin',samples.rows),render(samples,'violin',samples.rows.slice(1)))
const cloud=render(wordcloud,'wordcloud',wordcloud.rows)
assert.match(cloud,/Paper/)
assert.match(cloud,/42/)
const org=lookup('diagrams','swimlane')
const edited=org.rows.map((r,i)=>i? r : {...r,owner:'Receiving'})
assert.match(render(org,'swimlane',edited),/Receiving/)
console.log('Verified '+library.length+' reference examples, '+pairs+' mappings and '+runs+' input combinations.')
