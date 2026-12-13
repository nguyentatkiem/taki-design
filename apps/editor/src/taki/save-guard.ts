import type {OpenDesign} from '../io/designs'
import {autosaveOf} from '../io/auto-save'
type Guarded=Pick<OpenDesign,'doc'|'flush'>
let active:Guarded|null=null
export function watchDocument(session:Guarded,isDirty=()=>autosaveOf(session.doc)?.getStatus()!=='saved'){
  active=session
  const guard=(e:BeforeUnloadEvent)=>{
    if(isDirty()){e.preventDefault();e.returnValue=''}
  }
  const hidden=()=>{if(document.visibilityState==='hidden')void session.flush().catch(()=>{})}
  window.addEventListener('beforeunload',guard)
  document.addEventListener('visibilitychange',hidden)
  return ()=>{if(active===session)active=null;window.removeEventListener('beforeunload',guard);document.removeEventListener('visibilitychange',hidden)}
}
export function beforeRoute(){return active?.flush()}
