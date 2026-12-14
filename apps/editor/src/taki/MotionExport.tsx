import {useEffect,useRef,useState} from 'react'
import {useEditor} from '../editor/Editor'
import {useUI} from '../editor/hooks'
import {Modal} from './Modal'
import {download} from './download'

export function MotionExport({close}:{close:()=>void}){
  const editor=useEditor(),active=useUI(s=>s.activePageId)
  const [format,setFormat]=useState('mp4'),[scope,setScope]=useState('visible')
  const [quality,setQuality]=useState(720),[progress,setProgress]=useState<number|null>(null),[error,setError]=useState('')
  const [audio,setAudio]=useState(true)
  const [captions,setCaptions]=useState(true)
  const hasCaptions=Object.values(editor.s.pages).some(page=>page.captions?.length)
  const pending=useRef<AbortController|null>(null)
  useEffect(()=>()=>pending.current?.abort(),[])
  async function save(){
    if(pending.current)return
    const job=new AbortController();pending.current=job
    setProgress(0);setError('')
    try{
      const snap=editor.doc.toSnapshot()
      const ids=scope==='current'&&active?[active]:snap.pageOrder.filter(id=>!snap.pages[id].hidden)
      if(!ids.length)throw Error('Hãy chọn một trang để xuất.')
      const onProgress=(done:number,total:number)=>setProgress(Math.round(100*done/total))
      const options={onProgress,signal:job.signal}
      const blob=format==='gif'?await (await import('../export/gif')).renderGif(editor.doc,snap,ids,options):
        await (await import('../export/video')).renderAnimationVideo(editor.doc,snap,ids,{...options,audio,captions,scale:Math.min(1,quality/Math.max(snap.meta.width,snap.meta.height))})
      job.signal.throwIfAborted()
      if(await download(blob,snap.meta.title+'.'+format)){editor.toast('Đã xuất '+format.toUpperCase());close()}
    }catch(err){setError(job.signal.aborted?'Đã hủy xuất.':err instanceof Error?err.message:'Chưa tạo được tệp.')}
    finally{pending.current=null;setProgress(null)}
  }
  const busy=progress!==null
  return <Modal title="Xuất chuyển động" onClose={()=>{if(!pending.current)close()}}>
    <div className="tk-form"><label>Định dạng chuyển động<select value={format} disabled={busy} onChange={e=>setFormat(e.target.value)}>
      <option value="mp4">Video MP4 · 30 hình/giây</option><option value="gif">Ảnh động GIF · 15 hình/giây</option></select></label>
    <label>Trang xuất<select value={scope} disabled={busy} onChange={e=>setScope(e.target.value)}><option value="visible">Các trang đang hiện</option><option value="current">Trang đang chọn</option></select></label>
    {format==='mp4'&&<label>Cạnh dài tối đa<select value={quality} disabled={busy} onChange={e=>setQuality(Number(e.target.value))}>
      {[720,1280,1920].map(v=><option value={v} key={v}>{v} px</option>)}</select></label>}
    {format==='mp4'&&<label><input type="checkbox" checked={audio} disabled={busy} onChange={e=>setAudio(e.target.checked)}/> Xuất kèm âm thanh</label>}
    {format==='mp4'&&hasCaptions&&<label><input type="checkbox" checked={captions} disabled={busy} onChange={e=>setCaptions(e.target.checked)}/> In phụ đề lên video</label>}
    <p>{format==='gif' ?'GIF giữ chuyển động lớp và thời lượng trang, cạnh dài tối đa 720 px.':'MP4 giữ chuyển động lớp. Dùng kiểu chuyển trang đã chọn khi trình chiếu.'}</p>
    {error&&<p role="alert">{error}</p>}
    {busy?<><progress value={progress} max={100}/><button onClick={()=>pending.current?.abort()}>Hủy xuất</button></>:
      <button className="tk-primary" onClick={()=>void save()}>Tải {format.toUpperCase()}</button>}
    </div></Modal>
}
