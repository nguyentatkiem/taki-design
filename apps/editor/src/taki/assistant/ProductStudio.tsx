import {useEffect,useRef,useState,type PointerEvent} from 'react'
import {useEditor} from '../../editor/Editor'
import type {ImageElement} from '../../doc/types'
import {backgroundMask,drawCutout,readPixels,type Stroke} from '../../tools/cutout'
import {prepareImage} from '../../io/upload'
import {addUpload} from '../../io/uploads'
import {generateImages,MODELS} from '../../generate/openai'
import {Modal} from '../Modal'
import {external} from './api'

export default function ProductStudio({photo,close}:{photo:ImageElement;close:()=>void}){
 const editor=useEditor(),source=editor.doc.getAsset(photo.takiSourceAssetId)||editor.doc.getAsset(photo.assetId)
 const [pixels,setPixels]=useState<ImageData>(),[background,setBackground]=useState<ImageBitmap>(),[color,setColor]=useState('#E2EEFF')
 const [mode,setMode]=useState('edges'),[original,setOriginal]=useState(false),[restore,setRestore]=useState(false),[shadow,setShadow]=useState(0)
 const [strokes,setStrokes]=useState<Stroke[]>([]),[prompt,setPrompt]=useState(''),[key,setKey]=useState(''),[model,setModel]=useState(MODELS[0].id)
 const [rate,setRate]=useState(''),[budget,setBudget]=useState(''),[count,setCount]=useState(1),[spent,setSpent]=useState(0)
 const [options,setOptions]=useState<Blob[]>([]),[picked,setPicked]=useState(-1),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const canvas=useRef<HTMLCanvasElement>(null),mask=useRef<HTMLCanvasElement|null>(null),image=useRef<ImageBitmap|null>(null)
 const job=useRef<AbortController|null>(null),activeStroke=useRef<Stroke|null>(null),live=useRef(true),change=useRef(0)
 const estimate=Number(rate)*count
 useEffect(()=>{live.current=true;if(!source)return
   let active=true
   createImageBitmap(new Blob([source.bytes as BlobPart],{type:source.mime})).then(b=>{
    if(!active){b.close();return}image.current=b;setPixels(readPixels(b,900))
   }).catch(()=>{if(active)setError('Chưa đọc được ảnh sản phẩm.')})
   return ()=>{active=false;live.current=false;job.current?.abort();image.current?.close()}
 },[source])
 useEffect(()=>()=>background?.close(),[background])
 useEffect(()=>{
   if(!pixels||!canvas.current)return
   const layer=document.createElement('canvas'),alpha=mode==='edges'?backgroundMask(pixels.data,pixels.width,pixels.height,20):new Uint8ClampedArray(pixels.width*pixels.height).fill(255)
   const keep=document.createElement('canvas'),opaque=new ImageData(pixels.width,pixels.height)
   for(let i=3;i<opaque.data.length;i+=4)opaque.data[i]=255
   drawCutout(opaque,alpha,strokes,keep);mask.current=keep
   drawCutout(pixels,alpha,strokes,layer)
   const c=canvas.current;c.width=pixels.width;c.height=pixels.height
   const ctx=c.getContext('2d')!
   if(original){ctx.putImageData(pixels,0,0);return}
   drawBackground(ctx,c.width,c.height)
   drawSubject(ctx,layer,c.width,c.height)
 },[pixels,mode,strokes,background,color,shadow,original])
 function drawBackground(ctx:CanvasRenderingContext2D,w:number,h:number){
   ctx.fillStyle=color;ctx.fillRect(0,0,w,h)
   if(background){const scale=Math.max(w/background.width,h/background.height);ctx.drawImage(background,(w-background.width*scale)/2,(h-background.height*scale)/2,background.width*scale,background.height*scale)}
 }
 function drawSubject(ctx:CanvasRenderingContext2D,layer:HTMLCanvasElement,w:number,h:number){
   ctx.save();ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=shadow*w/900;ctx.shadowOffsetY=shadow*h/1200;ctx.drawImage(layer,0,0,w,h);ctx.restore()
 }
 function point(e:PointerEvent<HTMLCanvasElement>){const b=e.currentTarget.getBoundingClientRect();return {x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height}}
 async function useBackground(blob:Blob,index=-1){
   const version=++change.current
   try{const b=await createImageBitmap(blob)
     if(!live.current||version!==change.current){b.close();return}
     setPicked(index);setBackground(b);setOriginal(false)
   }catch{if(live.current)setError('Ảnh nền chưa đọc được.')}
 }
 async function generate(){
   if(job.current||busy||!prompt.trim()||!key.trim()||!(estimate>0)||!(Number(budget)>=spent+estimate))return
   const controller=new AbortController();job.current=controller;setBusy(true);setError('')
   // Reserve before sending since a canceled request can already have been processed.
   setSpent(v=>v+estimate)
   try{
     const result=await generateImages({prompt:prompt+' Background only. No products, people, logos, lettering or prices.',format:'square',n:count,signal:controller.signal},{key:key.trim(),model,quality:'medium'})
     if(!live.current||controller.signal.aborted)return
     if(!result.length)throw Error('Dịch vụ chưa trả về ảnh nền.')
     setOptions(result);await useBackground(result[0],0)
   }catch(e){if(live.current)setError(controller.signal.aborted?'Đã hủy lượt tạo nền.':(e as Error).message)}finally{job.current=null;if(live.current)setBusy(false)}
 }
 async function apply(){
   const img=image.current,alpha=mask.current;if(!source||!img||!alpha||busy||original)return
   setBusy(true);setError('')
   try{
     const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d')!
     const product=document.createElement('canvas');product.width=c.width;product.height=c.height;const fg=product.getContext('2d')!
     fg.drawImage(img,0,0);fg.globalCompositeOperation='destination-in';fg.drawImage(alpha,0,0,c.width,c.height)
     drawBackground(ctx,c.width,c.height);drawSubject(ctx,product,c.width,c.height)
     const blob=await new Promise<Blob>((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('Không kết xuất được ảnh.')),'image/png'))
     const asset=await prepareImage(blob,source.name.replace(/\.[^.]+$/,'')+' - studio.png')
     if(!live.current)return
     const current=editor.s.elements[photo.id];if(current?.type!=='image'||current.assetId!==photo.assetId||current.hidden||current.locked)throw Error('Ảnh đã thay đổi. Hãy mở lại Studio.')
     await addUpload(asset)
     if(!live.current||editor.s.elements[photo.id]!==current)throw Error('Lớp ảnh đã đổi. Kết quả đã lưu trong Tải lên.')
     editor.doc.undo.stopCapturing();editor.doc.addAsset(asset);editor.update(photo.id,{assetId:asset.id,takiSourceAssetId:source.id});editor.doc.undo.stopCapturing();editor.toast('Đã thay nền và lưu ảnh vào kho.');close()
   }catch(e){if(live.current)setError((e as Error).message)}finally{if(live.current)setBusy(false)}
 }
 return <Modal wide title="Studio ảnh sản phẩm" onClose={close}><div className="ai-grid" onPaste={e=>{
   const file=Array.from(e.clipboardData.files).find(f=>['image/jpeg','image/png','image/webp'].includes(f.type))
   if(file){e.preventDefault();void useBackground(file)}
 }}><section className="tk-form">
  <label>Vùng thay nền<select value={mode} onChange={e=>setMode(e.target.value)}><option value="edges">Nền liền màu ở mép ảnh</option><option value="manual">Chỉ vùng tô hoặc trong suốt</option></select></label>
  <label>Cọ trên ảnh<select value={restore?'keep':'erase'} onChange={e=>setRestore(e.target.value==='keep')}><option value="erase">Tô vùng thay nền</option><option value="keep">Bảo vệ sản phẩm</option></select></label>
  <button disabled={!strokes.length} onClick={()=>setStrokes(s=>s.slice(0,-1))}>Hoàn tác nét cọ</button>
  <label>Màu nền<input type="color" value={color} onChange={e=>{++change.current;setColor(e.target.value);setBackground(undefined);setPicked(-1);setOriginal(false)}}/></label>
  <label>Ảnh nền từ máy hoặc ChatGPT (có thể dán ảnh)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void useBackground(f)}}/></label>
  <label>Bóng đổ<input type="range" min="0" max="45" value={shadow} onChange={e=>setShadow(+e.target.value)}/></label>
  <label>Mô tả phông nền<textarea maxLength={1200} value={prompt} onChange={e=>setPrompt(e.target.value)}/></label>
  <button onClick={()=>{if(prompt)void navigator.clipboard.writeText(prompt).catch(()=>setError('Hãy sao chép mô tả rồi dán vào ChatGPT.'));void external('openChat')}}>Mở ChatGPT để tạo nền</button>
  <details><summary>Sinh nền trong TAKI bằng API tính phí</summary><div className="tk-form">
   <label>API key cho lần mở Studio này<input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)}/></label>
   <label>Mô hình tạo nền<select value={model} onChange={e=>setModel(e.target.value)}>{MODELS.map(m=><option key={m.id} value={m.id}>{m.id}</option>)}</select></label>
   <label>Số nền<select value={count} onChange={e=>setCount(+e.target.value)}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>
   <label>Ước tính USD mỗi nền (tự nhập)<input type="number" min=".001" step="any" value={rate} onChange={e=>setRate(e.target.value)}/></label>
   <label>Ngân sách dự kiến cho phiên (USD)<input type="number" min=".001" step="any" value={budget} onChange={e=>setBudget(e.target.value)}/></label>
   <small>Chỉ gửi mô tả nền. Dự trù lượt này {estimate.toFixed(3)} USD, đã dành {spent.toFixed(3)} USD. Số thực do OpenAI tính.</small>
   <button disabled={busy||!key.trim()||!prompt.trim()||!(estimate>0)||Number(budget)<spent+estimate} onClick={()=>void generate()}>Tạo {count} nền bằng API</button>
   {job.current&&<button onClick={()=>job.current?.abort()}>Hủy tạo nền</button>}</div></details>
 </section><section className="ai-paper">
  <canvas ref={canvas} aria-label="Tô vùng thay nền" style={{width:'100%',touchAction:'none'}} onPointerDown={e=>{if(original||busy)return;e.currentTarget.setPointerCapture(e.pointerId);const stroke={restore,radius:.03,points:[point(e)]};activeStroke.current=stroke;setStrokes(s=>[...s,stroke])}}
    onPointerMove={e=>{const stroke=activeStroke.current;if(!stroke)return;stroke.points.push(point(e));setStrokes(s=>[...s])}}
    onPointerUp={()=>{activeStroke.current=null}} onPointerCancel={()=>{activeStroke.current=null}}/>
  {options.length>0&&<div>{options.map((b,i)=><button key={i} aria-pressed={picked===i} onClick={()=>void useBackground(b,i)}>Nền {i+1}</button>)}</div>}
  <label><input type="checkbox" checked={original} onChange={e=>setOriginal(e.target.checked)}/>So với ảnh gốc</label>
  <button className="tk-primary" disabled={original||busy||!pixels} onClick={()=>void apply()}>Áp dụng và lưu vào kho ảnh</button>{error&&<p role="alert">{error}</p>}
 </section></div></Modal>
}
