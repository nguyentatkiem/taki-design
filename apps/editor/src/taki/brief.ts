import {composeCover,type Direction} from './next/directions'
import {referenceStyle,type Reference} from './assistant/references'
import model from './brief-model.json'
import {catalog, buildCard, initialValues} from './catalog'
import {normalize} from './browse'
import {socialResize} from '../canvas/social-resize'
import {createDesign} from '../io/designs'
import type {Asset,TextElement} from '../doc/types'
import {makeImage,makeText} from '../doc/factory'
import {coverCrop} from '../canvas/cover'
import type {BrandKit} from '../panels/brand'
import {colorDraft} from './brand-colors'
import {ensureFont} from '../fonts/fonts'
import {fitInBox} from '../canvas/tidy'
import type {Card} from './catalog'

const vocabulary = new Map(model.terms.map((term,index)=>[term,index]))
const cardsByKey = new Map(catalog.map(card=>[card.key,card]))
function semanticMatches(brief:string){
  const words=normalize(brief).split(' ').filter(Boolean)
  const phrases=words.slice(1).map((word,i)=>words[i]+'_'+word)
  const counts=new Map<number,number>()
  for(const word of [...words,...phrases]){
    const index=vocabulary.get(word)
    if(index!==undefined) counts.set(index,1+(counts.get(index)??0))
  }
  const vector=Array<number>(model.documents[0].length).fill(0)
  for(const [index,count] of counts){
    const weight=Math.log1p(count)*model.idf[index]
    model.projection[index].forEach((factor,j)=>{vector[j]+=factor*weight})
  }
  if(!counts.size)return []
  return model.documents.map((row,index)=>({card:cardsByKey.get(model.keys[index])!,
    score:row.reduce((sum,value,j)=>sum+value*vector[j],0)}))
    .sort((a,b)=>b.score-a.score).slice(0,3).map(match=>match.card)
}
const stop = new Set('tao cho voi dung anh toi mot tren theo cua va la co de giu nhung cac bang hay thiet ke mau lam can'.split(' '))
export function recommend(brief:string){
  const q=normalize(brief), words=[...new Set(q.split(' ').filter(w=>w.length>1&&!stop.has(w)))]
  const semantic=semanticMatches(brief)
  const scored=catalog.map(card=>{
    const name=normalize(card.name), tags=normalize([card.group,card.original,...(card.tags??[]),...(card.industries??[])].join(' '))
    const hits=words.filter(w=>name.split(' ').includes(w)||tags.split(' ').includes(w))
    const rank=semantic.indexOf(card)
    const score=hits.reduce((n,w)=>n+(name.split(' ').includes(w)?3:1),0)+(q.includes(name)&&name.length>4?20:0)+(rank>=0?(3-rank)*1.2:0)
    return {card,score,reason:hits.length?'Khớp '+hits.join(', '):'Chủ đề gần với mô tả'}
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score)
  return scored
}
export function suggestDesigns(brief:string){return recommend(brief).slice(0,3).map(x=>x.card)}
export function readBrief(value:string){
  const quoted=value.match(/["“«]([^"”»]+)["”»]/u)?.[1]
  const brand=value.match(/(?:thương hiệu|đơn vị|công ty)\s*[:=]?\s+([^\n,;.]+)/iu)?.[1]
  const website=value.match(/(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/[\w/-]*)?/i)?.[0]
  const date=value.match(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/)?.[0]
  const subject=value.split(/[\n,;]/)[0].replace(/^(?:hãy\s+)?(?:tạo|làm|thiết kế)\s+/iu,'')
    .replace(/^(?:(?:một|mẫu)\s+)*(?:poster|story|bài đăng|bài vuông|ảnh bìa|áp phích)\s+(?:cho\s+|về\s+)?/iu,'').trim()
  return {title:(quoted||subject||value).slice(0,140),brand:brand?.trim()||'',website:website||'',date:date||''}
}
export type BriefAssets={reference?:Reference;brand?:BrandKit;photo?:Asset;blankDate?:boolean;direction?:Direction;lockFacts?:boolean;date?:string;price?:string}
export async function buildBrief(card:Card,title:string,company:string,website:string,detail:string,format:string,options:BriefAssets={}){
  const values={...initialValues(card),company,website}
  const built=await buildCard(card,'base',values)
  let snapshot=built.snapshot
  const dimensions:Record<string,[number,number]>={square:[1080,1080],story:[1080,1920],wide:[1600,900]}
  if(dimensions[format]){
    const [w,h]=dimensions[format]
    snapshot=socialResize(snapshot,w,h,id=>built.assets.find(a=>a.id===id))
  }
  const brand=options.brand
  if(brand){
    await Promise.all([...new Set(Object.values(brand.fonts))].map(font=>ensureFont(font)))
    colorDraft(snapshot,brand.colors)
    snapshot.meta.takiSafeMargin=brand.safeMargin??5
    for(const el of Object.values(snapshot.elements))if(el.type==='text'&&!el.locked&&!el.hidden){
      const role=el.role??(el.fontSize>=64?'heading':el.fontSize>=36?'subheading':'body')
      el.fontFamily=brand.fonts[role]
    }
  }
  for(const pageId of snapshot.pageOrder){
    const page=snapshot.pages[pageId],elements=page.elementIds.map(id=>snapshot.elements[id])
    const headings=elements.filter((el):el is TextElement=>el.type==='text'&&!el.locked&&!el.hidden).sort((a,b)=>b.fontSize-a.fontSize)
    const main=pageId===snapshot.pageOrder[0]?headings[0]:undefined
    if(main&&title){if(main.text!==title){main.text=title;delete main.runs;delete main.takiPattern}
      if(brand)main.fontFamily=brand.fonts.heading}
    const w=snapshot.meta.width,h=snapshot.meta.height
    if(options.blankDate&&pageId===snapshot.pageOrder[0]){
      const named=headings.find(el=>el!==main&&/ngày|khai giảng|\{\{date\}\}/iu.test((el.name??'')+' '+(el.takiPattern??'')))
      const slot=named??makeText({x:w*.06,y:h*.82,w:w*.5,h:h*.07,fontSize:Math.round(h*.035),color:brand?.colors[0]??'#263552'})
      slot.name='Ngày khai giảng';slot.text='';slot.takiPattern='{{date}}';delete slot.runs
      if(!named){page.elementIds.push(slot.id);snapshot.elements[slot.id]=slot}
    }
    const photo=options.photo
    if(photo){
      let frame=elements.filter(el=>el.type==='image'&&!el.locked&&!el.hidden&&!/logo/i.test(el.name??'')).sort((a,b)=>b.w*b.h-a.w*a.h)[0]
      if(!frame){frame=makeImage({name:'Ảnh chiến dịch',x:w*.6,y:h*.23,w:w*.34,h:h*.42});page.elementIds.push(frame.id);snapshot.elements[frame.id]=frame}
      if(frame.type==='image'){frame.assetId=photo.id;frame.crop=coverCrop(photo.width,photo.height,frame.w,frame.h)}
    }
    const logo=brand?.logos[0]
    if(logo){const scale=Math.min(w*.16/logo.width,h*.1/logo.height)
      const el=makeImage({assetId:logo.id,name:'Logo '+brand!.name,locked:true,x:w*.04,y:h*.035,w:logo.width*scale,h:logo.height*scale})
      snapshot.elements[el.id]=el;page.elementIds.push(el.id)}
  }
  for(const layer of Object.values(snapshot.elements)){
    if(layer.type!=='text')continue
    if(detail && layer.name===layer.text && card.original.endsWith(' '+layer.text))layer.text=detail
    layer.fontSize=fitInBox(layer)
  }
  if(options.direction)composeCover(snapshot,built.assets,{...options,direction:options.direction,title,company,website,detail})
  if(options.reference){
    const page=snapshot.pageOrder[0]
    const {patches}=referenceStyle(snapshot,page,snapshot.pages[page].elementIds.map(id=>snapshot.elements[id]),[options.reference])
    for(const [id,patch] of Object.entries(patches))Object.assign(snapshot.elements[id],patch)
  }
  snapshot.meta.title=title
  return {snapshot,assets:[...new Map([...built.assets,...[options.photo,brand?.logos[0]].filter((a):a is Asset=>!!a)].map(a=>[a.id,a])).values()]}
}
export async function designFromBrief(card:Card,title:string,company:string,website:string,detail:string,format:string,options:BriefAssets={}){
  return createDesign(await buildBrief(card,title,company,website,detail,format,options))
}
