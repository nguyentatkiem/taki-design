import {useEffect,useMemo,useRef,useState} from 'react'
import {useEditor} from '../../editor/Editor'
import {useFontsVersion} from '../../editor/hooks'
import {ensureFont} from '../../fonts/fonts'
import {Modal} from '../Modal'
import {collectEntries,makeChanges,type Draft} from './document'
import {lookup,targetOf,translationAPI,translateLocally,type Availability,type Language,type LocalTranslator} from './language'
import './translate.css'

type Filter = 'all'|'missing'|'overflow'
const origins={catalog:'Kho mẫu',browser:'Bộ dịch trên máy',user:'Đã sửa',missing:'Cần bản dịch'}
const perPage=10

export default function TranslateDialog({close}:{close:()=>void}){
  const editor=useEditor(), fontVersion=useFontsVersion()
  const [snapshot]=useState(()=>editor.doc.toSnapshot()),[active]=useState(()=>editor.state.activePageId)
  const [source,setSource]=useState<Language>('vi'),[scope,setScope]=useState<'all'|'page'>('all')
  const [filter,setFilter]=useState<Filter>('all'),[position,setPosition]=useState(0)
  const [reviewKeys,setReviewKeys]=useState<Set<string>>(new Set())
  const [overrides,setOverrides]=useState<Record<string,Draft>>({})
  const [availability,setAvailability]=useState<Availability>('unavailable')
  const [busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[message,setMessage]=useState('')
  const controller=useRef<AbortController|null>(null)
  const all=useMemo(()=>collectEntries(snapshot,snapshot.pageOrder),[snapshot])
  const entries=useMemo(()=>scope==='all'?all:all.filter(e=>e.page===active),[scope,active,all])
  const drafts=useMemo(()=>Object.fromEntries(entries.map(e=>{
    const known=lookup(e.source,source)
    const d:Draft=overrides[source+e.key]??{text:known??'',checked:!!known&&known!==e.source,origin:known===undefined?'missing':'catalog'}
    return [e.key,d]
  })),[entries,source,overrides])
  const change=useMemo(()=>makeChanges(snapshot,entries,drafts),[snapshot,entries,drafts,fontVersion])
  const missing=entries.filter(e=>drafts[e.key].origin==='missing')
  const shown=filter==='all'?entries:entries.filter(e=>reviewKeys.has(e.key))
  const last=Math.max(0,Math.ceil(shown.length/perPage)-1),current=Math.min(last,position)
  const pair={sourceLanguage:source,targetLanguage:targetOf(source)}
  useEffect(()=>{
    let live=true;setAvailability('unavailable')
    const api=translationAPI()
    if(api)void api.availability({sourceLanguage:source,targetLanguage:targetOf(source)}).then(a=>{if(live)setAvailability(a)}).catch(()=>{})
    return ()=>{live=false}
  },[source])
  useEffect(()=>{
    const used=new Set(all.map(e=>e.id))
    for(const id of used){
      const el=snapshot.elements[id]
      if(el.type==='text'){
        void ensureFont(el.fontFamily,el.fontWeight,el.italic)
        for(const r of el.runs??[])void ensureFont(el.fontFamily,r.fontWeight??el.fontWeight,r.italic??el.italic)
      }else if(el.type==='table'){void ensureFont(el.fontFamily,400);void ensureFont(el.fontFamily,600)}
    }
    return ()=>controller.current?.abort()
  },[all,snapshot])
  function edit(key:string,patch:Partial<Draft>){
    setOverrides(prev=>({...prev,[source+key]:{...drafts[key],...patch}}))
  }
  async function fillMissing(){
    const api=translationAPI()
    if(controller.current||!api||!missing.length)return
    const job=new AbortController();controller.current=job
    setBusy(true);setMessage('');setProgress('Đang mở bộ dịch…')
    let engine:LocalTranslator|undefined,failed=0
    const results:Record<string,Draft>={},cache=new Map<string,string>()
    try{
      engine=await api.create({...pair,signal:job.signal,monitor:target=>{
        target.addEventListener('downloadprogress',ev=>{
          if(!job.signal.aborted)setProgress('Đang tải gói ngôn ngữ · '+Math.round((ev as ProgressEvent).loaded*100)+'%')
        })
      }})
      for(const [i,e] of missing.entries()){
        job.signal.throwIfAborted()
        setProgress(`Đang dịch ${i+1} / ${missing.length}`)
        try{
          const text=await translateLocally(e.source,source,engine,job.signal,cache)
          results[source+e.key]={text,origin:'browser',checked:text!==e.source}
        }catch(err){if(job.signal.aborted)throw err;failed++}
      }
      if(failed)setMessage(`${failed} đoạn cần nhập tay hoặc thử dịch lại.`)
      setAvailability('available')
    }catch{
      if(!job.signal.aborted)setMessage('Chưa mở được bộ dịch. Anh/chị có thể thử lại hoặc nhập bản dịch vào từng ô.')
    }finally{
      engine?.destroy()
      if(controller.current===job){
        controller.current=null;setOverrides(prev=>({...prev,...results}));setBusy(false);setProgress('')
      }
    }
  }
  function dismiss(){controller.current?.abort();controller.current=null;close()}
  function apply(){
    if(!change.count || change.invalid.size || busy)return
    const stale=entries.some(e=>Object.hasOwn(change.patches,e.id)&&
      (editor.s.elementPage[e.id]!==e.page || JSON.stringify(editor.s.elements[e.id])!==JSON.stringify(snapshot.elements[e.id])))
    if(stale){setMessage('Nội dung đã thay đổi trong khi duyệt. Đóng và mở lại để lấy dữ liệu mới.');return}
    editor.doc.undo.stopCapturing()
    editor.doc.updateElements(change.patches)
    editor.doc.undo.stopCapturing()
    editor.toast('Đã áp dụng '+change.count+' đoạn dịch')
    dismiss()
  }
  return <Modal title="Dịch thiết kế" onClose={dismiss} wide>
    <div className="translate-panel">
      <div className="translate-options">
        <label>Hướng dịch<select value={source} disabled={busy} onChange={e=>{setSource(e.target.value as Language);setPosition(0);setFilter('all');setMessage('')}}>
          <option value="vi">Tiếng Việt → English</option><option value="en">English → Tiếng Việt</option></select></label>
        <label>Phạm vi<select value={scope} disabled={busy} onChange={e=>{setScope(e.target.value as 'all'|'page');setFilter('all');setPosition(0)}}>
          <option value="all">Cả thiết kế</option><option value="page">Trang hiện tại</option></select></label>
        <label>Hiển thị<select value={filter} onChange={e=>{const v=e.target.value as Filter;setReviewKeys(v==='missing'?new Set(missing.map(row=>row.key)):new Set(change.warnings));setFilter(v);setPosition(0)}}>
          <option value="all">Tất cả ({entries.length})</option><option value="missing">Cần bản dịch ({missing.length})</option>
          <option value="overflow">Có thể tràn khung ({change.warnings.size})</option></select></label>
      </div>
      {missing.length>0&&<div className="translate-engine">
        {availability==='unavailable'?<span>{missing.length} đoạn chưa có trong kho mẫu. Nhập bản dịch vào ô bên dưới.</span>:
          <><span>{availability==='available'?'Bộ dịch đã sẵn sàng trên máy.':'Trình duyệt cần tải gói ngôn ngữ để dịch đoạn mới trên máy.'}</span>
          {!busy&&<button onClick={()=>void fillMissing()}>{availability==='available'?'Dịch các đoạn còn thiếu':'Tải gói ngôn ngữ và dịch'}</button>}</>}
      </div>}
      {busy&&<div className="translate-engine" role="status">{progress}<button onClick={()=>controller.current?.abort()}>Dừng dịch</button></div>}
      {message&&<p role="alert">{message}</p>}
      {!shown.length&&<p>{entries.length?'Không có đoạn nào trong bộ lọc này.':'Phạm vi này không có chữ hoặc nhãn có thể dịch.'}</p>}
      <div className="translate-rows">{shown.slice(current*perPage,(current+1)*perPage).map(e=>{
        const d=drafts[e.key]
        return <section className="translate-row" key={e.key}>
          <label className="translate-pick"><input type="checkbox" checked={d.checked} disabled={busy||!d.text.trim()||d.text===e.source}
            onChange={ev=>edit(e.key,{checked:ev.target.checked})}/><span>Trang {e.pageIndex} · {e.label}</span></label>
          <span className="translate-origin">{origins[d.origin]}</span>
          <p lang={source}>{e.source}</p>
          <textarea lang={targetOf(source)} aria-label={'Bản dịch '+e.label} value={d.text} disabled={busy} placeholder="Nhập bản dịch"
            onChange={ev=>edit(e.key,{text:ev.target.value,origin:ev.target.value?'user':'missing',checked:!!ev.target.value&&ev.target.value!==e.source})}/>
          {change.invalid.has(e.key)?<small role="alert">Giữ đủ biến, số liệu, liên kết và ngắt dòng như bản gốc.</small>:
           change.warnings.has(e.key)&&<small>Có thể tràn khung ở cỡ chữ hiện tại. Hãy rút gọn hoặc bỏ chọn đoạn này.</small>}
        </section>
      })}</div>
      <footer>
        {last>0&&<div><button disabled={!current} onClick={()=>setPosition(current-1)}>Trước</button> {current+1} / {last+1} <button disabled={current===last} onClick={()=>setPosition(current+1)}>Sau</button></div>}
        <button className="tk-primary" disabled={busy||!change.count||!!change.invalid.size} onClick={apply}>Áp dụng {change.count} đoạn dịch</button>
      </footer>
    </div>
  </Modal>
}
