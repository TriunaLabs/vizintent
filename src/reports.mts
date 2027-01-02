import {ReleaseLimitError} from './release-limit.mjs'
import {z} from 'zod'
import {AccessDeniedError} from './access-policy.mjs'
import {validateSummary,type SummaryProvider} from './summary.mjs'
import {parseDownload,describe,maxBytes,type ExportSource,type ExportRequest,type ExportFile} from './downloads.mjs'
import {endpointURL,media,json,isJSON,readText,type HttpProviderOptions} from './transport.mjs'

export {createSummaryProvider,createSummaryExplorer,createSummaryAdapter,validateSummary} from './summary.mjs'
export type {SummaryReport,SummaryBucket,SummaryPlan,SummaryProvider} from './summary.mjs'
export type {ExportFile,ExportRequest,ExportSource} from './downloads.mjs'
export type {ExportFormat} from './access-policy.mjs'

const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}
const error=(status:number)=>Response.json({error:status===429?'Report limit reached':status===403?'Access denied':'Invalid request'},{status,headers})
type Resolver<T>=(request:Request)=>T|null|Promise<T|null>
const read=z.strictObject({schema:z.literal('vizintent-summary/1')})
const download=z.strictObject({schema:z.literal('vizintent-export/1'),request:z.unknown()})
function handle<T>(resolve:Resolver<T>,respond:(provider:T,input:unknown,signal:AbortSignal)=>Promise<Response>){
  return async(request:Request)=>{
    if(request.method!=='POST')return error(405)
    if(!isJSON(request.headers))return error(415)
    let source:T|null
    try{source=await resolve(request)}catch{return error(403)}
    if(!source)return error(403)
    let input:unknown
    try{input=await json(request.body,65536)}catch{return error(400)}
    try{
      request.signal.throwIfAborted()
      return await respond(source,input,request.signal)
    }catch(e){return error(e instanceof ReleaseLimitError?429:403)}
  }
}
export function createSummaryHandler(resolve:Resolver<SummaryProvider>){
  return handle(resolve,async(provider,input,signal)=>{
    if(!read.safeParse(input).success)return error(400)
    const result=validateSummary(await provider.summary(signal))
    signal.throwIfAborted()
    provider.assertAccess()
    return Response.json(result,{headers})
  })
}
type Source=ExportSource&{assertAccess?():void}
export function createExportHandler(resolve:Resolver<Source>){
  return handle(resolve,async(provider,input,signal)=>{
    let request:ExportRequest
    try{request=parseDownload(download.parse(input).request)}catch{return error(400)}
    if(!provider.exportData||!provider.assertAccess)return error(403)
    const file=await provider.exportData(request,signal)
    const expected=describe(request.format,!request.query)
    if(file.contentType!==expected.contentType||file.filename!==expected.filename||
      new TextEncoder().encode(file.body).length>maxBytes)return error(403)
    signal.throwIfAborted()
    provider.assertAccess()
    return new Response(file.body,{headers:{...headers,'content-type':expected.contentType,
      'content-disposition':'attachment; filename="'+expected.filename+'"',
      'content-security-policy':"default-src 'none'; sandbox"}})
  })
}
async function post({url,fetch:send=globalThis.fetch,headers,credentials='same-origin'}:HttpProviderOptions,body:object,signal?:AbortSignal){
  const response=await send(endpointURL(url).href,{method:'POST',body:JSON.stringify(body),signal,credentials,cache:'no-store',
    redirect:'error',headers:{...headers,'content-type':media}})
  signal?.throwIfAborted()
  if(response.status===429)throw new ReleaseLimitError()
  if(!response.ok)throw new AccessDeniedError()
  return response
}
export function httpSummaryProvider(options:HttpProviderOptions){
  return {async summary(signal?:AbortSignal){
    const response=await post(options,{schema:'vizintent-summary/1'},signal)
    if(!isJSON(response.headers))throw new AccessDeniedError()
    const data=await json(response.body,maxBytes)
    signal?.throwIfAborted()
    return validateSummary(data)
  }}
}
export async function requestExport(options:HttpProviderOptions,input:ExportRequest,signal?:AbortSignal):Promise<ExportFile>{
  const request=parseDownload(input)
  const result=await post(options,{schema:'vizintent-export/1',request},signal)
  const file=describe(request.format,!request.query)
  if(result.headers.get('content-type')!==file.contentType||
    result.headers.get('content-disposition')!=='attachment; filename="'+file.filename+'"')throw new AccessDeniedError()
  const body=await readText(result.body,maxBytes)
  signal?.throwIfAborted()
  return {...file,body}
}
