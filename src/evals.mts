import dataset from '#cases' with {type:'json'}
import { z } from 'zod'
import { callTool, type AgentToolName } from './agent.mjs'
import type { VisualizationSpec } from './spec.mjs'

const text=z.string().trim().min(1)
const object=z.record(text,z.unknown())
const roles=z.record(text,text)
const format=z.enum(['json','yaml','svg','html'])
const task=z.enum(['select','author','review'])
const split=z.enum(['development','holdout'])
const expected=z.discriminatedUnion('decision',[
  z.strictObject({decision:z.literal('recommend'),visuals:z.array(text).min(1),fields:roles}),
  z.strictObject({decision:z.literal('author'),visuals:z.array(text).min(1),fields:roles,format}),
  z.strictObject({decision:z.literal('clarify')}),
  z.strictObject({decision:z.literal('review'),findings:z.array(text)})
])
const item=z.strictObject({
  id:text,task,split,prompt:text,input:object,reference:object,expected,why:text
})
const suite=z.strictObject({schema:z.literal('vizintent-eval/1'),version:text,cases:z.array(item).min(1)}).parse(dataset)
const byId=new Map(suite.cases.map(c=>[c.id,c]))
if(byId.size!==suite.cases.length)throw Error('Duplicate evaluation ID.')
const answer=z.discriminatedUnion('decision',[
  z.strictObject({decision:z.literal('recommend'),visual:text,fields:roles}),
  z.strictObject({decision:z.literal('author'),visual:text,fields:roles,format}),
  z.strictObject({decision:z.literal('clarify'),question:text}),
  z.strictObject({decision:z.literal('review'),findings:z.array(text)})
])
export type EvaluationCase=z.infer<typeof item>
export type EvaluationAnswer=z.infer<typeof answer>
export type EvaluationSplit=z.infer<typeof split>
export type EvaluationTask=z.infer<typeof task>
export interface EvaluationCheck {name:string,pass:boolean,expected:string,actual:string}
export interface EvaluationScore {id:string,task:EvaluationTask,pass:boolean,checks:EvaluationCheck[]}
export interface ReferenceRun {
  answer:EvaluationAnswer
  score:EvaluationScore
  tools:AgentToolName[]
  spec?:VisualizationSpec
  artifact?:string
}
export const evaluationVersion=suite.version
export const answerSchema=z.toJSONSchema(answer,{target:'draft-2020-12'})

function find(id:string) {
  const c=byId.get(id)
  if(!c)throw Error('Unknown evaluation case '+id)
  return c
}
export function evaluationCases(part?:EvaluationSplit):EvaluationCase[]{
  if(part!==undefined)split.parse(part)
  return structuredClone(suite.cases.filter(c=>part===undefined||c.split===part))
}
/** Provide only what the agent is allowed to see. Keep the answer key out of the model context. */
export function evaluationPrompts(part?:EvaluationSplit){
  return evaluationCases(part).map(({id,task,prompt,input})=>({id,task,prompt,input}))
}
export function gradeAnswer(id:string,value:unknown):EvaluationScore {
  const c=find(id), target=c.expected
  const checks:EvaluationCheck[]=[]
  const check=(name:string,want:string,got:string,pass=want===got)=>checks.push({name,expected:want,actual:got,pass})
  const parsed=answer.safeParse(value)
  if(!parsed.success){
    check('Answer format','Valid structured answer',value===undefined?'Missing answer':'Malformed answer')
  }else{
    const a=parsed.data
    check('Decision',target.decision,a.decision)
    if('visuals' in target&&'visual' in a){
      check('Visual',target.visuals.join(' or '),a.visual,target.visuals.includes(a.visual))
      for(const [role,name] of Object.entries(target.fields)){
        check('Field · '+role,name,Object.hasOwn(a.fields,role)?a.fields[role]!:'Missing')
      }
      const extra=Object.keys(a.fields).filter(k=>!Object.hasOwn(target.fields,k))
      if(extra.length)check('Extra bindings','None',extra.sort().join(', '),false)
    }
    if(target.decision==='author'&&a.decision==='author')check('Output',target.format,a.format)
    if(target.decision==='review'&&a.decision==='review'){
      const ids=(items:string[])=>[...new Set(items)].sort()
      const want=ids(target.findings),got=ids(a.findings)
      check('Errors and warnings',want.join(', ')||'None',got.join(', ')||'None',JSON.stringify(want)===JSON.stringify(got))
    }
    if(target.decision==='clarify'&&a.decision==='clarify'){
      check('Question supplied','Nonempty question',a.question,a.question.length>0)
    }
  }
  return {id,task:c.task,pass:checks.every(v=>v.pass),checks}
}

/** Replay a curated routing decision through real tools. No language model participates. */
export function runReference(id:string):ReferenceRun {
  const c=find(id),tools:AgentToolName[]=[]
  function run<N extends AgentToolName>(name:N,args:unknown){
    tools.push(name)
    return callTool(name,args)
  }
  const {request,columns,...other}=c.input
  const options={...c.reference,...other}
  let actual:EvaluationAnswer
  let spec:VisualizationSpec|undefined,artifact:string|undefined
  if(c.task==='review'){
    const source=object.parse(request)
    spec=run('vizintent_specify',source).spec
    const report=run('vizintent_lint',{spec,data:source.data,...other})
    actual={decision:'review',findings:report.findings.filter(f=>f.severity!=='review').map(f=>f.id)}
  }else if(c.task==='author'){
    const {output,...params}=options as Record<string,unknown>
    const kind=format.parse(output)
    const plan=run('vizintent_specify',{...params,format:kind==='yaml'?'yaml':'json'})
    spec=plan.spec
    const checked=run('vizintent_validate',{spec,data:params.data})
    if(!checked.valid)throw Error(checked.errors.join(' '))
    artifact=kind==='html'||kind==='svg' ? run('vizintent_render',{spec,data:params.data,format:kind}).content :
      kind==='yaml'?plan.yaml:JSON.stringify(spec)
    if(!artifact)throw Error('Missing output for '+id)
    actual={decision:'author',format:kind,visual:spec.visualization.id,fields:spec.selection.fields}
  }else{
    const result=run('vizintent_recommend',options)
    if(!result.recommendation)actual={decision:'clarify',question:result.question??''}
    else actual={decision:'recommend',visual:result.recommendation.id,fields:'fields' in result?result.fields:result.recommendation.mapping}
  }
  return {answer:actual,score:gradeAnswer(id,actual),tools,...(spec?{spec}:{}),...(artifact?{artifact}:{})}
}

export function gradeAnswers(submissions:unknown,part?:EvaluationSplit){
  const answers=object.parse(submissions),cases=evaluationCases(part)
  const ids=new Set(cases.map(c=>c.id))
  for(const key of Object.keys(answers))if(!ids.has(key))throw Error('Unexpected evaluation ID '+key)
  const results=cases.map(c=>gradeAnswer(c.id,answers[c.id]))
  const counts=(rows:EvaluationScore[])=>({passed:rows.filter(r=>r.pass).length,total:rows.length})
  const byTask=Object.fromEntries(task.options.map(k=>[k,counts(results.filter(r=>r.task===k))]))
  return {version:suite.version,split:part??'all',...counts(results),byTask,results}
}
export function runEvaluations(part?:EvaluationSplit){
  const answers=Object.fromEntries(evaluationCases(part).map(c=>[c.id,runReference(c.id).answer]))
  return gradeAnswers(answers,part)
}
