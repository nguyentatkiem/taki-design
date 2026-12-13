import type {Transport} from '@modelcontextprotocol/sdk/shared/transport.js'
import {JSONRPCMessageSchema,type JSONRPCMessage} from '@modelcontextprotocol/sdk/types.js'
import {localServer} from './tools'

// The native child process owns stdin/stdout and the output folder. The renderer
// uses a private loopback session and the same build/measurement path as the UI.
const token=location.hash.slice(1)
history.replaceState(null,'',location.pathname)
async function bridge(action:string,body:BodyInit|null=null,signal?:AbortSignal,extra:Record<string,string>={}){
  const r=await fetch('./_session/'+action,{method:'POST',headers:{Authorization:'Bearer '+token,...extra},body,signal,cache:'no-store'})
  if(!r.ok)throw Error((await r.text()).slice(0,400)||'Không kết nối được với TAKI Agent.')
  return r
}
class LocalTransport implements Transport{
  onmessage?:Transport['onmessage']
  onclose?:Transport['onclose']
  onerror?:Transport['onerror']
  private stop=new AbortController()
  async start(){void this.listen()}
  private async listen(){
    try{
      while(!this.stop.signal.aborted){
        const response=await bridge('next',null,this.stop.signal)
        if(response.status===204)continue
        try{this.onmessage?.(JSONRPCMessageSchema.parse(await response.json()))}
        catch{await bridge('send',JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid JSON-RPC message'}}),this.stop.signal)}
      }
    }catch(e){if(!this.stop.signal.aborted){this.onerror?.(e instanceof Error?e:Error(String(e)));this.onclose?.()}}
  }
  async send(message:JSONRPCMessage){await bridge('send',JSON.stringify(message),this.stop.signal)}
  async close(){this.stop.abort();this.onclose?.()}
}
if(/^[a-f0-9]{64}$/.test(token)){
  const server=localServer(async(blob,title,signal)=>(await bridge('save',blob,signal,{'X-TAKI-Title':encodeURIComponent(title)})).json())
  void server.connect(new LocalTransport()).catch(e=>bridge('error',String(e)))
}
