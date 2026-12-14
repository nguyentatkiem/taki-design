import {preparePhoto} from '../../io/upload'
import {getUpload,type UploadInfo} from '../../io/uploads'
import type {Asset} from '../../doc/types'
import type {Field,Values} from './data'

export type PhotoRef = File | string
type Names = Map<string,PhotoRef|null>
type PhotoIndex = {full:Names; short:Names; ids:Set<string>}
const normalize=(s:string)=>s.trim().normalize('NFC').toLowerCase()
const extension=/\.(png|jpe?g|webp)$/i

function addName(map:Names,key:string,ref:PhotoRef) {
  map.set(key,map.has(key)?null:ref)
}

export function indexPhotos(files:File[], uploads:UploadInfo[] = []):PhotoIndex {
  const full:Names=new Map(), short:Names=new Map(), ids=new Set<string>()
  function add(name:string,ref:PhotoRef,names:Names,stems:Names) {
    const normalized=normalize(name)
    addName(names,normalized,ref)
    if(extension.test(normalized))addName(stems,normalized.replace(extension,''),ref)
  }
  for(const item of uploads){
    ids.add(item.id)
    add(item.name,item.id,full,short)
  }
  const localNames:Names=new Map(),localStems:Names=new Map()
  for(const file of files)if(extension.test(file.name))add(file.name,file,localNames,localStems)
  return {full:new Map([...full,...localNames]),short:new Map([...short,...localStems]),ids}
}

function resolvePhoto(name:string,photos:PhotoIndex) {
  const raw=name.trim()
  if(raw.startsWith('taki:')){
    const id=raw.slice(5)
    return photos.ids.has(id)?id:undefined
  }
  const key=normalize(raw)
  return photos.full.has(key)?photos.full.get(key):photos.short.get(key)
}
export function photoProblem(name:string,photos:PhotoIndex) {
  const ref=resolvePhoto(name,photos)
  if(ref===null)return 'Trùng tên ảnh '+name+'. Hãy dùng tên đầy đủ, mã ảnh trong kho hoặc đổi tên tệp.'
  if(ref===undefined)return 'Thiếu ảnh '+name+'.'
  if(typeof ref!=='string' && ref.size>8*1024*1024)return 'Ảnh '+name+' vượt 8 MiB.'
}
export async function rowPhotos(row:Values,fields:Field[],photos:PhotoIndex,cache:Map<PhotoRef,Asset>,cacheLimit=8) {
  const assets=new Map<string,Asset>()
  for(const field of fields){
    const name=row[field.key]
    if(field.kind!=='image'||!name?.trim())continue
    const ref=resolvePhoto(name,photos)
    if(ref==null)throw Error(photoProblem(name,photos))
    let asset=cache.get(ref)
    if(!asset){
      try {asset=typeof ref==='string'?await getUpload(ref):await preparePhoto(ref)}
      catch(error){
        if(error instanceof DOMException)throw Error('Không đọc được ảnh '+name+'. Hãy kiểm tra hoặc thay ảnh.')
        throw error
      }
      if(!asset)throw Error('Ảnh '+name+' đã được gỡ khỏi kho. Hãy cập nhật danh mục ảnh.')
      cache.set(ref,asset)
      if(cache.size>cacheLimit)cache.delete(cache.keys().next().value!)
    }
    assets.set(name,asset)
  }
  return assets
}
