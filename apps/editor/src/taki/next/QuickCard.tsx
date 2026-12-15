import {useEffect,useState} from 'react'
import {DesignDoc} from '../../doc/design'
import {buildCard,initialValues,type Card} from '../catalog'
import {socialResize} from '../../canvas/social-resize'
import {DesignPreview} from '../DesignPreview'

export function QuickCard({card,close}:{card:Card;close:()=>void}){
 const [index,setIndex]=useState(0),[format,setFormat]=useState('base'),[doc,setDoc]=useState<DesignDoc>(),[error,setError]=useState('')
 useEffect(()=>{
   let live=true;const draft=new DesignDoc();setDoc(undefined);setError('')
   buildCard(card,'base',initialValues(card),false,{},index).then(({snapshot,assets})=>{
     if(!live)return
     const s=format==='base'?snapshot:socialResize(snapshot,1080,format==='story'?1920:1080,id=>assets.find(a=>a.id===id))
     draft.load(s,assets);setDoc(draft)
   }).catch(e=>{if(live)setError(e.message)})
   return()=>{live=false;draft.destroy()}
 },[card,index,format])
 return <div className="v4-quick"><div className="v4-mini">{doc?<DesignPreview doc={doc} page={doc.snapshot.pageOrder[0]} label={'Xem nhanh '+card.name}/>:error||'Đang dựng mẫu…'}</div>
 <div className="v4-line"><button aria-label="Lật về trang trước" disabled={!index} onClick={()=>setIndex(index-1)}>‹</button><small>{index+1}/{card.pages}</small><button aria-label="Lật sang trang sau" disabled={index+1>=card.pages} onClick={()=>setIndex(index+1)}>›</button>
 <select aria-label="Khổ xem nhanh" value={format} onChange={e=>setFormat(e.target.value)}><option value="base">Gốc</option><option value="square">Vuông</option><option value="story">Story</option></select><button onClick={close} aria-label="Đóng xem nhanh">×</button></div></div>
}
