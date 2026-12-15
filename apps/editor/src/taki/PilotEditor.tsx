import {DesignPreview} from './DesignPreview'
import {lazy,Suspense} from 'react'
const ReviewOutput=lazy(()=>import('./next/ReviewOutput'))
const BriefDialog=lazy(()=>import('./BriefDialog').then(m=>({default:m.BriefDialog})))
const CampaignKitDialog=lazy(()=>import('./CampaignKitDialog'))
import EditDialog from './assistant/EditDialog'
import {exportBatch, type BatchFormat} from './batch/output'
import {download} from './download'
import {BatchDialog} from './batch/BatchDialog'
import {galleryReturn,galleryLabel} from './return-to-gallery'
import {autosaveOf} from '../io/auto-save'
import {db} from '../io/db'
import {useState,useRef,useEffect,useSyncExternalStore} from 'react'
import {useDoc,useUI} from '../editor/hooks'
import {useEditor} from '../editor/Editor'
import {Icon} from '../ui/icons'
import {persistDesignNow} from '../io/designs'
import {writeTavlaFile} from '../export/tavlaFile'
import {pageSvg,renderPageBlob} from '../export/render'
import {MotionExport} from './MotionExport'
import {SlidesExport} from './SlidesExport'
import {PublishStaff} from './StaffEdition'
import {SaveTemplate} from './PersonalTemplates'
import {Modal} from './Modal'
import {VectorPrint} from './VectorPrint'

type PageFormat = 'png'|'jpg'|'webp'|'svg'|'pdf'

