import { importDesign } from '../io/designs'
import { readTavlaFile } from '../export/tavlaFile'
import { DesignDoc } from '../doc/design'
import * as Y from 'yjs'

export async function openProjectFile(file:File, progress?: (done:number,total:number)=>void){
 if(!file.size||file.size>200*1024*1024)throw Error('Tệp phải nhỏ hơn 200 MiB và có dữ liệu.')
 if(/\.(pdf|pptx)$/i.test(file.name)) {
  const pdf=/\.pdf$/i.test(file.name)
  try {
   if(pdf)return await (await import('../io/pdfImport')).importPdf(file,{editable:true,onProgress:progress})
   return await (await import('../io/pptxImport')).importPptx(file,progress, warnings => window.alert(warnings.join('\n')))
  } catch(e) {
   if(e instanceof Error && e.name==='PasswordException')throw Error('PDF có mật khẩu. Hãy mở khóa tệp rồi thử lại.')
   if(e instanceof Error && e.message.startsWith('Tệp '))throw e
   throw Error('Không nhập được '+(pdf?'PDF':'PowerPoint')+'. Hãy kiểm tra tệp và lưu lại dưới dạng '+(pdf?'.pdf.':'.pptx.'))
  }
 }
 if(/\.json$/i.test(file.name))return (await import('./import-a02')).importA02(file)
 const bytes=new Uint8Array(await file.arrayBuffer())
 let parsed:ReturnType<typeof readTavlaFile>
 try{parsed=readTavlaFile(bytes)}catch{throw Error('Cấu trúc tệp dự án bị hỏng.')}
 if(!parsed?.update.length)throw Error('Hãy chọn tệp .takidesign, .opentempl hoặc .taki.json.')
 const doc=new DesignDoc()
 try{
  Y.applyUpdate(doc.ydoc,parsed.update)
  const {meta,pageOrder,pages,elements}=doc.snapshot
  if(!Number.isFinite(meta.width)||!Number.isFinite(meta.height)||meta.width<=0||meta.height<=0||meta.width>15000||meta.height>15000||!pageOrder.length||pageOrder.length>250||Object.keys(elements).length>100000)throw Error()
  if(meta.takiStaff){
    const edition=meta.takiStaff
    if(!Number.isSafeInteger(edition.revision)||edition.revision<1||typeof edition.sourceId!=='string'||!Array.isArray(edition.fields)||!edition.fields.length)throw Error()
    const ids=new Set<string>()
    for(const f of edition.fields){
      if(!f||!['text','image'].includes(f.kind)||typeof f.label!=='string'||!f.label.trim()||typeof f.id!=='string'||ids.has(f.id)||elements[f.id]?.type!==f.kind)throw Error()
      if(f.size!==undefined&&(!Number.isFinite(f.size)||f.size<=0))throw Error()
      ids.add(f.id)
    }
  }
  if(new Set(pageOrder).size!==pageOrder.length)throw Error()
  for(const id of pageOrder){
    const page=pages[id]
    if(typeof id!=='string'||!page||!Array.isArray(page.elementIds)||new Set(page.elementIds).size!==page.elementIds.length)throw Error()
    for(const key of page.elementIds){
      const el=elements[key]
      if(!el||![el.x,el.y,el.w,el.h].every(Number.isFinite))throw Error()
      if(el.type==='image'&&el.assetId&&!doc.assets.has(el.assetId))throw Error()
    }
  }
 }catch{throw Error('Không thể đọc các trang trong dự án này.')}finally{doc.destroy()}
 return importDesign(file)
}
