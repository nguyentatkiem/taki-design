import type {Asset,DesignSnapshot,Element,TextElement} from '../../doc/types'
import {makeImage,makeShape,makeText} from '../../doc/factory'
import {coverCrop} from '../../canvas/cover'
import {fitInBox} from '../../canvas/tidy'
import type {BrandKit} from '../../panels/brand'
export const directionIds=['portrait','headline','program'] as const
export type Direction=typeof directionIds[number]
export function artDirections(brief:string){
 const education=/khóa|khoá|học|đào tạo|giảng|lớp|tuyển sinh/iu.test(brief)
 return education?[
  ['Chân dung giảng viên','Ảnh dẫn dắt, tiêu đề đặt cạnh nhân vật.','Gặp gỡ giảng viên'],
  ['Góc nhìn học viên','Tiêu đề chiếm phần lớn khung hình, ảnh là chi tiết phụ.','Góc nhìn học viên'],
  ['Nội dung chương trình','Bố cục phân mục thuận tiện khi đọc lịch và nội dung.','Khám phá chương trình']
 ]:[
  ['Chủ thể nổi bật','Đặt hình sản phẩm hoặc nhân vật ở vị trí lớn nhất.','Cận cảnh'],
  ['Thông điệp chính','Dùng chữ lớn và tương phản để đọc nhanh từ xa.','Điểm đáng chú ý'],
  ['Thông tin chi tiết','Tách tên, mô tả và thông tin liên hệ thành các hàng.','Khám phá chi tiết']
 ]
}
export function directionCopy(brief:string,title:string){
 const direction=artDirections(brief)
 const clauses=brief.split(/[;\n,]/u).map(s=>s.trim())
 const topics=[/^(?:giảng viên|diễn giả|nhân vật|tên sản phẩm)\s*[:=–-]?\s+(.+)/iu,
   /^(?:đầu ra|kết quả|lợi ích|thông điệp)\s*[:=–-]?\s+(.+)/iu,
   /^(?:nội dung|chương trình|lịch học|thông số)\s*[:=–-]?\s+(.+)/iu]
 return topics.map((pattern,i)=>{
   const fact=clauses.map(c=>c.match(pattern)?.[1]).find(Boolean)
   return {title:(i===0?title:fact??direction[i][2]+' · '+title).slice(0,140),
     detail:fact===undefined?'':i===0?fact:title}
 })
}
export interface ArtOptions {direction:Direction; title:string; company:string; detail:string; website:string; price?:string; date?:string; lockFacts?:boolean; blankDate?:boolean; photo?:Asset; brand?:BrandKit}
export function composeCover(s:DesignSnapshot,assets:Asset[],o:ArtOptions){
 const page=s.pages[s.pageOrder[0]],{width:w,height:h}=s.meta,base=Math.min(w,h),wide=w>h*1.1
 const original=page.elementIds.map(id=>s.elements[id]).filter(Boolean)
 const logo=o.brand?.logos[0],hero=o.photo??original.filter(e=>e.type==='image'&&!e.hidden&&!/logo/i.test(e.name??'')).sort((a,b)=>b.w*b.h-a.w*a.h).flatMap(e=>e.type==='image'?assets.filter(a=>a.id===e.assetId):[])[0]
 const bg=o.direction==='headline'?'#172535':o.direction==='program'?'#f9f3e8':'#eff2ec',ink=o.direction==='headline'?'#ffffff':'#172535'
 const accent=o.brand?.colors.find(c=>/^#[0-9a-f]{6}$/i.test(c))??(o.direction==='headline'?'#caeb79':'#427565')
 const added:Element[]=[]
 function shape(x:number,y:number,bw:number,bh:number,color:string,round=false){
   added.push(makeShape(round?'ellipse':'rect',{name:'Hình · '+(round?'tròn':'khối màu'),x:x*w,y:y*h,w:bw*w,h:bh*h,fill:{type:'solid',color}}))
 }
 function label(value:string,name:string,x:number,y:number,bw:number,bh:number,fs:number,weight:number,extra:Partial<TextElement>={}){
   if(!value&&!extra.takiPattern)return
   const t=makeText({name,text:value,x:x*w,y:y*h,w:bw*w,h:bh*h,fontFamily:o.brand?.fonts[weight>=700?'heading':'body']??'Inter',fontSize:fs*base,fontWeight:weight,lineHeight:1.07,color:ink,...extra})
   t.fontSize=fitInBox(t,true);added.push(t)
 }
 function photo(x:number,y:number,bw:number,bh:number){
   if(hero){added.push(makeImage({name:'Ảnh chủ đạo',assetId:hero.id,x:x*w,y:y*h,w:bw*w,h:bh*h,crop:coverCrop(hero.width,hero.height,bw*w,bh*h)}))}
   else {shape(x,y,bw,bh,accent);const d=Math.min(bw*w,bh*h)*.66;shape(x+bw/2-d/w/2,y+bh/2-d/h/2,d/w,d/h,bg,true)}
 }
 if(o.direction==='portrait'){photo(.51,.15,.45,.59);label(o.title,'Tiêu đề',.045,.24,.44,.37,.11,800);label(o.detail,'Giới thiệu',.045,.61,.43,.12,.04,550)}
 if(o.direction==='headline'){shape(.05,.17,.13,.013,accent);photo(.71,.56,.24,.18);label(o.title,'Tiêu đề',.05,.215,.90,.33,.155,800);label(o.detail,'Thông điệp',.05,.58,.62,.14,.049,550)}
 if(o.direction==='program'){photo(.05,.147,wide?.32:.9,wide?.56:.24);const x=wide?.41:.05,y=wide?.19:.42,bw=wide?.54:.9
   label(o.title,'Tiêu đề',x,y,bw,wide?.25:.17,.095,750);shape(x,wide?.48:.615,bw,.004,accent);label(o.detail,'Nội dung',x,wide?.515:.637,bw,wide?.18:.098,.045,500)}
 if(logo){const k=Math.min(.16*w/logo.width,.075*h/logo.height);added.push(makeImage({name:'Logo thương hiệu',assetId:logo.id,x:.05*w,y:.035*h,w:k*logo.width,h:k*logo.height,locked:o.lockFacts}))}
 label(o.company,'Thương hiệu',logo? .23:.05,.035,.69,.072,.038,700)
 shape(.05,.775,.90,.003,accent)
 if(o.blankDate||o.date)label(o.blankDate?'':o.date??'',o.blankDate?'Ngày khai giảng':'Ngày',.05,.80,.44,.075,.036,650,{locked:!!o.lockFacts&&!o.blankDate,takiPattern:'{{date}}'})
 if(o.price)label(o.price,'Giá',.52,.80,.43,.075,.038,700,{align:'right',locked:o.lockFacts,takiPattern:'{{price}}'})
 label(o.website,'Liên hệ',.05,.902,.9,.063,.03,500)
 const elsewhere=new Set(s.pageOrder.slice(1).flatMap(id=>s.pages[id].elementIds))
 for(const el of original)if(!elsewhere.has(el.id))delete s.elements[el.id]
 page.background={type:'solid',color:bg};page.elementIds=added.map(el=>el.id);for(const el of added)s.elements[el.id]=el
}
