import {useEffect,useRef,useState} from 'react'
import {getUpload,uploadIndex,type UploadInfo} from '../../io/uploads'
import {useEditor} from '../../editor/Editor'
import {useUI} from '../../editor/hooks'
import {DesignDoc} from '../../doc/design'
import {Modal} from '../Modal'
import {DesignPreview} from '../DesignPreview'
import {AccountBox} from './AccountBox'
import {ask} from './api'
import {scopeLayers,checkEdits,applyEdits,offlineEdits} from './edits'
import {readBrandKits} from '../Brands'
import type {BrandKit} from '../../panels/brand'
import type {Asset,Element} from '../../doc/types'
import './studio-ai.css'

type Preview={doc:DesignDoc;photo?:Asset; patches:Record<string,Partial<Element>>;base:string;page:string}
export default function EditDialog({close}:{close:()=>void}){
 const editor=useEditor(),page=useUI(s=>s.activePageId),selected=useUI(s=>s.selection)
 const [scope,setScope]=useState(selected.length?'selected':'page'),[prompt,setPrompt]=useState(''),[model,setModel]=useState('')
 const [online,setOnline]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[preview,setPreview]=useState<Preview>()
 const [brand,setBrand]=useState(''),[kits,setKits]=useState<BrandKit[]>([]),[current,setCurrent]=useState('')
 const [uploads,setUploads]=useState<UploadInfo[]>([]),[upload,setUpload]=useState(''),[before,setBefore]=useState(false),[history,setHistory]=useState<string[]>([])
 useEffect(()=>{let live=true;void uploadIndex().then(items=>{if(live)setUploads(items)}).catch(()=>{});return()=>{live=false}},[])
 const live=useRef(true)
 useEffect(()=>{live.current=true;readBrandKits().then(x=>{if(live.current)setKits(x)}).catch(()=>{});return()=>{live.current=false}},[])
 useEffect(()=>()=>preview?.doc.destroy(),[preview])
 async function run(){
  if(!page||busy)return
  setBusy(true);setError('');setPreview(undefined)
  try{
    const source=editor.doc.toSnapshot(),layers=scopeLayers(source,page,scope,selected)
    if(!layers.length)throw Error('Hãy chọn một lớp có thể chỉnh sửa.')
    const photo=upload?await getUpload(upload):undefined
    if(upload&&!photo)throw Error('Ảnh đã được gỡ khỏi kho.')
    const kit=kits.find(k=>k.id===brand),banned=(kit?.avoid??'').split(/[,\n]/).filter(Boolean)
    const rows=layers.map(({id,name,type,x,y,w,h,...el})=>({id,name,type,x,y,w,h,...('text' in el?{text:el.text,fontSize:el.fontSize}:{})}))
    const data=online?await ask(model,JSON.stringify({request:prompt,previousRequests:history.slice(-3),chosenImage:photo&&{id:photo.id,name:photo.name},brand:kit&&{name:kit.name,palette:kit.colors,fonts:kit.fonts,voice:kit.voice,avoid:banned},
      size:[source.meta.width,source.meta.height],layers:rows,
      output:'JSON array of changes {id,assetId?,text?,color?,fontSize?,x?,y?,w?,h?}. Coordinates in pixels, six-digit hex. Only include changed properties and eligible IDs. Preserve all numeric values and URLs in text.'})):offlineEdits(prompt,layers,source.meta.width,photo)
    if(!live.current)return
    if(Array.isArray(data)&&!data.length)throw Error('Lệnh tại máy hỗ trợ đổi chữ trong dấu ngoặc kép, cỡ chữ, màu HEX, căn giữa và phóng ảnh theo %.')
    const patches=checkEdits(data,source,layers,banned,photo)
    const draft=new DesignDoc()
    try{draft.load(source,[...editor.doc.assets.values()]);if(photo)draft.addAsset(photo);applyEdits(draft,patches)}catch(e){draft.destroy();throw e}
    const firstPage=source.pageOrder.find(p=>source.pages[p].elementIds.some(id=>Object.hasOwn(patches,id)))??page
    setBefore(false);setCurrent(firstPage);setPreview({doc:draft,photo,patches,base:JSON.stringify(source),page:firstPage})
  }catch(e){if(live.current)setError((e as Error).message)}finally{if(live.current)setBusy(false)}
 }
 return <Modal wide title="Trợ lý thiết kế" onClose={close}><div className="ai-grid"><section className="tk-form">
   <AccountBox onModel={setModel}/>
   <label>Nguồn xử lý<select disabled={busy} value={online?'chat':'local'} onChange={e=>{setOnline(e.target.value==='chat');setPreview(undefined)}}><option value="local">Lệnh trên máy</option><option value="chat" disabled={!model}>Hạn mức ChatGPT</option></select></label>
   <label>Phạm vi chỉnh sửa<select disabled={busy} value={scope} onChange={e=>{setScope(e.target.value);setPreview(undefined)}}><option value="selected">Lớp đã chọn ({selected.length})</option><option value="page">Trang hiện tại</option><option value="design">Cả thiết kế</option></select></label>
   <label>Bộ nhận diện<select disabled={busy} value={brand} onChange={e=>{setBrand(e.target.value);setPreview(undefined)}}><option value="">Chọn khi cần</option>{kits.map(k=><option value={k.id} key={k.id}>{k.name}</option>)}</select></label>
   {uploads.length>0&&<label>Ảnh thay thế từ kho<select disabled={busy} value={upload} onChange={e=>{setUpload(e.target.value);setPreview(undefined)}}><option value="">Chọn khi muốn đổi ảnh</option>{uploads.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
   {history.length>0&&<details><summary>Các yêu cầu đã áp dụng ({history.length})</summary><ol>{history.map((p,i)=><li key={i}>{p}</li>)}</ol></details>}
   <label>Yêu cầu chỉnh sửa<textarea rows={4} maxLength={1600} disabled={busy} value={prompt} onChange={e=>{setPrompt(e.target.value);setPreview(undefined)}} placeholder={'Đổi chữ thành “Khai giảng”, căn giữa và đổi màu #1756F5'}/></label>
   {online&&<small>Gửi yêu cầu, chữ và kích thước các lớp trong phạm vi đã chọn cùng thông tin nhận diện đã chọn tới OpenAI.</small>}
   <button className="tk-primary" disabled={!prompt.trim()||busy||(online&&!model)} onClick={()=>void run()}>{busy?'Đang dựng phương án…':'Xem thay đổi'}</button>
   {error&&<p role="alert">{error}</p>}</section>
   <section className="ai-paper">{preview?<><label>Trang xem trước<select value={current} onChange={e=>setCurrent(e.target.value)}>{preview.doc.snapshot.pageOrder.map((id,i)=><option key={id} value={id}>Trang {i+1}</option>)}</select></label>
    <label><input type="checkbox" checked={before} onChange={e=>setBefore(e.target.checked)}/>Xem trước khi sửa</label>
    <DesignPreview doc={before?editor.doc:preview.doc} page={current} label={before?'Trước chỉnh sửa':'Sau chỉnh sửa'}/>
    <details><summary>{Object.keys(preview.patches).length} lớp thay đổi</summary>{Object.entries(preview.patches).map(([id,v])=><p key={id}>{editor.s.elements[id]?.name??id} · {Object.entries(v).map(([k,val])=>k+' = '+(typeof val==='object'?JSON.stringify(val):val)).join(', ')}</p>)}</details>
    <button className="tk-primary" onClick={()=>{
      if(JSON.stringify(editor.doc.toSnapshot())!==preview.base){setPreview(undefined);setError('Thiết kế đã đổi. Hãy dựng lại phương án.');return}
      if(preview.photo)editor.doc.addAsset(preview.photo);applyEdits(editor.doc,preview.patches);setHistory(v=>[...v,prompt]);setPreview(undefined);setPrompt('');editor.toast('Đã áp dụng. Có thể tiếp tục sửa hoặc hoàn tác.')
    }}>Áp dụng thay đổi</button></>:page&&<DesignPreview doc={editor.doc} page={page} label="Trang hiện tại"/>}</section></div></Modal>
}
