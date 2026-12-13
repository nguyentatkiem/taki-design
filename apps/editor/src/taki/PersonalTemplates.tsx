import { useEffect, useRef, useState } from 'react'
import { useEditor } from '../editor/Editor'
import { useDoc } from '../editor/hooks'
import { normalize } from './browse'
import { download } from './download'
import { Modal } from './Modal'
import { listPersonalTemplates, removeTemplate, savePersonalTemplate, templateArchive, instantiateTemplate, type PersonalTemplate } from './personal-templates'

const message = (e: unknown) => e instanceof Error ? e.message : 'Không thể đọc hoặc lưu mẫu trên thiết bị.'

export function SaveTemplate({close}: {close: () => void}) {
  const editor = useEditor()
  const snapshot = useDoc(s => s)
  const [name, setName] = useState(snapshot.meta.title)
  const [bindings, setBindings] = useState<Record<string,string>>({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  async function save() {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    try {
      await savePersonalTemplate(editor.doc, name, bindings)
      editor.toast('Đã lưu vào Mẫu của tôi')
      close()
    } catch (e) { setProblem(message(e)) }
    finally { pending.current = false; setBusy(false) }
  }
  return <Modal title="Lưu thành mẫu riêng" onClose={() => { if (!pending.current) close() }}>
    <form className="tk-form" onSubmit={e => { e.preventDefault(); void save() }}>
      <label>Tên mẫu<input value={name} maxLength={140} required onChange={e=>setName(e.target.value)}/></label>
      <p>Đặt tên trường bên cạnh lớp chữ cần điền lại. Dùng cùng một tên để điền nhiều vị trí cùng lúc. Bỏ trống để giữ nội dung hiện tại.</p>
      <div className="personal-fields">{snapshot.pageOrder.map((pageId, i) => {
        const layers = snapshot.pages[pageId].elementIds.map(id=>snapshot.elements[id]).filter(el=>el.type==='text' && !el.hidden && !el.locked)
        return layers.length > 0 && <fieldset key={pageId}><legend>Trang {i+1}</legend>
          {layers.map(layer=>layer.type==='text'&&<label key={layer.id}><span>{layer.text.slice(0,76)||'Lớp chữ trống'}</span>
            <input placeholder={layer.takiPattern || 'Ví dụ: Tên lớp'} value={bindings[layer.id]??''} maxLength={40}
              onChange={e=>setBindings({...bindings,[layer.id]:e.target.value})}/></label>)}</fieldset>
      })}</div>
      {problem&&<p role="alert">{problem}</p>}
      <button className="tk-primary" disabled={busy}>{busy?'Đang lưu mẫu…':'Lưu vào Mẫu của tôi'}</button>
    </form></Modal>
}

function TemplateCover({file}: {file?: Blob}) {
  const [url,setUrl]=useState('')
  useEffect(()=>{if(!file)return; const src=URL.createObjectURL(file);setUrl(src);return ()=>URL.revokeObjectURL(src)},[file])
  return <div className="tk-cover">{url&&<img src={url} alt="" loading="lazy"/>}</div>
}

export function PersonalTemplates({query, enter}: {query: string; enter: (id: string) => void}) {
  const [records, setRecords] = useState<PersonalTemplate[]>([])
  const [active,setActive]=useState<PersonalTemplate>()
  const [values,setValues]=useState<Record<string,string>>({})
  const [confirm,setConfirm]=useState(false)
  const [busy,setBusy]=useState(false)
  const [problem,setProblem]=useState('')
  const pending=useRef(false)
  useEffect(()=>{
    let mounted=true
    const sync=()=>listPersonalTemplates().then(r=>{if(mounted)setRecords(r)}).catch(e=>{if(mounted)setProblem(message(e))})
    void sync(); window.addEventListener('focus',sync)
    return ()=>{mounted=false;window.removeEventListener('focus',sync)}
  },[])
  async function act(fn:()=>Promise<void>){
    if(pending.current)return
    pending.current=true;setBusy(true);setProblem('')
    try{await fn()}catch(e){setProblem(message(e))}finally{pending.current=false;setBusy(false)}
  }
  const shown=records.filter(r=>normalize(r.name).includes(normalize(query.trim())))
  return <>
    {problem&&!active&&<p role="alert">{problem}</p>}
    {shown.length?<div className="tk-grid">{shown.map(r=><article className="tk-card" key={r.id}><button className="tk-card-main" onClick={()=>{setActive(r);setValues({});setConfirm(false);setProblem('')}}>
      <TemplateCover file={r.cover}/><strong>{r.name}</strong><span className="card-group">{r.pages} trang · {r.fields.length} trường điền</span>
    </button></article>)}</div>:<div className="browse-empty"><h3>{records.length?'Không tìm thấy mẫu':'Chưa có mẫu riêng'}</h3><p>Trong trình thiết kế, chọn Lưu dự án → Lưu thành mẫu riêng.</p></div>}
    {active&&<Modal title={active.name} onClose={()=>{if(!pending.current)setActive(undefined)}}><div className="tk-form">
      <p>{active.pages} trang · Điền nội dung cho bản sao hoặc mở ngay để sửa trên trang.</p>
      {active.fields.map(f=><label key={f.key}>{f.label}<input value={values[f.key]??''} maxLength={500} placeholder="Giữ nội dung mẫu" onChange={e=>setValues({...values,[f.key]:e.target.value})}/></label>)}
      {problem&&<p role="alert">{problem}</p>}
      <button className="tk-primary" disabled={busy} onClick={()=>void act(async()=>enter(await instantiateTemplate(active,values)))}>Tạo bản sao từ mẫu</button>
      <button disabled={busy} onClick={()=>void act(async()=>{await download(await templateArchive(active.id),active.name+'.takidesign')})}>Tải tệp mẫu</button>
      {confirm?<><p>Xóa mẫu “{active.name}” trên thiết bị này? Các dự án đã tạo từ mẫu được giữ lại.</p><button disabled={busy} onClick={()=>void act(async()=>{await removeTemplate(active.id);setRecords(rows=>rows.filter(r=>r.id!==active.id));setActive(undefined)})}>Xác nhận xóa mẫu</button>
        <button onClick={()=>setConfirm(false)}>Giữ mẫu</button></>:<button disabled={busy} onClick={()=>setConfirm(true)}>Xóa mẫu khỏi thư viện</button>}
    </div></Modal>}
  </>
}
