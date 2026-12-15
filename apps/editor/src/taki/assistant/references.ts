import type {DesignSnapshot,Element,TextElement} from '../../doc/types'
import {DesignDoc} from '../../doc/design'
import {documentStore,hydrate,requestResult} from '../../io/document-store'
import {db,workspaceWrite} from '../../io/db'
import {fitInBox} from '../../canvas/tidy'
import type {Patches} from './thread'
export const sourceKey='taki:approved-visual-references'
type Role='heading'|'photo'|'action'|'body'
type Box={x:number;y:number;w:number;h:number;font?:string;color?:string;size?:number}
export type Reference={id:string;name:string;ratio:number;roles:Partial<Record<Role,Box>>}
function identify(layers:Element[]){
 const text=layers.filter((e):e is TextElement=>e.type==='text'&&!!e.text.trim()).sort((a,b)=>b.fontSize-a.fontSize)
 const heading=text[0],action=text.find(t=>t!==heading&&/cta|đăng ký|đặt hàng|mua ngay|liên hệ/i.test(t.name+' '+t.text))
 const body=text.find(el=>el!==heading&&el!==action),photo=layers.filter(el=>el.type==='image'&&!/logo/i.test(el.name??'')).sort((a,b)=>b.w*b.h-a.w*a.h)[0]
 return {heading,body,action,photo}
}
export function describeReference(s:DesignSnapshot,page=s.pageOrder[0]):Reference{
 const {width:w,height:h}=s.meta,els=s.pages[page].elementIds.map(id=>s.elements[id]).filter(e=>e&&!e.hidden&&!/logo/i.test(e.name??''))
 const roles:Reference['roles']={}
 for(const [role,e] of Object.entries(identify(els))){if(!e)continue
   roles[role as Role]={x:e.x/w,y:e.y/h,w:e.w/w,h:e.h/h,...(e.type==='text'?{font:e.fontFamily,color:e.color,size:e.fontSize/Math.min(w,h)}:{})}
 }
 return {id:s.meta.id,name:s.meta.title,ratio:w/h,roles}
}
export const references=async()=>await db.get<Reference[]>('settings',sourceKey)??[]
export async function setReference(id:string,include:boolean,current:DesignDoc,page:string){
 let sample:Reference|undefined
 if(include){
   if(current.snapshot.meta.id===id)sample=describeReference(current.toSnapshot(),page)
   else{const store=await documentStore(id),doc=new DesignDoc()
     try{await hydrate(store,doc);sample=describeReference(doc.toSnapshot())}finally{store.close();doc.destroy()}}
   if(!Object.keys(sample.roles).length)throw Error('Mẫu cần có ít nhất một lớp chữ hoặc ảnh.')
 }
 return workspaceWrite(['settings'],async tx=>{const store=tx.objectStore('settings')
   const list=(await requestResult<Reference[]|undefined>(store.get(sourceKey))??[]).filter(r=>r.id!==id)
   if(sample)list.push(sample)
   if(list.length>10)throw Error('Có thể chọn tối đa 10 mẫu. Hãy bỏ một mẫu trước.')
   store.put(list,sourceKey);return list
 })
}
// Use role geometry and typography only. All copy, images and prices stay in the destination.
export function referenceStyle(s:DesignSnapshot,page:string,layers:Element[],refs:Reference[]){
 const ratio=s.meta.width/s.meta.height
 const ref=[...refs].sort((a,b)=>Math.abs(Math.log(a.ratio/ratio))-Math.abs(Math.log(b.ratio/ratio)))[0]
 const patches:Patches={}
 if(!ref)return {ref,patches}
 const ids=new Set(layers.filter(e=>!e.locked&&!e.hidden).map(e=>e.id))
 const parts=identify(s.pages[page].elementIds.map(id=>s.elements[id]).filter(e=>e&&!e.hidden&&!/logo/i.test(e.name??'')))
 const {width:w,height:h}=s.meta
 for(const [role,el] of Object.entries(parts)){
   const b=ref.roles[role as Role];if(!b||!el||!ids.has(el.id))continue
   const bw=Math.max(1,Math.min(w,b.w*w)),bh=Math.max(1,Math.min(h,b.h*h))
   const p={x:Math.max(0,Math.min(w-bw,b.x*w)),y:Math.max(0,Math.min(h-bh,b.y*h)),w:bw,h:bh}
   if(el.type==='text'){
     const t={...el,...p,fontFamily:b.font??el.fontFamily,fontSize:b.size?b.size*Math.min(w,h):el.fontSize,color:b.color??el.color}
     patches[el.id]={...p,fontFamily:t.fontFamily,fontSize:fitInBox(t,true),color:t.color}
   }else if(el.type==='image')patches[el.id]=p
 }
 return {ref,patches}
}
