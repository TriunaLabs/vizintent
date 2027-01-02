import test from 'node:test'
import assert from 'node:assert/strict'
import {createDataExplorer,createDataProvider,dataQuery,inlineSparkline,renderDataTable} from 'vizintent/data-explorer'
import {accountConfig,accountPeriod,months,sampleAccounts} from 'vizintent/examples/accounts'

const records=[
  {id:1,label:'Item 10',region:'East',state:'Maine',metric:5,before:1,flag:true,private:'sensitive'},
  {id:2,label:'Item 2',region:'West',state:'Utah',metric:12,before:2,flag:false},
  {id:3,label:'Item 3',region:'East',state:'Maine',metric:5,before:3,flag:false},
  {id:4,label:'Item 4',region:'East',state:'Vermont',metric:null,before:4,flag:true},
  {id:5,label:'Item 5',region:'West',state:'Utah',metric:-3,before:4,flag:true}
]
const config={key:'id',columns:['id','label','region','state','metric','before','flag'],
  levels:['region','state'],search:['label','state'],facets:['flag','region'],measures:['metric','before'],pageSize:2}
const ids=page=>page.rows.map(r=>r.id)
const create=()=>createDataExplorer(records,config)

test('pagination is one-based, clamped and independent of filtered totals',()=>{
  const view=create()
  const all=view.snapshot()
  assert.deepEqual(ids(all),[1,2])
  assert.deepEqual(all.sums,{metric:19,before:14})
  assert.deepEqual(all.groups.map(g=>[g.value,g.count,g.sums.metric]),[['East',3,10],['West',2,9]])
  assert.deepEqual(ids(view.page(2)),[3,4])
  const last=view.page(90)
  assert.equal(last.query.page,3)
  assert.deepEqual(ids(last),[5])
  assert.deepEqual(last.groups,all.groups)
  assert.equal(view.pageSize(3).query.page,1)
  assert.equal(view.snapshot().pages,2)
  assert.deepEqual(view.reset(),all)
})

test('sorting is global, stable, numeric-aware, and keeps blanks last in both directions',()=>{
  const view=create()
  view.page(2)
  assert.deepEqual(ids(view.sort('metric','desc')),[2,1])
  assert.deepEqual(ids(view.page(2)),[3,5])
  assert.deepEqual(ids(view.page(3)),[4])
  assert.deepEqual(ids(view.sort('metric')),[5,1])
  assert.deepEqual(ids(view.page(3)),[4])
  assert.deepEqual(ids(view.sort('label')),[2,3])
  assert.deepEqual(ids(view.page(3)),[1])
  assert.deepEqual(ids(view.update({sort:null})),[1,2])
})

test('facets, inclusive ranges and text search combine before grouping and pagination',()=>{
  const view=create()
  assert.equal(view.filter('region',['East','West']).matched,5)
  assert.equal(view.filter('flag',[true]).matched,3)
  assert.deepEqual(ids(view.range('metric',-3,5)),[1,5])
  assert.deepEqual(ids(view.search('  MAinE ')),[1])
  assert.equal(view.range('metric',-1,1).matched,0)
  const none=view.snapshot()
  assert.equal(none.pages,0)
  assert.equal(none.query.page,1)
  assert.deepEqual(none.groups,[])
  assert.deepEqual(none.sums,{metric:0,before:0})
  view.range('metric')
  assert.equal(view.filter('flag',[]).matched,2)
})

test('drill-down, selection and serializable view state stay scoped to matches',()=>{
  const view=create()
  const east=view.drill('East')
  assert.equal(east.level,'state')
  assert.equal(east.matched,3)
  assert.equal(view.drill('Maine').level,null)
  const saved=JSON.parse(JSON.stringify(view.select(3).query))
  assert.deepEqual(saved.path,['East','Maine'])
  assert.equal(view.snapshot().selected.id,3)
  assert.equal(view.select(2).selected,null)
  assert.equal(view.back().matched,3)
  assert.equal(view.back(0).matched,5)
  assert.equal(view.restore(saved).selected.id,3)
  assert.equal(view.search('Item 10').selected,null)
  assert.equal(view.snapshot().matched,1)
  assert.throws(()=>view.drill('missing'),/visible/)
  assert.throws(()=>view.back(4),/depth/)
})

