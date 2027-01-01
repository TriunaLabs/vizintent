import assert from 'node:assert/strict'
import { recommend } from '../skills/vizintent/scripts/index.mjs'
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
