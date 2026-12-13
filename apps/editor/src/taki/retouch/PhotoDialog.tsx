import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { useEditor } from '../../editor/Editor'
import { newId } from '../../doc/design'
import type { ImageElement } from '../../doc/types'
import type { Point, Stroke } from '../../tools/cutout'
import { Modal } from '../Modal'
import { canEnlarge, type Operation, type Result } from './types'
import './photo.css'

export default function PhotoDialog({photo,kind,close}:{photo:ImageElement;kind:Operation['kind'];close:()=>void}){
  const editor=useEditor()
  const [source]=useState(()=>editor.doc.getAsset(photo.assetId))
  const [src]=useState(()=>editor.doc.assetUrl(photo.assetId))
  const [page]=useState(()=>editor.s.elementPage[photo.id])
  const [factor,setFactor]=useState(2),[radius,setRadius]=useState(3)
  const [restore,setRestore]=useState(false),[original,setOriginal]=useState(false)
  const [strokes,setStrokes]=useState<Stroke[]>([]),[draft,setDraft]=useState<Stroke|null>(null)
  const activeStroke=useRef<{id:number;stroke:Stroke}|null>(null)
  const [result,setResult]=useState<(Result&{url:string})|null>(null)
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const pending=useRef<Worker|null>(null),saving=useRef(false),live=useRef(true)
  const [detail,setDetail]=useState(false)
  const maskId=useId()
  const w=source?.width??1,h=source?.height??1, erasing=kind==='erase'
  const title=erasing?'Xóa vật thể':'Phóng ảnh'
  useEffect(()=>{live.current=true;return ()=>{live.current=false;pending.current?.terminate();pending.current=null}},[])
  useEffect(()=>()=>{if(result)URL.revokeObjectURL(result.url)},[result])
  function resetResult(){setResult(null);setDetail(false);setError('');setOriginal(false)}
  function position(e:PointerEvent<SVGSVGElement>):Point{
    const svg=e.currentTarget, local=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
    return {x:Math.min(1,Math.max(0,local.x/w)),y:Math.min(1,Math.max(0,local.y/h))}
  }
  function start(e:PointerEvent<SVGSVGElement>){
    if(!erasing||!source||busy||result||!e.isPrimary||e.button!==0||activeStroke.current)return
    e.currentTarget.setPointerCapture(e.pointerId)
    const stroke={restore,radius:radius/100,points:[position(e)]}
    activeStroke.current={id:e.pointerId,stroke};setDraft(stroke);setError('')
  }
  function move(e:PointerEvent<SVGSVGElement>){
    const cur=activeStroke.current
    if(!cur||e.pointerId!==cur.id)return
    const p=position(e),last=cur.stroke.points[cur.stroke.points.length-1]
    if(Math.hypot((p.x-last.x)*w,(p.y-last.y)*h)<.5)return
    cur.stroke.points.push(p);setDraft({...cur.stroke})
  }
  function finish(e:PointerEvent<SVGSVGElement>){
    const cur=activeStroke.current
    if(!cur||cur.id!==e.pointerId)return
    move(e)
    setStrokes(prev=>[...prev,cur.stroke]);activeStroke.current=null;setDraft(null)
  }
  function cancelStroke(){activeStroke.current=null;setDraft(null)}
  function cancel(){pending.current?.terminate();pending.current=null;setBusy(false)}
  async function preview(){
    if(!source||pending.current||saving.current)return
    let worker:Worker
    try{worker=new Worker(new URL('./photo.worker.ts',import.meta.url),{type:'module'})}
    catch{setError('Không mở được bộ xử lý ảnh. Hãy tải lại ứng dụng.');return}
    pending.current=worker;setBusy(true);setError('')
    worker.onmessage=({data}:{data:{error?:string;result?:Result}})=>{
      if(pending.current!==worker)return
      cancel()
      if(data.result){setOriginal(false);setResult({...data.result,url:URL.createObjectURL(data.result.blob)})}
      else setError(data.error??'Không tạo được ảnh xem trước.')
    }
    worker.onerror=()=>{if(pending.current===worker){cancel();setError('Không xử lý được ảnh. Hãy thử lại.')}}
    const operation:Operation=erasing?{kind:'erase',strokes}:{kind:'enlarge',factor}
    worker.postMessage({blob:new Blob([source.bytes as BlobPart],{type:source.mime}),operation})
  }
  async function apply(){
    if(!source||!result||original||saving.current)return
    saving.current=true;setBusy(true)
    try{
      const bytes=new Uint8Array(await result.blob.arrayBuffer())
      if(!live.current)return
      const current=editor.s.elements[photo.id]
      if(current?.type!=='image'||current.locked||current.assetId!==source.id||editor.state.activePageId!==page||editor.s.elementPage[photo.id]!==page)
        throw Error('Ảnh hoặc trang đã thay đổi. Hãy mở lại công cụ trên ảnh cần sửa.')
      const id=newId(),name=source.name.replace(/\.[^.]+$/,'')+(erasing?' - xóa vật thể':' - '+factor+'x')+'.png'
      editor.doc.undo.stopCapturing()
      editor.doc.addAsset({...source,id,name,bytes,mime:'image/png',width:result.width,height:result.height})
      editor.update(photo.id,{assetId:id})
      editor.doc.undo.stopCapturing()
      editor.toast(erasing?'Đã xóa vật thể':'Đã phóng ảnh lên '+result.width+' × '+result.height+' px')
      close()
    }catch(e){setError(e instanceof Error?e.message:'Không lưu được ảnh.')}
    finally{saving.current=false;if(live.current)setBusy(false)}
  }
  const visible=draft?[...strokes,draft]:strokes
  return <Modal title={title} wide onClose={()=>{if(!saving.current)close()}}>
    <div className="cutout-body"><div className="cutout-stage retouch-stage">
      <svg width={w} height={h} viewBox={detail&&result?`${w/3} ${h/3} ${w/3} ${h/3}`:`0 0 ${w} ${h}`} aria-label={erasing?'Vùng tô xóa vật thể':'Xem trước ảnh phóng'}
        onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancelStroke} onLostPointerCapture={cancelStroke}>
        {src&&<image width={w} height={h} href={result&&!original?result.url:src}/>}
        {erasing&&!result&&<><defs><mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
          {visible.map((s,i)=>{
            const color=s.restore?'black':'white',r=s.radius*Math.min(w,h),first=s.points[0]
            return s.points.length===1?<circle key={i} cx={first.x*w} cy={first.y*h} r={r} fill={color}/>:
              <polyline key={i} points={s.points.map(p=>p.x*w+','+p.y*h).join(' ')} fill="none" stroke={color} strokeWidth={r*2} strokeLinecap="round" strokeLinejoin="round"/>
          })}</mask></defs><rect width={w} height={h} fill="#ff4774" opacity=".62" mask={`url(#${maskId})`}/></>}
      </svg>
    </div><section className="cutout-side">
      {!source||!src?<p role="alert">Không đọc được ảnh gốc.</p>:<>
        {erasing?<><p>Tô kín vật thể trên ảnh nguồn, kể cả phần bóng muốn xóa. Màu hồng đánh dấu vùng sẽ được lấp bằng nền xung quanh.</p>
          {!result&&<><div className="studio-options">
            <button disabled={busy} aria-pressed={!restore} onClick={()=>setRestore(false)}>Tô vùng xóa</button>
            <button disabled={busy} aria-pressed={restore} onClick={()=>setRestore(true)}>Bỏ vùng tô</button></div>
            <label>Bán kính cọ · {Math.round(radius*Math.min(w,h)/100)} px<input type="range" min=".5" max="20" step=".5" aria-label="Bán kính cọ" value={radius}
              disabled={busy} onChange={e=>setRadius(+e.target.value)}/></label>
            <div className="studio-line"><button disabled={!strokes.length||busy} onClick={()=>{setStrokes(prev=>prev.slice(0,-1));setError('')}}>Lùi nét cọ</button>
            <button disabled={!strokes.length||busy} onClick={()=>{setStrokes([]);setError('')}}>Xóa vùng tô</button></div></>}
        </>:<><p>Phóng ảnh nguồn bằng nội suy Lanczos. Khung ảnh giữ kích thước hiện tại trên trang thiết kế.</p>
          <label>Hệ số phóng<select value={factor} disabled={busy} onChange={e=>{resetResult();setFactor(Number(e.target.value))}}>
            {[2,3,4].map(n=><option key={n} value={n} disabled={!canEnlarge(w,h,n)}>{n}×</option>)}</select></label>
          <p>{canEnlarge(w,h,factor)?`${w} × ${h} → ${w*factor} × ${h*factor} px`:'Ảnh vượt giới hạn phóng 8.192 px mỗi cạnh hoặc 40 triệu điểm ảnh.'}</p></>}
        {source.mime==='image/gif'&&<p>Kết quả là ảnh PNG tĩnh.</p>}
        {result&&<><button disabled={busy} aria-pressed={detail} onClick={()=>setDetail(!detail)}>{detail?'Xem toàn ảnh':'Xem chi tiết giữa ảnh 3×'}</button>
          <button disabled={busy} aria-pressed={original} onClick={()=>setOriginal(!original)}>{original?'Xem kết quả':'So với ảnh gốc'}</button>
          {erasing&&<button disabled={busy} onClick={resetResult}>Sửa vùng tô</button>}</>}
        {busy?<div role="status">{saving.current?'Đang lưu ảnh…':'Đang xử lý trên máy…'} {!saving.current&&<button onClick={cancel}>Hủy xử lý</button>}</div>:
          result?<button disabled={original} className="tk-primary" onClick={()=>void apply()}>Áp dụng kết quả</button>:
            <button className="tk-primary" disabled={erasing?!strokes.some(s=>!s.restore):!canEnlarge(w,h,factor)} onClick={()=>void preview()}>Xem kết quả</button>}
        {error&&<p role="alert">{error}</p>}
      </>}
    </section></div>
  </Modal>
}
