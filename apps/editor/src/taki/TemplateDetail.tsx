import {useEffect,useMemo,useRef,useState} from 'react'
import {TemplatePreview} from '../templates/Preview'
import {DesignDoc} from '../doc/design'
import {BatchDialog} from './batch/BatchDialog'
import {Icon} from '../ui/icons'
import {loadPack, type Pack, buildCard,catalog,createFromCard,initialValues,validateCardFields,isCanvix,fieldLabel,isPhotoSlot,type PhotoOverrides,resolveCard,type Card,type Style} from './catalog'
import {coverUrl} from './browse'
import {preparePhoto} from '../io/upload'
import {Modal} from './Modal'

type Draft = {original:boolean;style:Style;page:number;values:Record<string,string>}
const previous = new Map<string,Draft>()
const styles = [['base','Gốc'],['aurora','Aurora'],['ink','Ink']] as const

type DetailProps = {card:Card; onClose:()=>void; onRelated:(c:Card)=>void; onCreate:(id:string)=>void; onInsert?:(build:()=>ReturnType<typeof buildCard>, page?:number)=>Promise<void>}

export function TemplateDetail(props: DetailProps) {
  const [pack,setPack] = useState<Pack>()
  const [failed,setFailed] = useState(false)
  const [attempt,setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    setFailed(false)
    loadPack(props.card).then(data => { if (live) setPack(data) }).catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [props.card,attempt])
  if (pack) return <LoadedDetail {...props} pack={pack}/>
  return <Modal title={props.card.name} onClose={props.onClose}>
    {failed ? <div className="tk-form"><p role="alert">Không đọc được mẫu. Hãy kiểm tra kết nối hoặc gói ngoại tuyến.</p>
      <button className="tk-primary" onClick={()=>setAttempt(attempt+1)}>Thử lại</button></div> :
      <p role="status">Đang mở mẫu…</p>}
  </Modal>
}

