import * as Y from 'yjs'
import type {DesignDoc} from '../doc/design'

export type SaveStatus='saved'|'saving'|'error'
const sessions=new WeakMap<DesignDoc,ReturnType<typeof attachAutosave>>()
export function autosaveOf(doc:DesignDoc){return sessions.get(doc)}
export function attachAutosave(doc:DesignDoc,write:(changes:Uint8Array[])=>Promise<void>){
  let status:SaveStatus='saved', pending:Uint8Array[]=[], active:Promise<void>|null=null
  const listeners=new Set<()=>void>()
  function emit(next:SaveStatus){if(status!==next){status=next;listeners.forEach(l=>l())}}
  async function drain(){
    while(pending.length){
      const batch=pending;pending=[]
      try{await write(batch)}
      catch(e){pending=batch.concat(pending);emit('error');throw e}
    }
    emit('saved')
  }
  function flush():Promise<void>{
    if(active)return active.then(()=>pending.length?flush():undefined)
    if(!pending.length)return Promise.resolve()
    emit('saving')
    active=Promise.resolve().then(drain).finally(()=>{active=null})
    return active
  }
  function onUpdate(bytes:Uint8Array){
    pending.push(bytes);emit('saving')
    void flush().catch(()=>{})
  }
  doc.ydoc.on('update',onUpdate)
  const session={
    flush,getStatus:()=>status,subscribe:(cb:()=>void)=>{listeners.add(cb);return()=>{listeners.delete(cb)}},
    detach:()=>{doc.ydoc.off('update',onUpdate);sessions.delete(doc);listeners.clear()}
  }
  sessions.set(doc,session)
  return session
}
export const mergeChanges=(updates:Uint8Array[])=>updates.length===1?updates[0]:Y.mergeUpdates(updates)
