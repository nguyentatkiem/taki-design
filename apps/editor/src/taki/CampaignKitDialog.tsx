import {useEffect,useRef,useState} from 'react'
import {Modal} from './Modal'
import {DesignPreview} from './DesignPreview'
import {campaignKit,exportCampaign,type CampaignBrief,type KitItem} from './campaign-kit'
import {createDesign} from '../io/designs'
import {preparePhoto} from '../io/upload'
import type {Asset} from '../doc/types'

import {campaigns,type CampaignKind} from './campaign-presets'
export default function CampaignKitDialog({initialKind='training',close,open}:{initialKind?:CampaignKind;close:()=>void;open:(id:string)=>void}){
  const [kind,setKind]=useState<CampaignKind>(initialKind)
  const [forms,setForms]=useState<Partial<Record<CampaignKind,CampaignBrief>>>({})
  const {labels,example}=campaigns[kind], form=forms[kind]??example
  const [kit,setKit]=useState<KitItem[]>([])
  const pages=kit.reduce((sum,item)=>sum+item.doc.snapshot.pageOrder.length,0)
  const [tone,setTone]=useState('blue'),[logo,setLogo]=useState<Asset>()
  const [problem,setProblem]=useState(''),[busy,setBusy]=useState('')
  const pending=useRef(false)
  useEffect(()=>()=>kit.forEach(i=>i.doc.destroy()),[kit])
  async function act(label:string,fn:()=>Promise<void>){
    if(pending.current)return
    pending.current=true;setBusy(label);setProblem('')
    try{await fn()}catch(e){setProblem(e instanceof Error?e.message:'Không thể hoàn tất. Hãy thử lại.')}
    finally{pending.current=false;setBusy('')}
  }
  return <Modal wide title="Bộ chiến dịch" onClose={()=>{if(!pending.current)close()}}>
    {kit.length===0?<form className="tk-form" onSubmit={e=>{e.preventDefault();void act('Đang tạo bộ thiết kế…',async()=>{
      const values={...form}
      for(const key of Object.keys(labels) as (keyof CampaignBrief)[]){values[key]=values[key].trim();if(!values[key])throw Error('Hãy nhập '+labels[key].toLocaleLowerCase('vi')+'.')}
      setKit(await campaignKit(values,tone,logo,kind))
    })}}>
      <label>Loại chiến dịch<select value={kind} disabled={!!busy} onChange={e=>setKind(e.target.value as CampaignKind)}>{Object.entries(campaigns).map(([id,preset])=><option key={id} value={id}>{preset.name}</option>)}</select></label>
      <p>{kind==='training'?'Poster, story, ảnh bìa, ba slide và chứng nhận.':'Poster, story, ảnh bìa và hai slide giới thiệu.'}</p>
      <div className="kit-fields">{(Object.keys(labels) as (keyof CampaignBrief)[]).map(k=><label key={k}>{labels[k]}<input required maxLength={k==='title'?120:90} value={form[k]} onChange={e=>setForms({...forms,[kind]:{...form,[k]:e.target.value}})}/></label>)}
        <label>Bảng màu<select value={tone} onChange={e=>setTone(e.target.value)}><option value="blue">Xanh dương</option><option value="green">Xanh lá</option><option value="red">Đỏ rượu</option></select></label>
        <label>Logo (tùy chọn)<input type="file" accept="image/png,image/jpeg,image/webp" disabled={!!busy} onChange={e=>{const f=e.target.files?.[0];if(f)void act('Đang đọc logo…',async()=>setLogo(await preparePhoto(f)))}}/></label>
      </div><button className="tk-primary" disabled={!!busy}>Tạo bộ chiến dịch</button>
    </form>:<div className="tk-form"><p>{kit.length} thiết kế · {pages} trang. Chọn một thiết kế để mở bản sửa hoặc tải cả bộ gồm ảnh PNG và tệp dự án.</p>
      <div className="kit-grid">{kit.map(({format,doc})=><button key={format.key} disabled={!!busy} onClick={()=>void act('Đang mở thiết kế…',async()=>open(await createDesign({snapshot:doc.toSnapshot(),assets:[...doc.assets.values()]})))}>
        <DesignPreview doc={doc} page={doc.snapshot.pageOrder[0]} label={format.label}/><strong>{format.label}</strong><small>{format.w} × {format.h} · {doc.snapshot.pageOrder.length} trang</small></button>)}</div>
      <button className="tk-primary" disabled={!!busy} onClick={()=>void act('Đang kết xuất '+pages+' trang…',async()=>{await exportCampaign(kit,form.title)})}>Tải cả bộ ZIP</button>
      <button disabled={!!busy} onClick={()=>setKit([])}>Sửa thông tin chung</button></div>}
    {busy&&<p role="status">{busy}</p>}{problem&&<p role="alert">{problem}</p>}
  </Modal>
}
