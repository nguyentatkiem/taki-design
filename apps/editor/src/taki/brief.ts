import model from './brief-model.json'
import {catalog, buildCard, initialValues} from './catalog'
import {normalize} from './browse'
import {socialResize} from '../canvas/social-resize'
import {createDesign} from '../io/designs'
import {fitInBox} from '../canvas/tidy'
import type {Card} from './catalog'

const vocabulary = new Map(model.terms.map((term,index)=>[term,index]))
const cardsByKey = new Map(catalog.map(card=>[card.key,card]))
export function suggestDesigns(brief:string){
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
export function readBrief(value:string){
  const quoted=value.match(/["“«]([^"”»]+)["”»]/u)?.[1]
  const brand=value.match(/(?:thương hiệu|đơn vị|công ty)\s*[:=]?\s+([^\n,;.]+)/iu)?.[1]
  const website=value.match(/(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/[\w/-]*)?/i)?.[0]
  const date=value.match(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/)?.[0]
  const subject=value.split(/[\n,;]/)[0].replace(/^(?:hãy\s+)?(?:tạo|làm|thiết kế)\s+/iu,'')
    .replace(/^(?:(?:một|mẫu)\s+)*(?:poster|story|bài đăng|bài vuông|ảnh bìa|áp phích)\s+(?:cho\s+|về\s+)?/iu,'').trim()
  return {title:(quoted||subject||value).slice(0,140),brand:brand?.trim()||'',website:website||'',date:date||''}
}
export async function designFromBrief(card:Card,title:string,company:string,website:string,detail:string,format:string){
  const values={...initialValues(card),company,website}
  const built=await buildCard(card,'base',values)
  let snapshot=built.snapshot
  const dimensions:Record<string,[number,number]>={square:[1080,1080],story:[1080,1920],wide:[1600,900]}
  if(dimensions[format]){
    const [w,h]=dimensions[format]
    snapshot=socialResize(snapshot,w,h,id=>built.assets.find(a=>a.id===id))
  }
  for(const layer of Object.values(snapshot.elements)){
    if(layer.type!=='text')continue
    if(layer.name==='Tiêu đề')layer.text=title
    else if(detail && layer.name===layer.text && card.original.endsWith(' '+layer.text))layer.text=detail
    layer.fontSize=fitInBox(layer)
  }
  snapshot.meta.title=title
  return createDesign({snapshot,assets:built.assets})
}
