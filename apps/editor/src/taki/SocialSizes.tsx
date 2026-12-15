import {useEffect,useRef,useState} from 'react'
import {useEditor} from '../editor/Editor'
import {DesignDoc} from '../doc/design'
import {FORMATS} from '../doc/formats'
import {campaignFormat} from './assistant/formats'
import {FormatPreview} from './assistant/FormatPreview'
import {renderPageBlob} from '../export/render'
import {writeTavlaFile} from '../export/tavlaFile'
import {download} from './download'
const choices=[['ig-square','Bài vuông'],['ig-post','Bài dọc'],['story','Story'],['yt-thumb','Ảnh YouTube'],['fb-cover','Bìa Facebook']]
export function SocialSizes(){
  const editor=useEditor()
  const [preview,setPreview]=useState(false)
  const [selected,setSelected]=useState(['ig-square','story'])
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('')
  const controller=useRef<AbortController|null>(null)
  useEffect(()=>()=>controller.current?.abort(),[])
  async function run(){
    if(controller.current)return
    const job=new AbortController()
    controller.current=job;setBusy(true);setMessage('')
    try{
      const {default:Zip}=await import('jszip')
      const archive=new Zip()
      const snap=editor.doc.toSnapshot(),assets=[...editor.doc.assets.values()]
      let bytes=0
      function add(path:string,file:Blob){
        bytes+=file.size
        if(bytes>200*1024*1024)throw Error('Gói vượt 200 MiB. Hãy chọn ít khổ hơn.')
        archive.file(path,file)
      }
      for(const key of selected){
        const format=FORMATS.find(f=>f.id===key)!
        const next=campaignFormat(snap,key,format.width,format.height,id=>editor.doc.getAsset(id))
        next.meta={...next.meta,title:snap.meta.title+' · '+format.width+' × '+format.height,formatId:key}
        const copy=new DesignDoc()
        try{
          copy.load(next,assets)
          add(key+'/thiet-ke.takidesign',await writeTavlaFile(copy))
          for(const [i,id] of next.pageOrder.entries()){
            job.signal.throwIfAborted()
            if(next.pages[id].hidden)continue
            setMessage(format.width+' × '+format.height+' · Trang '+(i+1)+' / '+next.pageOrder.length)
            add(key+'/trang-'+(i+1)+'.png',await renderPageBlob(copy,next,id,{type:'png',scale:1}))
          }
        }finally{copy.destroy()}
      }
      const blob=await archive.generateAsync({type:'blob'})
      job.signal.throwIfAborted()
      if(await download(blob,snap.meta.title+'-nhieu-kho.zip'))setMessage('Đã xuất '+selected.length+' khổ.')
    }catch(err){setMessage(job.signal.aborted?'Đã hủy xuất.':err instanceof Error?err.message:'Chưa xuất được tệp.')}
    finally{controller.current=null;setBusy(false)}
  }
  return <section className="social-sizes"><h4>Xuất nhiều khổ cùng lúc</h4>
    <button aria-expanded={preview} onClick={()=>setPreview(!preview)}>Xem và chỉnh từng khổ</button>
    {preview&&<FormatPreview formats={choices}/>}
    {choices.map(([id,name])=><label key={id}><input type="checkbox" checked={selected.includes(id)} disabled={busy}
      onChange={()=>setSelected(prev=>prev.includes(id)?prev.filter(k=>k!==id):[...prev,id])}/>{name}</label>)}
    <p>Mỗi khổ gồm ảnh PNG các trang đang hiện và một tệp dự án chỉnh sửa được.</p>
    <button className="tk-primary" disabled={busy||!selected.length} onClick={()=>void run()}>Xuất ZIP nhiều khổ</button>
    {busy&&<button onClick={()=>controller.current?.abort()}>Hủy xuất</button>}
    <small role="status">{message}</small></section>
}
