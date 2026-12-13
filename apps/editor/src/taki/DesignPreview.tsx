import {useEffect,useState} from 'react'
import type {DesignDoc} from '../doc/design'
import {thumbnail} from '../export/render'

export function DesignPreview({doc,page,revision=0,label}:{doc:DesignDoc;page:string;revision?:number;label:string}){
  const [url,setUrl]=useState('')
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let live=true,src=''
    const timer=setTimeout(async()=>{
      try{
        const blob=await thumbnail(doc,doc.toSnapshot(),page,720)
        if(live){src=URL.createObjectURL(blob);setUrl(src);setFailed(false)}
      }catch{if(live)setFailed(true)}
    },70)
    return ()=>{live=false;clearTimeout(timer);if(src)URL.revokeObjectURL(src)}
  },[doc,page,revision])
  return failed?<span role="status">Không dựng được bản xem trước.</span>:url?<img src={url} alt={label}/>:<span role="status">Đang dựng trang…</span>
}
