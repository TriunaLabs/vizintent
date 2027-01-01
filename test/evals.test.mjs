import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import dataset from 'vizintent/evaluations.json' with {type:'json'}
import {answerSchema,evaluationVersion,evaluationCases,evaluationPrompts,gradeAnswer,gradeAnswers,runReference,runEvaluations} from 'vizintent/evals'

test('versioned, disjoint evaluation splits and isolated prompts',()=>{
  const all=evaluationCases(),dev=evaluationPrompts('development'),holdout=evaluationPrompts('holdout')
  assert.equal(dataset.schema,'vizintent-eval/1')
  assert.equal(evaluationVersion,'1.0.0')
  assert.deepEqual(dataset.cases,all)
  assert.deepEqual([all.length,dev.length,holdout.length],[40,30,10])
  assert.equal(new Set([...dev,...holdout].map(c=>c.id)).size,40)
  for(const prompt of [...dev,...holdout])assert.deepEqual(Object.keys(prompt).sort(),['id','input','prompt','task'])
  assert.equal(all.filter(c=>c.expected.decision==='clarify').length,5)
  all[0].expected.visuals.push('fake')
  dev[0].input.injected=true
  assert.deepEqual(evaluationCases(),dataset.cases)
  assert.equal(evaluationPrompts()[0].input.injected,undefined)
  assert.throws(()=>evaluationPrompts('test'))
})

test('replay executes selection, validation, rendering and linting with the actual tools',()=>{
  const result=runEvaluations()
  assert.deepEqual(result.byTask,{select:{passed:16,total:16},author:{passed:12,total:12},review:{passed:12,total:12}})
  assert.equal(result.passed,40)
  const formats=new Set()
  for(const c of evaluationCases()){
    const r=runReference(c.id)
    assert.ok(r.score.pass,c.id)
    if(c.task==='review')assert.deepEqual(r.tools,['vizintent_specify','vizintent_lint'])
    if(c.task==='select')assert.deepEqual(r.tools,['vizintent_recommend'])
    if(c.task!=='author')continue
    assert.deepEqual(r.tools.slice(0,2),['vizintent_specify','vizintent_validate'])
    formats.add(r.answer.format)
    const fmt=r.answer.format
    if(['svg','html'].includes(fmt)){
      assert.equal(r.tools[2],'vizintent_render')
      assert.match(r.artifact,fmt==='svg'?/<svg\b/:/<html\b/i)
    }else if(fmt==='json')assert.deepEqual(JSON.parse(r.artifact),r.spec)
    else assert.match(r.artifact,/visualization:/)
  }
  assert.deepEqual([...formats].sort(),['html','json','svg','yaml'])
})

test('selection accepts curated alternatives, requires correct roles and a real clarification field',()=>{
  const id='branch-comparison',a=runReference(id).answer
  const passes=changes=>gradeAnswer(id,{...a,...changes}).pass
  assert.ok(passes({visual:'bar'})&&passes({visual:'column'}))
  for(const bad of [{visual:'line'},{fields:{}},{fields:{...a.fields,extra:'x'}},{invented:42}])assert.ok(!passes(bad))
  assert.ok(!gradeAnswer('no-policy',{decision:'clarify',question:'  '}).pass)
  assert.ok(gradeAnswer('no-policy',{decision:'clarify',question:'Which policy governs approval?'}).pass)
  assert.ok(!gradeAnswer('target-svg',{...runReference('target-svg').answer,format:'html'}).pass)
  assert.throws(()=>gradeAnswer('absent',a),/Unknown evaluation/)
})

test('review scores finding sets and rejects extra warnings, incomplete and cross-split submissions',()=>{
  const id='svg-missing-text',a=runReference(id).answer
  assert.ok(gradeAnswer(id,{...a,findings:[...a.findings.reverse(),a.findings[0]]}).pass)
  assert.ok(!gradeAnswer(id,{...a,findings:a.findings.slice(1)}).pass)
  assert.ok(!gradeAnswer('named-svg',a).pass)
  assert.equal(gradeAnswers({[id]:a}).passed,1)
  assert.equal(gradeAnswers({[id]:null}).passed,0)
  assert.throws(()=>gradeAnswers({'order-trend':{}},'holdout'),/Unexpected evaluation ID/)
  assert.throws(()=>gradeAnswers([]))
})

test('evaluation CLI separates reference replay, answers, schema, prompts and failures',()=>{
  const path=fileURLToPath(new URL('../skills/vizintent/scripts/eval-cli.mjs',import.meta.url))
  const cli=(args,input)=>spawnSync(process.execPath,[path,...args],{encoding:'utf8',input,timeout:30000})
  const prompts=cli(['--split','holdout','--prompts'])
  assert.deepEqual(JSON.parse(prompts.stdout),evaluationPrompts('holdout'))
  assert.deepEqual(JSON.parse(cli(['--schema']).stdout),answerSchema)
  const report=cli(['--json','--answers','-','--split','holdout'],'{}')
  assert.equal(report.status,1)
  assert.equal(JSON.parse(report.stdout).mode,'Submitted answers')
  const answers=Object.fromEntries(evaluationPrompts('holdout').map(p=>[p.id,runReference(p.id).answer]))
  assert.equal(cli(['--answers','-','--split','holdout'],JSON.stringify(answers)).status,0)
  assert.equal(cli(['--answers','-'],'{').status,2)
  assert.equal(cli(['--prompts','--schema']).status,2)
  assert.match(cli([]).stdout,/Reference replay .*40\/40/)
})
