import {DesignDoc} from '../../doc/design'
import type {DesignSnapshot,Element} from '../../doc/types'
import {coverCrop} from '../../canvas/cover'
import type {Asset} from '../../doc/types'
import {fitInBox} from '../../canvas/tidy'

export type Change={id:string;assetId?:string;text?:string;color?:string;fontSize?:number;x?:number;y?:number;w?:number;h?:number}
const allowed = new Set(['id','assetId','text','color','fontSize','x','y','w','h'])
const protectedData=(text:string)=>text.match(/https?:\/\/[^\s]+|www\.[^\s]+|\{\{[^}]+\}\}|\d[\d.,:/%-]*/gi)?.join('|')??''
export function scopeLayers(source:DesignSnapshot,page:string,scope:string,selection:string[]){
  const ids=scope==='design'?source.pageOrder.flatMap(p=>source.pages[p].elementIds):source.pages[page]?.elementIds??[]
  return ids.filter(id=>scope!=='selected'||selection.includes(id)).map(id=>source.elements[id]).filter(e=>e&&!e.locked&&!e.hidden&&(e.type==='text'||e.type==='image'||e.type==='shape')&&!/logo/i.test(e.name??''))
}
export function checkEdits(value:unknown,source:DesignSnapshot,layers:Element[],banned:string[]=[],photo?:Asset){
  if(!Array.isArray(value)||!value.length||value.length>150)throw Error('Cần từ 1 đến 150 thay đổi.')
  const ids=new Set(layers.map(e=>e.id)),patches:Record<string,Partial<Element>>=Object.create(null)
  for(const raw of value){
    if(!raw||typeof raw!=='object'||!ids.has(raw.id)||Object.hasOwn(patches,raw.id)||Object.keys(raw).some(k=>!allowed.has(k)))throw Error('Có thay đổi ngoài phạm vi đã chọn.')
    const el=source.elements[raw.id]
    if(!el||el.hidden||el.locked||/logo/i.test(el.name??''))throw Error('Lớp đã khóa hoặc thay đổi.')
    const patch:Partial<Element>={}
    if(raw.assetId!==undefined){
      if(el.type!=='image'||!photo||raw.assetId!==photo.id)throw Error('Ảnh thay thế phải có trong lựa chọn của bạn.')
      Object.assign(patch,{assetId:photo.id,takiSourceAssetId:undefined,crop:coverCrop(photo.width,photo.height,raw.w??el.w,raw.h??el.h)})
    }
    if(raw.text!==undefined){
      if(el.type!=='text'||typeof raw.text!=='string'||!raw.text.trim()||raw.text.length>2000||protectedData(raw.text)!==protectedData(el.text))throw Error('Nội dung chưa hợp lệ hoặc thay đổi số liệu, biến hay liên kết.')
      if(raw.text!==el.text&&/(?:recipient_name|full_name|ho.?ten|họ tên|tên (?:người nhận|học viên)|mã hàng|ma_hang|\bsku\b|product_code|price|giá bán)/iu.test([el.name,el.takiPattern].join(' ')))throw Error('Tên người nhận, mã hàng và giá được bảo vệ.')
      if(banned.some(term=>term.trim()&&raw.text.toLocaleLowerCase('vi').includes(term.trim().toLocaleLowerCase('vi'))))throw Error('Nội dung có từ bị hạn chế trong bộ nhận diện.')
      Object.assign(patch,{text:raw.text,...(raw.text!==el.text?{runs:undefined}:{})})
    }
    if(raw.color!==undefined){
      if(typeof raw.color!=='string'||!/^#[\da-f]{6}$/i.test(raw.color)||!['text','shape'].includes(el.type))throw Error('Màu hoặc lớp chưa phù hợp.')
      Object.assign(patch,el.type==='text'?{color:raw.color}:{fill:{type:'solid',color:raw.color}})
    }
    for(const key of ['x','y','w','h','fontSize'] as const){
      if(raw[key]===undefined)continue
      const max=key==='fontSize'?1024:key==='w'||key==='x'?source.meta.width:source.meta.height
      const min=key==='x'||key==='y'?0:1
      if((key==='fontSize'&&el.type!=='text')||!Number.isFinite(raw[key])||raw[key]<min||raw[key]>max)throw Error('Một kích thước nằm ngoài phạm vi trang.')
      Object.assign(patch,{[key]:raw[key]})
    }
    if(!Object.keys(patch).length)throw Error('Đề xuất thiếu thuộc tính cần sửa.')
    if(el.type==='text'&&raw.text!==undefined&&raw.fontSize===undefined)Object.assign(patch,{fontSize:fitInBox({...el,...patch} as typeof el,true)})
    patches[el.id]=patch
  }
  return patches
}
export function offlineEdits(prompt:string,layers:Element[],width:number,photo?:Asset):Change[]{
  const text=prompt.match(/(?:đổi|sửa|thay|viết)(?:[^"“«]{0,55})["“«]([^"”»]+)["”»]/iu)?.[1]
  const color=prompt.match(/#[a-f\d]{6}\b/i)?.[0]
  const font=prompt.match(/(?:cỡ chữ|font)\s*(\d{1,3})/iu)?.[1]
  const percent=prompt.match(/(?:phóng|tăng kích thước)(?:[^\d]{0,16})(\d{1,3})\s*%/iu)?.[1]
  const center=/căn giữa|canh giữa/iu.test(prompt)
  return layers.flatMap(el=>{
    const e:Change={id:el.id}
    if(photo&&el.type==='image'&&/(?:thay|đổi|dùng|chèn).*?(?:ảnh|hình)/iu.test(prompt))e.assetId=photo.id
    if(el.type==='text'&&text)e.text=text
    if(el.type==='text'&&font)e.fontSize=Number(font)
    if(color&&(el.type==='shape'||el.type==='text'))e.color=color
    if(percent&&el.type==='image'){const factor=1+Number(percent)/100;e.w=Math.round(el.w*factor);e.h=Math.round(el.h*factor)}
    if(center)e.x=Math.max(0,Math.round((width-(e.w??el.w))/2))
    return Object.keys(e).length>1?[e]:[]
  })
}
export function applyEdits(doc:DesignDoc,patches:Record<string,Partial<Element>>){
  doc.undo.stopCapturing()
  doc.updateElements(patches)
  doc.undo.stopCapturing()
}
