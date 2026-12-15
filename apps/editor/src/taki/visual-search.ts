import {catalog,type Card} from './catalog-index'

export type VisualMode='balanced'|'color'|'layout'
export type Signature={colors:number[];light:number[];hist:number[];mean:number;ratio:number}
export function describePixels(rgb:Uint8Array,ratio:number):Signature{
  if(rgb.length!==768||!Number.isFinite(ratio)||ratio<=0)throw Error('Dữ liệu ảnh mẫu không hợp lệ.')
  const colors=Array.from(rgb,v=>v/255)
  const light:number[]=[],hist=Array<number>(64).fill(0)
  for(let i=0;i<rgb.length;i+=3){
    const [r,g,b]=[colors[i],colors[i+1],colors[i+2]]
    light.push(.299*r+.587*g+.114*b)
    hist[(rgb[i]>>6)*16+(rgb[i+1]>>6)*4+(rgb[i+2]>>6)]+=1/256
  }
  const mean=light.reduce((a,b)=>a+b,0)/light.length
  return {colors,light,hist,mean,ratio}
}

export function distance(a:Signature,b:Signature,mode:VisualMode){
  let spatial=0,layout=0,hist=0
  for(let i=0;i<a.colors.length;i++)spatial+=Math.abs(a.colors[i]-b.colors[i])
  for(let i=0;i<a.light.length;i++)layout+=Math.abs((a.light[i]-a.mean)-(b.light[i]-b.mean))
  for(let i=0;i<a.hist.length;i++)hist+=Math.abs(a.hist[i]-b.hist[i])
  spatial/=a.colors.length;layout/=a.light.length;hist/=2
  const ratio=Math.min(1,Math.abs(Math.log(a.ratio/b.ratio)))
  if(mode==='layout')return .77*layout+.20*ratio+.03*spatial
  if(mode==='color')return .70*hist+.30*spatial
  return .38*spatial+.27*layout+.25*hist+.10*ratio
}

type Index=Map<string,Signature>
let pending:Promise<Index>|undefined
async function readIndex(){
  const response=await fetch('./covers/visual-index.json')
  if(!response.ok)throw Error('Không mở được chỉ mục ảnh mẫu. Hãy tải lại kho mẫu.')
  const {version,tiles}=await response.json()
  if(version!==1)throw Error('Chỉ mục ảnh không phù hợp với phiên bản này.')
  return new Map(catalog.map(card=>[card.key,describePixels(Uint8Array.from(atob(tiles[card.key]),v=>v.charCodeAt(0)),card.w/card.h)]))
}
export function visualIndex(){
  return pending??=(readIndex().catch(err=>{pending=undefined;throw err}))
}
export async function readPhoto(file:File){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Chọn ảnh PNG, JPEG hoặc WebP.')
  if(file.size>20*1024*1024)throw Error('Chọn ảnh dưới 20 MiB.')
  const image=await createImageBitmap(file).catch(()=>{throw Error('Không đọc được ảnh này.')})
  try{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=16
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='white';ctx.fillRect(0,0,16,16);ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,16,16)
    const rgba=ctx.getImageData(0,0,16,16).data,rgb=new Uint8Array(768)
    for(let i=0;i<256;i++)rgb.set(rgba.subarray(i*4,i*4+3),i*3)
    return describePixels(rgb,image.width/image.height)
  }finally{image.close()}
}
export function rankPhotos(signature:Signature,index:Index,cards:Card[],mode:VisualMode){
  return cards.map(card=>({card,score:distance(signature,index.get(card.key)!,mode)})).sort((a,b)=>a.score-b.score).map(item=>item.card)
}
