export function inferSubject(image:ImageBitmap,signal:AbortSignal):Promise<Uint8ClampedArray>{
  return new Promise((resolve,reject)=>{
    const tile=document.createElement('canvas')
    tile.width=tile.height=320
    const ctx=tile.getContext('2d')!
    ctx.fillStyle='#ffffff'
    ctx.fillRect(0,0,320,320)
    ctx.drawImage(image,0,0,320,320)
    const rgba=ctx.getImageData(0,0,320,320).data
    const worker=new Worker(new URL('./subject.worker.ts',import.meta.url),{type:'module'})
    const done=(alpha?:Uint8ClampedArray)=>{
      clearTimeout(timer)
      signal.removeEventListener('abort',cancel)
      worker.terminate()
      if(alpha) resolve(alpha)
      else reject(Error('Không tách được bằng AI trên thiết bị này. Có thể dùng chế độ theo màu.'))
    }
    const timer=window.setTimeout(()=>done(),90000)
    const cancel=()=>done()
    signal.addEventListener('abort',cancel,{once:true})
    worker.onmessage=e=>done(e.data.alpha)
    worker.onerror=()=>done()
    worker.postMessage({rgba,model:new URL('./models/u2netp.onnx',document.baseURI).href},[rgba.buffer])
  })
}

// Map the model confidence to a soft matte at the asset's resolution.
export function expandMask(source:Uint8ClampedArray,w:number,h:number,threshold:number){
  const result=new Uint8ClampedArray(w*h)
  const center=threshold*2.55
  for(let y=0;y<h;y++){
    const fy=Math.max(0,(y+.5)*320/h-.5)
    const y0=Math.floor(fy),y1=Math.min(319,y0+1)
    const b=fy-y0
    for(let x=0;x<w;x++){
      const fx=Math.max(0,(x+.5)*320/w-.5)
      const x0=Math.floor(fx),x1=Math.min(319,x0+1),a=fx-x0
      const confidence=(1-b)*((1-a)*source[y0*320+x0]+a*source[y0*320+x1])+
        b*((1-a)*source[y1*320+x0]+a*source[y1*320+x1])
      result[y*w+x]=(confidence-center)*1.55+127.5
    }
  }
  return result
}
