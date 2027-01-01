import {strict as assert} from 'node:assert'
import {recommend} from 'vizintent'
import {examples} from './decisions.mjs'

for (const {label,request,expected} of examples) {
  const {recommendation:choice,basis}=recommend(request)
  assert.equal(choice?.id,expected,label)
  console.log(request.family+' · '+label+' → '+choice.id+' ('+choice.score+')')
  console.log('  '+basis+' '+choice.reasons[0].reason)
}
