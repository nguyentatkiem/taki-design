import {useState} from 'react'
import type {ImageElement} from '../doc/types'
import {useEditor} from '../editor/Editor'
import {useDoc} from '../editor/hooks'
import {Slider} from '../panels/controls'
import {coverCrop,zoomCrop} from '../canvas/cover'

export function PreciseCrop({photo}:{photo:ImageElement}) {
  const editor=useEditor()
  const asset=editor.doc.getAsset(photo.assetId)
  if(!asset)return null
  const base=coverCrop(asset.width,asset.height,photo.w,photo.h)
  const crop=photo.crop
  return <details className="photo-options"><summary>Cắt ảnh chính xác</summary>
    <label>Phóng trong khung (%)
      <Slider label="Tỷ lệ cắt" min={100} max={500} value={Math.round(100*base.w/crop.w)}
        onChange={v=>editor.update(photo.id,{crop:zoomCrop(base,crop,v/100)})}/>
    </label>
    {(['x','y'] as const).map(axis=>{
      const travel=1-(axis==='x'?crop.w:crop.h),label=axis==='x'?'Vị trí ngang':'Vị trí dọc'
      return <fieldset key={axis} disabled={travel<=0.000001}><legend>{label} (%)</legend>
        <Slider label={label} min={0} max={100} value={travel>0.000001?Math.round(100*crop[axis]/travel):50}
          onChange={v=>editor.update(photo.id,{crop:{...crop,[axis]:travel*v/100}})}/>
      </fieldset>
    })}
    <button onClick={()=>{editor.doc.undo.stopCapturing();editor.update(photo.id,{crop:base})}}>Khôi phục vùng cắt</button>
  </details>
}

export function ApplyPhotoEffects({photo}:{photo:ImageElement}) {
  const editor=useEditor()
  const [scope,setScope]=useState('page'),[status,setStatus]=useState('')
  const snapshot=useDoc(s=>s)
  const pages=scope==='design'?snapshot.pageOrder:[snapshot.elementPage[photo.id]]
  const targets=pages.flatMap(id=>snapshot.pages[id]?.elementIds??[]).filter(id=>{
    const el=snapshot.elements[id]
    return id!==photo.id && el?.type==='image' && !!el.assetId && !el.hidden && !el.locked
  })
  return <details className="photo-options"><summary>Áp dụng hiệu ứng cho nhiều ảnh</summary>
    <label>Phạm vi hiệu ứng<select value={scope} onChange={e=>{setScope(e.target.value);setStatus('')}}>
      <option value="page">Trang hiện tại</option><option value="design">Toàn bộ thiết kế</option>
    </select></label>
    <button disabled={!targets.length} onClick={()=>{
      editor.doc.undo.stopCapturing()
      editor.doc.updateElements(Object.fromEntries(targets.map(id=>[id,{filters:structuredClone(photo.filters)}])))
      editor.doc.undo.stopCapturing()
      setStatus('Đã áp dụng cho '+targets.length+' ảnh.')
    }}>Áp dụng cho {targets.length} ảnh khác</button>
    {status&&<p role="status">{status}</p>}
  </details>
}
