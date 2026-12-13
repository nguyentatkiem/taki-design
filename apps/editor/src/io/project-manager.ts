import {newId} from '../doc/design'
import {db,workspaceWrite} from './db'
import {notifyDesigns,openDesign,type DesignEntry} from './designs'
import {requestResult,withProjectLock} from './document-store'

export interface Folder{id:string;name:string}
const folderKey='taki:folders-03'
export function validName(value:string){
  const name=value.trim()
  if(!name||name.length>160)throw Error('Nhập tên từ 1 đến 160 ký tự.')
  return name
}
export async function listFolders():Promise<Folder[]>{return await db.get('settings',folderKey)??[]}
export async function editFolder(id:string|null,name:string|null){
  const clean=name===null?null:validName(name)
  await workspaceWrite(['settings','designs'],async tx=>{
    const store=tx.objectStore('settings')
    const folders:Folder[]=await requestResult(store.get(folderKey))??[]
    if(id&&!folders.some(f=>f.id===id))throw Error('Thư mục đã được xóa.')
    if(clean && folders.some(f=>f.id!==id&&f.name.toLocaleLowerCase('vi')===clean.toLocaleLowerCase('vi')))throw Error('Tên thư mục đã tồn tại.')
    if(!id&&clean)folders.push({id:newId(),name:clean})
    if(id&&clean)folders.find(f=>f.id===id)!.name=clean
    if(id&&!clean){
      const designs=tx.objectStore('designs')
      for(const entry of await requestResult<DesignEntry[]>(designs.getAll())){
        if(entry.folder===id){delete entry.folder;designs.put(entry,entry.id)}
      }
    }
    store.put(folders.filter(f=>clean!==null||f.id!==id),folderKey)
  })
  notifyDesigns()
}
export async function moveProject(id:string,folder:string,restore=false){
  await withProjectLock(id,()=>workspaceWrite(['settings','designs'],async tx=>{
    const designs=tx.objectStore('designs'),entry=await requestResult<DesignEntry|undefined>(designs.get(id))
    if(!entry||entry.purging||Boolean(entry.deletedAt)!==restore)throw Error('Dự án đã thay đổi. Hãy tải lại danh sách.')
    const folders:Folder[]=await requestResult(tx.objectStore('settings').get(folderKey))??[]
    const target=restore?entry.folder:folder
    if(target&&!folders.some(f=>f.id===target)){
      if(!restore)throw Error('Thư mục đã được xóa.')
      delete entry.folder
    }else entry.folder=target||undefined
    if(restore)delete entry.deletedAt
    designs.put(entry,id)
  }))
  notifyDesigns()
}
export async function renameProject(id:string,value:string){
  const name=validName(value),session=await openDesign(id)
  if(!session)throw Error('Không tìm thấy dự án.')
  try{session.doc.setMeta({title:name});await session.flush()}
  finally{await session.close().catch(()=>session.abandon())}
}
