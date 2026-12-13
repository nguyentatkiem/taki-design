import {exportBatch, type BatchFormat} from './batch/output'
import {download} from './download'
import {BatchDialog} from './batch/BatchDialog'
import {galleryReturn,galleryLabel} from './return-to-gallery'
import {autosaveOf} from '../io/auto-save'
import {db} from '../io/db'
import {BrandsPanel} from './Brands'
import {useState,useRef,useEffect,useSyncExternalStore} from 'react'
import {useDoc,useUI} from '../editor/hooks'
import {useEditor} from '../editor/Editor'
import {Icon} from '../ui/icons'
import {makeText,makeShape} from '../doc/factory'
import {prepareImage} from '../io/upload'
import {persistDesignNow} from '../io/designs'
import {writeTavlaFile} from '../export/tavlaFile'
import {renderPageBlob} from '../export/render'
import {Modal} from './Modal'
import {FONTS,ensureFont} from '../fonts/fonts'
import LayersPanel from '../panels/LayersPanel'
import DrawPanel from '../panels/DrawPanel'
import PositionPanel from '../panels/PositionPanel'
import type {PanelId} from '../editor/state'
import {PageStrip} from '../chrome/PageStrip'

export function EditorHeader(){
 const editor=useEditor(),meta=useDoc(s=>s.meta),active=useUI(s=>s.activePageId),exportOpen=useUI(s=>s.exportOpen)
 const [dialog,setDialog]=useState<'save'|'export'|'batch'|null>(null),[name,setName]=useState(meta.title),[scale,setScale]=useState(1),[format,setFormat]=useState<'png'|'jpg'>('png'),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const pageCount = useDoc(s => s.pageOrder.length)
 const [allPages, setAllPages] = useState<BatchFormat | ''>('')
 const [completed, setCompleted] = useState(0)
 const exporting = useRef<AbortController | null>(null)
 useEffect(() => () => exporting.current?.abort(), [])
 const session=autosaveOf(editor.doc)!
 const status=useSyncExternalStore(session.subscribe,session.getStatus)
 useEffect(()=>{db.get('settings','taki:export-format').then(v=>{if(v==='jpg')setFormat('jpg')}).catch(()=>{})},[])
 const pending=useRef(false)
 function close(){if(!pending.current){setAllPages('');setDialog(null);editor.ui.set({exportOpen:false});setMsg('')}}
 function showSave(){setName(meta.title);setMsg('');setDialog('save')}
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(document.querySelector('dialog[open]'))return;if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();showSave()}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[meta.title])
 async function act(fn:()=>Promise<void>){
  if(pending.current)return;pending.current=true;setBusy(true);setMsg('')
  try{await fn();pending.current=false;close()}catch(e){setMsg(e instanceof Error?e.message:'Không thể hoàn tất thao tác.')}finally{pending.current=false;setBusy(false)}
 }
 async function save(copy:boolean){
  const title=name.trim();if(!title)throw Error('Hãy nhập tên dự án.')
  if(title!==meta.title)editor.doc.setMeta({title});if(!copy)await persistDesignNow(editor.doc)
  if(copy&&!await download(await writeTavlaFile(editor.doc),title+'.takidesign'))return
  editor.toast(copy?'Đã tạo tệp dự án':'Đã lưu dự án trên thiết bị')
 }
 async function image(){
  if (allPages) {
    const controller = new AbortController()
    exporting.current = controller
    setCompleted(0)
    try {
      const saved = await exportBatch(editor.doc, editor.doc.toSnapshot(), allPages, controller.signal, setCompleted)
      if (saved) editor.toast('Đã xuất ' + pageCount + ' trang')
    } catch (e) {
      if (controller.signal.aborted) throw Error('Đã hủy xuất.')
      throw e
    } finally {
      exporting.current = null
    }
    return
  }
  if(!active)throw Error('Hãy chọn trang để xuất.')
  const {width,height}=meta
  if(width*height*scale*scale>45000000||Math.max(width,height)*scale>14000)throw Error('Hãy chọn tỷ lệ nhỏ hơn.')
  const blob=await renderPageBlob(editor.doc,editor.doc.toSnapshot(),active,{type:format,scale,quality:.92})
  if(!await download(blob,meta.title+'.'+format))return;editor.toast('Đã tạo ảnh '+format.toUpperCase())
 }
 return <><header className="topbar tk-editor-header"><a href={galleryReturn()} aria-label={'Về '+galleryLabel().toLocaleLowerCase('vi')} className="tk-mark">T</a><a className="tk-back" href={galleryReturn()}>{galleryLabel()}</a><span className="tk-divider"/><button className="tk-title" onClick={showSave}>{meta.title}</button><span className="tk-dim">{meta.width} × {meta.height}</span><span role="status" className={'save-status '+status}>{status==='saving'?'Đang lưu…':status==='error'?'Chưa lưu được':'Đã lưu trên máy'}</span><div className="tk-undo"><button title="Hoàn tác" onClick={()=>editor.undo()}>↶</button><button title="Làm lại" onClick={()=>editor.redo()}>↷</button></div><button className="batch-open" onClick={()=>setDialog('batch')}><Icon name="bulk" size={16}/>Hàng loạt</button><button onClick={showSave}>Lưu dự án</button><button className="tk-primary" onClick={()=>{setMsg('');setDialog('export')}}>Xuất ảnh</button></header>
 {dialog==='batch'&&<BatchDialog doc={editor.doc} active={active} onClose={close} onCreated={id=>{close();location.hash='/d/'+id}}/>}
 {status==='error'&&!dialog&&<div className="save-error" role="alert">Chưa ghi được thay đổi trên thiết bị. <button onClick={()=>void session.flush().catch(()=>{})}>Thử lưu lại</button><button onClick={showSave}>Sao lưu ra tệp</button></div>}
 {(dialog==='save')&&<Modal title="Lưu dự án" onClose={close}><form className="tk-form" onSubmit={e=>{e.preventDefault();void act(()=>save(false))}}><label>Tên dự án<input value={name} required maxLength={160} onChange={e=>setName(e.target.value)}/></label><p>Lưu trên thiết bị để sửa tiếp. Tải tệp .takidesign để mở trên máy khác.</p>{msg&&<p role="alert">{msg}</p>}<button className="tk-primary" disabled={busy}>Lưu trên thiết bị</button><button type="button" disabled={busy} onClick={()=>void act(()=>save(true))}>Tải tệp dự án</button></form></Modal>}
 {(dialog==='export'||exportOpen)&&<Modal title="Xuất ảnh" onClose={close}>
   <div className="tk-form">
     {pageCount > 1 && <label>Phạm vi
       <select value={allPages} disabled={busy} onChange={e=>setAllPages(e.target.value as BatchFormat | '')}>
         <option value="">Trang đang chọn</option>
         <option value="zip">Tất cả {pageCount} trang · ZIP ảnh PNG</option>
         <option value="pdf">Tất cả {pageCount} trang · PDF</option>
       </select>
     </label>}
     {!allPages && <>
       <label>Định dạng
         <select aria-label="Định dạng" value={format} onChange={e=>setFormat(e.target.value as 'png'|'jpg')}>
           <option value="png">PNG</option><option value="jpg">JPEG</option>
         </select>
       </label>
       <label>Độ phân giải
         <select value={scale} onChange={e=>setScale(+e.target.value)}>
           {[1,2,3].map(z=><option key={z} value={z}>{z}× · {meta.width*z} × {meta.height*z} px</option>)}
         </select>
       </label>
       <p>Xuất trang đang chọn.</p>
     </>}
     {msg && <p role="alert">{msg}</p>}
     {busy && allPages ? <>
       <progress value={completed} max={pageCount}/>
       <span role="status">Đang xuất {completed} / {pageCount} trang</span>
       <button onClick={()=>exporting.current?.abort()}>Hủy xuất</button>
     </> : <button className="tk-primary" disabled={busy} onClick={()=>void act(image)}>
       {busy?'Đang xuất…':allPages?'Xuất '+allPages.toUpperCase():'Tải ảnh '+format.toUpperCase()}
     </button>}
   </div>
 </Modal>}</>
}

