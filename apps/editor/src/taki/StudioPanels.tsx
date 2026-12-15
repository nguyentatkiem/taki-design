import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { Element, ShapeElement, TextElement, Stroke } from '../doc/types'
import { TEXT_PRESETS } from '../doc/factory'
import { useEditor } from '../editor/Editor'
import { FONTS, ensureFont } from '../fonts/fonts'
import { Icon } from '../ui/icons'
import { dragProps, addLibraryItem, type LibraryItem } from '../panels/library'
import { Slider } from '../panels/controls'
import { SHAPE_KINDS, shapePath } from '../render/shapes'
import { importPhoto } from '../io/upload'
import {CutoutButton} from './CutoutDialog'
import AdjustPanel from '../panels/AdjustPanel'
import {SavedPhotoLooks} from './SavedPhotoLooks'
import {PreciseCrop,ApplyPhotoEffects} from './PhotoControls'
import { shapeNames } from './shape-names'

const TranslateDialog=lazy(()=>import('./translate/TranslateDialog'))
const PhotoDialog=lazy(()=>import('./retouch/PhotoDialog'))
const OcrDialog=lazy(()=>import('./ocr/ImportDialog'))

type Props = { active: Element[], current?: Element }

function PageItems({active, current, type}: Props & {type: 'text' | 'image'}) {
  const editor = useEditor()
  const items = active.filter(el => el.type === type)
  if (!items.length) return null
  return <>
    <h4>{type === 'text' ? 'Văn bản' : 'Ảnh'} trên trang · {items.length}</h4>
    <div className="studio-list">{items.map((el,i) =>
      <button className="tk-item" key={el.id} aria-pressed={el.id === current?.id}
        onClick={() => editor.select([el.id], {expandGroups: false})}>
        {el.locked && <Icon name="lock" size={13}/>}
        {el.type === 'text' ? el.text || 'Văn bản trống' : 'Ảnh '+(i+1)+' · '+Math.round(el.w)+' × '+Math.round(el.h)}
      </button>)}</div>
  </>
}

function Opacity({el}: {el: Element}) {
  const editor = useEditor()
  return <div><span className="label">Độ trong suốt (%)</span>
    <Slider label="Độ trong suốt" value={Math.round((1-el.opacity)*100)} min={0} max={100}
      onChange={v => editor.update(el.id, {opacity:(100-v)/100})}/></div>
}

function TypeControls({el}: {el: TextElement}) {
  const editor = useEditor()
  const set = (patch: Partial<TextElement>) => {
    if (editor.state.editingTextId===el.id && patch.text!==undefined) editor.ui.set({editingTextId:null})
    editor.update(el.id,patch)
  }
  const styles = [
    ['Đậm','bold',el.fontWeight >= 600,{fontWeight: el.fontWeight >= 600 ? 400 : 700}],
    ['Nghiêng','italic',el.italic,{italic: !el.italic}],
    ['Gạch chân','underline',el.underline,{underline: !el.underline}],
    ['Chữ hoa','',el.uppercase,{uppercase: !el.uppercase}],
  ] as const
  const align = [['left','Căn trái'],['center','Căn giữa'],['right','Căn phải'],['justify','Căn đều']] as const
  return <>
    <label>Nội dung<textarea aria-label="Nội dung" value={el.text} onChange={e=>set({text:e.target.value, runs:undefined})}/></label>
    <label>Phông chữ<select aria-label="Phông chữ" value={el.fontFamily} onChange={e=>{
      const fontFamily = e.target.value
      set({fontFamily})
      void ensureFont(fontFamily, el.fontWeight, el.italic).then(()=>editor.fitText(el.id,false))
    }}>{[...new Set([el.fontFamily,...FONTS.map(f=>f.family)])].map(f=><option key={f}>{f}</option>)}</select></label>
    <div className="tk-pair">
      <label>Cỡ chữ<input type="number" min={1} max={2000} value={el.fontSize} onChange={e=>{
        const size = e.target.valueAsNumber
        if (size >= 1 && size <= 2000) set({fontSize:size})
      }}/></label>
      <label>Màu chữ<input type="color" value={el.color} onChange={e=>set({color:e.target.value,gradient:null})}/></label>
    </div>
    <div className="studio-options">{styles.map(([label,icon,on,patch]) =>
      <button key={label} title={label} aria-label={label} aria-pressed={on} onClick={()=>set(patch)}>
        {icon ? <Icon name={icon} size={16}/> : 'Aa'}
      </button>)}</div>
    <div className="studio-options">{align.map(([a,label]) =>
      <button key={a} title={label} aria-label={label} aria-pressed={el.align===a} onClick={()=>set({align:a})}>
        <Icon name={'align-'+a} size={16}/>
      </button>)}</div>
    <div><span className="label">Giãn dòng</span>
      <Slider label="Giãn dòng" min={0.6} max={3} step={0.05} value={el.lineHeight} onChange={lineHeight=>set({lineHeight})}/></div>
    <div><span className="label">Giãn chữ (‰ em)</span>
      <Slider label="Giãn chữ" min={-150} max={600} value={el.letterSpacing} onChange={letterSpacing=>set({letterSpacing})}/></div>
    <Opacity el={el}/>
  </>
}

