import {DesignDoc} from '../doc/design'
import type {StaffField,StaffEdition} from '../doc/types'
import {workspaceWrite} from '../io/db'
import {requestResult} from '../io/document-store'
import {writeTavlaFile} from '../export/tavlaFile'
import {download} from './download'

export async function publishStaffEdition(source:DesignDoc,name:string,fields:StaffField[]){
  const snap=structuredClone(source.toSnapshot())
  if(!name.trim() || !fields.length)throw Error('Hãy đặt tên và chọn ít nhất một trường.')
  for(const f of fields){
    const el=snap.elements[f.id]
    if(!f.label.trim() || !el || el.locked || el.hidden || el.type!==f.kind)throw Error('Có trường chưa đặt tên hoặc lớp đã thay đổi.')
  }
  const revision=await workspaceWrite(['settings'],async tx=>{
    const store=tx.objectStore('settings'),key='taki:staff-revision:'+snap.meta.id
    const previous=await requestResult<number|undefined>(store.get(key))
    const next=(previous??0)+1
    await requestResult(store.put(next,key))
    return next
  })
  const edition:StaffEdition={sourceId:snap.meta.id,revision,fields}
  snap.meta.takiStaff=edition
  snap.meta.title=name.trim()
  const allowed=new Set(fields.map(f=>f.id))
  for(const el of Object.values(snap.elements))el.locked=!allowed.has(el.id)
  const doc=new DesignDoc()
  try{
    doc.load(snap,[...source.assets.values()])
    const archive=await writeTavlaFile(doc)
    if(archive.size>200*1024*1024)throw Error('Gói vượt 200 MiB. Hãy giảm dung lượng ảnh hoặc video.')
    return await download(archive,snap.meta.title+' - v'+revision+'.takidesign')?revision:null
  }finally{doc.destroy()}
}