export function PilotTools(){
 const editor=useEditor(),panel=useUI(s=>s.panel),selected=useUI(s=>s.selection),page=useUI(s=>s.activePageId)
 const elements=useDoc(s=>s.elements),ids=useDoc(s=>page?s.pages[page]?.elementIds:undefined)??[]
 const current=elements[selected[0]],active=ids.map(id=>elements[id]).filter(Boolean),file=useRef<HTMLInputElement>(null)
 const [msg,setMsg]=useState('')
 const tools:[PanelId,string,string][]=[['layers','nav-layers','Các lớp'],['text','nav-text','Văn bản'],['photos','nav-photos','Hình ảnh'],['elements','nav-elements','Hình khối'],['position','position','Vị trí'],['draw','nav-draw','Bút vẽ'],['brand','nav-brand','Thương hiệu']]
 async function upload(f:File){
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>8*1024*1024)throw Error('Chọn ảnh PNG, JPEG hoặc WebP tối đa 8 MiB.')
   const size=await createImageBitmap(f);const pixels=size.width*size.height;size.close()
   if(pixels>40000000)throw Error('Ảnh vượt 40 triệu điểm ảnh.')
   const asset=await prepareImage(f,f.name);editor.doc.addAsset(asset)
   if(current?.type==='image'&&!current.locked){editor.replaceImage(current.id,asset.id,asset.width,asset.height);editor.select([current.id])}
   else editor.addImageAsset(asset.id,asset.width,asset.height)
   setMsg('Đã cập nhật ảnh')
  }catch(e){setMsg(e instanceof Error?e.message:'Không đọc được ảnh.')}
 }
 const open=(p:PanelId)=>{setMsg('');editor.ui.set({panel:p,tool:p==='draw'?'draw':'select'})}
 return <><nav className="rail tk-rail" aria-label="Công cụ">{tools.map(([id,icon,label])=><button key={id} aria-pressed={panel===id} onClick={()=>open(id)}><Icon name={icon} size={20}/>{label}</button>)}</nav>
 <aside className={'panel tk-panel '+(panel?'is-open':'')}>{panel&&<div className="panel-inner"><div className="panel-head"><h3>{tools.find(t=>t[0]===panel)?.[2]??'Thuộc tính'}</h3><button aria-label="Thu gọn" onClick={()=>editor.closePanel()}>×</button></div><div className="panel-body tk-panel-body">
 {panel==='brand'&&<BrandsPanel editor={editor}/>}
 {panel==='layers'&&<LayersPanel/>}
 {panel==='text'&&<><button className="tk-primary" onClick={()=>editor.add([makeText({text:'Tiêu đề mới',fontFamily:'Inter',fontSize:48,w:480,h:75})])}>＋ Thêm văn bản</button>{current?.type==='text'&&!current.locked&&<><label>Nội dung<textarea value={current.text} onChange={e=>editor.update(current.id,{text:e.target.value})}/></label><label>Phông chữ<select value={current.fontFamily} onChange={async e=>{const family=e.target.value;await ensureFont(family);editor.update(current.id,{fontFamily:family})}}>{[...new Set([current.fontFamily,...FONTS.map(f=>f.family)])].map(f=><option key={f}>{f}</option>)}</select></label><div className="tk-pair"><label>Cỡ chữ<input type="number" min={1} max={2000} value={current.fontSize} onChange={e=>{if(+e.target.value>0&&+e.target.value<=2000)editor.update(current.id,{fontSize:+e.target.value})}}/></label><label>Màu chữ<input type="color" value={current.color} onChange={e=>editor.update(current.id,{color:e.target.value})}/></label></div></>}<h4>Văn bản trên trang</h4>{active.filter(e=>e.type==='text').map(e=><button className="tk-item" key={e.id} aria-pressed={e.id===current?.id} onClick={()=>editor.select([e.id],{expandGroups:false})}>{e.text||'Văn bản trống'}</button>)}</>}
 {panel==='photos'&&<><button className="tk-primary" onClick={()=>file.current?.click()}>{current?.type==='image'&&!current.locked?'Thay ảnh đã chọn':'Thêm ảnh từ máy'}</button><input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)}}/><p>PNG, JPEG, WebP · Tối đa 8 MiB</p><h4>Ảnh trên trang</h4>{active.filter(e=>e.type==='image').map((e,i)=><button key={e.id} className="tk-item" aria-pressed={current?.id===e.id} onClick={()=>editor.select([e.id],{expandGroups:false})}>Ảnh {i+1} · {Math.round(e.w)} × {Math.round(e.h)}</button>)}</>}
 {panel==='elements'&&<>{(['rect','ellipse','triangle','star'] as const).map((shape,i)=><button className="tk-item" key={shape} onClick={()=>editor.add([makeShape(shape,{fill:{type:'solid',color:'#1756f5'}})])}>{['Hình chữ nhật','Hình tròn','Tam giác','Ngôi sao'][i]}</button>)}{current?.type==='shape'&&!current.locked&&<label>Màu nền<input type="color" value={current.fill.type==='solid'?current.fill.color:'#1756f5'} onChange={e=>editor.update(current.id,{fill:{type:'solid',color:e.target.value}})}/></label>}</>}
 {panel==='position'&&<PositionPanel/>}{panel==='draw'&&<DrawPanel/>}
 {msg&&<p role="status">{msg}</p>}</div></div>}</aside></>
}
export function CanvasBar(){
 const editor=useEditor(),pg=useUI(s=>s.activePageId),order=useDoc(s=>s.pageOrder),zoom=useUI(s=>s.zoom)
 const [strip,setStrip]=useState(false)
 const index=order.indexOf(pg??'')
 return <>{strip&&<PageStrip/>}<footer className="tk-canvas-bar">
 <button onClick={()=>setStrip(!strip)} aria-pressed={strip}>Các trang</button>
 <button disabled={index<1} aria-label="Trang trước" onClick={()=>editor.setActivePage(order[index-1])}>‹</button>
 <span>Trang {index+1} / {order.length}</span><button disabled={index>=order.length-1} aria-label="Trang sau" onClick={()=>editor.setActivePage(order[index+1])}>›</button>
 <button aria-label="Thêm trang" onClick={()=>editor.addPage()}>＋</button>
 <button className="tk-fit" onClick={()=>window.dispatchEvent(new Event('tavla:fit'))}>Vừa khung</button><span>{Math.round(100*zoom)}%</span></footer></>
}
