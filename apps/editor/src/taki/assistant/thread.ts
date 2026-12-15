import {db,workspaceWrite} from '../../io/db'
import {requestResult} from '../../io/document-store'
import type {DesignSnapshot,Element,Asset} from '../../doc/types'
import type {DesignDoc} from '../../doc/design'
import {thumbnail} from '../../export/render'

export type Patches=Record<string,Partial<Element>>
export type Option={title:string;patches:Patches;additions?:{page:string;elements:Element[]}}
export type Turn={id:string;prompt:string;answer:string;page:string;focus?:string;options:string[];approved?:number;approvedAt?:number;approvalNote?:string;time:number;campaign?:string;project?:string}
export type Evidence={source:DesignSnapshot;assets:Asset[];options:Option[];image:Blob;thumbnails:Blob[]}
const prefix=(id:string)=>'chat43:'+id+':'
export const readThread=async(id:string)=>(await db.get<Turn[]>('settings',prefix(id)+'turns'))??[]
type StoredEvidence=Omit<Evidence,'assets'>&{assetIds:string[]}
export async function evidence(id:string,turn:string):Promise<Evidence|undefined>{
 const key=prefix(id),data=await db.get<StoredEvidence>('settings',key+turn)
 if(!data)return undefined
 const assets=await Promise.all(data.assetIds.map(async assetId=>{
   const a=await db.get<Asset>('settings',key+'asset:'+assetId)
   if(!a)throw Error('Thiếu ảnh trong phương án đã lưu.')
   return a
 }))
 return {...data,assets}
}
export async function writeTurn(id:string,turn:Turn,data?:Evidence){
 return workspaceWrite(['settings'],async tx=>{
   const st=tx.objectStore('settings'),key=prefix(id)+'turns'
   const entries=await requestResult<Turn[]|undefined>(st.get(key))??[]
   const index=entries.findIndex(t=>t.id===turn.id)
   if(index<0)entries.push(turn);else entries[index]=turn
   if(data){
     const {assets,...rest}=data
     await Promise.all(assets.map(async a=>{const key=prefix(id)+'asset:'+a.id;if(!await requestResult(st.getKey(key)))st.put(a,key)}))
     st.put({...rest,assetIds:assets.map(a=>a.id)},prefix(id)+turn.id)
   }
   st.put(entries,key);return entries
 })
}
export function compatible(a:DesignSnapshot,b:DesignSnapshot){
 return a.meta.id===b.meta.id&&a.meta.width===b.meta.width&&a.meta.height===b.meta.height&&
   JSON.stringify([a.pageOrder,a.pages,a.elements])===JSON.stringify([b.pageOrder,b.pages,b.elements])
}
export async function pageImage(doc:DesignDoc,s:DesignSnapshot,page:string){
 const blob=await thumbnail(doc,s,page,1000)
 const image=await createImageBitmap(blob)
 try{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d')!
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0)
   return c.toDataURL('image/jpeg',.80)
 }finally{image.close()}
}
