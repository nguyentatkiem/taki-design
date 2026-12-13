import * as Y from 'yjs'
import type {DesignDoc} from '../doc/design'

export const databaseName = (id:string) => 'taki-design-doc-'+id
export function requestResult<T>(req:IDBRequest<T>):Promise<T>{
  return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
}
export function committed(tx:IDBTransaction):Promise<void>{
  return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('Giao dịch đã bị hủy.'))})
}
// Read the original y-indexeddb schema, and acknowledge writes only after transaction completion.
export async function documentStore(id:string,create=false){
  const request=indexedDB.open(databaseName(id))
  request.onupgradeneeded=()=>{
    if(!create){request.transaction?.abort();return}
    request.result.createObjectStore('updates',{autoIncrement:true})
    request.result.createObjectStore('custom')
  }
  const db=await requestResult(request)
  db.onversionchange=()=>db.close()
  return db
}
export async function hydrate(db:IDBDatabase,doc:DesignDoc){
  const updates=await requestResult(db.transaction('updates').objectStore('updates').getAll())
  Y.transact(doc.ydoc,()=>{for(const bytes of updates)Y.applyUpdate(doc.ydoc,bytes)},'load')
}
export function appendChanges(db:IDBDatabase,doc:DesignDoc,bytes:Uint8Array){
  const tx=db.transaction('updates','readwrite')
  const done=committed(tx)
  const store=tx.objectStore('updates')
  const count=store.count()
  count.onsuccess=()=>{
    if(count.result>=500){store.clear();store.add(Y.encodeStateAsUpdate(doc.ydoc))}
    else store.add(bytes)
  }
  return done
}

export class ProjectBusy extends Error {
  constructor(){super('Dự án đang mở ở cửa sổ khác. Đóng cửa sổ đó hoặc tạo một bản sao để chỉnh sửa.')}
}
export async function projectLock(id:string):Promise<()=>void>{
  if(!navigator.locks)throw Error('Hãy mở TAKI DESIGN qua HTTPS, localhost hoặc ứng dụng máy tính để có thể khóa dự án khi lưu.')
  return new Promise((resolve,reject)=>{
    navigator.locks.request(databaseName(id),{ifAvailable:true},lock=>{
      if(!lock)throw new ProjectBusy()
      return new Promise<void>(release=>resolve(release))
    }).catch(reject)
  })
}
export async function withProjectLock<T>(id:string,work:()=>Promise<T>){
  const release=await projectLock(id)
  try{return await work()}finally{release()}
}
