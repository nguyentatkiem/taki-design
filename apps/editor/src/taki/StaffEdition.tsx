import {useRef,useState,useSyncExternalStore} from 'react'
import {useEditor} from '../editor/Editor'
import {useDoc} from '../editor/hooks'
import {Modal} from './Modal'
import {DesignPreview} from './DesignPreview'
import type {StaffField} from '../doc/types'
import {publishStaffEdition} from './staff-edition'
import {preparePhoto} from '../io/upload'
import {fitInBox} from '../canvas/tidy'
import {renderPageBlob} from '../export/render'
import {autosaveOf} from '../io/auto-save'
import {exportBatch} from './batch/output'
import {download} from './download'
import {writeTavlaFile} from '../export/tavlaFile'

const problem=(e:unknown)=>e instanceof Error?e.message:'Không hoàn tất được thao tác.'
export function PublishStaff({close}:{close:()=>void}){
  const editor=useEditor(),snap=useDoc(s=>s)
  const [name,setName]=useState(snap.meta.title),[chosen,setChosen]=useState<Record<string,string>>({})
  const [msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
  const lock=useRef(false)
  return <Modal title="Phát mẫu cho nhân viên" onClose={()=>{if(!lock.current)close()}}><form className="tk-form" onSubmit={async e=>{
    e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setMsg('')
    try{
      const fields:StaffField[]=Object.entries(chosen).map(([id,label])=>{
        const el=snap.elements[id]
        if(el?.type!=='text'&&el?.type!=='image')throw Error('Lớp đã thay đổi.')
        return {id,label:label.trim(),kind:el.type,...(el.type==='text'?{size:el.fontSize}:{})}
      })
      const version=await publishStaffEdition(editor.doc,name,fields)
      if(version){editor.toast('Đã phát mẫu nhân viên v'+version);close()}
    }catch(e){setMsg(problem(e))}finally{lock.current=false;setBusy(false)}
  }}>
    <label>Tên gói mẫu<input value={name} maxLength={140} required onChange={e=>setName(e.target.value)}/></label>
    <p>Chọn các lớp chữ và ảnh nhân viên được thay. Logo, vị trí, màu và các lớp còn lại được giữ nguyên trong chế độ điền. Mỗi lần phát tạo một số phiên bản mới.</p>
    <div className="personal-fields">{snap.pageOrder.map((page,i)=><fieldset key={page}><legend>Trang {i+1}</legend>
      {snap.pages[page].elementIds.map(id=>{
        const el=snap.elements[id]
        if(el.hidden||el.locked||(el.type!=='text'&&el.type!=='image'))return null
        const caption=(el.type==='text'?el.text:el.name)||'Khung ảnh'
        const on=Object.hasOwn(chosen,id)
        return <div key={id} className="staff-choice"><label><input type="checkbox" checked={on} onChange={e=>{
          const next={...chosen};if(e.target.checked)next[id]=caption.slice(0,60);else delete next[id];setChosen(next)
        }}/>{caption.slice(0,80)}</label>{on&&<input required aria-label={'Nhãn trường '+caption} value={chosen[id]} maxLength={70} onChange={e=>setChosen({...chosen,[id]:e.target.value})}/>}</div>
      })}</fieldset>)}</div>{msg&&<p role="alert">{msg}</p>}
    <button className="tk-primary" disabled={busy||!Object.keys(chosen).length}>{busy?'Đang đóng gói…':'Tải gói nhân viên'}</button></form></Modal>
}

export function StaffWorkspace(){
  const editor=useEditor(),snap=useDoc(s=>s)
  const edition=snap.meta.takiStaff!
  const [index,setIndex]=useState(0),[msg,setMsg]=useState(''),[busy,setBusy]=useState('')
  const lock=useRef(false),session=autosaveOf(editor.doc)!
  const status=useSyncExternalStore(session.subscribe,session.getStatus)
  const page=snap.pageOrder[index]
  async function act(label:string,work:()=>Promise<void>){
    if(lock.current)return
    lock.current=true;setBusy(label);setMsg('')
    try{await work()}catch(e){setMsg(problem(e))}finally{lock.current=false;setBusy('')}
  }
  return <main className="staff-room"><header><a href="#/projects">← Dự án</a><strong>Mẫu nhân viên · v{edition.revision}</strong>
    <span role="status">{status==='error'?'Chưa lưu được':status==='saving'?'Đang lưu…':'Đã lưu trên máy'}</span></header>
    {status==='error'&&<div className="save-error" role="alert">Thay đổi vẫn còn trong cửa sổ này. Có thể tải bản đã điền để sao lưu. <button disabled={!!busy} onClick={()=>void act('Đang lưu…',()=>session.flush())}>Thử lưu lại</button></div>}
    <h1>{snap.meta.title}</h1><div className="staff-layout"><section className="staff-sheet"><DesignPreview doc={editor.doc} page={page} revision={snap.version} label={'Bản xem trước trang '+(index+1)}/>
      <nav><button disabled={!index||!!busy} onClick={()=>setIndex(index-1)}>Trang trước</button><span>Trang {index+1} / {snap.pageOrder.length}</span><button disabled={index===snap.pageOrder.length-1||!!busy} onClick={()=>setIndex(index+1)}>Trang sau</button></nav></section>
      <section className="tk-form staff-form"><h2>Nội dung được thay</h2>
      {edition.fields.filter(f=>snap.pages[page]?.elementIds.includes(f.id)).map(f=>{
        const el=snap.elements[f.id]
        if(f.kind==='text'&&el?.type==='text')return <label key={el.id}>{f.label}<textarea aria-label={f.label} disabled={!!busy} maxLength={500} value={el.text} onChange={e=>{
          const text=e.target.value
          const fontSize=fitInBox({...el,text,fontSize:f.size??el.fontSize,runs:undefined})
          editor.doc.updateElement(el.id,{text,fontSize,runs:undefined})
        }}/></label>
        if(f.kind==='image'&&el?.type==='image')return <label key={el.id}>{f.label}<input type="file" aria-label={f.label} disabled={!!busy} accept="image/jpeg,image/webp,image/png" onChange={e=>{
          const file=e.target.files?.[0];e.target.value='';if(!file)return
          void act('Đang thay ảnh…',async()=>{
            const asset=await preparePhoto(file)
            editor.doc.addAsset(asset);editor.replaceImage(el.id,asset.id,asset.width,asset.height)
          })
        }}/></label>
        return null
      })}
      {!edition.fields.some(f=>snap.pages[page].elementIds.includes(f.id))&&<p>Trang này giữ nguyên theo mẫu đã phát.</p>}
      <button className="tk-primary" disabled={!!busy} onClick={()=>void act('Đang xuất ảnh…',async()=>{await download(await renderPageBlob(editor.doc,editor.doc.toSnapshot(),page,{type:'png',scale:1}),snap.meta.title+' - '+(index+1)+'.png')})}>Xuất PNG trang này</button>
      <button disabled={!!busy} onClick={()=>void act('Đang xuất PDF…',async()=>{await exportBatch(editor.doc,editor.doc.toSnapshot(),'pdf',new AbortController().signal,()=>{})})}>Xuất PDF tất cả trang</button>
      <button disabled={!!busy} onClick={()=>void act('Đang lưu tệp…',async()=>{await download(await writeTavlaFile(editor.doc),snap.meta.title+' - v'+edition.revision+'.takidesign')})}>Tải bản đã điền</button>
      {busy&&<p role="status">{busy}</p>}{msg&&<p role="alert">{msg}</p>}</section></div></main>
}