export function TextPanel(props: Props) {
  const [translating,setTranslating]=useState(false)
  const editor = useEditor()
  const {current} = props
  const presets = [['heading','Tiêu đề mới'],['subheading','Tiêu đề phụ'],['body','Nội dung văn bản']] as const
  return <>
    <button onClick={()=>setTranslating(true)}>Dịch thiết kế</button>
    {translating&&<Suspense fallback={<p role="status">Đang mở bộ dịch…</p>}><TranslateDialog close={()=>setTranslating(false)}/></Suspense>}

    <div className="studio-types">{presets.map(([role,text])=>{
      const preset = TEXT_PRESETS[role]
      const fontSize = Math.max(10,Math.round(preset.fontSize * Math.min(1.6,editor.s.meta.width / 1080)))
      const item: LibraryItem = {kind:'text',patch:{...preset,fontSize, text,fontFamily:'Inter',h:fontSize*preset.lineHeight}}
      return <button key={role} {...dragProps(item)} onClick={()=>addLibraryItem(editor,item)}>
        <span>{text}</span><Icon name="plus" size={14}/>
      </button>
    })}</div>
    {current?.type==='text' && !current.locked
      ? <TypeControls el={current} key={current.id}/>
      : <p>Bấm để thêm hoặc kéo kiểu chữ vào trang. Nhấp đúp vào chữ để sửa trực tiếp.</p>}
    <PageItems {...props} type="text"/>
  </>
}

function ShapeControls({el}: {el: ShapeElement}) {
  const editor = useEditor()
  const set = (p: Partial<ShapeElement>) => editor.update(el.id, p)
  const stroke: Stroke = el.stroke ?? {width:0,color:'#152c52',dash:'solid'}
  return <>
    <div className="tk-pair">
      <label>Màu nền<input type="color" value={el.fill.type==='solid' ? el.fill.color:'#1756f5'}
        onChange={e=>set({fill:{type:'solid',color:e.target.value}})}/></label>
      <label>Màu viền<input type="color" value={stroke.color}
        onChange={e=>set({stroke:{...stroke,color:e.target.value,width:stroke.width || 2}})}/></label>
    </div>
    <div><span className="label">Độ dày viền</span><Slider label="Độ dày viền" min={0} max={50} value={stroke.width}
      onChange={width=>set({stroke:width ? {...stroke,width} : null})}/></div>
    {el.stroke && <label>Kiểu viền<select aria-label="Kiểu viền" value={stroke.dash}
      onChange={e=>set({stroke:{...stroke,dash:e.target.value as Stroke['dash']}})}>
      <option value="solid">Nét liền</option><option value="dash">Nét đứt</option><option value="dot">Chấm</option>
    </select></label>}
    {el.shape==='rect' && <div><span className="label">Bo góc</span><Slider label="Bo góc" min={0}
      max={Math.max(1,Math.floor(Math.min(el.w,el.h)/2))} value={el.radius} onChange={radius=>set({radius})}/></div>}
    <Opacity el={el}/>
  </>
}

