import {useEffect,useRef,useState} from 'react'
import {downloadUploadCatalog} from '../taki/batch/upload-catalog'
import {useEditor} from '../editor/Editor'
import {useDoc,useUI} from '../editor/hooks'
import {importFiles,preparePhoto} from '../io/upload'
import {addUpload,getUpload,onUploadsChange,setUploadCampaign,removeUpload,uploadIndex,type UploadInfo} from '../io/uploads'

function UploadTile({item,place,remove}:{item:UploadInfo;place:()=>void;remove:()=>void}) {
  const [url,setUrl]=useState('')
  const [folder,setFolder]=useState(item.campaign??''),[problem,setProblem]=useState('')
  useEffect(()=>setFolder(item.campaign??''),[item.campaign])
  const [copied,setCopied]=useState(false)
  const codeInput=useRef<HTMLInputElement>(null)
  const code='taki:'+item.id
  useEffect(()=>{
    let live=true,preview=''
    getUpload(item.id).then(asset=>{
      if(live&&asset){
        preview=URL.createObjectURL(new Blob([asset.bytes as BlobPart],{type:asset.mime}))
        setUrl(preview)
      }
    }).catch(()=>{})
    return ()=>{live=false;if(preview)URL.revokeObjectURL(preview)}
  },[item.id])
  return <div className="upload-tile">
    <button onClick={place} draggable onDragStart={e=>e.dataTransfer.setData('application/x-tavla-upload',item.id)} aria-label={'Dùng ảnh '+item.name}>
      {url&&<img src={url} alt="" draggable={false}/>}<span>{item.name}</span>
    </button>
    <details className="upload-code" onToggle={e=>{if(!e.currentTarget.open)setCopied(false)}}>
      <summary aria-label={'Mã ảnh '+item.name}>Mã ảnh</summary>
      <input ref={codeInput} readOnly aria-label={'Mã dùng trong Excel · '+item.name} value={code} onFocus={e=>e.currentTarget.select()}/>
      <button onClick={async()=>{
        try{await navigator.clipboard.writeText(code);setCopied(true)}
        catch{codeInput.current?.focus();codeInput.current?.select()}
      }}>{copied?'Đã sao chép':'Sao chép mã'}</button>
    </details>
    <details><summary>{item.campaign||'Xếp vào chiến dịch'}</summary>
      <input aria-label={'Chiến dịch · '+item.name} maxLength={80} list="upload-campaigns" value={folder} onChange={e=>setFolder(e.target.value)}/>
      <button onClick={()=>void setUploadCampaign(item.id,folder).then(()=>setProblem('')).catch(e=>setProblem(e.message))}>Lưu chiến dịch</button>{problem&&<small role="alert">{problem}</small>}</details>
    <button className="upload-remove" aria-label={'Gỡ khỏi kho '+item.name} onClick={remove}>×</button>
  </div>
}

