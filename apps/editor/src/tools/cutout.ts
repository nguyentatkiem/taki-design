// Deterministic edge-connected colour keyer. Flooding only contiguous pixels
// keeps similarly coloured highlights and lettering inside an opaque subject.
export type Point = {x:number,y:number}
export type Stroke = {restore:boolean,radius:number,points:Point[]}
export function backgroundMask(data:Uint8ClampedArray,w:number,h:number,tolerance:number,seed?:Point){
  const count=w*h
  if (count<1 || data.length!==count*4) throw Error('Dữ liệu ảnh không hợp lệ.')
  const edge:number[]=[]
  for(let x=0;x<w;x++) edge.push(x,count-w+x)
  for(let y=1;y<h-1;y++) edge.push(y*w,(y+1)*w-1)
  const selected=seed ? Math.min(w-1,Math.max(0,Math.floor(seed.x*w)))+
    Math.min(h-1,Math.max(0,Math.floor(seed.y*h)))*w : undefined
  let r=0,g=0,b=0
  if(selected!==undefined){
    r=data[selected*4]; g=data[selected*4+1]; b=data[selected*4+2]
  }else{
    const bins=new Map<number,number[]>()
    for(const i of edge){
      const k=i*4
      if(data[k+3]<240) continue
      const key=(data[k]>>4)*256+(data[k+1]>>4)*16+(data[k+2]>>4)
      const v=bins.get(key)??[0,0,0,0]
      v[0]++;v[1]+=data[k];v[2]+=data[k+1];v[3]+=data[k+2]
      bins.set(key,v)
    }
    const peak=[...bins.values()].sort((a,b)=>b[0]-a[0])[0]
    if(!peak) return new Uint8ClampedArray(count).fill(255)
    r=peak[1]/peak[0];g=peak[2]/peak[0];b=peak[3]/peak[0]
  }
  const alpha=new Uint8ClampedArray(count).fill(255)
  const seen=new Uint8Array(count)
  const queue=new Uint32Array(count)
  const inner=Math.max(1,tolerance*1.65)
  const outer=inner+Math.min(24,inner*.42+3)
  let tail=0
  function visit(i:number){
    if(seen[i]) return
    seen[i]=1
    const k=i*4
    const dr=data[k]-r,dg=data[k+1]-g,db=data[k+2]-b
    const distance=Math.sqrt(.3*dr*dr+.5*dg*dg+.2*db*db)
    if(distance>=outer || data[k+3]===0) return
    alpha[i]=255*(distance-inner)/(outer-inner)
    if(distance<=inner) queue[tail++]=i
  }
  if(selected!==undefined) visit(selected)
  else for(const i of edge) visit(i)
  for(let head=0;head<tail;head++){
    const i=queue[head]
    if(i>=w)visit(i-w)
    if(i<count-w)visit(i+w)
    if(i%w!==0)visit(i-1)
    if(i%w!==w-1)visit(i+1)
  }
  return alpha
}

export function drawCutout(source:ImageData,mask:Uint8ClampedArray,strokes:Stroke[],canvas:HTMLCanvasElement){
  const {width:w,height:h}=source
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  const layer=ctx.createImageData(w,h)
  for(let i=0;i<w*h;i++) layer.data[4*i+3]=mask[i]
  ctx.putImageData(layer,0,0)
  ctx.lineCap='round';ctx.lineJoin='round'
  for(const stroke of strokes){
    ctx.globalCompositeOperation=stroke.restore?'source-over':'destination-out'
    ctx.lineWidth=2*stroke.radius*Math.min(w,h)
    ctx.beginPath()
    const p=stroke.points[0]
    ctx.moveTo(p.x*w,p.y*h)
    ctx.lineTo(p.x*w+.001,p.y*h)
    for(const next of stroke.points)ctx.lineTo(next.x*w,next.y*h)
    ctx.stroke()
  }
  const pixels=ctx.getImageData(0,0,w,h)
  let before=0,after=0
  for(let i=0;i<w*h*4;i+=4){
    pixels.data[i]=source.data[i]; pixels.data[i+1]=source.data[i+1]; pixels.data[i+2]=source.data[i+2]
    before+=source.data[i+3]
    pixels.data[i+3]*=source.data[i+3]/255
    after+=pixels.data[i+3]
  }
  ctx.putImageData(pixels,0,0)
  return before ? 1-after/before : 0
}
export function readPixels(image:ImageBitmap,max:number) {
  const scale=Math.min(1,max/Math.max(image.width,image.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(image.width*scale))
  canvas.height=Math.max(1,Math.round(image.height*scale))
  const ctx=canvas.getContext('2d')!
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
  canvas.width=canvas.height=0
  return pixels
}
