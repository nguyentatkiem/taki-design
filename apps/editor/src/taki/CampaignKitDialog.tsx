import {useEffect,useRef,useState} from 'react'
import {CampaignRequest} from './assistant/CampaignRequest'
import {Modal} from './Modal'
import {DesignPreview} from './DesignPreview'
import {exportCampaign,type KitItem} from './campaign-kit'
import {createDesign} from '../io/designs'
import {preparePhoto} from '../io/upload'
import {campaigns,type CampaignKind} from './campaign-presets'
import {fresh,affected,renderCampaign,saveCampaign,loadCampaign,listCampaigns,coversLabel,type Campaign,type Shared,type Variant} from './next/campaign'

const additional={sku:'Mã sản phẩm',price:'Giá hiển thị',qr:'Nội dung mã QR'}
export default function CampaignKitDialog({initialKind='training',initialId,initialRequest,initialModel,onGenerated,close,open}:{initialRequest?:string;initialModel?:string;onGenerated?:(id:string,text:string)=>Promise<void>;initialKind?:CampaignKind;initialId?:string;close:()=>void;open:(id:string)=>void}){
  const [draft,setDraft]=useState(()=>fresh(initialKind)),[saved,setSaved]=useState<Campaign>()
  const [kit,setKit]=useState<KitItem[]>([]),[form,setForm]=useState(true),[variant,setVariant]=useState(''),[local,setLocal]=useState<Variant>({})
  const [compare,setCompare]=useState(false),[left,setLeft]=useState<string>('poster'),[right,setRight]=useState('story')
  const [entries,setEntries]=useState<Awaited<ReturnType<typeof listCampaigns>>>([])
  const [busy,setBusy]=useState(''),[error,setError]=useState(''),lock=useRef(false)
  useEffect(()=>{listCampaigns().then(setEntries).catch(e=>setError(String(e)))},[])
  useEffect(()=>{
    if(!initialId)return
    let active=true
    void (async()=>{try{
      const c=await loadCampaign(initialId);if(!active)return
      if(!c){setError('Bộ chiến dịch nguồn chưa có trên thiết bị này.');return}
      const items=await renderCampaign(c)
      if(!active){items.forEach(i=>i.doc.destroy());return}
      setDraft(c);setSaved(c);setKit(items);setLeft(items[0].slot??items[0].format.key);setRight(items[1]?.slot??items[1]?.format.key??items[0].format.key);setForm(false)
    }catch(e){if(active)setError(String(e))}})()
    return()=>{active=false}
  },[initialId])
  useEffect(()=>()=>kit.forEach(i=>i.doc.destroy()),[kit])
  const labels={...campaigns[draft.kind].labels,...additional}, keys=Object.keys(labels) as (keyof Shared)[]
  const changed=keys.filter(k=>saved&&saved.brief[k]!==draft.brief[k])
  async function run(msg:string,fn:()=>Promise<unknown>){
    if(lock.current)return
    lock.current=true;setBusy(msg);setError('')
    try{await fn()}catch(e){setError(e instanceof Error?e.message:String(e))}
    finally{lock.current=false;setBusy('')}
  }
  async function show(candidate:Campaign,write:boolean){
    if(!candidate.brief.title.trim())throw Error('Hãy nhập tiêu đề chiến dịch.')
    if(candidate.mode==='photo'&&!candidate.photo)throw Error('Hãy chọn ảnh hoặc dùng bố cục hình học.')
    const s=candidate.safe
    if(s&&(s.x+s.w>1.00001||s.y+s.h>1.00001||s.w<=0||s.h<=0))throw Error('Vùng nhãn cần nằm trong ảnh gốc.')
    if(write&&candidate.outputs)candidate={...candidate,approved:[]}
    const items=await renderCampaign(candidate)
    let result=candidate
    try{if(write)result=await saveCampaign(candidate)}catch(e){items.forEach(i=>i.doc.destroy());throw e}
    setSaved(result);setDraft(result);setKit(items);setLeft(items[0].slot??items[0].format.key);setRight(items[1]?.slot??items[1]?.format.key??items[0].format.key);setVariant('');setForm(false)
    setEntries(await listCampaigns())
  }
  function editMedia(key:'photo'|'logo',file?:File){
    if(file)void run('Đang đọc ảnh…',async()=>{const asset=await preparePhoto(file);setDraft(d=>({...d,[key]:asset,...(key==='photo'?{mode:'photo' as const,safe:undefined}:{})}))})
  }
  return <Modal wide title="Bộ chiến dịch" onClose={()=>{if(!lock.current)close()}}>
    {form&&!saved&&<div className="tk-form"><CampaignRequest initial={initialRequest} initialModel={initialModel} base={draft} busy={!!busy} media={editMedia} submit={(c,t)=>void run('Đang dựng chiến dịch…',async()=>{await show(c,true);await onGenerated?.(c.id,t)})}/></div>}
    {form?<form className="tk-form" onSubmit={e=>{e.preventDefault();void run('Đang dựng các khổ…',()=>show(draft,true))}}>
      {!saved&&entries.length>0&&<details><summary>Chiến dịch đã lưu ({entries.length})</summary><div className="v4-journeys">{entries.map(x=><button type="button" key={x.id} onClick={()=>void run('Đang mở…',async()=>{const c=await loadCampaign(x.id);if(!c)throw Error('Không tìm thấy bộ đã chọn.');await show(c,false)})}>{x.name}</button>)}</div></details>}
      <fieldset disabled={!!busy}><div className="kit-fields"><label>Loại chiến dịch<select disabled={!!saved} value={draft.kind} onChange={e=>setDraft(fresh(e.target.value as CampaignKind))}>{Object.entries(campaigns).map(([id,p])=><option key={id} value={id}>{p.name}</option>)}</select></label>
      <label>Bảng màu<select value={draft.tone} onChange={e=>setDraft({...draft,tone:e.target.value})}>{Object.entries({brand:'Theo chiến dịch',blue:'Xanh dương',green:'Xanh lá',red:'Đỏ rượu'}).map(([k,x])=><option key={k} value={k}>{x}</option>)}</select></label>
      {keys.map(k=><label key={k}>{labels[k]}<input required={k==='title'} maxLength={k==='qr'?1024:240} value={draft.brief[k]} onChange={e=>setDraft({...draft,brief:{...draft.brief,[k]:e.target.value}})}/></label>)}
      <label>Nguồn hình<select value={draft.mode} onChange={e=>setDraft({...draft,mode:e.target.value as Campaign['mode']})}><option value="library">Ảnh có sẵn</option><option value="photo">Ảnh của tôi</option><option value="vector">Bố cục hình học</option></select></label>
      {draft.mode==='photo'&&<label>Ảnh sản phẩm hoặc nhân vật<input type="file" accept="image/*" onChange={e=>editMedia('photo',e.target.files?.[0])}/></label>}
      <label>Logo (tùy chọn)<input type="file" accept="image/*" onChange={e=>editMedia('logo',e.target.files?.[0])}/></label></div>
      {draft.mode==='photo'&&<details><summary>Vùng nhãn cần giữ trong ảnh</summary><label><input type="checkbox" checked={!!draft.safe} onChange={e=>setDraft({...draft,safe:e.target.checked?{x:.25,y:.25,w:.5,h:.5}:undefined})}/>Kiểm tra khi cắt ảnh</label>{draft.safe&&<div className="kit-fields">{(['x','y','w','h'] as const).map((k,i)=><label key={k}>{['Trái','Trên','Rộng','Cao'][i]} (%)<input type="number" min="0" max="100" value={Math.round(draft.safe![k]*100)} onChange={e=>setDraft({...draft,safe:{...draft.safe!,[k]:Number(e.target.value)/100}})}/></label>)}</div>}</details>}
      {changed.length>0&&<div aria-live="polite"><strong>Những bản sẽ cập nhật</strong>{changed.map(k=><p key={k}>{labels[k]} · {affected(draft,k).map(f=>f.label).join(', ')||'Chưa liên kết với khổ nào'}</p>)}</div>}
      <button className="tk-primary">{saved?'Áp dụng thay đổi':'Tạo bộ chiến dịch'}</button>{saved&&<button type="button" onClick={()=>{setDraft(saved);setForm(false)}}>Hủy thay đổi</button>}</fieldset>
    </form>:<div className="tk-form"><h3>{draft.brief.title}</h3><p>{kit.length} thiết kế · {kit.reduce((n,i)=>n+i.doc.snapshot.pageOrder.length,0)} trang · Đã lưu trên máy</p>
      {draft.mode==='library'&&kit[0]&&!Object.values(kit[0].doc.snapshot.elements).some(el=>el.name==='Ảnh chiến dịch')&&<p role="status">Ảnh thư viện chưa tải được. Các khổ đang dùng hình học thay thế.</p>}
      <div className="v4-line"><button disabled={!!busy} onClick={()=>setForm(true)}>Sửa thông tin chung</button><button className="tk-primary" disabled={!!busy||!!draft.outputs&&!draft.approved?.length} onClick={()=>void run('Đang kết xuất các trang…',()=>exportCampaign(draft.outputs?kit.filter(i=>draft.approved?.includes(i.slot!)):kit,draft.brief.title))}>{draft.outputs?'Xuất các bản đã duyệt':'Tải cả bộ ZIP'}</button></div>
      <div className="v4-line"><button disabled={!!busy||kit.length<2} aria-expanded={compare} onClick={()=>setCompare(!compare)}>{compare?'Đóng so sánh':'So sánh hai khổ'}</button></div>
      {compare&&<div className="v4-compare">{[left,right].map((key,index)=>{const item=kit.find(i=>(i.slot??i.format.key)===key)!
        return <section key={index}><label>{index?'Khổ bên phải':'Khổ bên trái'}<select value={key} onChange={e=>(index?setRight:setLeft)(e.target.value)}>{kit.map(i=><option key={i.slot??i.format.key} disabled={(i.slot??i.format.key)===(index?left:right)} value={i.slot??i.format.key}>{i.format.label}</option>)}</select></label><DesignPreview doc={item.doc} page={item.doc.snapshot.pageOrder[0]} label={item.format.label}/></section>
      })}</div>}
      <div className="kit-grid v4-variants">{kit.map(({format,doc,slot})=>{
        const key=slot??format.key
        const el=Object.values(doc.snapshot.elements).find(e=>e.name==='Ảnh chiến dịch'&&e.type==='image')
        const cut=el?.type==='image'&&el.crop&&draft.safe&&draft.mode==='photo'&&!coversLabel(el.crop,draft.safe)
        return <article key={key}><DesignPreview doc={doc} page={doc.snapshot.pageOrder[0]} label={format.label}/><strong>{format.label}</strong><small>{format.w} × {format.h} · {doc.snapshot.pageOrder.length} trang</small>
          {draft.outputs&&<label><input type="checkbox" disabled={!!busy} checked={draft.approved?.includes(key)??false} onChange={e=>{const approved=e.target.checked?[...draft.approved??[],key]:(draft.approved??[]).filter(k=>k!==key);void run('Đang lưu duyệt…',async()=>{const current=draft;setDraft({...current,approved});try{const next=await saveCampaign({...current,approved});setSaved(next);setDraft(next)}catch(e){setDraft(current);throw e}})}}/>Duyệt {format.label}</label>}
          {cut&&<p role="alert">Khung ảnh cắt vào vùng nhãn sản phẩm.</p>}{Object.keys(draft.variants[key]?.values??{}).length>0&&<small>Có nội dung riêng</small>}
          <button disabled={!!busy} onClick={()=>{setVariant(key);setLocal(draft.variants[key]??{})}}>Sửa riêng · {format.label}</button>
          <button disabled={!!busy} onClick={()=>void run('Đang mở bản sao…',async()=>open(await createDesign({snapshot:doc.toSnapshot(),assets:[...doc.assets.values()]})))}>Mở bản sao · {format.label}</button></article>
      })}</div>
      {variant&&<fieldset disabled={!!busy}><legend>Sửa riêng · {kit.find(i=>(i.slot??i.format.key)===variant)?.format.label}</legend>
        <p>Đánh dấu trường muốn thay riêng. Bỏ dấu để nhận lại giá trị chung.</p><div className="kit-fields">{keys.filter(k=>affected({...draft,variants:{}},k).some(f=>f.key===variant)).map(k=><div key={k}><label><input type="checkbox" checked={Object.hasOwn(local.values??{},k)} onChange={e=>{const values={...local.values};if(e.target.checked)values[k]=draft.brief[k];else delete values[k];setLocal({...local,values})}}/>{labels[k]}</label>{Object.hasOwn(local.values??{},k)&&<input aria-label={labels[k]+' riêng'} value={local.values?.[k]??''} onChange={e=>setLocal({...local,values:{...local.values,[k]:e.target.value}})}/>}</div>)}</div>
        {variant!=='certificate'&&<><label>Điểm lấy nét ảnh (%)<input type="range" min="0" max="100" value={local.focus??50} onChange={e=>setLocal({...local,focus:+e.target.value})}/></label><label>Cỡ tiêu đề (%)<input type="range" min="65" max="125" value={local.titleScale??100} onChange={e=>setLocal({...local,titleScale:+e.target.value})}/></label></>}
        <button onClick={()=>void run('Đang lưu phiên bản…',()=>show({...draft,variants:{...draft.variants,[variant]:local}},true))}>Lưu bản riêng</button><button onClick={()=>setVariant('')}>Đóng</button></fieldset>}
    </div>}
    {busy&&<p role="status">{busy}</p>}{error&&<p role="alert">{error}</p>}
  </Modal>
}
