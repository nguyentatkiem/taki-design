import * as Y from 'yjs'
import {DesignDoc} from '../../doc/design'
import {getMedia,putMedia,registerRemoteMediaOwner} from '../../io/media'
import {readTavlaFile,writeTavlaFile} from '../../export/tavlaFile'
import {teamJson,teamRequest,type Room,type Workspace} from './api'
import {watchDocument} from '../save-guard'

export async function openTeam(id:string,notify:(state:{room:Room;status:string;revoked:boolean})=>void){
  const workspace=await teamJson<Workspace>()
  const initial=workspace.rooms.find(r=>r.id===id)
  if(!initial)throw Error('Không tìm thấy thiết kế nhóm.')
  let room=initial,seen=0,dirty=0,saved=0,closed=false,revoked=false
  const doc=new DesignDoc(),url='/rooms/'+id+'/file',remote=Symbol('server')
  const status=(message:string)=>{if(!closed)notify({room,status:message,revoked})}
  async function pull(){
    const response=await teamRequest(url+'?since='+seen)
    if(closed||response.status===204)return
    const archive=readTavlaFile(new Uint8Array(await response.arrayBuffer()))
    if(!archive)throw Error('Không đọc được tệp trên máy chủ nhóm.')
    for(const {id,blob} of archive.media){
      const existing=await getMedia(id)
      if(existing){
        const a=new Uint8Array(await existing.arrayBuffer()),b=new Uint8Array(await blob.arrayBuffer())
        if(a.length!==b.length||a.some((v,i)=>v!==b[i]))throw Error('Mã phương tiện đã tồn tại với nội dung khác.')
      }else await putMedia(id,blob)
    }
    if(closed)return
    Y.applyUpdate(doc.ydoc,archive.update,remote)
    seen=Number(response.headers.get('X-Revision'))
  }
  try{await pull()}catch(e){doc.destroy();throw e}
  let timer:ReturnType<typeof setTimeout>,job:Promise<void>|undefined
  function cycle(){
    if(job)return job
    job=(async()=>{
      if(revoked)throw Error('Quyền truy cập đã bị thu hồi.')
      do{
        if(closed)return
        if(saved!==dirty){
          const sending=dirty
          await teamJson<Room>(url,{method:'PUT',body:await writeTavlaFile(doc)})
          saved=sending
        }
        const ws=await teamJson<Workspace>()
        const latest=ws.rooms.find(r=>r.id===id)
        if(!latest)throw Object.assign(Error('Quyền truy cập thiết kế đã bị thu hồi.'),{status:403})
        // Read the archive before exposing the review buttons for this revision.
        if(latest.rev!==seen)await pull()
        room={...latest,rev:seen,submitted:latest.submitted===seen?seen:0}
      }while(dirty!==saved)
      status('Đã đồng bộ · v'+seen)
    })().catch(e=>{if(e.status===401||e.status===403)revoked=true;status((dirty!==saved?'Chưa lưu · ':'')+e.message);throw e}).finally(()=>{job=undefined})
    return job
  }
  const tick=()=>{if(!revoked)void cycle().catch(()=>{})}
  const change=(_update:Uint8Array,origin:unknown)=>{
    if(origin===remote||room.access==='viewer'||revoked)return
    dirty++;status('Đang chờ đồng bộ…');clearTimeout(timer);timer=setTimeout(tick,250)
  }
  doc.ydoc.on('update',change)
  const stopOwner=registerRemoteMediaOwner(doc.snapshot.meta.id)
  async function flush(){while(dirty!==saved)await cycle()}
  const unwatch=watchDocument({doc,flush},()=>dirty!==saved)
  const interval=setInterval(tick,1100)
  status('Đã đồng bộ · v'+seen)
  return {doc,me:workspace.me,flush,cycle,currentRoom:()=>room,hasUnsaved:()=>dirty!==saved,discardOnExit(){unwatch()},close(){
    closed=true;clearTimeout(timer);clearInterval(interval);unwatch();stopOwner();doc.ydoc.off('update',change);doc.destroy()
  }}
}
