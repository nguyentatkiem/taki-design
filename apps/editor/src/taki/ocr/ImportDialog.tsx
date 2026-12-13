import { useEffect, useRef, useState } from 'react'
import { Modal } from '../Modal'
import { Review } from './Review'
import { convertScan, createScanSession, processingScale, type Converted, type Region, type Scan } from './recognize'
import { importPdf } from '../../io/pdfImport'
import { createDesign } from '../../io/designs'
import { newId } from '../../doc/design'
import { makeImage } from '../../doc/factory'
import type { Asset, Element, ImageElement } from '../../doc/types'
import type { Editor } from '../../editor/Editor'
import { elementSvg, rasterize } from '../../export/render'
import './ocr.css'

type Source = {editor:Editor; photo:ImageElement}
type Props = {close:()=>void; open?:(id:string)=>void; source?:Source}

async function asLayers(result:Converted,w:number,h:number){
  const asset:Asset={id:newId(),name:'Nền sau khi tách chữ',mime:result.background.type,width:result.width,
    height:result.height,bytes:new Uint8Array(await result.background.arrayBuffer())}
  const elements:Element[]=[makeImage({assetId:asset.id,w,h,name:'Nền ảnh',locked:true}),...result.texts]
  return {asset,elements}
}

export default function ImportDialog({close,open,source}:Props){
  const [file,setFile]=useState<File>()
  const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('')
  const [review,setReview]=useState<{scan:Scan;label:string}|null>(null)
  const answer=useRef<((r:Region[])=>void)|null>(null)
  const run=useRef<AbortController|null>(null),committing=useRef(false),mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;run.current?.abort()}},[])
  function dismiss(){if(committing.current)return;run.current?.abort();close()}
  async function start(){
    if(run.current||(!file&&!source))return
    const controller=new AbortController(),signal=controller.signal
    run.current=controller
    setError('');setBusy(true);setStatus('Đang mở tệp…')
    const session=createScanSession(signal,s=>{if(!signal.aborted)setStatus(s)})
    const commit=()=>{signal.throwIfAborted();committing.current=true;setStatus('Đang lưu thiết kế…')}
    async function scanPage(input:HTMLCanvasElement|ImageBitmap,w:number,h:number,label:string):Promise<Converted|null>{
      const scan=await session.detect(input,input.width,input.height)
      try{
        signal.throwIfAborted()
        const regions=await new Promise<Region[]>((resolve,reject)=>{
          const cancel=()=>reject(signal.reason)
          signal.addEventListener('abort',cancel,{once:true})
          answer.current=rows=>{signal.removeEventListener('abort',cancel);answer.current=null;resolve(rows)}
          setReview({scan,label})
        })
        setReview(null);setStatus('Đang phục hồi nền và tạo lớp chữ…')
        return await convertScan(scan,regions,w,h,signal)
      }finally{answer.current=null;URL.revokeObjectURL(scan.preview);scan.canvas.width=1}
    }
    try{
      if(source){
        const {editor,photo}=source
        const current=()=>editor.s.elements[photo.id]
        const page=editor.s.elementPage[photo.id],signature=JSON.stringify(current())
        if(photo.locked||current()?.type!=='image'||!page)throw Error('Hãy chọn ảnh đã mở khóa.')
        const {svg,box}=await elementSvg(editor.doc,editor.doc.toSnapshot(),photo.id)
        const scale=2*processingScale(2*box.w,2*box.h)
        const canvas=await rasterize(svg,box.w,box.h,scale)
        const result=await scanPage(canvas,box.w,box.h,'Ảnh đang chọn');canvas.width=1
        if(result){
          const {asset,elements}=await asLayers(result,box.w,box.h)
          if(page!==editor.state.activePageId||page!==editor.s.elementPage[photo.id]||JSON.stringify(current())!==signature)
            throw Error('Lớp ảnh đã thay đổi. Hãy chọn lại ảnh rồi thử lại.')
          commit()
          const at=editor.s.pages[page].elementIds.indexOf(photo.id)
          asset.credit=editor.doc.getAsset(photo.assetId)?.credit
          editor.doc.undo.stopCapturing()
          editor.doc.transact(()=>{
            editor.doc.addAsset(asset);editor.doc.deleteElements([photo.id])
            elements.forEach((el,i)=>editor.doc.addElement(page,{...el,x:el.x+box.x,y:el.y+box.y,groupId:photo.groupId},at+i))
          })
          editor.doc.undo.stopCapturing()
          editor.select([result.texts[0].id],{expandGroups:false})
          editor.ui.set({panel:'text'})
          editor.toast('Đã tách '+result.texts.length+' vùng chữ. Hoàn tác để lấy lại ảnh.')
        }
        close()
      }else if(file){
        if(!file.size||file.size>200*1024*1024)throw Error('Chọn tệp có dữ liệu và nhỏ hơn 200 MiB.')
        if(/\.pdf$/i.test(file.name)||file.type==='application/pdf'){
          const id=await importPdf(file,{editable:true,signal,onCommit:commit,onProgress:(page,total)=>setStatus('Đã xử lý '+page+' / '+total+' trang'),
            scan:(canvas,w,h,page,total)=>scanPage(canvas,w,h,'Trang '+page+' / '+total)})
          open!(id)
        }else{
          if(!/\.(png|jpe?g|webp)$/i.test(file.name))throw Error('Chọn ảnh PNG, JPEG, WebP hoặc PDF.')
          const bmp=await createImageBitmap(file)
          let data:Converted
          const w=bmp.width,h=bmp.height
          try{
            if(Math.max(w,h)>15000||w*h>40000000)throw Error('Ảnh quá lớn. Hãy giảm kích thước rồi thử lại.')
            const result=await scanPage(bmp,w,h,file.name)
            data=result??{background:file,width:w,height:h,texts:[]}
          }finally{bmp.close()}
          const {asset,elements}=await asLayers(data,w,h)
          const id=newId(),now=Date.now(),title=file.name.replace(/\.[^.]+$/,'')
          commit()
          open!(await createDesign({assets:[asset],snapshot:{
            meta:{id:'',title,width:w,height:h,unit:'px',createdAt:now,updatedAt:now},pageOrder:[id],
            pages:{[id]:{id,name:'',elementIds:elements.map(el=>el.id),notes:'',background:{type:'solid',color:'#FFFFFF'},transition:'none',duration:5}},
            elements:Object.fromEntries(elements.map(el=>[el.id,el]))}}))
        }
      }
    }catch(e){
      if(!signal.aborted)setError(e instanceof Error && e.name==='PasswordException'?'PDF có mật khẩu. Hãy mở khóa tệp rồi thử lại.':
        e instanceof Error?e.message:'Không đọc được tệp. Hãy kiểm tra tài nguyên OCR và thử lại.')
    }finally{
      session.close();run.current=null;committing.current=false
      if(mounted.current){setBusy(false);setReview(null);setStatus('')}
    }
  }
  return <Modal title="Tách chữ từ ảnh và PDF" wide={!!review} onClose={dismiss}>
    {review?<Review key={review.scan.preview} {...review} accept={rows=>answer.current?.(rows)}/>:
      <div className="tk-form">
      {busy?<p role="status">{status}</p>:<>
        {!source&&<label>Ảnh poster hoặc PDF scan<input type="file" accept=".png,.jpg,.jpeg,.webp,.pdf" onChange={e=>{setFile(e.target.files?.[0]);setError('')}}/></label>}
        <p>Bộ đọc tiếng Việt và tiếng Anh chạy trên máy. Anh có thể soát từng dòng trước khi tách chữ khỏi nền.{!source&&' Trang PDF có lớp chữ được nhập trực tiếp.'}</p>
        <button className="tk-primary" disabled={!source&&!file} onClick={()=>void start()}>Nhận dạng chữ</button>
      </>}
      {busy&&!committing.current&&<button onClick={dismiss}>Hủy</button>}
      {error&&<p role="alert">{error}</p>}
    </div>}
  </Modal>
}
