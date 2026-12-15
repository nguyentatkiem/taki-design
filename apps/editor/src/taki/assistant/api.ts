type Account = {connected:boolean;enabled:boolean;pending:boolean;email:string;error?:string}
export type Model = {id:string;name:string}
const desktop=()=> (window as unknown as {tavlaDesktop?:{assistant?:(action:string,data?:unknown)=>Promise<unknown>}}).tavlaDesktop?.assistant
export const localAssistant=()=>Boolean(desktop())||['127.0.0.1','localhost'].includes(location.hostname)
async function call<T>(action:string,data?:unknown):Promise<T>{
  const ipc=desktop()
  if(ipc)return await ipc(action,data) as T
  if(!localAssistant())throw Error('Dùng bản Mac hoặc mở localhost bằng npm run studio để kết nối thuê bao.')
  let response:Response
  try{response=await fetch('/taki-assistant',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,data})})}
  catch{throw Error('Chưa kết nối được máy chủ TAKI trên máy này.')}
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('Mở localhost bằng npm run studio để kết nối ChatGPT.')
  const result=await response.json()
  if(!response.ok)throw Error(result.error??'Kết nối chưa sẵn sàng.')
  return result.result
}
export const account=()=>call<Account>('status')
export const disconnect=()=>call('disconnect')
export async function signIn(){
  const popup=!desktop()?window.open('about:blank','_blank'):null
  if(!desktop()&&!popup)throw Error('Hãy cho phép mở cửa sổ đăng nhập.')
  if(popup)popup.opener=null
  try{const {url}=await call<{url?:string}>('connect')
    if(url){if(new URL(url).origin!=='https://auth.openai.com')throw Error('Địa chỉ đăng nhập không hợp lệ.')
      if(popup)popup.location.replace(url);else throw Error('Hãy cho phép mở cửa sổ đăng nhập.')}
  }catch(e){popup?.close();throw e}
}
export function external(action:'openChat'|'usage'){
  const ipc=desktop()
  if(ipc)return ipc(action)
  window.open(action==='openChat'?'https://chatgpt.com/':'https://chatgpt.com/settings/usage','_blank','noopener')
}
export const models=()=>call<Model[]>('models')
export async function ask(model:string,prompt:string,image?:string){
  const answer=await call<string>('design',{model,prompt,image})
  return JSON.parse(answer.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')) as unknown
}
