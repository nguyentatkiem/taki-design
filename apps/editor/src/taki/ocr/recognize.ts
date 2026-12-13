import { createLocalReader } from '../../generate/ocrReader'
import { inkColor, type Rect } from '../../generate/localPixels'
import { textEl } from '../../generate/layerText'
import { REVIEW_CONFIDENCE_THRESHOLD } from '../../vendor/canvix/src/lib/magic-layers/types'
import { ensureFont } from '../../fonts/fonts'
import { measureLine } from '../../text/layout'
import type { Worker as Reader } from 'tesseract.js'
import type { TextElement } from '../../doc/types'

export interface Region extends Rect { text:string; selected:boolean; confidence:number; words:Rect[] }
export interface Scan { canvas:OffscreenCanvas; preview:string; regions:Region[] }
export interface Converted { background:Blob; width:number; height:number; texts:TextElement[] }
export const needsReview = (r:Region) => r.confidence < REVIEW_CONFIDENCE_THRESHOLD

export function processingScale(w:number,h:number) {
  return Math.min(1, 3200 / Math.max(w,h), Math.sqrt(4_500_000 / (w*h)))
}

export function createScanSession(signal:AbortSignal, status:(s:string)=>void) {
  let reader:Reader | undefined
  let stopped=false
  let fail:(reason:unknown)=>void = ()=>{}
  const interrupted = new Promise<never>((_,reject)=>{fail=reject})
  // Can also be cancelled while the user is reviewing a page.
  interrupted.catch(()=>{})
  const close=()=>{
    stopped=true
    fail(new DOMException('Đã hủy nhận dạng.','AbortError'))
    if(reader) void reader.terminate()
    reader=undefined
    signal.removeEventListener('abort',close)
  }
  signal.addEventListener('abort',close,{once:true})
  async function detect(input:CanvasImageSource,w:number,h:number):Promise<Scan>{
    signal.throwIfAborted()
    if(!reader){
      status('Đang mở bộ đọc tiếng Việt…')
      const loading=createLocalReader('vie+eng',{
        logger:m=>{if(!stopped && m.status==='recognizing text')status('Đang nhận dạng · '+Math.round(m.progress*100)+'%')},
        errorHandler:()=>fail(Error('Không mở được bộ OCR. Hãy kiểm tra gói tài nguyên rồi thử lại.')),
      },signal).then(async r=>{if(stopped){await r.terminate();signal.throwIfAborted();throw Error('Bộ đọc đã đóng.')} reader=r;return r})
      await Promise.race([loading,interrupted])
    }
    const scale=processingScale(w,h)
    const canvas=new OffscreenCanvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)))
    canvas.getContext('2d',{willReadFrequently:true})!.drawImage(input,0,0,canvas.width,canvas.height)
    const blob=await canvas.convertToBlob({type:'image/png'})
    const {data}=await Promise.race([reader!.recognize(blob,{}, {blocks:true}),interrupted])
    signal.throwIfAborted()
    const rect=(b:{x0:number;y0:number;x1:number;y1:number}):Rect=>({x:b.x0,y:b.y0,w:b.x1-b.x0,h:b.y1-b.y0})
    const regions:Region[]=[]
    for(const block of data.blocks??[])for(const para of block.paragraphs)for(const line of para.lines){
      const text=line.text.trim().normalize('NFC')
      if(!text || line.bbox.x1<=line.bbox.x0 || line.bbox.y1<=line.bbox.y0)continue
      const confidence=line.confidence/100
      regions.push({...rect(line.bbox),text,confidence,selected:confidence>=REVIEW_CONFIDENCE_THRESHOLD,words:line.words.map(word=>rect(word.bbox))})
    }
    return {canvas,regions,preview:URL.createObjectURL(blob)}
  }
  return {detect,close}
}

async function restore(pixels:ImageData,boxes:Rect[],signal:AbortSignal):Promise<ImageData>{
  signal.throwIfAborted()
  const worker=new Worker(new URL('./restore.worker.ts',import.meta.url),{type:'module'})
  let cancel:()=>void
  try{
    return await new Promise<ImageData>((resolve,reject)=>{
      cancel=()=>reject(signal.reason)
      signal.addEventListener('abort',cancel,{once:true})
      worker.onmessage=e=>resolve(e.data)
      worker.onerror=()=>reject(Error('Không phục hồi được vùng nền đã chọn.'))
      worker.postMessage({pixels,boxes},[pixels.data.buffer])
    })
  }finally{worker.terminate();signal.removeEventListener('abort',cancel!)}
}

export async function convertScan(scan:Scan, regions:Region[],w:number,h:number,signal:AbortSignal):Promise<Converted|null>{
  const selected=regions.filter(r=>r.selected && r.text.trim())
  if(!selected.length)return null
  const {canvas}=scan
  const ctx=canvas.getContext('2d')!
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
  await Promise.all([ensureFont('Inter',500),ensureFont('Inter',700)])
  signal.throwIfAborted()
  const largest=Math.max(...selected.map(r=>r.h))
  const texts=selected.map(r=>{
    const upper=r.text===r.text.toLocaleUpperCase('vi')
    const t=textEl({...r,upper:false,color:inkColor(pixels,r),align:'left',role:r.h===largest?'headline':'details',
      fontSize:r.h/(upper ? 0.94 : 1.04)},null,w/canvas.width,h/canvas.height)
    t.fontFamily='Inter'
    t.name=r.text.slice(0,48)
    t.w=Math.max(1,Math.min(t.w,w-t.x))
    const measured=measureLine(t)
    if(measured>t.w-1)t.fontSize=Math.max(1,t.fontSize*Math.max(1,t.w-1)/measured)
    // Keep recognized case literal, so later edits can freely mix upper/lower case.
    t.uppercase=false
    return t
  })
  const fixed=await restore(pixels,selected.flatMap(r=>r.words.length?r.words:[r]),signal)
  ctx.putImageData(fixed,0,0)
  return {background:await canvas.convertToBlob({type:'image/png'}),width:canvas.width,height:canvas.height,texts}
}
