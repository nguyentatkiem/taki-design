import {preparePhoto} from '../../io/upload'
import type {Asset} from '../../doc/types'
import type {Field,Values} from './data'

const normalize=(s:string)=>s.trim().normalize('NFC').toLowerCase()
export function indexPhotos(files:File[]) {
  const names=new Map<string,File|null>()
  for(const file of files.filter(f=>/\.(png|jpe?g|webp)$/i.test(f.name))){
    const full=normalize(file.name)
    for(const key of new Set([full,full.replace(/\.[^.]+$/,'')])) names.set(key,names.has(key)?null:file)
  }
  return names
}
export function photoProblem(name:string,files:ReturnType<typeof indexPhotos>){
  const file=files.get(normalize(name))
  if(file===null)return 'Trùng tên ảnh '+name+'. Hãy dùng tên tệp đầy đủ hoặc đổi tên.'
  if(!file)return 'Thiếu ảnh '+name+'.'
  if(file.size>8*1024*1024)return 'Ảnh '+name+' vượt 8 MiB.'
}
export async function rowPhotos(row:Values,fields:Field[],files:ReturnType<typeof indexPhotos>,cache:Map<File,Asset>,cacheLimit=8) {
  const assets=new Map<string,Asset>()
  for(const f of fields){
    const name=row[f.key]
    if(f.kind!=='image'||!name)continue
    const file=files.get(normalize(name))
    if(!file)throw Error(photoProblem(name,files))
    let asset=cache.get(file)
    if(!asset){
      try {asset=await preparePhoto(file)}
      catch (error) {
        if (error instanceof DOMException) throw Error('Không đọc được ảnh '+file.name+'. Hãy kiểm tra hoặc thay tệp ảnh.')
        throw error
      }
      cache.set(file,asset)
      if(cache.size>cacheLimit)cache.delete(cache.keys().next().value!)
    }
    assets.set(name,asset)
  }
  return assets
}
