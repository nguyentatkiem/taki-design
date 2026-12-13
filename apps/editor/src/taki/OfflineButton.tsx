import {useEffect,useState} from 'react'

export function OfflineButton(){
 const [state,setState]=useState<'idle'|'installing'|'ready'|'failed'>('idle')
 useEffect(()=>{
  if(window.tavlaDesktop||!('serviceWorker' in navigator))return
  navigator.serviceWorker.getRegistration().then(reg=>{if(reg?.active)setState('ready')}).catch(()=>{})
 },[])
 if(window.tavlaDesktop)return <small className="tk-offline">Kho mẫu trên thiết bị</small>
 if(!('serviceWorker'in navigator)||!import.meta.env.PROD)return null
 async function install(){
  setState('installing')
  try{
   const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'})
   if(!reg.active){
    const worker=reg.installing??reg.waiting
    if(!worker)throw Error()
    await new Promise<void>((resolve,reject)=>{
     const changed=()=>{if(worker.state==='activated'){worker.removeEventListener('statechange',changed);resolve()}else if(worker.state==='redundant'){worker.removeEventListener('statechange',changed);reject(Error())}}
     worker.addEventListener('statechange',changed);changed()
    })
   }
   setState('ready')
  }catch{setState('failed')}
 }
 return <button className="tk-import" disabled={state==='installing'||state==='ready'} onClick={install}>
 {{idle:'Cài dùng ngoại tuyến',installing:'Đang tải kho ngoại tuyến…',ready:'✓ Đã cài ngoại tuyến',failed:'Thử cài ngoại tuyến lại'}[state]}</button>
}
