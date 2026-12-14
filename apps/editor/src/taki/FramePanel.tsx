import {useRef,useState} from 'react'
import {preparePhoto} from '../io/upload'
import {useEditor,coverCrop} from '../editor/Editor'
import type {Asset,ImageElement,ShapeKind} from '../doc/types'
import {makeImage} from '../doc/factory'
import {shapePath} from '../render/shapes'
import {GRIDS,gridElements} from '../panels/collage'
import {dragProps,addLibraryItem,type LibraryItem} from '../panels/library'
import {Section,Slider} from '../panels/controls'
import {CollageAlbum,gridNames} from './CollageAlbum'
import {shapeNames} from './shape-names'

const frames:ShapeKind[]=['rect','ellipse','arch','squircle','heart','flower','hexagon','blob','diamond','star','triangle','cloud']
const names=gridNames

function FillFrames({empty}:{empty:ImageElement[]}){
  const editor=useEditor()
  const file=useRef<HTMLInputElement>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function place(files:File[]){
    if (!files.length || busy) return
    if (files.length>empty.length) return setError('Có '+empty.length+' ô trống. Chọn tối đa '+empty.length+' ảnh.')
    const page=editor.state.activePageId
    const targets=empty.slice(0,files.length)
    setBusy(true)
    setError('')
    try{
      const assets:Asset[]=[]
      for (const f of files) assets.push(await preparePhoto(f))
      if (!page || page!==editor.state.activePageId || targets.some(el=>editor.s.elements[el.id]!==el || editor.s.elementPage[el.id]!==page || !editor.state.selection.includes(el.id)))
        throw Error('Vùng chọn đã thay đổi. Hãy chọn lại nhóm khung.')
      editor.doc.undo.stopCapturing()
      editor.doc.transact(()=>{
        for(const [i,asset] of assets.entries()){
          const target=targets[i]
          editor.doc.addAsset(asset)
          editor.doc.updateElement(target.id,{assetId:asset.id,crop:coverCrop(asset.width,asset.height,target.w,target.h)})
        }
      })
      editor.doc.undo.stopCapturing()
      editor.toast('Đã ghép '+assets.length+' ảnh')
    }catch(e){setError(e instanceof Error ? e.message : 'Không ghép được ảnh.')}
    finally{setBusy(false)}
  }
  return <div className="frames-files">
    <button className="btn btn-outline" disabled={busy} onClick={()=>file.current?.click()}>
      {busy?'Đang ghép…':'Ghép nhiều ảnh từ máy'}</button>
    <input type="file" accept="image/png,image/jpeg,image/webp" multiple ref={file} hidden
      onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';void place(files)}}/>
    <p>Chọn tối đa {empty.length} ảnh theo thứ tự ô. Mỗi ảnh tối đa 8 MiB.</p>
    {error && <p role="alert">{error}</p>}
  </div>
}

export function FramePanel({el}:{el?:ImageElement}){
  const editor=useEditor()
  const [gap,setGap]=useState(14)
  const [insert,setInsert]=useState(false)
  const apply=el && !el.locked && !insert
  const photos=editor.selected().filter((e):e is ImageElement=>e.type==='image' && !e.locked)
  const vacant=photos.filter(e=>!e.assetId && !e.hidden)
  const open=(id:string)=>{
    editor.select([id],{expandGroups:false})
    editor.ui.set({panel:'photos',tool:'select'})
  }
  const stroke=el?.border ?? {color:'#FFFFFF',width:0,dash:'solid' as const}
  return <>
    {vacant.length>0 && <button className="tk-primary" onClick={()=>open(vacant[0].id)}>
      Chọn ảnh cho khung{vacant.length>1?' · '+vacant.length+' ô trống':''}
    </button>}
    {vacant.length>1 && <FillFrames key={vacant.map(e=>e.id).join()} empty={vacant}/>}
    {el && !el.locked && <div className="studio-options">
      <button aria-pressed={!insert} onClick={()=>setInsert(false)}>Đổi khung</button>
      <button aria-pressed={insert} onClick={()=>setInsert(true)}>Thêm khung</button>
    </div>}
    <div className="studio-shapes fx-frames">
    {frames.map(kind=>{
      const mask=kind==='rect'?null:kind
      const item=():LibraryItem=>({kind:'elements',elements:[makeImage({w:480,h:kind==='arch'?600:480,mask})]})
      const name='Khung '+shapeNames[kind].toLowerCase()
      return <button key={kind} aria-label={name} title={name} aria-pressed={!!apply && el.mask===mask}
        {...dragProps(item)} onClick={()=>{
          if(apply){
            editor.doc.undo.stopCapturing()
            editor.update(el.id,{mask,radius:0})
          } else addLibraryItem(editor,item())
        }}>
        <svg viewBox="-2 -2 44 44"><path d={shapePath(kind,40,40)} fill="currentColor"/></svg>
      </button>
    })}</div>
    {apply && <>
      <div className="studio-line"><strong>Viền khung</strong>
        <input type="color" aria-label="Màu viền khung" value={stroke.color}
          onChange={e=>editor.update(el.id,{border:{...stroke,width:stroke.width||4,color:e.target.value}})}/>
      </div>
      <Slider label="Viền khung" value={stroke.width} min={0} max={65}
        onChange={width=>editor.update(el.id,{border:width?{...stroke,width}:null})}/>
      {!el.mask && <div><span className="label">Bo góc</span>
        <Slider label="Bo góc khung" value={el.radius} min={0} max={Math.floor(Math.min(el.w,el.h)/2)||1}
          onChange={radius=>editor.update(el.id,{radius})}/></div>}
    </>}
    <Section title="Ghép nhiều ảnh">
      <p>Chọn bố cục để thêm một nhóm khung. Kéo ảnh vào từng ô hoặc chọn ô trống để điền lần lượt.</p>
      <div className="studio-images fx-grids">
        {GRIDS.map((layout,i)=>{
          const item=():LibraryItem=>({kind:'elements',elements:gridElements(layout,gap)})
          return <button key={i} aria-label={names[i]} title={names[i]} {...dragProps(item)} onClick={()=>addLibraryItem(editor,item())}>
            <svg viewBox="0 0 900 900">{layout.map(([x,y,w,h],n)=>
              <rect key={n} x={x*900+gap/2} y={y*900+gap/2} width={w*900-gap} height={h*900-gap} rx={16} fill={['#456CDB','#7A9AF2','#A4BFFF','#557FEC'][n]}/>)}</svg>
          </button>
        })}
      </div>
      <div><span className="label">Khe giữa các ô mới</span>
        <Slider label="Khe giữa các ô mới" min={0} max={90} value={gap} onChange={setGap}/></div>
      <CollageAlbum photos={photos} gap={gap}/>
      {photos.length>1 && <div className="studio-list">{photos.map((e,i)=>
        <button key={e.id} className="tk-item" onClick={()=>open(e.id)}>Ô {i+1} · {e.assetId?'Thay ảnh':'Chọn ảnh'}</button>)}</div>}
    </Section>
  </>
}
