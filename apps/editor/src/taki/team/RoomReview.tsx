import {useEffect,useState} from 'react'
import {Modal} from '../Modal'
import {readBrandKits} from '../Brands'
import type {BrandKit} from '../../panels/brand'
import {roleName,teamJson,type Member,type Room} from './api'

type Grant='viewer'|'editor'
type Settings={visibility:'team'|'restricted';grants:Record<string,Grant>;colors:string[];fonts:string[]}
const events={submit:'Gửi duyệt',approve:'Phê duyệt',return:'Trả về chỉnh sửa',policy:'Đổi bộ nhận diện',access:'Đổi quyền truy cập'}
type Result={room:Room;settings:Settings;history:{at:string;action:keyof typeof events;rev:number;policyRev:number;actor:string;colors?:string[];fonts?:string[]}[];
  report:{total:number;issues:{page:number;layer:string;kind:string;value:string}[]}}

export function RoomReview({id,members,onClose}:{id:string;members?:Member[];onClose:()=>void}){
  const [data,setData]=useState<Result>(),[kits,setKits]=useState<BrandKit[]>([])
  const [visibility,setMode]=useState<Settings['visibility']>('team'),[grants,setGrants]=useState<Settings['grants']>({})
  const [colors,setColors]=useState(''),[fonts,setFonts]=useState(''),[error,tell]=useState(''),[notice,say]=useState(''),[busy,wait]=useState(false)
  const path='/rooms/'+id
  function show(v:Result){
    setData(v);setMode(v.settings.visibility);setGrants(v.settings.grants);setColors(v.settings.colors.join(', '));setFonts(v.settings.fonts.join(', '))
  }
  useEffect(()=>{let active=true
    teamJson<Result>(path+'/review').then(v=>{if(active)show(v)}).catch(e=>{if(active)tell(e.message)})
    if(members)readBrandKits().then(v=>{if(active)setKits(v)}).catch(()=>{})
    return ()=>{active=false}
  },[path,!!members])
  async function update(save:boolean){
    if(!data)return
    wait(true);tell('');say('')
    try{
      if(save)await teamJson(path+'/settings',{method:'PUT',body:JSON.stringify({settingsRev:data.room.settingsRev,visibility,grants,
        colors:colors.trim().split(/[\s,]+/).filter(Boolean),fonts:fonts.split(',').map(v=>v.trim()).filter(Boolean)})})
      show(await teamJson<Result>(path+'/review'));if(save)say('Đã lưu thiết lập dự án.')
    }catch(e){tell((e as Error).message)}finally{wait(false)}
  }
  return <Modal title="Quyền và duyệt thiết kế" onClose={onClose} wide><div className="team-governance">
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {data?<><div className="team-review-heading"><strong>{data.room.title} · Bản {data.room.rev}</strong><button disabled={busy} onClick={()=>update(false)}>Tải lại thiết lập</button></div>
      {members&&<fieldset disabled={busy}><legend>Thiết lập của chủ nhóm</legend>
        <label>Ai được mở thiết kế?<select value={visibility} onChange={e=>setMode(e.target.value as Settings['visibility'])}><option value="team">Cả nhóm</option><option value="restricted">Chỉ người được chọn</option></select></label>
        {visibility==='restricted'&&<><p>Chủ nhóm luôn có quyền quản lý.</p>{members.map(m=><label key={m.id}>{m.name}<select aria-label={'Quyền của '+m.name} value={grants[m.id]||''} onChange={e=>{
          const next={...grants};if(e.target.value)next[m.id]=e.target.value as Grant;else delete next[m.id];setGrants(next)
        }}><option value="">Không có quyền</option><option value="viewer">Chỉ xem</option>{m.role==='editor'&&<option value="editor">Chỉnh sửa</option>}</select></label>)}</>}
        <label>Lấy bộ nhận diện trên máy<select value="" onChange={e=>{const kit=kits.find(k=>k.id===e.target.value);if(kit){setColors(kit.colors.join(', '));setFonts([...new Set(Object.values(kit.fonts))].join(', '))}}}>
          <option value="">Chọn bộ nhận diện</option>{kits.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select></label>
        <label>Màu cho phép<input placeholder="#1756F5, #FFFFFF" value={colors} onChange={e=>setColors(e.target.value)}/></label>
        <label>Phông cho phép<input placeholder="Inter, Montserrat" value={fonts} onChange={e=>setFonts(e.target.value)}/></label>
        <small>Để trống danh sách màu hoặc phông để bỏ điều kiện tương ứng. Thay đổi bộ nhận diện sẽ hủy lượt gửi duyệt đang chờ.</small>
        <button onClick={()=>update(true)}>Lưu thiết lập</button></fieldset>}
      <h3>Kiểm tra nhận diện</h3><p>Quyền hiện tại · {roleName[data.room.access]}</p>
      {!data.settings.colors.length&&!data.settings.fonts.length?<p>Thiết kế chưa đặt điều kiện màu và phông.</p>:<>
      <p>Màu · {data.settings.colors.join(', ')||'Tự do'}<br/>Phông · {data.settings.fonts.join(', ')||'Tự do'}</p>
      <p><strong>{data.report.total?data.report.total+' mục cần sửa':'Đạt yêu cầu màu và phông'}</strong></p>
      {data.report.total>0&&<ul>{data.report.issues.map((x,i)=><li key={i}>Trang {x.page} · {x.layer} · {x.kind} {x.value}</li>)}</ul>}
      {data.report.total>data.report.issues.length&&<p>Đang hiện 50 mục đầu.</p>}</>}
      <h3>Lịch sử duyệt và thiết lập</h3>{data.history.length?<ol>{[...data.history].reverse().map((e,i)=><li key={i}><b>{events[e.action]}</b> · {e.actor} · Bản {e.rev} · Bộ nhận diện {e.policyRev}{e.action==='policy'&&e.colors&&<div>Màu · {e.colors.join(', ')||'Tự do'} · Phông · {e.fonts?.join(', ')||'Tự do'}</div>}<br/><small>{new Date(e.at).toLocaleString('vi-VN')}</small></li>)}</ol>:<p>Chưa có sự kiện được ghi từ bản 2.5.</p>}
    </>:!error&&<p>Đang tải…</p>}</div></Modal>
}
