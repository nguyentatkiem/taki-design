import {useEffect,useState} from 'react'
import {DEFAULT_KIT,type BrandKit} from '../panels/brand'
import {db,workspaceWrite} from '../io/db'
import {requestResult} from '../io/document-store'
import {validName} from '../io/project-manager'
import {newId} from '../doc/design'
import type {Asset} from '../doc/types'
import {prepareImage} from '../io/upload'
import {FONTS,ensureFont} from '../fonts/fonts'
import {applyBrandColors} from './brand-colors'
import {Modal} from './Modal'
import type {Editor} from '../editor/Editor'

type Brands={kits:BrandKit[];active:string}
const initial:Brands={kits:[{...DEFAULT_KIT,name:'TAKI Academy',colors:['#1756F5','#101D39','#FFFFFF']}],active:'default'}
const valid=(s?:Brands)=>s?.kits?.length?s:initial
export async function readBrandKits(){return valid(await db.get<Brands>('brand','state')).kits}
export function parsePalette(value:string){
  const colors=value.split(/[\s,]+/).filter(Boolean)
  if(!colors.length||colors.length>12||colors.some(c=>!/^#[\da-f]{6}$/i.test(c)))throw Error('Nhập từ 1 đến 12 mã màu dạng #RRGGBB.')
  return [...new Set(colors.map(c=>c.toUpperCase()))]
}
async function commit(change:(prev:Brands)=>Brands){
  return workspaceWrite(['brand'],async tx=>{
    const store=tx.objectStore('brand')
    const next=change(valid(await requestResult(store.get('state'))))
    await requestResult(store.put(next,'state'));return next
  })
}
function Logo({asset}:{asset:Asset}){
  const [url,setUrl]=useState('')
  useEffect(()=>{const next=URL.createObjectURL(new Blob([asset.bytes as BlobPart],{type:asset.mime}));setUrl(next);return()=>URL.revokeObjectURL(next)},[asset])
  return url?<img className="kit-logo" src={url} alt={asset.name}/>:null
}
export function BrandsPanel({editor}:{editor?:Editor}){
  const [state,set]=useState<Brands>(initial),[ready,setReady]=useState(false),[draft,edit]=useState<BrandKit|null>(null)
  const [colors,setColors]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
  useEffect(()=>{let alive=true;db.get<Brands>('brand','state').then(s=>{if(alive){set(valid(s));setReady(true)}}).catch(()=>{if(alive)setError('Không đọc được bộ nhận diện.')});return()=>{alive=false}},[])
  const kit=state.kits.find(k=>k.id===state.active)??state.kits[0]
  function begin(source:BrandKit){edit(structuredClone(source));setColors(source.colors.join(', '));setError('');setNotice('')}
  async function save(){
    if(!draft||busy)return
    setBusy(true);setError('')
    try{
      const value={...draft,name:validName(draft.name),colors:parsePalette(colors)}
      set(await commit(prev=>({active:value.id,kits:[...prev.kits.filter(k=>k.id!==value.id),value]})))
      edit(null);setNotice('Đã lưu bộ nhận diện trên thiết bị.')
    }catch(e){setError(e instanceof Error?e.message:'Không lưu được bộ nhận diện.')}finally{setBusy(false)}
  }
  async function logo(file:File){
    if(!draft)return
    setBusy(true);setError('')
    try{
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Chọn logo PNG, JPEG hoặc WebP tối đa 8 MiB.')
      const bitmap=await createImageBitmap(file),pixels=bitmap.width*bitmap.height;bitmap.close()
      if(pixels>40000000)throw Error('Logo vượt giới hạn kích thước.')
      const asset=await prepareImage(file,file.name);edit({...draft,logos:[...draft.logos,asset]})
    }catch(e){setError(e instanceof Error?e.message:'Không đọc được logo.')}finally{setBusy(false)}
  }
  const selected=editor?.state.selection.map(id=>editor.s.elements[id]).filter(e=>e&&!e.locked)??[]
  return <section className="brand-space"><div className="brand-top"><label>Bộ nhận diện<select aria-label="Bộ nhận diện" disabled={!ready} value={kit.id} onChange={async e=>{
      const id=e.target.value
      try{set(await commit(s=>({...s,active:id})));setNotice('')}catch{setError('Không lưu được bộ nhận diện đang chọn.')}
    }}>{state.kits.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select></label>
    {!editor&&<button className="tk-primary" disabled={!ready} onClick={()=>begin({...structuredClone(initial.kits[0]),id:newId(),name:'',logos:[]})}>＋ Tạo bộ nhận diện</button>}
    <button disabled={!ready} onClick={()=>begin(kit)}>Chỉnh sửa bộ nhận diện</button></div>
    <div className="kit-card"><h3>{kit.name}</h3>
      <h4>Bảng màu</h4><div className="swatches">{kit.colors.map(c=><button key={c} className="swatch" style={{borderColor:c}} disabled={!editor||!selected.some(e=>e.type==='text'||e.type==='shape')} onClick={()=>selected.forEach(el=>{
        if(el.type==='text')editor?.update(el.id,{color:c});if(el.type==='shape')editor?.update(el.id,{fill:{type:'solid',color:c}})
      })}><i style={{background:c}}/>{c}</button>)}</div>
      {editor&&<button disabled={!ready} onClick={()=>{applyBrandColors(editor,kit.colors);setNotice('Đã áp dụng màu cho các trang. Dùng Hoàn tác để khôi phục.')}}>Áp dụng màu toàn thiết kế</button>}
      <h4>Phông chữ</h4>{([['heading','Tiêu đề'],['subheading','Tiêu đề phụ'],['body','Nội dung']] as const).map(([role,title])=><div key={role} className="brand-row"><span>{title}</span><button disabled={!editor||!selected.some(el=>el.type==='text')} onClick={async()=>{await ensureFont(kit.fonts[role]);selected.filter(e=>e.type==='text').forEach(el=>editor?.update(el.id,{fontFamily:kit.fonts[role]}))}}>{kit.fonts[role]}</button></div>)}
      <h4>Logo</h4>{kit.logos.length?<div className="logo-grid">{kit.logos.map(l=><button key={l.id} title={editor?'Chèn logo vào trang':l.name} disabled={!editor} onClick={()=>{editor?.doc.addAsset(l);editor?.addImageAsset(l.id,l.width,l.height)}}><Logo asset={l}/></button>)}</div>:<small>Chưa thêm logo</small>}
    </div>{notice&&<p role="status">{notice}</p>}{error&&!draft&&<p role="alert">{error}</p>}
    {draft&&<Modal title="Chỉnh sửa bộ nhận diện" onClose={()=>{if(!busy)edit(null)}}><form className="tk-form" onSubmit={e=>{e.preventDefault();void save()}}>
      <label>Tên bộ nhận diện<input required maxLength={160} value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/></label>
      <label>Mã màu<input value={colors} onChange={e=>setColors(e.target.value)}/></label>
      {([['heading','Phông tiêu đề'],['subheading','Phông tiêu đề phụ'],['body','Phông nội dung']] as const).map(([key,title])=><label key={key}>{title}<select aria-label={title} value={draft.fonts[key]} onChange={e=>edit({...draft,fonts:{...draft.fonts,[key]:e.target.value}})}>{[...new Set([draft.fonts[key],...FONTS.map(x=>x.family)])].map(f=><option key={f}>{f}</option>)}</select></label>)}
      <label>Vùng an toàn thương hiệu (%)<input type="number" min={0} max={20} value={draft.safeMargin??5} onChange={e=>edit({...draft,safeMargin:Math.min(20,Math.max(0,+e.target.value))})}/></label>
      <label>Giọng văn thương hiệu<textarea maxLength={800} value={draft.voice??''} onChange={e=>edit({...draft,voice:e.target.value})}/></label>
      <label>Từ cần tránh (phân cách bằng dấu phẩy)<input maxLength={500} value={draft.avoid??''} onChange={e=>edit({...draft,avoid:e.target.value})}/></label>
      <label>Thêm logo<input disabled={busy} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void logo(file)}}/></label>
      {draft.logos.map(l=><div className="brand-row" key={l.id}><Logo asset={l}/><button type="button" onClick={()=>edit({...draft,logos:draft.logos.filter(x=>x.id!==l.id)})}>Bỏ logo</button></div>)}
      {error&&<p role="alert">{error}</p>}<button className="tk-primary" disabled={busy}>Lưu bộ nhận diện</button>
    </form></Modal>}
  </section>
}
