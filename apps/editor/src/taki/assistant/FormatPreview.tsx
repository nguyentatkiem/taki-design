import {useMemo,useState,useEffect} from 'react'
import {useEditor} from '../../editor/Editor'
import {useDoc,useUI} from '../../editor/hooks'
import {FORMATS} from '../../doc/formats'
import {DesignDoc} from '../../doc/design'
import {DesignPreview} from '../DesignPreview'
import {campaignFormat} from './formats'

export function FormatPreview({formats}:{formats:string[][]}){
 const editor=useEditor(),state=useDoc(s=>s),page=useUI(s=>s.activePageId)
 const [format,setFormat]=useState('story'),[layer,setLayer]=useState('')
 const [phone,setPhone]=useState(false)
 const margin=state.meta.takiSafeMargin??5
 const f=FORMATS.find(x=>x.id===format)!
 const next=useMemo(()=>campaignFormat(editor.doc.toSnapshot(),format,f.width,f.height,id=>editor.doc.getAsset(id)),[state,editor,format,f])
 const draft=useMemo(()=>{const copy=new DesignDoc();copy.load(next,[...editor.doc.assets.values()]);return copy},[next,editor])
 useEffect(()=>()=>draft.destroy(),[draft])
 if(!page)return null
 const eligible=next.pages[page]?.elementIds.map(id=>next.elements[id]).filter(el=>!el.locked&&!el.hidden&&['text','image','shape'].includes(el.type))??[]
 const el=eligible.find(e=>e.id===layer)??eligible[0]
 function update(value:{x:number;y:number}|null){
   if(!el||editor.s.elements[el.id]?.locked)return
   const existing=editor.s.meta.takiFormats??{},overrides={...existing[format]}
   if(value)overrides[el.id]=value;else delete overrides[el.id]
   editor.doc.setMeta({takiFormats:{...existing,[format]:overrides}})
 }
 return <div className="tk-form"><label>Khổ xem trước<select value={format} onChange={e=>setFormat(e.target.value)}>{formats.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
  <button aria-pressed={phone} onClick={()=>setPhone(!phone)}>{phone?'Quay lại khung thiết kế':'Xem trên điện thoại'}</button>
  <div className={phone?'ai-phone':''}><div className="ai-size-preview"><DesignPreview doc={draft} page={page} label="Bố cục theo khổ"/><i style={{inset:margin+'%'}}/></div></div>
  <label>Vùng an toàn (%)<input type="number" min="0" max="20" value={margin} onChange={e=>editor.doc.setMeta({takiSafeMargin:Math.max(0,Math.min(20,Number(e.target.value)))})}/></label>
  {el&&<><label>Lớp chỉnh riêng<select value={el.id} onChange={e=>setLayer(e.target.value)}>{eligible.map(e=><option value={e.id} key={e.id}>{e.name||(e.type==='text'?e.text.slice(0,32):e.type)}</option>)}</select></label>
  <div className="tk-pair">{(['x','y'] as const).map(k=><label key={k}>Vị trí {k.toUpperCase()}<input type="number" min={0} max={k==='x'?f.width-1:f.height-1} value={Math.round(el[k])} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))update({x:el.x,y:el.y,[k]:e.target.valueAsNumber})}}/></label>)}</div>
  <button onClick={()=>update({x:Math.max(f.width*margin/100,Math.min(el.x,f.width*(1-margin/100)-el.w)),y:Math.max(f.height*margin/100,Math.min(el.y,f.height*(1-margin/100)-el.h))})}>Căn vào vùng an toàn</button>
  <button onClick={()=>update(null)}>Dùng lại bố cục tự động</button></>}
  <small>Sửa chữ, ngày hoặc giá trên trang gốc để cập nhật các khổ. Vị trí chỉnh ở đây chỉ áp dụng cho khổ đang xem.</small></div>
}