export function Shapes({current}:Props) {
  const editor = useEditor()
  return <>
    <div className="studio-shapes">{SHAPE_KINDS.map(({kind})=>{
      const item: LibraryItem = {kind:'shape',shape:kind,color:'#1756f5'}
      return <button key={kind} {...dragProps(item)} title={shapeNames[kind]} aria-label={shapeNames[kind]}
        onClick={()=>addLibraryItem(editor,item)}><svg viewBox="-2 -2 44 44" aria-hidden="true">
          <path d={shapePath(kind,40,40)} fill="currentColor"/></svg></button>
    })}</div>
    {current?.type==='shape' && !current.locked ? <ShapeControls el={current} key={current.id}/> :
      <p>Kéo hình vào trang. Chọn hình để đổi màu, thêm viền hoặc chỉnh độ đục.</p>}
  </>
}

const groups: Record<string,string> = {photos:'Ảnh chụp',art:'Minh họa',tex:'Chất liệu',stickers:'Nhãn dán',backgrounds:'Hình nền'}
function Photos({target}: {target?:string}) {
  const editor = useEditor()
  const [paths,setPaths] = useState<string[]>([])
  const [error,setError] = useState(false)
  const [group,setGroup] = useState('')
  const [limit,setLimit] = useState(12)
  const vacant=!!target && !((editor.s.elements[target] as import('../doc/types').ImageElement)?.assetId)
  const [replace,setReplace] = useState(vacant)
  useEffect(()=>setReplace(vacant),[target,vacant])
  useEffect(()=>{
    const ctrl = new AbortController()
    fetch('./assets.manifest.json',{signal:ctrl.signal}).then(r=>r.json())
      .then((files:{path:string}[])=>setPaths(files.map(f=>f.path).filter(p=>p.startsWith('library/'))))
      .catch(()=>{ if (!ctrl.signal.aborted) setError(true) })
    return ()=>ctrl.abort()
  },[])
  const found = paths.filter(p=>!group || p.split('/')[1]===group)
  if (error) return <p role="alert">Không mở được kho ảnh đi kèm.</p>
  return <>
    <div className="studio-line"><h4>Kho ảnh · {found.length}</h4>
      <select aria-label="Loại ảnh" value={group} onChange={e=>{setGroup(e.target.value);setLimit(12)}}>
        <option value="">Tất cả</option>
        {Object.entries(groups).map(([k,label])=><option key={k} value={k}>{label}</option>)}
      </select>
    </div>
    {target && <div className="studio-options">
      <button aria-pressed={!replace} onClick={()=>setReplace(false)}>Chèn mới</button>
      <button aria-pressed={replace} onClick={()=>setReplace(true)}>{vacant?'Điền vào khung':'Thay ảnh'}</button>
    </div>}
    <p>Kéo lên ảnh để thay trong khung. Thả vào vùng trống để thêm lớp.</p>
    <div className="studio-images">{found.slice(0,limit).map(path=>{
      const name = path.split('/').pop()!.replace(/\.\w+$/,'').replaceAll('-',' ')
      const item: LibraryItem = {kind:'photo',name,url:'./'+path,w:0,h:0,credit:'OpenTempl'}
      return <button key={path} {...dragProps(item)} title={name}
        onClick={()=>addLibraryItem(editor,item,undefined,replace ? target : null)}>
        <img loading="lazy" draggable={false} src={item.url} alt={name}/></button>
    })}</div>
    {found.length>limit && <button className="btn btn-outline" onClick={()=>setLimit(n=>n+18)}>Xem thêm ảnh</button>}
  </>
}

