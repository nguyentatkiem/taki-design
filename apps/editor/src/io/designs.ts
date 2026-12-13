import * as Y from 'yjs'
import {DesignDoc,newId} from '../doc/design'
import type {Asset,DesignMeta,DesignSnapshot} from '../doc/types'
import {db,workspaceWrite} from './db'
import {thumbnail} from '../export/render'
import {readTavlaFile} from '../export/tavlaFile'
import {getMedia} from './media'
import {track} from '../stats/client'
import {forgetRoom} from '../collab/rooms'
import {appendChanges,databaseName,documentStore,hydrate,projectLock,requestResult,withProjectLock} from './document-store'
import {attachAutosave,autosaveOf,mergeChanges} from './auto-save'

export interface DesignEntry{
  id:string;title:string;width:number;height:number;formatId?:string;createdAt:number;updatedAt:number;pages:number
  starred?:boolean;folder?:string;deletedAt?:number;ownedMedia?:string[];purging?:boolean
}
const listeners=new Set<()=>void>()
export function onDesignsChange(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn)}}
export const notifyDesigns=()=>listeners.forEach(fn=>fn())
export async function listDesigns(trash=false){
  return (await db.all<DesignEntry>('designs')).map(x=>x.value).filter(e=>Boolean(e.deletedAt)===trash)
    .sort((a,b)=>(b.deletedAt??b.updatedAt)-(a.deletedAt??a.updatedAt)||a.id.localeCompare(b.id))
}
export const getThumb=(id:string)=>db.get<Blob>('thumbs',id)
export async function updateEntry(id:string,patch:Partial<DesignEntry>){
  await workspaceWrite(['designs'],async tx=>{
    const store=tx.objectStore('designs'),prev=await requestResult<DesignEntry|undefined>(store.get(id))
    if(!prev)throw Error('Không tìm thấy dự án.')
    await requestResult(store.put({...prev,...patch,id},id))
  })
  notifyDesigns()
}
function metadata(doc:DesignDoc){
  const {id,title,width,height,formatId,createdAt}=doc.snapshot.meta
  return {id,title,width,height,formatId,createdAt,pages:doc.snapshot.pageOrder.length,updatedAt:Date.now()}
}
export async function saveEntry(doc:DesignDoc){await updateEntry(doc.snapshot.meta.id,metadata(doc))}
async function refreshThumb(doc:DesignDoc){
  const snap=doc.toSnapshot(),id=snap.meta.id
  if(!snap.pageOrder[0])return
  const pic=await thumbnail(doc,snap,snap.pageOrder[0])
  await workspaceWrite(['thumbs','designs'],async tx=>{
    if(await requestResult(tx.objectStore('designs').getKey(id)))await requestResult(tx.objectStore('thumbs').put(pic,id))
  })
}
function eraseDoc(id:string){
  const req=indexedDB.deleteDatabase(databaseName(id))
  return new Promise<void>((resolve,reject)=>{
    req.onsuccess=()=>resolve();req.onerror=()=>reject(req.error)
    req.onblocked=()=>reject(Error('Hãy đóng các cửa sổ đang dùng dự án rồi thử xóa lại.'))
  })
}
export async function createDesign(init:{snapshot?:DesignSnapshot;assets?:Asset[];meta?:Partial<DesignMeta>},media:Map<string,Blob>=new Map()){
  track('design_created')
  const id=newId(),now=Date.now(),doc=new DesignDoc()
  const meta:DesignMeta={title:'Untitled design',width:1080,height:1080,unit:'px',...init.snapshot?.meta,...init.meta,id,createdAt:now,updatedAt:now}
  if(init.snapshot)doc.load({...init.snapshot,meta},init.assets??[])
  else{doc.load({meta,pageOrder:[],pages:{},elements:{}});doc.addPage()}
  const store=await documentStore(id,true)
  try{
    await appendChanges(store,doc,Y.encodeStateAsUpdate(doc.ydoc))
    await workspaceWrite(['designs','media'],async tx=>{
      for(const [key,value] of media)await requestResult(tx.objectStore('media').add(value,key))
      await requestResult(tx.objectStore('designs').add({...metadata(doc),ownedMedia:[...media.keys()]},id))
    })
  }catch(e){store.close();await eraseDoc(id).catch(()=>{});doc.destroy();throw e}
  store.close()
  try{await refreshThumb(doc)}catch{/* The document is committed; thumbnails are optional. */}
  doc.destroy();notifyDesigns();return id
}
export interface OpenDesign{doc:DesignDoc;flush:()=>Promise<void>;abandon:()=>void;close:()=>Promise<void>}
export async function openDesign(id:string,_opts?:{joining?:boolean}):Promise<OpenDesign|null>{
  const release=await projectLock(id)
  let store:IDBDatabase|undefined,doc:DesignDoc|undefined
  try{
    const entry=await db.get<DesignEntry>('designs',id)
    if(!entry||entry.deletedAt){release();return null}
    store=await documentStore(id);const database=store
    doc=new DesignDoc();const design=doc
    await hydrate(database,design)
    if(!design.snapshot.pageOrder.length || design.snapshot.meta.id!==id)throw Error('Nội dung dự án không đầy đủ. Hãy mở tệp sao lưu.')
    let thumbTimer:ReturnType<typeof setTimeout>|undefined,thumbWork:Promise<void>|undefined
    const saver=attachAutosave(design,async updates=>{
      await appendChanges(database,design,mergeChanges(updates))
      await saveEntry(design)
      clearTimeout(thumbTimer)
      thumbTimer=setTimeout(()=>{thumbWork=refreshThumb(design).catch(()=>{})},800)
    })
    let closing:Promise<void>|null=null
    return {doc:design,flush:saver.flush,abandon:()=>{clearTimeout(thumbTimer);saver.detach();database.close();design.destroy();release()},close:()=>{
      if(closing)return closing
      closing=(async()=>{
        await saver.flush()
        saver.detach();clearTimeout(thumbTimer)
        await thumbWork
        database.close();design.destroy();release()
      })().catch(e=>{closing=null;throw e})
      return closing
    }}
  }catch(e){store?.close();doc?.destroy();release();throw e}
}
export async function persistDesignNow(doc:DesignDoc){
  const saver=autosaveOf(doc)
  if(!saver)throw Error('Dự án chưa được mở để lưu.')
  await saver.flush()
}