function LoadedDetail({card,onClose,onRelated,onCreate,onInsert,pack}: DetailProps & {pack:Pack}) {
  const [draft,setDraft]=useState<Draft>(()=>previous.get(card.key)??{original:false,style:'base',page:0,values:initialValues(card)})
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const lock=useRef(false)
  const [photos,setPhotos]=useState<PhotoOverrides>({})
  const [activeField,setActiveField]=useState<string>()
  const [insertAll,setInsertAll]=useState(false)
  const {style,values,page,original}=draft
  const def=useMemo(()=>resolveCard(card,style,values,pack,original,photos),[card,style,values,pack,original,photos])
  const slots=pack[style]!.pages[page].elements.flatMap((el,i)=>isPhotoSlot(el)?[{key:page+':'+i,label:el.name}]:[])
  async function replacePhoto(key:string,file:File) {
    if(lock.current) return
    lock.current=true;setBusy(true);setError('')
    try {const asset=await preparePhoto(file);setPhotos(old=>({...old,[key]:asset}))}
    catch(e) {setError(e instanceof Error?e.message:'Không đọc được ảnh.')}
    finally {lock.current=false;setBusy(false)}
  }
  function language(next:boolean) {
    const old=initialValues(card,original), defaults=initialValues(card,next)
    change({original:next,values:Object.fromEntries(card.fields.map(k=>[k,values[k]===old[k]?defaults[k]:values[k]]))})
  }
  const fieldPages=useMemo(()=>{
    const map=new Map<string,number[]>()
    pack[style]?.pages.forEach((pg,index)=>{
      for(const el of pg.elements) {
        if(el.type!=='text'||el.hidden||!el.takiPattern) continue
        for(const [,key] of el.takiPattern.matchAll(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/gi)) {
          const hits=map.get(key)??[]
          if(hits.at(-1)!==index) hits.push(index)
          map.set(key,hits)
        }
      }
    })
    return map
  },[pack,style])
  function revealField(key:string) {
    setActiveField(key)
    const hits=fieldPages.get(key)
    if(hits?.length && !hits.includes(page)) change({page:hits[0]})
  }
  const related = catalog.filter(c=>c.key!==card.key && c.group===card.group)
    .sort((a,b) => Number(b.industries.includes(card.industries[0]))-Number(a.industries.includes(card.industries[0]))).slice(0,3)
  const translated = pack[style]?.pages.some(p => p.elements.some(e => 'originalText' in e))
  function change(patch:Partial<Draft>){
    const next={...draft,...patch};previous.set(card.key,next);setDraft(next)
  }
  const [batch, setBatch] = useState<DesignDoc | null>(null)
  useEffect(() => () => batch?.destroy(), [batch])
  async function openBatch() {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      const {snapshot, assets} = await buildCard(card, style, values, original, photos)
      const doc = new DesignDoc()
      doc.load(snapshot, assets)
      setBatch(doc)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chưa chuẩn bị được mẫu.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  if (batch) return <BatchDialog doc={batch} onClose={()=>setBatch(null)} onCreated={onCreate}/>
  async function create(){
    if(lock.current)return
    lock.current=true;setBusy(true);setError('')
    try{
      if(onInsert) {
        validateCardFields(card,values)
        await onInsert(()=>buildCard(card,style,values,original,photos),insertAll?undefined:page)
      }
      else onCreate(await createFromCard(card,style,values,original,photos))
    }
    catch(e){setError(e instanceof Error?e.message:'Chưa tạo được dự án.');lock.current=false;setBusy(false)}
  }
  return <Modal wide title={card.name} onClose={()=>{if(!lock.current)onClose()}}>
    <div className="tk-detail catalog-detail">
      <div className="detail-art-column"><div className="tk-preview"><div className="tk-art">
        <TemplatePreview template={def} pageIndex={page} photos={photos} field={activeField} height={620}/></div>
      </div>{card.pages>1&&<div className="tk-pager">
        <button aria-label="Trang trước" disabled={page===0} onClick={()=>change({page:page-1})}>←</button>
        <label>Trang <select value={page} aria-label="Chọn trang xem trước" onChange={e=>change({page:Number(e.target.value)})}>{def.pages.map((_,i)=><option key={i} value={i}>{i+1}</option>)}</select> / {card.pages}</label>
        <button aria-label="Trang sau" disabled={page===card.pages-1} onClick={()=>change({page:page+1})}>→</button>
      </div>}</div>
      <form onSubmit={e=>{e.preventDefault();void create()}}>
        <div className="detail-specs"><span>{card.group}</span><p>{card.w} × {card.h} px · {card.pages} trang · {isCanvix(card)?'Canvix':card.key.startsWith('vn:')?'TAKI Việt Nam':'OpenTempl'}</p></div>
        {translated && <label className="tk-language">Nội dung mẫu
          <select value={original?'source':'vi'} onChange={e=>language(e.target.value==='source')}>
            <option value="vi">Bản Việt hóa</option><option value="source">Bản gốc</option>
          </select>
        </label>}
        {isCanvix(card)&&<fieldset><legend>Kiểu phối</legend><div className="variant-list">{styles.map(([id,label])=>
          <button key={id} type="button" aria-pressed={style===id} onClick={()=>change({style:id})}>
            <img alt="" src={coverUrl(card,id)}/><span>{label}</span></button>)}</div></fieldset>}
        {card.fields.length>0&&<fieldset className="quick-fields"><legend>Điền nội dung</legend>{card.fields.map(k=><label key={k} onFocus={()=>revealField(k)} onBlur={()=>setActiveField(undefined)}>{fieldLabel(card,k)}
          {card.pages>1 && fieldPages.has(k) && <small className="field-pages" aria-hidden="true">Trang {fieldPages.get(k)!.map(n=>n+1).join(', ')}</small>}
          {k.startsWith('q_')?<textarea aria-label={fieldLabel(card,k)} rows={values[k]?.includes('\n')?3:2} required maxLength={500} value={values[k]??''} onChange={e=>change({values:{...values,[k]:e.target.value}})}/>:<input aria-label={fieldLabel(card,k)} required maxLength={500} value={values[k]??''} onChange={e=>change({values:{...values,[k]:e.target.value}})}/>}</label>)}</fieldset>}
        {slots.length>0 && <fieldset className="quick-fields"><legend>Thay ảnh trên trang {page+1}</legend>{slots.map((slot,i)=><div key={slot.key}><label>Ảnh {i+1}{slot.label?' · '+slot.label:''}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void replacePhoto(slot.key,file)}}/></label>
          {photos[slot.key]&&<button type="button" disabled={busy} onClick={()=>setPhotos(old=>{const next={...old};delete next[slot.key];return next})}>Khôi phục ảnh mẫu · {photos[slot.key].name}</button>}</div>)}</fieldset>}
        {onInsert && card.pages>1 && <label><input type="checkbox" checked={insertAll} onChange={e=>setInsertAll(e.target.checked)}/>Chèn tất cả {card.pages} trang</label>}
        {error&&<p role="alert">{error}</p>}<button className="tk-primary" disabled={busy}>{busy?'Đang chuẩn bị…':onInsert?'Chèn vào thiết kế':'Dùng mẫu này'}</button>
        {!onInsert&&<button className="batch-open" type="button" disabled={busy} onClick={openBatch}>
          <Icon name="bulk" size={17}/>Tạo hàng loạt
        </button>}
      </form>
    </div>
    {related.length>0&&<section className="related-templates"><h3>Mẫu cùng loại</h3><div>{related.map(c=>
      <button key={c.key} disabled={busy} onClick={()=>onRelated(c)}><img alt="" src={coverUrl(c)}/><span>{c.name}</span></button>)}</div></section>}
  </Modal>
}