export function PhotoPanel(props: Props) {
  const editor = useEditor()
  const file = useRef<HTMLInputElement>(null)
  const intent = useRef<string | null | undefined>(undefined)
  const [message,setMessage] = useState('')
  const [adjust,setAdjust] = useState(false)
  const {current} = props
  const photo = current?.type==='image' && !current.locked ? current : null
  const isEmpty = (id:string)=>{
    const el=editor.s.elements[id]
    return el?.type==='image' && !el.assetId && !el.locked && !el.hidden
  }
  const openFile = (id:string|null) => { intent.current=id; file.current?.click() }
  async function upload(f:File) {
    setMessage('')
    const id = intent.current === undefined ? photo?.id : intent.current
    intent.current=undefined
    try {
      await importPhoto(editor,f,undefined,id)
      setMessage('Đã cập nhật ảnh')
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Không đọc được ảnh.') }
  }
  return <>
    <button className="tk-primary" onClick={()=>openFile(null)}>＋ Thêm ảnh mới</button>
    {photo && <button className="btn btn-outline" onClick={()=>openFile(photo.id)}>{photo.assetId?'Thay ảnh đã chọn':'Chọn ảnh từ máy cho khung'}</button>}
    <input type="file" hidden ref={file} accept="image/png,image/jpeg,image/webp"
      onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)}}/>
    {photo?.groupId && editor.groupMembers(photo.id).some(id=>id!==photo.id && isEmpty(id)) &&
      <button className="fx-next" onClick={()=>{
        const next=editor.groupMembers(photo.id).find(id=>id!==photo.id && isEmpty(id))
        if(next)editor.select([next],{expandGroups:false})
      }}>Chọn ô trống tiếp theo →</button>}
    <p>PNG, JPEG, WebP · Tối đa 8 MiB</p>
    {message && <p role={message.startsWith("Đã")?"status":"alert"}>{message}</p>}
    {photo?.assetId && <>
      <div className="studio-options">
        <button aria-pressed={!adjust} onClick={()=>setAdjust(false)}>Thư viện</button>
        <button aria-pressed={adjust} onClick={()=>setAdjust(true)}>Chỉnh ảnh</button>
      </div>
      {adjust && <PhotoAdjust key={photo.id} el={photo}/>}
    </>}
    {(!adjust || !photo?.assetId) && <>
      <PageItems {...props} type="image"/>
      <Photos target={photo?.id}/>
    </>}
  </>
}

const ProductStudio=lazy(()=>import('./assistant/ProductStudio'))
export function PhotoAdjust({el}: {el: Element}) {
  const editor = useEditor()
  const [ocr,setOcr]=useState(false)
  const [product,setProduct]=useState(false)
  const [retouch,setRetouch]=useState<'erase'|'enlarge'|null>(null)
  return <>
    <div className="studio-options">
      <button onClick={()=>editor.ui.set({cropId:el.id})}><Icon name="crop" size={15}/>Cắt ảnh</button>
      <button onClick={()=>editor.flip('x')}>Lật ngang</button>
      <button onClick={()=>editor.flip('y')}>Lật dọc</button>
    </div>
    {el.type==='image' && <><CutoutButton photo={el}/>
      <button onClick={()=>setProduct(true)}>Studio ảnh sản phẩm</button>
      {product&&<Suspense fallback={<span>Đang mở Studio…</span>}><ProductStudio photo={el} close={()=>setProduct(false)}/></Suspense>}
      <div className="studio-options"><button onClick={()=>setRetouch('erase')}>Xóa vật thể</button>
        <button onClick={()=>setRetouch('enlarge')}>Phóng ảnh</button></div>
      {retouch&&<Suspense fallback={<p role="status">Đang mở công cụ…</p>}><PhotoDialog key={el.id} photo={el} kind={retouch} close={()=>setRetouch(null)}/></Suspense>}
      <button className="btn btn-outline" onClick={()=>setOcr(true)}>Tách chữ từ ảnh</button>
      {ocr&&<Suspense fallback={<p role="status">Đang mở công cụ…</p>}><OcrDialog source={{editor,photo:el}} close={()=>setOcr(false)}/></Suspense>}</>}
    <Opacity el={el}/>
    {el.type==='image'&&<PreciseCrop photo={el}/>}
    {el.type==='image'&&<SavedPhotoLooks key={el.id} photo={el}/>}
    <AdjustPanel/>
    {el.type==='image'&&<ApplyPhotoEffects photo={el}/>}
  </>
}
