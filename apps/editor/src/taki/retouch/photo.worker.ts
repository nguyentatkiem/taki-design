import { inpaint } from '../../vendor/canvix/src/lib/inpaint'
import { lanczosUpscale } from '../../vendor/canvix/src/lib/upscale'
import type { Stroke } from '../../tools/cutout'
import { canEnlarge, type Request, type Result } from './types'

function drawing(w:number,h:number){
  const canvas=new OffscreenCanvas(w,h)
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  if(!ctx)throw Error('Trình duyệt không mở được vùng vẽ.')
  return {canvas,ctx}
}

// Process only the painted rectangle with a margin of real background around it.
// On very large selections the fill is estimated at a lower resolution and
// composited with the full-size mask, leaving every unpainted pixel alone.
function erase(bitmap:ImageBitmap,strokes:Stroke[]){
  const {width:w,height:h}=bitmap
  let left=w,top=h,right=0,bottom=0
  for(const s of strokes){
    if(s.restore)continue
    const radius=s.radius*Math.min(w,h)
    for(const p of s.points){
      left=Math.min(left,p.x*w-radius);top=Math.min(top,p.y*h-radius)
      right=Math.max(right,p.x*w+radius);bottom=Math.max(bottom,p.y*h+radius)
    }
  }
  if(right<=left||bottom<=top)throw Error('Hãy tô lên vật thể cần xóa.')
  const margin=Math.max(32,Math.ceil(Math.max(right-left,bottom-top)*.12))
  const x=Math.max(0,Math.floor(left)-margin),y=Math.max(0,Math.floor(top)-margin)
  const rw=Math.min(w,Math.ceil(right)+margin)-x,rh=Math.min(h,Math.ceil(bottom)+margin)-y
  const mask=drawing(rw,rh)
  mask.ctx.lineCap='round';mask.ctx.lineJoin='round'
  for(const s of strokes){
    if(!s.points.length)continue
    mask.ctx.globalCompositeOperation=s.restore?'destination-out':'source-over'
    const start=s.points[0],radius=s.radius*Math.min(w,h)
    mask.ctx.lineWidth=radius*2
    mask.ctx.beginPath()
    if(s.points.length===1){
      mask.ctx.arc(start.x*w-x,start.y*h-y,radius,0,2*Math.PI);mask.ctx.fill()
    }else{
      mask.ctx.moveTo(start.x*w-x,start.y*h-y)
      for(const p of s.points.slice(1))mask.ctx.lineTo(p.x*w-x,p.y*h-y)
      mask.ctx.stroke()
    }
  }
  const scale=Math.min(1,Math.sqrt(1_600_000/(rw*rh)))
  const sw=Math.max(1,Math.round(rw*scale)),sh=Math.max(1,Math.round(rh*scale))
  const smallMask=scale===1?mask:drawing(sw,sh)
  if(scale!==1)smallMask.ctx.drawImage(mask.canvas,0,0,sw,sh)
  const selection=smallMask.ctx.getImageData(0,0,sw,sh)
  let selected=0
  for(let i=3;i<selection.data.length;i+=4)if(selection.data[i]>=128)selected++
  if(!selected)throw Error('Chưa có vùng nào để xóa. Hãy tô lại vật thể.')
  if(selected===sw*sh)throw Error('Hãy để lại một phần nền quanh vật thể để phục hồi.')
  const work=drawing(sw,sh)
  work.ctx.drawImage(bitmap,x,y,rw,rh,0,0,sw,sh)
  const output=inpaint(work.ctx.getImageData(0,0,sw,sh),selection)
  const filled=work.ctx.createImageData(sw,sh)
  filled.data.set(output.data);work.ctx.putImageData(filled,0,0)

  const result=drawing(w,h)
  result.ctx.drawImage(bitmap,0,0)
  const patch=scale===1?work:drawing(rw,rh)
  if(scale!==1)patch.ctx.drawImage(work.canvas,0,0,rw,rh)
  // Replace selected pixels rather than painting over them: an opaque object
  // on an otherwise transparent PNG must become transparent again.
  const pixels=result.ctx.getImageData(x,y,rw,rh)
  const candidate=scale===1?filled:patch.ctx.getImageData(0,0,rw,rh)
  const fullMask=scale===1?selection:mask.ctx.getImageData(0,0,rw,rh)
  for(let i=0;i<pixels.data.length;i+=4){
    if(fullMask.data[i+3]<128)continue
    for(let c=0;c<4;c++)pixels.data[i+c]=candidate.data[i+c]
  }
  result.ctx.putImageData(pixels,x,y)
  return result.canvas
}

self.onmessage=async ({data}:{data:Request})=>{
  let bitmap:ImageBitmap|undefined
  try{
    bitmap=await createImageBitmap(data.blob)
    const {width:w,height:h}=bitmap
    if(w*h>40_000_000)throw Error('Ảnh vượt 40 triệu điểm ảnh.')
    let canvas:OffscreenCanvas
    if(data.operation.kind==='enlarge'){
      const factor=data.operation.factor
      if(!canEnlarge(w,h,factor))throw Error('Kích thước đầu ra vượt giới hạn. Hãy chọn hệ số nhỏ hơn.')
      const source=drawing(w,h)
      source.ctx.drawImage(bitmap,0,0)
      const output=lanczosUpscale(source.ctx.getImageData(0,0,w,h),factor)
      const dest=drawing(output.width,output.height)
      dest.ctx.putImageData(new ImageData(new Uint8ClampedArray(output.data),output.width,output.height),0,0)
      canvas=dest.canvas
    }else canvas=erase(bitmap,data.operation.strokes)
    const result:Result={blob:await canvas.convertToBlob({type:'image/png'}),width:canvas.width,height:canvas.height}
    self.postMessage({result})
  }catch(e){self.postMessage({error:e instanceof Error?e.message:'Không xử lý được ảnh.'})}
  finally{bitmap?.close()}
}