async function freshMedia(snapshot:DesignSnapshot,files:Map<string,Blob>){
  const targets=Object.values(snapshot.elements).filter(el=>el.type==='video')
  const track=snapshot.meta.soundtrack
  const refs=new Set([...targets.map(el=>el.mediaId),...(track?[track.mediaId]:[])])
  const copies=new Map<string,Blob>(),mapped=new Map<string,string>()
  for(const id of refs){
    const blob=files.get(id);if(!blob)throw Error('Thiếu dữ liệu đa phương tiện trong bản sao.')
    const next=newId();mapped.set(id,next);copies.set(next,blob)
  }
  for(const el of targets)el.mediaId=mapped.get(el.mediaId)!
  if(track)track.mediaId=mapped.get(track.mediaId)!
  return copies
}
export async function createIndependentDesign(snapshot: DesignSnapshot, assets: Asset[]) {
  const refs = Object.values(snapshot.elements).flatMap(el => el.type === 'video' ? [el.mediaId] : [])
  if (snapshot.meta.soundtrack) refs.push(snapshot.meta.soundtrack.mediaId)
  const files = new Map<string, Blob>()
  for (const key of new Set(refs)) {
    const blob = await getMedia(key)
    if (blob) files.set(key, blob)
  }
  const copy = structuredClone(snapshot)
  return createDesign({snapshot: copy, assets}, await freshMedia(copy, files))
}

export async function duplicateDesign(id:string):Promise<string|null>{
  const entry=await db.get<DesignEntry>('designs',id)
  if(!entry||entry.deletedAt)return null
  const database=await documentStore(id),doc=new DesignDoc()
  try{
    await hydrate(database,doc)
    const snapshot=structuredClone(doc.toSnapshot())
    snapshot.meta.title+=' · Bản sao'
    return await createIndependentDesign(snapshot, [...doc.assets.values()])
  }finally{database.close();doc.destroy()}
}
export async function importDesign(file:Blob, prepare?: (snapshot: DesignSnapshot) => void):Promise<string|null>{
  const parsed=readTavlaFile(new Uint8Array(await file.arrayBuffer()))
  if(!parsed)return null
  const doc=new DesignDoc()
  try{
    Y.applyUpdate(doc.ydoc,parsed.update)
    const snapshot=structuredClone(doc.toSnapshot())
    prepare?.(snapshot)
    const media=await freshMedia(snapshot,new Map(parsed.media.map(x=>[x.id,x.blob])))
    return await createDesign({snapshot,assets:[...doc.assets.values()]},media)
  }finally{doc.destroy()}
}
export async function deleteDesign(id:string,permanent=false){
  await withProjectLock(id,async()=>{
    const entry=await db.get<DesignEntry>('designs',id)
    if(!entry)return
    if(!permanent){if(!entry.deletedAt)await updateEntry(id,{deletedAt:Date.now()});return}
    if(!entry.deletedAt)throw Error('Chỉ xóa vĩnh viễn dự án trong thùng rác.')
    await updateEntry(id,{purging:true})
    await eraseDoc(id)
    await workspaceWrite(['designs','thumbs','versions','media'],async tx=>{
      const versions=tx.objectStore('versions')
      const keys=await requestResult(versions.getAllKeys(IDBKeyRange.bound(id+':',id+':\uffff')))
      for(const key of keys)versions.delete(key)
      for(const key of entry.ownedMedia??[])tx.objectStore('media').delete(key)
      tx.objectStore('thumbs').delete(id);tx.objectStore('designs').delete(id)
    })
    forgetRoom(id);notifyDesigns()
  })
}
