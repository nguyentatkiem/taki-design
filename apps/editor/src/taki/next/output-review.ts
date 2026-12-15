import jsQR from 'jsqr'
import type {Table} from '../batch/data'
import {createScanSession} from '../ocr/recognize'
export const fieldLabels={name:'Tên',sku:'Mã sản phẩm',price:'Giá',qr:'Mã QR'}
export type Bindings=Partial<Record<keyof typeof fieldLabels|'file',string>>
export type Finding={file:string;line:number;field:string;expected:string;observed:string;ok:boolean}
const token=(s:string)=>s.normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/gu,' ').trim()
export function containsPrinted(text:string,value:string,field:'name'|'price'|'sku'){
 const hay=token(text),needle=token(value)
 if(!needle)return false
 let at=hay.indexOf(needle)
 while(at>=0){
   const after=hay.slice(at+needle.length),before=hay.slice(0,at)
   const adjacent=field==='sku'?/[\p{L}\p{N}_-]/u:/[\p{L}\p{N}]/u
   if(!adjacent.test(before.slice(-1))&&!adjacent.test(after.slice(0,1))&&!(field==='price'&&(/^([.,]\d)/.test(after)||/\d[.,]$/.test(before))))return true
   at=hay.indexOf(needle,at+1)
 }
 return false
}
export function decodeCodes(canvas:HTMLCanvasElement){
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!,im=ctx.getImageData(0,0,canvas.width,canvas.height),codes:string[]=[]
 for(let i=0;i<8;i++){
   const qr=jsQR(im.data,im.width,im.height)
   if(!qr)break
   codes.push(qr.data)
   const p=[qr.location.topLeftCorner,qr.location.topRightCorner,qr.location.bottomLeftCorner,qr.location.bottomRightCorner]
   const x=Math.max(0,Math.floor(Math.min(...p.map(q=>q.x)))-1),end=Math.min(im.width,Math.ceil(Math.max(...p.map(q=>q.x)))+1)
   for(let y=Math.max(0,Math.floor(Math.min(...p.map(q=>q.y)))-1);y<Math.min(im.height,Math.ceil(Math.max(...p.map(q=>q.y)))+1);y++)im.data.fill(255,(y*im.width+x)*4,(y*im.width+end)*4)
 }
 return codes
}
function pageCanvas(w:number,h:number,up=1){
 const k=Math.min(up,2400/Math.max(w,h),Math.sqrt(4500000/(w*h)))
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k))
 return {canvas,k}
}
async function* pages(files:File[],signal:AbortSignal):AsyncGenerator<{file:string,canvas:HTMLCanvasElement}>{
 const ordered=[...files].sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}))
 async function raster(blob:Blob){
   const img=await createImageBitmap(blob)
   try{const {canvas}=pageCanvas(img.width,img.height),ctx=canvas.getContext('2d',{willReadFrequently:true})!
     ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas}finally{img.close()}
 }
 for(const f of ordered){signal.throwIfAborted()
   if(f.size>256*1024*1024)throw Error('Hãy chia tệp lớn hơn 256 MiB trước khi kiểm tra.')
   if(/\.pdf$/i.test(f.name)){
     const pdfjs=await import('pdfjs-dist');pdfjs.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
     const resources=new URL('./pdf-resources/',document.baseURI).href
     const task=pdfjs.getDocument({data:new Uint8Array(await f.arrayBuffer()),standardFontDataUrl:resources+'standard_fonts/',cMapUrl:resources+'cmaps/',cMapPacked:true,wasmUrl:resources+'wasm/',iccUrl:resources+'iccs/'})
     try{const pdf=await task.promise
       for(let i=1;i<=pdf.numPages;i++){signal.throwIfAborted();const p=await pdf.getPage(i)
         const vp=p.getViewport({scale:1}),{k,canvas}=pageCanvas(vp.width,vp.height,2.5)
         try{await p.render({canvas,viewport:p.getViewport({scale:k})}).promise;yield {file:f.name+'#'+i,canvas}}finally{p.cleanup()}
       }
     }finally{await task.destroy()}
   }else if(/\.zip$/i.test(f.name)){
     const {default:Zip}=await import('jszip'),zip=await Zip.loadAsync(f)
     const entries=zip.file(/\.png$/i).sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}))
     if(!entries.length)throw Error('ZIP không có ảnh PNG.')
     if(entries.length>1000)throw Error('Hãy chia ZIP thành từng nhóm tối đa 1.000 ảnh.')
     for(const entry of entries){signal.throwIfAborted();yield {file:entry.name,canvas:await raster(await entry.async('blob'))}}
   }else if(/\.png$/i.test(f.name))yield {file:f.name,canvas:await raster(f)}
   else throw Error('Hãy chọn PNG, PDF hoặc ZIP chứa PNG.')
 }
}
export async function reviewFiles(files:File[],table:Table,map:Bindings,signal:AbortSignal,status:(s:string)=>void,emit:(r:Finding)=>void){
 const used=new Set<number>(),keys=(Object.keys(fieldLabels) as (keyof typeof fieldLabels)[]).filter(k=>map[k])
 if(!keys.length)throw Error('Hãy nối ít nhất một cột cần đối chiếu.')
 const indexed=new Map<string,number>()
 if(map.file){const col=table.headers.indexOf(map.file)
   table.rows.forEach((row,i)=>{const name=row[col]?.trim();if(!name||indexed.has(name))throw Error('Tên tệp nguồn phải có giá trị và không trùng nhau.');indexed.set(name,i)})
 }
 const session=createScanSession(signal,status)
 let count=0
 try{for await(const {file,canvas} of pages(files,signal)){
   try{
     if(++count>1000)throw Error('Mỗi lượt đối chiếu tối đa 1.000 trang.')
     const row=map.file?indexed.get(file):count-1
     if(row===undefined||row>=table.rows.length||used.has(row)){emit({file,line:0,field:'Tệp dư hoặc trùng',expected:'',observed:file,ok:false});continue}
     used.add(row);const line=table.lines[row],expected=(k:keyof typeof fieldLabels)=>table.rows[row][table.headers.indexOf(map[k]??'')]?.trim()??''
     status('Đang đọc '+file+' · dòng '+line)
     let text='',reliable=''
     if(keys.some(k=>k!=='qr'&&expected(k))){
       const scan=await session.detect(canvas,canvas.width,canvas.height)
       try{text=scan.regions.map(r=>r.text).join(' ');reliable=scan.regions.map(r=>r.confidence>=.70?r.text:' ⸺ ').join(' ')}finally{URL.revokeObjectURL(scan.preview)}
     }
     const qr=map.qr&&expected('qr')?decodeCodes(canvas):[]
     for(const k of keys){
       const value=expected(k),ok=!!value&&(k==='qr'?qr.includes(value):containsPrinted(reliable,value,k))
       emit({file,line,field:fieldLabels[k],expected:value,observed:!value?'Ô nguồn trống':k==='qr'?qr.join(' · ')||'Không đọc được QR':ok?value:text.slice(0,1000)||'Không đọc được chữ',ok})
     }
   }finally{canvas.width=canvas.height=1}
 }
 for(const [i] of table.rows.entries())if(!used.has(i))emit({file:'',line:table.lines[i],field:'Thiếu tệp hoặc trang',expected:map.file?table.rows[i][table.headers.indexOf(map.file)]:'Dòng '+table.lines[i],observed:'',ok:false})
 }finally{session.close()}
}
