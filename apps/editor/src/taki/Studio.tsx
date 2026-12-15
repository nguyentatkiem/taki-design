import CommentsPanel from '../panels/CommentsPanel'
import {useState,useEffect,useRef} from 'react'
import {useEditor} from '../editor/Editor'
import {useDoc,useUI} from '../editor/hooks'
import type {PanelId} from '../editor/state'
import {Icon} from '../ui/icons'
import {CropControls} from '../canvas/CropOverlay'
import {CaptionsPanel} from '../panels/CaptionsPanel'
import {UploadLibrary} from '../panels/UploadLibrary'
import AudioPanel from '../panels/AudioPanel'
import {Timeline} from '../chrome/Timeline'
import {PageStrip} from '../chrome/PageStrip'
import {CatalogPanel} from './CatalogPanel'
import {StudioCommands} from './StudioCommands'
import StylesPanel from '../panels/StylesPanel'
import {DataPanel} from './DataPanel'
import HistoryPanel from '../panels/HistoryPanel'
import CheckPanel from '../panels/CheckPanel'
import LayersPanel from '../panels/LayersPanel'
import DrawPanel from '../panels/DrawPanel'
import PositionPanel from '../panels/PositionPanel'
import AnimatePanel from '../panels/AnimatePanel'
import {Graphics} from './Graphics'
import {FramePanel} from './FramePanel'
import EffectsPanel from '../panels/EffectsPanel'
import ResizePanel from '../panels/ResizePanel'
import {BrandsPanel} from './Brands'
import {PhotoAdjust, PhotoPanel, Shapes, TextPanel} from './StudioPanels'

const tools: [PanelId,string,string][] = [
  ['templates','grid','Chèn mẫu'],['styles','effects','Phối phong cách'],['apps','qr','QR và lệnh'],
  ['layers','nav-layers','Các lớp'],['text','nav-text','Văn bản'],['photos','nav-photos','Hình ảnh'],['uploads','nav-uploads','Tải lên'],
  ['frames','grid','Khung ảnh'],['elements','nav-elements','Hình khối'],['effects','effects','Hiệu ứng'],
  ['graphics','sparkle','Đồ họa'],['animate','animate','Chuyển động'],['audio','music','Âm thanh'],['captions','nav-text','Phụ đề'],
  ['comments','comment','Bình luận'],['resize','resize','Đổi cỡ'],['position','position','Vị trí'],['draw','nav-draw','Bút vẽ'],
  ['background','background','Nền trang'],['brand','nav-brand','Thương hiệu'],['check','eye','Kiểm tra thiết kế'],['chart','chart','Bảng và biểu đồ'],['history','history','Lịch sử phiên bản'],
]

function Background() {
  const editor = useEditor()
  const page = useUI(s=>s.activePageId)
  const bg = useDoc(s=>page ? s.pages[page]?.background : null)
  if (!bg || !page) return null
  const apply = (color:string)=>editor.doc.updatePage(page,{background:{type:'solid',color}})
  return <>
    <label>Màu nền trang<input aria-label="Màu nền trang" type="color" value={bg.type==='solid'?bg.color:'#ffffff'}
      onChange={e=>apply(e.target.value)}/></label>
    <div className="studio-shapes">{['#ffffff','#f1f5fc','#182745','#141414','#1756f5','#c6e0ff','#dbfbea','#fcf0d1','#ffa59a','#efdcff'].map(color=>
      <button key={color} style={{background:color}} title={color} aria-label={color} onClick={()=>apply(color)}/>)}</div>
    <p>Chọn một ảnh trên trang, bấm chuột phải rồi chọn “Đặt ảnh làm nền” để phủ kín trang bằng ảnh gốc.</p>
  </>
}

