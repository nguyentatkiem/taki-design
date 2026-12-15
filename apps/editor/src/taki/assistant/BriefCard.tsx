import {useEffect,useState} from 'react'
import {buildBrief,type BriefAssets} from '../brief'
import {coverUrl} from '../browse'
import type {Card} from '../catalog'
import {DesignDoc} from '../../doc/design'
import {thumbnail} from '../../export/render'
export function BriefCard({card,title,company,website,detail,format,brand,photo,blankDate,direction,lockFacts,date,price,reference}:{card:Card;title:string;company:string;website:string;detail:string;format:string}&BriefAssets){
  const [url,setUrl]=useState('')
  useEffect(()=>{
    let live=true,src=''
    const timer=setTimeout(async()=>{
      const doc=new DesignDoc()
      try{const {snapshot,assets}=await buildBrief(card,title,company,website,detail,format,{brand,photo,blankDate,direction,lockFacts,date,price,reference})
        if(!live)return;doc.load(snapshot,assets)
        const image=await thumbnail(doc,snapshot,snapshot.pageOrder[0],380)
        if(live){src=URL.createObjectURL(image);setUrl(src)}
      }catch{if(live)setUrl('')}finally{doc.destroy()}
    },200)
    return ()=>{live=false;clearTimeout(timer);if(src)URL.revokeObjectURL(src)}
  },[card,title,company,website,detail,format,brand,photo,blankDate,direction,lockFacts,date,price,reference])
  return <img src={url||coverUrl(card)} alt={'Bản nháp '+card.name}/>
}