export function UploadLibrary() {
  const editor=useEditor()
  const selected=useUI(s=>s.selection)
  const target=useDoc(s=>selected.length===1?s.elements[selected[0]]:undefined)
  const frame=target?.type==='image'&&!target.locked&&!target.hidden?target:null
  const [group,setGroup]=useState(''),[newGroup,setNewGroup]=useState('')
  const [replace,setReplace]=useState(false)
  const [items,setItems]=useState<UploadInfo[]>([]),[search,setSearch]=useState(''),[limit,setLimit]=useState(16)
  const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[errors,setErrors]=useState<string[]>([])
  const [over,setOver]=useState(false),[revision,refresh]=useState(0)
  const input=useRef<HTMLInputElement>(null),media=useRef<HTMLInputElement>(null),working=useRef(false)
  const [placingMedia,setPlacingMedia]=useState(false)
  useEffect(()=>{
    const update=()=>{if(!working.current)refresh(n=>n+1)}
    const off=onUploadsChange(update)
    window.addEventListener('focus',update)
    return ()=>{off();window.removeEventListener('focus',update)}
  },[])
  useEffect(()=>{
    let live=true
    uploadIndex().then(rows=>{if(live)setItems(rows)}).catch(()=>{if(live)setErrors(['Không mở được kho ảnh trên máy.'])})
    return ()=>{live=false}
  },[revision])
  useEffect(()=>setReplace(false),[frame?.id])
  async function upload(files:File[]) {
    if(!files.length||working.current)return
    working.current=true;setBusy(true);setErrors([])
    let saved=0
    const failed:string[]=[]
    try{
      for(const [i,file] of files.entries()){
        setStatus('Đang nhập '+(i+1)+'/'+files.length+' · '+file.name)
        try{await addUpload(await preparePhoto(file),newGroup);saved++}
        catch(e){failed.push(file.name+' · '+(e instanceof DOMException && e.name==='InvalidStateError'?'Không đọc được dữ liệu ảnh.':e instanceof Error?e.message:'Không đọc được tệp.'))}
      }
      setStatus('Đã lưu '+saved+'/'+files.length+' ảnh vào kho.')
      setErrors(failed)
    }finally{working.current=false;setBusy(false);refresh(n=>n+1)}
  }
  async function place(item:UploadInfo) {
    const page=editor.state.activePageId,frameId=replace?frame?.id:null
    try{
      const asset=await getUpload(item.id)
      if(!asset)throw Error('Ảnh đã được gỡ khỏi kho.')
      if(!page||page!==editor.state.activePageId||editor.doc.ydoc.isDestroyed)throw Error('Trang đã thay đổi. Hãy chọn lại ảnh.')
      const el=frameId?editor.s.elements[frameId]:null
      if(frameId&&(el?.type!=='image'||el.locked||el.hidden||editor.s.elementPage[frameId]!==page))throw Error('Khung ảnh hiện không thể chỉnh sửa.')
      if(!editor.doc.getAsset(asset.id))editor.doc.addAsset(asset)
      if(frameId)editor.replaceImage(frameId,asset.id,asset.width,asset.height)
      else editor.addImageAsset(asset.id,asset.width,asset.height,undefined,false)
      setErrors([])
    }catch(e){setErrors([e instanceof Error?e.message:'Không chèn được ảnh.'])}
  }
  const found=items.filter(a=>(!group||group===a.campaign)&&a.name.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')))
  return <>
    <div className={'dropzone'+(over?' is-over':'')} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={()=>setOver(false)}
      onDrop={e=>{e.preventDefault();setOver(false);void upload(Array.from(e.dataTransfer.files))}}>
      <button className="tk-primary" disabled={busy} onClick={()=>input.current?.click()}>Tải nhiều ảnh lên</button>
      <input hidden ref={input} type="file" multiple aria-label="Tệp ảnh tải lên" accept="image/png,image/jpeg,image/webp"
        onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';void upload(files)}}/>
      <p>Kéo ảnh vào đây để dùng trong các thiết kế trên máy này. PNG, JPEG, WebP · 8 MiB mỗi ảnh.</p>
    </div>
    {status&&<p role="status">{status}</p>}
    {errors.length>0&&<ul role="alert">{errors.map((s,i)=><li key={i}>{s}</li>)}</ul>}
    <button className="btn btn-outline" disabled={placingMedia} onClick={()=>media.current?.click()}>
      {placingMedia?'Đang chèn tệp…':'Chèn SVG, video hoặc âm thanh'}
    </button>
    <input hidden ref={media} type="file" aria-label="Tệp SVG, video hoặc âm thanh" accept=".svg,video/*,audio/*" onChange={async e=>{
      const file=e.target.files?.[0];e.target.value=''
      if(!file)return
      setPlacingMedia(true)
      try{await importFiles(editor,[file],{audioOnPage:true})}
      catch{setErrors(['Không chèn được '+file.name+'.'])}
      finally{setPlacingMedia(false)}
    }}/>
    <datalist id="upload-campaigns">{[...new Set(items.map(i=>i.campaign).filter(Boolean))].map(n=><option value={n} key={n}/>)}</datalist>
    <label>Chiến dịch cho ảnh mới<input maxLength={80} list="upload-campaigns" value={newGroup} onChange={e=>setNewGroup(e.target.value)}/></label>
    <label>Lọc ảnh theo chiến dịch<select value={group} onChange={e=>{setGroup(e.target.value);setLimit(16)}}><option value="">Tất cả chiến dịch</option>{[...new Set(items.map(i=>i.campaign).filter(Boolean))].map(n=><option value={n} key={n}>{n}</option>)}</select></label>
    <label>Tìm trong kho tải lên<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setLimit(16)}}/></label>
    {frame&&<div className="studio-options"><button aria-pressed={!replace} onClick={()=>setReplace(false)}>Chèn lớp mới</button>
      <button aria-pressed={replace} onClick={()=>setReplace(true)}>Thay trong khung đã chọn</button></div>}
    <h4>Ảnh đã tải · {found.length}</h4>
    {items.length>0&&<button onClick={()=>void downloadUploadCatalog(items).catch(()=>setErrors(['Không lưu được danh mục ảnh.']))}>Tải danh mục ảnh CSV</button>}
    <div className="upload-grid">{found.slice(0,limit).map(item=><UploadTile key={item.id} item={item} place={()=>void place(item)}
      remove={()=>void removeUpload(item.id).catch(()=>setErrors(['Không gỡ được ảnh khỏi kho.']))}/>)}</div>
    {found.length>limit&&<button onClick={()=>setLimit(n=>n+16)}>Xem thêm ảnh tải lên</button>}
  </>
}
