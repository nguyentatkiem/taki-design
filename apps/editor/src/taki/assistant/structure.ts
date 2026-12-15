import {DesignDoc,newId} from '../../doc/design'
import {makeShape,makeText} from '../../doc/factory'
import {fitInBox} from '../../canvas/tidy'
import {aabb} from '../../lib/geom'
import type {DesignSnapshot,Element} from '../../doc/types'
import type {Option,Patches} from './thread'
import {fold} from './plan'

type Action={kind:'button';label:string;afterId?:string}|{kind:'group';ids:string[]}
export const buttonIntent=(q:string)=>/\b(them|chen|tao)\b.{0,35}\b(nut|cta)\b/.test(fold(q))
export const groupIntent=(q:string)=>/\b(gom|gop|nhom)\s+(?:nhom|cac|nhung|hai|ba|2|3|lop|dong|phan|lai)|\bthanh (mot )?nhom\b/.test(fold(q))
const detail=(e:Element)=>fold((e.name??'')+' '+(e.type==='text'?e.text:''))
const below=(q:string)=>fold(q).match(/\b(?:ben duoi|phia duoi|duoi)\s+(.+?)(?=,|;|\s+va\s+|$)/)?.[1]?.trim()
function anchorFor(q:string,visible:Element[],selected:string[]){
  const target=below(q)
  if(!target)return undefined
  if(/(?:lop|dong|chu) (?:dang |da )?chon/.test(target)&&selected.length===1)return visible.find(e=>e.id===selected[0])
  const terms=/(hoc phi|gia ban|muc gia)/.test(target)?[target,'hoc phi','gia ban','gia san pham']: [target.replace(/^["“]|["”]$/g,'')]
  const matches=visible.filter(e=>e.type==='text'&&terms.some(t=>detail(e).includes(t)))
  if(matches.length!==1)throw Error('Chưa xác định được vị trí dưới “'+target+'”. Hãy chọn đúng một lớp và ghi “dưới lớp đã chọn”.')
  return matches[0]
}
export function localActions(q:string,visible:Element[],selected:string[]):Action[]{
  const actions:Action[]=[]
  if(buttonIntent(q)){
    const label=q.match(/(?:nút|cta)\s+[“"«]([^”"»]+)[”"»]/iu)?.[1]??q.match(/(?:nút|cta)\s+(.+?)(?=\s+(?:ở |bên |phía )?dưới|[,;.]|\s+và\s+|$)/iu)?.[1]
    const anchor=anchorFor(q,visible,selected)
    if(below(q)&&!anchor)throw Error('Chọn lớp dùng làm mốc cho nút.')
    actions.push({kind:'button',label:label?.trim()||'Đăng ký',afterId:anchor?.id})
  }
  if(groupIntent(q)){
    let members=visible.filter(e=>selected.includes(e.id)&&!e.groupId)
    if(selected.length&&members.length!==selected.length)throw Error('Các lớp đã chọn phải cùng trang, được phép chỉnh và chưa được gom nhóm.')
    if(members.length<2){
      const groupText=fold(q).split(/\b(?:gom|gop|nhom)\s+/).slice(1).join(' ')
      const named=visible.filter(e=>!e.groupId&&e.name&&groupText.includes(fold(e.name)))
      const details=visible.filter(e=>e.type==='text'&&!e.groupId&&/hoc phi|gia ban|lien he|thong tin|dia diem|lich hoc|thoi gian|ngay hoc/.test(detail(e)))
      members=named.length>=2?named:details.length===2?details:[]
    }
    if(members.length<2)throw Error('Hãy chọn các lớp cần gom trên trang rồi gửi lại yêu cầu.')
    actions.push({kind:'group',ids:members.map(e=>e.id)})
  }
  return actions
}

// Compile untrusted suggestions into ordinary native layers with stable IDs before preview.
export function structuralOption(input:unknown,request:string,s:DesignSnapshot,page:string,scope:Element[],banned:string[],patches:Patches={}):Option{
  if(!Array.isArray(input)||!input.length||input.length>2)throw Error('Đề xuất cấu trúc không hợp lệ.')
  const allowed=new Map(scope.filter(e=>s.pages[page]?.elementIds.includes(e.id)&&!e.locked&&!e.hidden&&!/logo/i.test(e.name??'')).map(e=>[e.id,e]))
  const additions:Element[]=[],seen=new Set<string>(),changes={...patches},titles:string[]=[]
  for(const a of input){
    if(!a||typeof a!=='object'||seen.has(a.kind))throw Error('Thao tác lặp hoặc không hợp lệ.')
    seen.add(a.kind)
    if(a.kind==='group'&&groupIntent(request)){
      if(!Array.isArray(a.ids)||a.ids.length<2||a.ids.length>100||new Set(a.ids).size!==a.ids.length||a.ids.some((id:unknown)=>typeof id!=='string'||!allowed.has(id)||allowed.get(id)?.groupId))throw Error('Chỉ gom được các lớp riêng trong phạm vi đã chọn.')
      const groupId=newId()
      for(const id of a.ids)changes[id]={...changes[id],groupId}
      titles.push('Gom '+a.ids.length+' lớp')
    }else if(a.kind==='button'&&buttonIntent(request)){
      if(typeof a.label!=='string'||!a.label.trim()||a.label.trim().length>80||banned.some(t=>t.trim()&&fold(a.label).includes(fold(t.trim()))))throw Error('Nhãn nút cần từ 1 đến 80 ký tự và phù hợp bộ nhận diện.')
      const target=a.afterId!==undefined?allowed.get(a.afterId):undefined
      const anchor=target?aabb(target):undefined
      if((a.afterId!==undefined||below(request))&&!anchor)throw Error('Chưa xác định được lớp làm mốc cho nút.')
      const {width,height}=s.meta,short=Math.min(width,height),gap=Math.max(1,Math.round(short*.015)),h=Math.max(1,Math.min(height,Math.round(short*.07)))
      const label=a.label.trim(),w=Math.min(width,Math.max(Math.round(width*.25),Math.round((label.length+3)*h*.29)))
      const y=anchor?Math.ceil(anchor.y+anchor.h+gap):Math.max(0,Math.round(height*.92-h))
      if(y+h>height)throw Error('Không đủ chỗ dưới lớp này. Hãy dời lớp lên hoặc chọn vị trí khác.')
      const x=Math.max(0,Math.min(width-w,Math.round(anchor?.x??width*.06))),groupId=newId()
      const shape=makeShape('rect',{name:'Nút · '+label,x,y,w,h,groupId,radius:h*.2,fill:{type:'solid',color:'#3549AB'}})
      const text=makeText({name:'Nhãn nút · '+label,text:label,x:x+w*.035,y,w:w*.93,h,align:'center',valign:'middle',lineHeight:1.12,color:'#FFFFFF',fontSize:Math.max(1,Math.round(h*.47)),fontWeight:700,groupId})
      text.fontSize=fitInBox(text,true)
      additions.push(shape,text);titles.push('Thêm nút '+label)
    }else throw Error('Thao tác cấu trúc nằm ngoài yêu cầu.')
  }
  if((buttonIntent(request)&&!seen.has('button'))||(groupIntent(request)&&!seen.has('group')))throw Error('Phương án chưa đủ các thao tác được yêu cầu. Hãy gửi lại hoặc tách yêu cầu.')
  return {title:titles.join(' · '),patches:changes,additions:{page,elements:additions}}
}
export function applyOption(doc:DesignDoc,option:Option){
  doc.undo.stopCapturing()
  doc.transact(()=>{
    doc.updateElements(option.patches)
    if(option.additions)doc.addElements(option.additions.page,option.additions.elements)
  })
  doc.undo.stopCapturing()
}