export function PilotTools(){
  const editor = useEditor()
  const panel = useUI(s=>s.panel)
  const selected = useUI(s=>s.selection)
  const page = useUI(s=>s.activePageId)
  const elements = useDoc(s=>s.elements)
  const ids = useDoc(s=>page?s.pages[page]?.elementIds:undefined) ?? []
  const current = selected.length===1 ? elements[selected[0]] : undefined
  const [more,setMore]=useState(false)
  const last=useRef<string|null>(null)
  useEffect(()=>{
    if(!current){last.current=null;return}
    if(last.current===current.id)return
    last.current=current.id
    if(window.innerWidth<761||current.locked||editor.state.editingTextId||editor.state.cropId||!['text','image'].includes(current.type))return
    if(editor.state.panel===null||['layers','adjust','text','photos'].includes(editor.state.panel))
      editor.ui.set({panel:current.type==='text'?'text':'adjust'})
  },[current,editor])
  const mainPanels=['templates','uploads','layers','text','photos','brand']
  const props = {current,active:ids.map(id=>elements[id]).filter(Boolean)}
  function open(p:PanelId){
    editor.ui.set({panel:p,tool:p==='draw'?'draw':'select',editingTextId:null,cropId:null})
  }
  return <>
    <nav className="rail tk-rail" aria-label="Công cụ">{tools.filter(([id])=>more||mainPanels.includes(id!)).map(([id,icon,label])=>
      <button key={id} aria-pressed={panel===id || (panel==='adjust' && id==='photos')} onClick={()=>open(id)}>
        <Icon name={icon} size={20}/>{label}</button>)}<button aria-expanded={more} onClick={()=>setMore(!more)}><Icon name="grid" size={20}/>{more?'Thu gọn công cụ':'Thêm công cụ'}</button></nav>
    <aside className={'panel tk-panel '+(panel?'is-open':'')}>{panel && <div className="panel-inner">
      <div className="panel-head"><h3>{tools.find(t=>t[0]===panel)?.[2] ?? 'Chỉnh ảnh'}</h3>
        <button aria-label="Thu gọn" onClick={()=>open(null)}>×</button></div>
      <div key={panel} className="panel-body tk-panel-body">
        {current?.locked && panel!=='layers' && panel!=='position' &&
          <button className="studio-locked" onClick={()=>editor.toggleLock()}>Lớp đang khóa · Mở khóa</button>}
        {(panel==='chart'||panel==='table') && <DataPanel/>}
        {panel==='comments' && <CommentsPanel/>}
        {panel==='templates' && <CatalogPanel/>}
        {panel==='styles' && <StylesPanel/>}
        {panel==='apps' && <StudioCommands/>}
        {panel==='history' && <HistoryPanel/>}
        {panel==='check' && <CheckPanel/>}
        {panel==='brand' && <BrandsPanel editor={editor}/>}
        {panel==='layers' && <LayersPanel key={page}/>}
        {panel==='text' && <TextPanel {...props}/>}
        {panel==='uploads' && <UploadLibrary/>}
        {panel==='photos' && <PhotoPanel {...props}/>}
        {panel==='adjust' && (current?.type==='image' && current.assetId && !current.locked
          ? <PhotoAdjust key={current.id} el={current}/> : <PhotoPanel {...props}/>)}
        {panel==='elements' && <Shapes {...props}/>}
        {panel==='frames' && <FramePanel el={current?.type==='image'?current:undefined}/>}
        {panel==='effects' && <EffectsPanel/>}
        {panel==='captions' && <CaptionsPanel/>}
        {panel==='audio' && <AudioPanel/>}
        {panel==='animate' && <AnimatePanel/>}
        {panel==='graphics' && <Graphics/>}
        {panel==='resize' && <ResizePanel/>}
        {panel==='position' && <PositionPanel/>}
        {panel==='draw' && <DrawPanel/>}
        {panel==='background' && <Background/>}
      </div>
    </div>}</aside>
  </>
}

