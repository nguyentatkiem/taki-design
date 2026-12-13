import {useEffect,useMemo,useRef,useState,type PointerEvent} from 'react'
import {useEditor} from '../editor/Editor'
import type {ImageElement} from '../doc/types'
import {backgroundMask,drawCutout,readPixels,type Point,type Stroke} from '../tools/cutout'
import {prepareImage} from '../io/upload'
import {inferSubject,expandMask} from '../tools/subject'
import {Modal} from './Modal'
import {Icon} from '../ui/icons'

type Tool='sample'|'erase'|'restore'
const modes: [Tool,string][]=[['sample','Chọn nền'],['erase','Cọ xóa'],['restore','Khôi phục']]
export function CutoutButton({photo}:{photo:ImageElement}){
  const [open,setOpen]=useState(false)
  return <>
    <button className="fx-cutout" onClick={()=>setOpen(true)}><Icon name="wand" size={17}/>Xóa nền tự động</button>
    {open && <CutoutDialog key={photo.id} photo={photo} close={()=>setOpen(false)}/>}
  </>
}

function CutoutDialog({photo,close}:{photo:ImageElement;close:()=>void}){
  const editor=useEditor()
  const [pixels,setPixels]=useState<ImageData>()
  const [mode,setMode]=useState<Tool>('sample')
  const [tolerance,setTolerance]=useState(23)
  const [ai,setAi]=useState(false)
  const [running,setRunning]=useState(false)
  const [prediction,setPrediction]=useState<Uint8ClampedArray>()
  const [threshold,setThreshold]=useState(50)
  const pending=useRef<AbortController|null>(null)
  useEffect(()=>()=>pending.current?.abort(),[])
  async function useAI(){
    if(!bitmap.current||running||busy)return
    setError('');setOriginal(false)
    const controller=new AbortController()
    pending.current=controller
    try{
      setRunning(true)
      if(!prediction){
        const alpha=await inferSubject(bitmap.current,controller.signal)
        if(controller.signal.aborted)return
        setPrediction(alpha)
      }
      setAi(true);setMode('erase')
    }catch(e){
      if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không mở được mô hình AI.')
    }finally{pending.current=null;setRunning(false)}
  }
  const [seed,setSeed]=useState<Point>()
  const [radius,setRadius]=useState(4)
  const [strokes,setStrokes]=useState<Stroke[]>([])
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [removed,setRemoved]=useState(0)
  const [original,setOriginal]=useState(false)
  const drawing=useRef<Stroke|null>(null)
  const preview=useRef<HTMLCanvasElement>(null)
  const bitmap=useRef<ImageBitmap|null>(null)
  const src=editor.doc.getAsset(photo.assetId)

  useEffect(()=>{
    let live=true
    if(!src){setError('Không đọc được ảnh gốc.');return}
    createImageBitmap(new Blob([new Uint8Array(src.bytes)],{type:src.mime})).then(image=>{
      if(!live){image.close();return}
      bitmap.current=image
      setPixels(readPixels(image,1000))
    }).catch(()=>{if(live)setError('Không mở được ảnh này để xóa nền.')})
    return ()=>{live=false;bitmap.current?.close();bitmap.current=null}
  },[src])
  const mask=useMemo(()=>pixels && (ai && prediction ? expandMask(prediction,pixels.width,pixels.height,threshold)
    :backgroundMask(pixels.data,pixels.width,pixels.height,tolerance,seed)),[pixels,tolerance,seed,ai,prediction,threshold])
  useEffect(()=>{
    if(!pixels || !preview.current || !mask)return
    const canvas=preview.current
    if(original){
      canvas.width=pixels.width;canvas.height=pixels.height
      canvas.getContext('2d')!.putImageData(pixels,0,0)
    }else setRemoved(drawCutout(pixels,mask,strokes,canvas))
  },[pixels,mask,strokes,original])

  function point(e:PointerEvent<HTMLCanvasElement>){
    const b=e.currentTarget.getBoundingClientRect()
    return {x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height}
  }
  function start(e:PointerEvent<HTMLCanvasElement>){
    if(!pixels || busy || running || original || !e.isPrimary)return
    e.preventDefault()
    setError('')
    if(mode==='sample'){setSeed(point(e));return}
    e.currentTarget.setPointerCapture(e.pointerId)
    const stroke={restore:mode==='restore',points:[point(e)],radius:radius/100}
    drawing.current=stroke
    setStrokes(prev=>[...prev,stroke])
  }
  function move(e:PointerEvent<HTMLCanvasElement>){
    if(!drawing.current || !e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId))return
    drawing.current.points.push(point(e))
    setStrokes(prev=>[...prev])
  }
  function reset(){
    setOriginal(false);setSeed(undefined);setTolerance(23);setThreshold(50);setMode(ai?'erase':'sample');setStrokes([]);setError('')
  }
  async function apply(){
    if(!bitmap.current || !src || busy)return
    setBusy(true);setError('')
    try{
      await new Promise(resolve=>setTimeout(resolve,20))
      if(!bitmap.current)return
      const canvas=document.createElement('canvas')
      const full=readPixels(bitmap.current,3200)
      const alpha=ai && prediction ? expandMask(prediction,full.width,full.height,threshold) : backgroundMask(full.data,full.width,full.height,tolerance,seed)
      const ratio=drawCutout(full,alpha,strokes,canvas)
      if(ratio>=.9999 || ratio<=0) throw Error('Hãy chọn lại vùng nền hoặc dùng cọ để giữ chủ thể.')
      const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Không tạo được ảnh PNG.')),'image/png'))
      canvas.width=canvas.height=0
      const asset=await prepareImage(png,src.name.replace(/\.[^.]+$/,'')+' - tách nền.png')
      const now=editor.s.elements[photo.id]
      if(!bitmap.current || now?.type!=='image' || now.locked || now.assetId!==src.id || editor.state.activePageId!==editor.s.elementPage[now.id])
        throw Error('Lớp ảnh đã thay đổi. Hãy mở lại ảnh.')
      editor.doc.undo.stopCapturing()
      editor.doc.addAsset({...asset,credit:src.credit})
      editor.update(photo.id,{assetId:asset.id})
      editor.doc.undo.stopCapturing()
      editor.toast('Đã xóa nền · Hoàn tác để trở về ảnh gốc')
      close()
    }catch(e){setError(e instanceof Error?e.message:'Không thể áp dụng thay đổi.')}
    finally{setBusy(false)}
  }
  return <Modal title="Xóa nền tự động" wide onClose={()=>{if(!busy)close()}}>
    <div className="cutout-body">
      <div className="cutout-stage">
        <canvas ref={preview} aria-label="Xem trước vùng tách nền"
          style={{cursor:original?'default':'crosshair'}}
          onPointerDown={start} onPointerMove={move} onLostPointerCapture={()=>{drawing.current=null}}/>
      </div>
      <section className="cutout-side">
        <span className="cutout-local">Xử lý trên thiết bị</span>
        <div className="studio-options">
          <button disabled={!pixels||busy||running} aria-pressed={!ai&&!running} onClick={()=>{setAi(false);setMode('sample');setOriginal(false);setError('')}}>Theo màu</button>
          <button disabled={!pixels||busy||running} aria-pressed={ai||running} onClick={()=>void useAI()}>AI ngoại tuyến</button>
        </div>
        {running ? <div role="status">Đang nhận diện chủ thể… <button onClick={()=>pending.current?.abort()}>Hủy</button></div>
          : <p>{ai?'AI đã tách chủ thể. Dùng cọ để sửa viền tóc hoặc chi tiết nhỏ.':'Bấm vào nền đơn sắc để lấy mẫu. Với ảnh nhiều màu, chọn AI ngoại tuyến.'}</p>}
        <div className="studio-options">{modes.filter(([key])=>!ai||key!=='sample').map(([key,name])=>
          <button key={key} disabled={busy} aria-pressed={!original && mode===key} onClick={()=>{setOriginal(false);setMode(key)}}>{name}</button>)}</div>
        {ai?<label>Ngưỡng chủ thể · {threshold}
          <input type="range" aria-label="Ngưỡng chủ thể" value={threshold} min={10} max={90} disabled={busy||original}
            onChange={e=>setThreshold(+e.target.value)}/></label>:
        <label>Độ nhạy màu · {tolerance}
          <input type="range" min={1} max={100} value={tolerance} disabled={busy||original}
            aria-label="Độ nhạy màu" onChange={e=>setTolerance(+e.target.value)}/></label>}
        {mode!=='sample' && <label>Cỡ cọ · {radius}
          <input type="range" min={1} max={18} step={0.5} value={radius} disabled={busy||original}
            aria-label="Cỡ cọ" onChange={e=>setRadius(+e.target.value)}/></label>}
        <div className="studio-line">
          <button disabled={busy || !strokes.length} onClick={()=>{setOriginal(false);setStrokes(l=>l.slice(0,-1))}}>Lùi nét cọ</button>
          <button disabled={busy} onClick={reset}>Đặt lại</button>
        </div>
        <button className="btn btn-outline" aria-pressed={original} disabled={busy} onClick={()=>setOriginal(!original)}>
          {original?'Xem kết quả':'So với ảnh gốc'}</button>
        {error ? <p role="alert">{error}</p> : !pixels ? <p>Đang đọc ảnh…</p> : removed>=.9999 ?
          <p role="alert">Ảnh đã bị xóa hết. Giảm độ nhạy hoặc dùng cọ khôi phục.</p> :
          <p role="status">{removed>0?'Đã tách khoảng '+Math.round(removed*100)+'% diện tích ảnh.':'Chọn một màu nền hoặc dùng cọ xóa.'}</p>}
        <button className="tk-primary" disabled={!pixels||busy||running||removed<=0||removed>=.9999||original} onClick={()=>void apply()}>
          {busy?'Đang tách nền…':'Áp dụng xóa nền'}</button>
      </section>
    </div>
  </Modal>
}