export function EditorHeader(){
 const editor=useEditor(),meta=useDoc(s=>s.meta),active=useUI(s=>s.activePageId),exportOpen=useUI(s=>s.exportOpen)
 const [dialog,setDialog]=useState<'save'|'export'|'batch'|'slides'|'motion'|'assistant'|'template'|'staff'|'brief'|'review'|'campaign'|null>(null),[name,setName]=useState(meta.title),[scale,setScale]=useState(1),[format,setFormat]=useState<PageFormat>('png'),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const [printPages,setPrintPages]=useState<string[]|null>(null),[bleed,setBleed]=useState(false)
 const [transparent,setTransparent]=useState(false)
 const missing=useDoc(s=>Object.values(s.elements).filter(el=>el.type==='text'&&!el.hidden&&!el.text.trim()&&el.takiPattern).map(el=>el.name).join(', '))
 const [purpose,setPurpose]=useState('social')
 const revision=useDoc(s=>s.elements)
 const [previewRevision,bump]=useState(0)
 useEffect(()=>bump(n=>n+1),[revision])
 useEffect(()=>{const cmd=(e:Event)=>{const action=(e as CustomEvent<string>).detail;if(action==='brief'||action==='batch'||action==='assistant')setDialog(action)};window.addEventListener('taki:studio-action',cmd);return()=>window.removeEventListener('taki:studio-action',cmd)},[])
 const pageCount = useDoc(s => s.pageOrder.length)
 const [allPages, setAllPages] = useState<BatchFormat | ''>('')
 const [completed, setCompleted] = useState(0)
 const exporting = useRef<AbortController | null>(null)
 useEffect(() => () => exporting.current?.abort(), [])
 const session=autosaveOf(editor.doc)!
 const status=useSyncExternalStore(session.subscribe,session.getStatus)
 useEffect(()=>{db.get('settings','taki:export-format').then(v=>{if(v==='jpg')setFormat('jpg')}).catch(()=>{})},[])
 useEffect(()=>{if(location.hash.startsWith('#/d/'))void db.set('settings','taki:last-open-design',meta.id).catch(()=>{})},[meta.id])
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
  if (allPages || format==='pdf') {
    const controller = new AbortController()
    exporting.current = controller
    setCompleted(0)
    try {
      const snapshot = editor.doc.toSnapshot()
      if (!allPages) {
        if(!active)throw Error('Hãy chọn trang để xuất.')
        snapshot.pageOrder=[active]
      }
      const saved = await exportBatch(editor.doc, snapshot, allPages || 'pdf', controller.signal, setCompleted)
      if (saved) editor.toast('Đã xuất ' + snapshot.pageOrder.length + ' trang')
    } catch (e) {
      if (controller.signal.aborted) throw Error('Đã hủy xuất.')
      throw e
    } finally {
      exporting.current = null
    }
    return
  }
  if(!active)throw Error('Hãy chọn trang để xuất.')
  if(format==='svg'){
    const svg=await pageSvg(editor.doc,editor.doc.toSnapshot(),active,{transparent})
    if(await download(new Blob([svg],{type:'image/svg+xml'}),meta.title+'.svg')) editor.toast('Đã xuất SVG')
    return
  }
  const {width,height}=meta
  if(width*height*scale*scale>45000000||Math.max(width,height)*scale>14000)throw Error('Hãy chọn tỷ lệ nhỏ hơn.')
  const blob=await renderPageBlob(editor.doc,editor.doc.toSnapshot(),active,{type:format,scale,transparent,quality:.92})
  if(!await download(blob,meta.title+'.'+format))return;editor.toast('Đã tạo ảnh '+format.toUpperCase())
 }
 return <><header className="topbar tk-editor-header"><a href={galleryReturn()} aria-label={'Về '+galleryLabel().toLocaleLowerCase('vi')} className="tk-mark">T</a><a className="tk-back" href={galleryReturn()}>{galleryLabel()}</a><span className="tk-divider"/><button className="tk-title" onClick={showSave}>{meta.title}</button><span className="tk-dim">{meta.width} × {meta.height}</span><span role="status" className={'save-status '+status}>{status==='saving'?'Đang lưu…':status==='error'?'Chưa lưu được':'Đã lưu trên máy'}</span><div className="tk-undo"><button aria-label="Hoàn tác" title="Hoàn tác" onClick={()=>editor.undo()}>↶</button><button aria-label="Làm lại" title="Làm lại" onClick={()=>editor.redo()}>↷</button></div><button aria-label="Tìm lệnh, mẫu và ảnh" title="Tìm lệnh, mẫu và ảnh" onClick={()=>editor.ui.set({commandOpen:true})}><Icon name="search" size={16}/></button><button aria-label="Trợ lý thiết kế" onClick={()=>setDialog('assistant')}>Trợ lý AI</button><details className="v4-menu"><summary aria-label="Công cụ dự án" title="Công cụ dự án"><span>Công cụ</span> ▾</summary><div onClick={e=>{e.currentTarget.parentElement?.removeAttribute('open')}}><button onClick={()=>setDialog('batch')}><Icon name="bulk" size={16}/>Hàng loạt</button><button onClick={showSave}>Lưu dự án</button>{meta.takiCampaignId&&<button onClick={()=>setDialog('campaign')}>Mở bộ chiến dịch nguồn</button>}<button onClick={()=>setDialog('review')}>Đối chiếu tệp đã xuất</button></div></details><button className="tk-primary" onClick={()=>{setMsg('');setPurpose('social');setFormat('png');setAllPages('');setDialog('export')}}><Icon name="download" size={16}/>Xuất thiết kế</button></header>
 {printPages && <VectorPrint doc={editor.doc} pageIds={printPages} bleed={bleed} close={()=>{setPrintPages(null);setDialog('export')}}/>}
 {dialog==='campaign'&&<Suspense fallback={null}><CampaignKitDialog initialId={meta.takiCampaignId} close={close} open={id=>{close();location.hash='/d/'+id}}/></Suspense>}
 {dialog==='brief'&&<Suspense fallback={null}><BriefDialog close={close} open={id=>{close();location.hash='/d/'+id}}/></Suspense>}
 {dialog==='review'&&<Suspense fallback={null}><ReviewOutput close={close}/></Suspense>}
 {dialog==='assistant'&&<EditDialog close={close}/>}
 {dialog==='motion'&&<MotionExport close={close}/>}
 {dialog==='slides'&&<SlidesExport close={close}/>}
 {dialog==='batch'&&<BatchDialog doc={editor.doc} active={active} onClose={close} onCreated={id=>{close();location.hash='/d/'+id}}/>}
 {status==='error'&&!dialog&&<div className="save-error" role="alert">Chưa ghi được thay đổi trên thiết bị. <button onClick={()=>void session.flush().catch(()=>{})}>Thử lưu lại</button><button onClick={showSave}>Sao lưu ra tệp</button></div>}
 {dialog==='staff'&&<PublishStaff close={close}/>}
 {dialog==='template'&&<SaveTemplate close={close}/>}
 {(dialog==='save')&&<Modal title="Lưu dự án" onClose={close}><form className="tk-form" onSubmit={e=>{e.preventDefault();void act(()=>save(false))}}><label>Tên dự án<input value={name} required maxLength={160} onChange={e=>setName(e.target.value)}/></label><p>Lưu trên thiết bị để sửa tiếp. Tải tệp .takidesign để mở trên máy khác.</p>{msg&&<p role="alert">{msg}</p>}<button className="tk-primary" disabled={busy}>Lưu trên thiết bị</button><button type="button" disabled={busy} onClick={()=>void act(()=>save(true))}>Tải tệp dự án</button><button type="button" disabled={busy} onClick={()=>setDialog('template')}>Lưu thành mẫu riêng</button><button type="button" disabled={busy} onClick={()=>setDialog('staff')}>Phát mẫu cho nhân viên</button></form></Modal>}
 {(dialog==='export'||exportOpen)&&<Modal wide title="Xuất thiết kế" onClose={close}><div className="v4-delivery"><div className="v4-proof">
     {active&&<DesignPreview doc={editor.doc} page={active} revision={previewRevision} label="Trang chuẩn bị xuất"/>}<small>{meta.title} · {meta.width} × {meta.height}</small>
   </div><div><div role="group" aria-label="Mục đích xuất" className="v4-tabs">{[['social','Đăng mạng xã hội'],['print','Gửi bản in'],['edit','Gửi bản sửa']].map(([id,label])=><button key={id} disabled={busy} aria-pressed={purpose===id} onClick={()=>{setPurpose(id);setAllPages('');setFormat(id==='print'?'pdf':'png');setMsg('')}}>{label}</button>)}</div>
   <div className="tk-form">
     {missing&&<p role="alert">Trường còn trống · {missing}</p>}
     <button disabled={busy} onClick={()=>{close();editor.ui.set({panel:'check',tool:'select',editingTextId:null})}}>Kiểm tra thiết kế trước khi xuất</button>
     <button onClick={()=>{editor.ui.set({exportOpen:false});setDialog('review')}} disabled={busy}>Đối chiếu tệp đã xuất</button>
     {purpose==='edit'?<><button className="tk-primary" onClick={()=>void act(async()=>{await download(await writeTavlaFile(editor.doc),meta.title+'.takidesign')})} disabled={busy}>Tải tệp dự án</button><button onClick={()=>{editor.ui.set({exportOpen:false});setDialog('slides')}}>PowerPoint</button>{msg&&<p role="alert">{msg}</p>}</>:<>
     {purpose==='social'&&<button disabled={busy} onClick={()=>{editor.ui.set({exportOpen:false});setDialog('motion')}}>Xuất MP4 hoặc GIF</button>}
     {pageCount > 1 && <label>Phạm vi
       <select value={allPages} disabled={busy} onChange={e=>setAllPages(e.target.value as BatchFormat | '')}>
         <option value="">Trang đang chọn</option>
         {purpose==='social'&&<option value="zip">Tất cả {pageCount} trang · ZIP ảnh PNG</option>}
         <option value="pdf">Tất cả {pageCount} trang · PDF</option>
       </select>
     </label>}
     {!allPages && <>
       <label hidden={purpose==='print'}>Định dạng
         <select aria-label="Định dạng" value={format} onChange={e=>setFormat(e.target.value as PageFormat)}>
           <option value="png">PNG</option><option value="jpg">JPEG</option><option value="webp">WebP</option><option value="svg">SVG</option><option value="pdf">PDF</option>
         </select>
       </label>
       {(format==='png'||format==='webp'||format==='svg')&&<label><input type="checkbox" checked={transparent} onChange={e=>setTransparent(e.target.checked)}/>Nền trong suốt</label>}
       {format!=='svg'&&format!=='pdf'&&<label>Độ phân giải
         <select value={scale} onChange={e=>setScale(+e.target.value)}>
           {[1,2,3].map(z=><option key={z} value={z}>{z}× · {meta.width*z} × {meta.height*z} px</option>)}
         </select>
       </label>}
       <p>Xuất trang đang chọn.</p>
     </>}
     {(allPages==='pdf'||(!allPages&&format==='pdf'))&&<fieldset><legend>PDF có chữ chọn được</legend>
       <label><input type="checkbox" checked={bleed} onChange={e=>setBleed(e.target.checked)}/>Thêm lề xén 3 mm và dấu cắt</label>
       <button type="button" disabled={busy} onClick={()=>{
         const ids=allPages==='pdf'?[...editor.s.pageOrder]:active?[active]:[]
         if(ids.length){setDialog(null);editor.ui.set({exportOpen:false});setPrintPages(ids)}
       }}>Xem bản in vector</button>
     </fieldset>}
     {msg && <p role="alert">{msg}</p>}
     {busy && allPages ? <>
       <progress value={completed} max={pageCount}/>
       <span role="status">Đang xuất {completed} / {pageCount} trang</span>
       <button onClick={()=>exporting.current?.abort()}>Hủy xuất</button>
     </> : <button className="tk-primary" disabled={busy} onClick={()=>void act(image)}>
       {busy?'Đang xuất…':allPages?'Xuất '+allPages.toUpperCase():format==='pdf'||format==='svg'?'Xuất '+format.toUpperCase():'Tải ảnh '+format.toUpperCase()}
     </button>}</>}
   </div></div></div>
 </Modal>}</>
}