test('a provider detaches inputs and result rows and exposes only bound fields',()=>{
  const data=structuredClone(records)
  const provider=createDataProvider(data,config)
  const query=dataQuery({pageSize:2,selected:'1'})
  data[0].metric=2000
  const page=provider.query(query)
  assert.equal(page.selected.metric,5)
  assert.doesNotMatch(JSON.stringify(page),/private|sensitive/)
  page.rows[0].metric=900
  page.groups[0].sums.metric=400
  page.query.path.push('West')
  assert.equal(provider.query(query).rows[0].metric,5)
  assert.equal(provider.query(query).groups[0].sums.metric,10)
  assert.equal(query.path.length,0)
  assert.throws(()=>provider.query(query,AbortSignal.abort()))
})

test('reject invalid keys, measures, query fields, ranges and page sizes without changing state',()=>{
  const session=create()
  const original=session.snapshot()
  for(const patch of [{page:0},{page:2.1},{pageSize:501},{pageSize:0},{filters:{id:[1]}},
    {path:['East','Maine','Bad']},{ranges:{region:{min:2}}},{ranges:{metric:{min:10,max:5}}},
    {sort:{column:'private',direction:'desc'}},{rawSql:'select 1'}]){
    assert.throws(()=>session.update(patch))
    assert.deepEqual(session.snapshot(),original)
  }
  assert.throws(()=>createDataExplorer([records[0],{...records[1],id:'1'}],config),/unique/)
  assert.throws(()=>createDataExplorer([{...records[0],metric:Infinity}],config))
  assert.throws(()=>createDataProvider(records,{...config,key:'other'}))
  assert.throws(()=>createDataExplorer(records,{...config,columns:[...config.columns,'__proto__']}))
  assert.equal(createDataExplorer([],config).snapshot().matched,0)
})

test('table markup escapes untrusted labels, keys, cells and formatters, and signals active sort',()=>{
  const data=[{...records[0],id:'"><img>',label:'<script>test</script>'},records[1]]
  const page=createDataExplorer(data,config).sort('metric','desc')
  const html=renderDataTable(page,{key:'id',caption:'<test>',detail:'label',columns:[
    {field:'label',label:'Name <img>',secondary:'state'},{field:'metric',label:'Sales',format:()=>'<svg onload>'},
    {label:'Trend',series:['before','metric']}
  ]})
  assert.doesNotMatch(html,/<script>|<img>|<svg onload>/)
  assert.match(html,/aria-sort="descending"/)
  assert.match(html,/data-detail="&quot;&gt;&lt;img&gt;"/)
  assert.equal(html.match(/class="vi-spark"/g).length,2)
  assert.match(renderDataTable(create().search('no-match'),{key:'id',columns:[{field:'label',label:'Account'}]}),/No matching records/)
})

test('sparklines preserve gaps, escape labels and handle flat, negative and missing data',()=>{
  const line=inlineSparkline([-5,3,null,2,8],'<bad>')
  assert.match(line,/d="M[^"]+M/)
  assert.match(line,/&lt;bad&gt;/)
  for(const data of [[3],[5,5],[-2,-4],[-1e308,1e308]])assert.doesNotMatch(inlineSparkline(data),/NaN|Infinity/)
  assert.match(inlineSparkline([null]),/No observations/)
  assert.throws(()=>inlineSparkline([1,NaN]))
})

test('50,000 reproducible accounts keep monthly charts, annual totals and the final page consistent',()=>{
  const data=sampleAccounts()
  assert.equal(data.length,50000)
  assert.deepEqual(data.slice(0,2),sampleAccounts(2))
  const view=createDataExplorer(data,accountConfig)
  const all=view.snapshot()
  assert.equal(all.pages,2000)
  assert.equal(all.sums.revenue,533167013)
  assert.equal(months.reduce((s,m)=>s+all.sums[m],0),all.sums.revenue)
  assert.equal(view.page(2000).rows.length,25)
  const west=view.drill('West')
  assert.equal(west.query.page,1)
  assert.equal(west.matched,12569)
  assert.equal(west.sums.revenue,112302791)
  const scoped=view.drill('Oregon')
  const selected=view.filter('status',['Below target'])
  const truth=data.filter(r=>r.state==='Oregon'&&r.region==='West'&&r.revenue<r.target)
  assert.ok(scoped.matched>selected.matched)
  assert.equal(selected.matched,truth.length)
  assert.equal(selected.sums.revenue,truth.reduce((n,r)=>n+r.revenue,0))
  assert.deepEqual(view.page(2).sums,selected.sums)
  const small=data.slice(0,12)
  const month=accountPeriod(small,'Jan')
  assert.equal(month[0].revenue,small[0].Jan)
  assert.equal(month[0].target*12,small[0].target)
  assert.deepEqual(accountPeriod(month,'Year'),small)
})
