import type {OpenDesign} from '../io/designs'
import {autosaveOf} from '../io/auto-save'
let active:OpenDesign|null=null
export function watchDocument(session:OpenDesign){
  active=session
  const guard=(e:BeforeUnloadEvent)=>{
    if(autosaveOf(session.doc)?.getStatus()!=='saved'){e.preventDefault();e.returnValue=''}
  }
  const hidden=()=>{if(document.visibilityState==='hidden')void session.flush().catch(()=>{})}
  window.addEventListener('beforeunload',guard)
  document.addEventListener('visibilitychange',hidden)
  return ()=>{if(active===session)active=null;window.removeEventListener('beforeunload',guard);document.removeEventListener('visibilitychange',hidden)}
}
export function beforeRoute(){return active?.flush()}
