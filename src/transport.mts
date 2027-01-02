export interface HttpProviderOptions {
  url:string
  headers?:Readonly<Record<string,string>>
  credentials?:RequestCredentials
  fetch?:typeof fetch
}

export const media='application/json'
export async function readText(body:ReadableStream<Uint8Array>|null,limit:number){
  if(!body)throw Error('Empty query message.')
  const reader=body.getReader()
  const decoder=new TextDecoder()
  let bytes=0,text=''
  try{
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      bytes+=value.byteLength
      if(bytes>limit){await reader.cancel();throw Error('Query message exceeds size limit.')}
      text+=decoder.decode(value,{stream:true})
    }
    return text+decoder.decode()
  }finally{reader.releaseLock()}
}
export function isJSON(h:Headers){
  return h.get('content-type')?.split(';')[0]?.trim().toLowerCase()===media
}

export function endpointURL(url:string){
  const endpoint=new URL(url,globalThis.location?.href)
  if(endpoint.username||endpoint.password||endpoint.hash||
     !(endpoint.protocol==='https:'||endpoint.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname)))
    throw Error('Choose an HTTPS or loopback endpoint.')
  return endpoint
}
export async function json(body:ReadableStream<Uint8Array>|null,limit:number){
  return JSON.parse(await readText(body,limit))
}
