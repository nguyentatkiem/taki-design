import {useEffect,useState} from 'react'
import {account,disconnect,external,localAssistant,models,signIn,type Model} from './api'

export function AccountBox({onModel}:{onModel:(id:string)=>void}){
  const [state,setState]=useState<Awaited<ReturnType<typeof account>>>()
  const [list,setList]=useState<Model[]>([]),[chosen,choose]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [welcomed,setWelcomed]=useState(false)
  const [revision,reload]=useState(0)
  useEffect(()=>{
    let live=true,timer:ReturnType<typeof setTimeout>
    async function read(){try{const s=await account();if(!live)return;setState(s);setError(s.error??'')
      if(s.pending){timer=setTimeout(read,1000);return}
      const items=s.enabled?await models():[];if(!live)return
      setList(items);choose(items[0]?.id??'');onModel(items[0]?.id??'')
    }catch(e){if(live){setError((e as Error).message);onModel('')}}}
    if(localAssistant())void read()
    return ()=>{live=false;clearTimeout(timer)}
  },[revision,onModel])
  async function change(connect:boolean){setBusy(true);try{if(connect)await signIn();else await disconnect();reload(n=>n+1)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  return <div className="ai-account">{localAssistant()?<>
    {state?.enabled&&!welcomed&&!localStorage.getItem('taki:chatgpt-welcome')&&<div role="status">Các yêu cầu AI đủ điều kiện sẽ dùng hạn mức ChatGPT của bạn. <button onClick={()=>{localStorage.setItem('taki:chatgpt-welcome','1');setWelcomed(true)}}>Đã hiểu</button></div>}
    {state?.connected?<><span>{state.email} · {state.enabled?'Dùng hạn mức ChatGPT':'Chưa cấp quyền dùng hạn mức'}</span>
      {list.length>0&&<label>Mô hình<select value={chosen} onChange={e=>{choose(e.target.value);onModel(e.target.value)}}>{list.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>}
      <button onClick={()=>void external('usage')}>Quản lý hạn mức</button></>:null}
    {!state?.enabled&&!state?.pending&&<button disabled={busy} onClick={()=>void change(true)}>Continue with ChatGPT</button>}
    {state?.pending&&<span role="status">Đang chờ cấp quyền trong trình duyệt…</span>}
    {(state?.connected||state?.pending)&&<button disabled={busy} onClick={()=>void change(false)}>Ngắt kết nối</button>}
    {error&&<small role="status">{error}</small>}</>:<small>Bản web dùng các công cụ tại máy. Kết nối thuê bao trong bản Mac hoặc localhost.</small>}</div>
}
