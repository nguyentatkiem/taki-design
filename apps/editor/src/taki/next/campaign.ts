import {newId,DesignDoc} from '../../doc/design'
import type {Asset,Element,TextElement} from '../../doc/types'
import {makeText,makeImage,makeShape,makeQr} from '../../doc/factory'
import {db,workspaceWrite} from '../../io/db'
import {requestResult} from '../../io/document-store'
import {prepareImage} from '../../io/upload'
import {coverCrop} from '../../canvas/cover'
import {fitInBox} from '../../canvas/tidy'
import {ensureFont} from '../../fonts/fonts'
import {campaigns,type CampaignKind,type CampaignBrief} from '../campaign-presets'
import {campaignKit,kitFormats,type KitItem} from '../campaign-kit'

import type {OutputSpec} from '../assistant/plan'
type Layout='split'|'band'|'column'|'frame'
type Look={layout:Layout;paper:string;ink:string;accent:string;photo:string;font:string}
const look=(layout:Layout,paper:string,ink:string,accent:string,photo:string,font='Inter'):Look=>({layout,paper,ink,accent,photo,font})
export const looks:Record<CampaignKind,Look>={
  training:look('column','#e9efff','#162743','#3655d4','desk'),
  enrollment:look('split','#e8f4ef','#132f27','#167559','portrait-window'),
  launch:look('frame','#fff2de','#322321','#ab4827','studio'),
  livestream:look('band','#ffddc5','#391c30','#8d284c','concert'),
  clinic:look('column','#edf7f4','#193d39','#29766a','plant'),
  hiring:look('band','#edf0ff','#18223e','#3a4d95','friends'),
  promotion:look('split','#fff3ab','#382519','#933127','sneaker'),
  certificate:look('frame','#f7f3e8','#292b39','#84682c','desk','DM Serif Display'),
  workshop:look('frame','#f2dfcb','#482b25','#9c624a','hands-clay','DM Serif Display'),
  catalog:look('split','#daef66','#161c17','#334a30','runner-track'),
  menu:look('band','#fbede3','#48282b','#964731','food','DM Serif Display'),
  event:look('column','#eff0ff','#302046','#684692','crowd-gig')
}
export type Shared=CampaignBrief & {sku:string;price:string;qr:string}
export type Variant={layout?:Layout;values?:Partial<Shared>;focus?:number;titleScale?:number}
export type Campaign={outputs?:OutputSpec[];approved?:string[];id:string;rev:number;kind:CampaignKind;brief:Shared;tone:string;mode:'library'|'photo'|'vector';photo?:Asset;logo?:Asset;variants:Record<string,Variant>;safe?:{x:number;y:number;w:number;h:number}}
type Entry={id:string;name:string;rev:number;kind:CampaignKind}
const indexKey='taki:campaign-list:1'
export const listCampaigns=async()=>await db.get<Entry[]>('settings',indexKey)??[]
export const loadCampaign=(id:string)=>db.get<Campaign>('settings','taki:campaign:'+id)
export function fresh(kind:CampaignKind):Campaign{
 return {id:newId(),rev:0,kind,brief:{...campaigns[kind].example,sku:'',price:'',qr:''},tone:'brand',mode:'library',variants:{}}
}
export async function saveCampaign(c:Campaign){
 return workspaceWrite(['settings'],async tx=>{
   const store=tx.objectStore('settings'),key='taki:campaign:'+c.id
   const current=await requestResult<Campaign|undefined>(store.get(key))
   if((current?.rev??0)!==c.rev)throw Error('Chiến dịch đã đổi ở cửa sổ khác. Mở lại bản đã lưu hoặc lưu một bản sao.')
   const list=await requestResult<Entry[]|undefined>(store.get(indexKey))??[]
   const next={...c,rev:c.rev+1}
   store.put(next,key);store.put([{id:c.id,name:c.brief.title,rev:next.rev,kind:c.kind},...list.filter(i=>i.id!==c.id)],indexKey)
   return next
 })
}
const photos=new Map<string,Promise<Asset>>()
function campaignPhoto(c:Campaign){
 if(c.mode==='photo')return c.photo
 if(c.mode==='vector')return undefined
 const file=looks[c.kind].photo
 if(!photos.has(file))photos.set(file,fetch('./library/photos/'+file+'.jpg').then(r=>{if(!r.ok)throw Error('Không đọc được ảnh mẫu. Chọn bố cục hình học để tiếp tục.');return r.blob()}).then(b=>prepareImage(b,file+'.jpg')).catch(e=>{photos.delete(file);throw e}))
 return photos.get(file)
}
export function coversLabel(crop:{x:number;y:number;w:number;h:number},safe:NonNullable<Campaign['safe']>){
 const e=.0001
 return crop.x<=safe.x+e&&crop.y<=safe.y+e&&crop.x+crop.w+e>=safe.x+safe.w&&crop.y+crop.h+e>=safe.y+safe.h
}
export function affected(c:Campaign,key:keyof Shared){
 const formats=c.outputs?.map(o=>({...kitFormats.find(f=>f.key===o.format)!,key:o.id,source:o.format,label:o.label}))??kitFormats.map(f=>({...f,source:f.key}))
 return formats.filter(f=>{
   if(Object.hasOwn(c.variants[f.key]?.values??{},key))return false
   if(f.source==='certificate')return (!!c.outputs||['certificate','training'].includes(c.kind))&&['title','brand','speaker','date','recipient','qr'].includes(key)
   return key!=='recipient'||(f.source==='slides'&&c.kind!=='training')
 })
}
export async function renderCampaign(c:Campaign):Promise<KitItem[]>{
 if(!c.outputs)return renderSet(c)
 const result:KitItem[]=[]
 try{
   // Build variants that share a layout pass together, including repeated stories.
   const pending=[...c.outputs]
   while(pending.length){
     const keys=new Set<string>(),group=pending.filter(o=>!keys.has(o.format)&&!!keys.add(o.format))
     const variants=Object.fromEntries(group.map(o=>[o.format,c.variants[o.id]??{}]))
     const items=await renderSet({...c,variants},group.some(o=>o.format==='certificate'))
     for(const item of items){
       const spec=group.find(o=>o.format===item.format.key)
       if(!spec){item.doc.destroy();continue}
       item.slot=spec.id;item.format={...item.format,label:spec.label} as KitItem['format'];item.doc.setMeta({title:(c.variants[spec.id]?.values?.title??c.brief.title)+' · '+spec.label})
       result.push(item);pending.splice(pending.indexOf(spec),1)
     }
     if(group.some(o=>pending.includes(o)))throw Error('Không dựng được khổ đã yêu cầu.')
   }
   return c.outputs.map(o=>result.find(i=>i.slot===o.id)!)
 }catch(e){result.forEach(i=>i.doc.destroy());throw e}
}
async function renderSet(c:Campaign,certificate=false):Promise<KitItem[]>{
 const hero=c.mode==='library'?await Promise.resolve(campaignPhoto(c)).catch(()=>undefined):await campaignPhoto(c),preset=looks[c.kind]
 await Promise.all([ensureFont(preset.font,700),ensureFont('Inter',500),ensureFont('Inter',800)])
 const base=await campaignKit(c.brief,c.tone,c.logo,c.kind,certificate)
 try{
   const portrait=kitFormats.find(f=>f.key==='portrait')!,doc=new DesignDoc()
   base.splice(1,0,{format:portrait,doc});doc.setMeta({width:portrait.w,height:portrait.h,title:c.brief.title+' · '+portrait.label,unit:'px'});doc.addPage({name:portrait.label})
   for(const item of base){
     const {doc,format}=item,{w,h,key}=format,v=c.variants[key]??{},a={...c.brief,...v.values}
     if(key==='certificate'||key==='slides'){
       // Rebuild the accessory pages with local copy overrides as well.
       if(v.values&&Object.keys(v.values).length){
         const revised=await campaignKit(a,c.tone,c.logo,c.kind,certificate)
         try{const replacement=revised.find(r=>r.format.key===key)!;doc.load(replacement.doc.toSnapshot(),[...replacement.doc.assets.values()])}finally{revised.forEach(r=>r.doc.destroy())}
       }
     }
     doc.setMeta({takiCampaignId:c.id,title:a.title+' · '+format.label})
     if(key==='certificate'){
       if(a.qr){const page=doc.snapshot.pageOrder[0];doc.addElement(page,makeQr(a.qr,{name:'QR xác thực',x:w*.86,y:h*.67,w:w*.083,h:w*.083}))}
       continue
     }
     const page=doc.snapshot.pageOrder[0]
     doc.deleteElements([...doc.snapshot.pages[page].elementIds])
     const accent=c.tone==='red'?'#862839':c.tone==='green'?'#20644a':c.tone==='blue'?'#314fc8':preset.accent
     doc.updatePage(page,{background:{type:'solid',color:preset.paper}})
     const elements:Element[]=[],wide=w>h,layout=v.layout??preset.layout
     const rect=(x:number,y:number,bw:number,bh:number,color:string)=>elements.push(makeShape('rect',{x:x*w,y:y*h,w:bw*w,h:bh*h,fill:{type:'solid',color},locked:true}))
     const line=(value:string,name:string,x:number,y:number,bw:number,bh:number,fs:number,color:string,weight=550,extra:Partial<TextElement>={})=>{
       if(!value.trim())return
       const el=makeText({name,text:value,x:x*w,y:y*h,w:bw*w,h:bh*h,fontFamily:'Inter',fontSize:fs*Math.min(w,h),fontWeight:weight,lineHeight:1.09,color,...extra})
       el.fontSize=fitInBox(el,true);elements.push(el)
     }
     let box=[.53,.14,.42,.58],headline=[.055,.26,.46,.34]
     if(layout==='band'){box=[.055,.15,.89,.31];headline=[.055,.48,.88,.22]}
     if(layout==='frame'){box=wide?[.54,.13,.39,.58]:[.29,.14,.63,.42];headline=wide?[.055,.27,.47,.35]:[.055,.55,.88,.18]}
     if(layout==='column'){box=[.58,.18,.37,.55];headline=[.055,.23,.50,.38];rect(.055,.16,.46,.007,accent)}
     if(c.kind==='catalog'){box=[.31,.17,.64,.55];headline=[.055,.285,.45,.33]}
     if(c.kind==='workshop'){box=wide?[.55,.16,.39,.55]:[.29,.15,.63,.37];headline=wide?[.055,.27,.46,.37]:[.055,.53,.89,.18]}
     if(c.kind==='menu'){box=wide?[.62,.16,.32,.55]:[.055,.15,.89,.31];headline=wide?[.055,.28,.55,.35]:headline}
     if(c.logo){const k=Math.min(.13*w/c.logo.width,.065*h/c.logo.height);doc.addAsset(c.logo);elements.push(makeImage({name:'Logo thương hiệu',assetId:c.logo.id,x:w*.055,y:h*.04,w:c.logo.width*k,h:c.logo.height*k,locked:true}))}
     line(a.brand,'Thương hiệu',c.logo? .21:.055,.04,.69,.061,.035,preset.ink,750,{locked:true})
     rect(.055,.115,.89,.002,preset.ink)
     if(hero){
       doc.addAsset(hero);const [x,y,bw,bh]=box,crop=coverCrop(hero.width,hero.height,w*bw,h*bh),focus=(v.focus??50)/100
       crop.x=(1-crop.w)*focus;crop.y=(1-crop.h)*focus
       elements.push(makeImage({name:'Ảnh chiến dịch',assetId:hero.id,x:x*w,y:y*h,w:bw*w,h:bh*h,crop}))
     }else{
       const [x,y,bw,bh]=box;rect(x,y,bw,bh,accent)
       const d=Math.min(bw*w,bh*h)*.65;elements.push(makeShape('ellipse',{name:'Hình chủ đạo',x:(x+bw*.5)*w-d/2,y:(y+bh*.5)*h-d/2,w:d,h:d,fill:{type:'solid',color:preset.paper}}))
     }
     if(c.kind==='catalog'){
       if(c.mode!=='photo'){elements.push(makeShape('path',{name:'Mảng chéo',x:box[0]*w,y:box[1]*h,w:.21*w,h:box[3]*h,w0:100,h0:100,path:'M0 0 H100 L0 100 Z',fill:{type:'solid',color:preset.paper},locked:true}))}
       else headline=[.055,.25,.235,.43]
       elements.push(makeShape('arrow',{name:'Mũi tên',rotation:-35,x:w*.845,y:h*.044,w:w*.072,h:h*.045,fill:{type:'solid',color:preset.ink},locked:true}))
     }
     if(c.kind==='workshop')rect(.055,.18,.11,.009,accent)
     const [x,y,bw,bh]=headline
     line(a.title,'Tiêu đề chiến dịch',x,y,bw,bh,(c.kind==='catalog'?.17:.102)*((v.titleScale??100)/100),preset.ink,800,{fontFamily:preset.font})
     line(a.speaker,'Thông điệp',.055,.745,.88,.08,.04,accent,650)
     rect(.055,.841,.89,.002,preset.ink)
     line([a.date,a.venue].filter(Boolean).join('   ·   '),'Ngày và địa điểm',.055,.85,.70,.05,.03,preset.ink)
     line([a.sku,a.price,a.contact].filter(Boolean).join('   ·   '),'Mã hàng, giá và liên hệ',.055,.908,.80,.065,.028,preset.ink,550,{locked:!!c.outputs&&(!!a.sku||!!a.price)})
     if(a.qr){const d=Math.min(h*.125,w*.13);elements.push(makeQr(a.qr,{name:'QR chiến dịch',x:w*.95-d,y:h*.973-d,w:d,h:d}))}
     doc.addElements(page,elements)
   }
   return base
 }catch(e){base.forEach(i=>i.doc.destroy());throw e}
}
