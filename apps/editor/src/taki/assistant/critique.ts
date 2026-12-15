import type {DesignSnapshot,Element,TextElement} from '../../doc/types'
import {fitInBox} from '../../canvas/tidy'
import type {Option} from './thread'
function light(color:string){
 const n=/^#([0-9a-f]{6})$/i.exec(color)?.[1]
 if(!n)return undefined
 const v=[0,2,4].map(i=>parseInt(n.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
 return .2126*v[0]+.7152*v[1]+.0722*v[2]
}
export function inspectPage(s:DesignSnapshot,page:string,layers:Element[]){
 const {width:w,height:h}=s.meta,bg=s.pages[page].background
 const candidates=layers.filter((el):el is TextElement=>el.type==='text'&&!!el.text.trim()&&!el.locked&&!el.hidden&&s.pages[page].elementIds.includes(el.id))
 const scores=candidates.map(el=>{
   const size=el.fontSize*390/w,a=light(el.color),b=bg.type==='solid'?light(bg.color):undefined
   const contrast=a!==undefined&&b!==undefined?(Math.max(a,b)+.05)/(Math.min(a,b)+.05):undefined
   return {el,size,contrast,score:Math.max(0,16-size)+(contrast&&contrast<3?12:0)}
 }).sort((a,b)=>b.score-a.score||a.size-b.size)
 const item=scores[0]
 if(!item)return {answer:'Trang này chưa có lớp chữ có thể sửa trong phạm vi đã chọn.',options:[] as Option[],focus:undefined}
 const {el,size}=item
 const name=el.name||el.text.slice(0,55)
 const answer='Lớp “'+name+'” có cỡ chữ tương đương '+size.toFixed(1)+' px trên màn hình rộng 390 px.'+(size<16?' Đây là vùng nên đọc thử trước.':' Có thể thử nhấn mạnh vùng này thêm.')+(item.contrast&&item.contrast<3?' Màu chữ gần màu nền trang. Kiểm tra lại trên nền ảnh nếu có.':'')
 const options=[{title:'Tăng chữ tại vị trí hiện tại',align:false},{title:'Nới khung, căn theo lề trang',align:true}].map(({title,align})=>{
   const x=align?w*.06:Math.max(0,Math.min(el.x,w-1)),y=Math.max(0,Math.min(el.y,h-1))
   const box={x,y,w:Math.max(1,align?w*.88:Math.min(w-x,Math.max(el.w,w*.46))),h:Math.max(1,Math.min(h-y,Math.max(el.h*1.4,h*.13)))}
   const desired=Math.min(1024,Math.max(el.fontSize*1.18,16*w/390))
   return {title,patches:{[el.id]:{...box,fontSize:fitInBox({...el,...box,fontSize:desired},true)}}}
 })
 return {answer,focus:el.id,options}
}
