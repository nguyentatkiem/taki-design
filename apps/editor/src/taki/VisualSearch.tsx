import {useEffect,useMemo,useRef,useState} from 'react'
import {Modal} from './Modal'
import {coverUrl} from './browse'
import {catalog,type Card} from './catalog-index'
import {rankPhotos,readPhoto,visualIndex,type Signature,type VisualMode} from './visual-search'
import './visual-search.css'

export default function VisualSearch({close,open,cards=catalog}:{close:()=>void;open:(card:Card)=>void;cards?:Card[]}){
  const [photo,setPhoto]=useState<File>(),[signature,setSignature]=useState<Signature>(),[index,setIndex]=useState<Map<string,Signature>>()
  const [mode,setMode]=useState<VisualMode>('balanced'),[limit,setLimit]=useState(12),[url,setUrl]=useState('')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const sequence=useRef(0)
  useEffect(()=>()=>{sequence.current++},[])
  useEffect(()=>{if(!photo)return;const next=URL.createObjectURL(photo);setUrl(next);return()=>URL.revokeObjectURL(next)},[photo])
  async function choose(file?:File){
    if(!file)return
    const request=++sequence.current;setBusy(true);setError('');setSignature(undefined);setPhoto(undefined);setLimit(12)
    try{
      const [ref,all]=await Promise.all([readPhoto(file),visualIndex()])
      if(request!==sequence.current)return
      setPhoto(file);setSignature(ref);setIndex(all)
    }catch(e){if(request===sequence.current)setError(e instanceof Error?e.message:'Chưa đọc được ảnh.')}
    finally{if(request===sequence.current)setBusy(false)}
  }
  const ranked=useMemo(()=>signature&&index?rankPhotos(signature,index,cards,mode):[],[signature,index,cards,mode])
  return <Modal title="Tìm mẫu bằng ảnh" onClose={close} wide><div className="visual-search">
    <label className="visual-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void choose(e.dataTransfer.files[0])}}>
      {photo&&url&&<img src={url} alt="Ảnh tham chiếu"/>}<span>{photo?photo.name:'Thả poster vào đây hoặc chọn ảnh'}
      <small>PNG, JPEG, WebP · So khớp ngay trên thiết bị</small></span>
      <input aria-label="Chọn ảnh tham chiếu" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{void choose(e.target.files?.[0]);e.target.value=''}}/>
    </label>
    {busy&&<p role="status">Đang so ảnh với kho mẫu…</p>}{error&&<p role="alert">{error}</p>}
    {signature&&<><div className="visual-filter"><strong>{ranked.length} mẫu được so sánh</strong><label>Ưu tiên <select value={mode} onChange={e=>{setMode(e.target.value as VisualMode);setLimit(12)}}>
      <option value="balanced">Màu và bố cục</option><option value="color">Bảng màu</option><option value="layout">Bố cục và tỷ lệ</option></select></label></div>
    {ranked.length===0&&<p>Hãy bỏ bớt bộ lọc trong kho mẫu.</p>}
    <div className="visual-results">{ranked.slice(0,limit).map(c=><button key={c.key} data-key={c.key} onClick={()=>open(c)}><img src={coverUrl(c)} alt="" loading="lazy"/><strong>{c.name}</strong><small>{c.group}</small></button>)}</div>
    {ranked.length>limit&&<button onClick={()=>setLimit(n=>n+12)}>Xem thêm mẫu</button>}</>}
  </div></Modal>
}