export function ContextTools() {
  const editor = useEditor()
  const selection = useUI(s=>s.selection)
  const panel = useUI(s=>s.panel)
  const crop = useUI(s=>s.cropId)
  const elements = useDoc(s=>s.elements)
  const els = selection.map(id=>elements[id]).filter(Boolean)
  const single = els.length===1 ? els[0] : null
  const locked = els.some(el=>el.locked)
  const grouped = editor.isGrouped()
  const edit:PanelId = single?.type==='svg' ? 'graphics' : single?.type==='image' ? single.assetId ? 'adjust':'photos' :
    single?.type==='text'?'text':single?.type==='shape'?'elements':single?.type==='chart'||single?.type==='table'?'chart':'position'
  const open = (panel:PanelId)=>{
    editor.ui.set({panel,tool:'select',editingTextId:null})
    document.querySelector('.tk-panel-body')?.scrollTo({top:0})
  }
  return <div className="tk-context" role="toolbar" aria-label="Chỉnh sửa nhanh">
    {crop && elements[crop]?.type==='image' && !elements[crop].locked ? <CropControls id={crop}/> :
    !els.length ? <>
      <strong>Trang thiết kế</strong>
      <button onClick={()=>open('resize')}><Icon name="resize" size={15}/>Đổi kích thước</button>
      <button onClick={()=>open('background')}><Icon name="background" size={15}/>Đổi nền</button>
      <button onClick={()=>open('animate')}><Icon name="animate" size={15}/>Hiệu ứng trang</button>
      <button onClick={()=>editor.ui.set({presenting:true,presentStart:0})}><Icon name="play" size={15}/>Trình chiếu</button>
      <span className="studio-tip">Giữ Shift để chọn nhiều lớp</span>
    </> : <>
      <strong>{single ? tools.find(t=>t[0]===(edit==='adjust'?'photos':edit))?.[2] : els.length+' lớp'}</strong>
      {!locked && <>
        {single && panel==='adjust' && edit==='adjust' && <button className="studio-main" onClick={()=>open('photos')}>Đổi ảnh</button>}
        {single && panel!==edit && edit!=='position' && <button className="studio-main" onClick={()=>open(edit)}>
          {edit==='adjust'?'Chỉnh ảnh':'Chỉnh sửa'}</button>}
        {single?.type==='text' && panel!=='effects' && <button onClick={()=>open('effects')}><Icon name="effects" size={15}/>Hiệu ứng chữ</button>}
        {single?.type==='image' && <button onClick={()=>open('frames')}><Icon name="grid" size={15}/>Khung</button>}
        {edit==='adjust' && single && <button onClick={()=>editor.ui.set({cropId:single.id})}>
          <Icon name="crop" size={15}/>Cắt ảnh</button>}
        {!single && <button onClick={()=>grouped?editor.ungroup():editor.group()}>
          <Icon name={grouped?'ungroup':'group'} size={15}/>{grouped?'Bỏ nhóm':'Nhóm'}</button>}
        <button aria-pressed={panel==='position'} onClick={()=>open('position')}><Icon name="position" size={15}/>Căn chỉnh</button>
        <button onClick={()=>editor.duplicateSelected()}><Icon name="duplicate" size={15}/>Nhân đôi</button>
      </>}
      <button onClick={()=>editor.toggleLock()}><Icon name={locked?'unlock':'lock'} size={15}/>{locked?'Mở khóa':'Khóa'}</button>
      {!locked && <button className="studio-delete" onClick={()=>editor.deleteSelected()}><Icon name="trash" size={15}/>Xóa</button>}
    </>}
  </div>
}

export function CanvasBar(){
  const editor = useEditor()
  const pg = useUI(s=>s.activePageId), order = useDoc(s=>s.pageOrder)
  const zoom = Math.round(useUI(s=>s.zoom)*100)
  const [strip,setStrip] = useState<'pages'|'time'|null>(null)
  const index = order.indexOf(pg??'')
  const snap = useUI(s=>s.snap), grid = useUI(s=>s.showGrid), rulers = useUI(s=>s.showRulers)
  const levels = [...new Set([25,50,75,100,125,150,200,zoom])].sort((a,b)=>a-b)
  return <>{strip==='time' && <Timeline/>}{strip==='pages' && <PageStrip/>}<footer className="tk-canvas-bar">
    <button onClick={()=>setStrip(strip==='pages'?null:'pages')} aria-pressed={strip==='pages'}>Các trang</button>
    <button onClick={()=>setStrip(strip==='time'?null:'time')} aria-pressed={strip==='time'}><Icon name="video" size={14}/>Dòng thời gian</button>
    <button disabled={index<1} aria-label="Trang trước" onClick={()=>editor.setActivePage(order[index-1])}>‹</button>
    <span>Trang {index+1} / {order.length}</span>
    <button disabled={index>=order.length-1} aria-label="Trang sau" onClick={()=>editor.setActivePage(order[index+1])}>›</button>
    <button aria-label="Thêm trang" onClick={()=>editor.addPage()}>＋</button>
    <button className="tk-fit" aria-pressed={snap} onClick={()=>editor.ui.set({snap:!snap})}
      title="Giữ Ctrl hoặc ⌘ khi kéo để tạm bỏ bắt dính">Bắt dính</button>
    <button aria-pressed={grid} onClick={()=>editor.ui.set({showGrid:!grid})}><Icon name="grid" size={14}/>Lưới</button>
    <button aria-pressed={rulers} title="Kéo từ thước vào trang để tạo đường gióng" onClick={()=>editor.ui.set({showRulers:!rulers})}>
      <Icon name="ruler" size={14}/>Thước</button>
    <button onClick={()=>window.dispatchEvent(new Event('tavla:fit'))}>Vừa khung</button>
    <select aria-label="Thu phóng" value={zoom} onChange={e=>{
      editor.ui.set({zoom:+e.target.value/100,autoFit:false})
      requestAnimationFrame(()=>document.querySelector('.page-wrap.is-active')?.scrollIntoView({block:'center',inline:'center'}))
    }}>{levels.map(v=><option key={v} value={v}>{v}%</option>)}</select>
  </footer></>
}
