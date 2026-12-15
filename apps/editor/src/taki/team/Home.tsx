import {useEffect,useState} from 'react'
import {DesignDoc,newId} from '../../doc/design'
import {listDesigns,openDesign,importDesign,type DesignEntry} from '../../io/designs'
import {writeTavlaFile} from '../../export/tavlaFile'
import {Account} from './Account'
import {RoomReview} from './RoomReview'
import {acceptInvite,clearTeamToken,roleName,review,teamJson,teamRequest,type Room,type Workspace} from './api'

export function TeamHome({hash}:{hash:string}){
  const [ws,set]=useState<Workspace>(),[msg,tell]=useState(''),[busy,setBusy]=useState(false)
  const [name,setName]=useState(''),[role,setRole]=useState('editor'),[link,setLink]=useState('')
  const [projects,setProjects]=useState<DesignEntry[]>([]),[project,select]=useState(''),[title,setTitle]=useState('')
  const [visibility,setVisibility]=useState('team')
  const [reviewId,inspect]=useState('')
  const refresh=()=>teamJson<Workspace>().then(v=>{set(v);tell('')})
  useEffect(()=>{let live=true;acceptInvite(hash)
    const poll=()=>teamJson<Workspace>().then(v=>{if(live)set(v)}).catch(e=>{if(live){set(undefined);tell(e.message)}})
    void poll();void listDesigns().then(v=>{if(live)setProjects(v)});const timer=setInterval(poll,4000)
    return()=>{live=false;clearInterval(timer)}
  },[hash])
  async function run(fn:()=>Promise<void>){setBusy(true);tell('');try{await fn();await refresh()}catch(e){tell((e as Error).message)}finally{setBusy(false)}}
  async function publish(blob:Blob){const room=await teamJson<Room>('/rooms?visibility='+visibility,{method:'POST',body:blob});location.hash='/team/d/'+room.id}
  async function create(){
    const doc=new DesignDoc()
    try{doc.setMeta({id:newId(),title:title.trim()||'Thiết kế nhóm',width:1080,height:1080,unit:'px',createdAt:Date.now()});doc.addPage();await publish(await writeTavlaFile(doc))}finally{doc.destroy()}
  }
  return <main className="tk-hub"><a href="#/home">← Trang chủ</a><header><h1>Làm việc nhóm</h1>{ws&&<p>{ws.me.name} · {roleName[ws.me.role]}</p>}</header>
    {msg&&<p role="alert">{msg}</p>}{!ws&&!msg&&<p role="status">Đang kết nối…</p>}
    {!ws&&<Account activate={false} done={refresh}/>}
    {ws&&<><div className="hub-filters">{ws.me.username&&<span>@{ws.me.username}</span>}<button onClick={async()=>{try{await teamRequest('/logout',{method:'POST'});clearTeamToken();set(undefined);setLink('');inspect('');tell('')}catch(e){tell((e as Error).message)}}}>Đăng xuất</button></div>
    {!ws.me.username&&<details><summary>Đăng nhập bằng mật khẩu</summary><Account activate owner={ws.me.role==='owner'} done={refresh}/></details>}
    {reviewId&&ws.rooms.some(r=>r.id===reviewId)&&<RoomReview key={reviewId} id={reviewId} members={ws.me.role==='owner'?ws.members:undefined} onClose={()=>{inspect('');void refresh().catch(e=>tell(e.message))}}/>}</>}
    {ws&&<fieldset disabled={busy}><legend className="sr-only">Không gian làm việc nhóm</legend>
    {ws.me.role!=='viewer'&&<section><h2>Thêm thiết kế vào nhóm</h2><label>Quyền ban đầu <select value={visibility} onChange={e=>setVisibility(e.target.value)}><option value="team">Cả nhóm</option><option value="restricted">Riêng tư với chủ nhóm</option></select></label><div className="hub-filters"><input aria-label="Tên thiết kế mới" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Tên thiết kế mới"/><button onClick={()=>run(create)}>Tạo bản nháp</button></div>
      {projects.length>0&&<div className="hub-filters"><select aria-label="Dự án trên máy" value={project} onChange={e=>select(e.target.value)}><option value="">Chọn dự án trên máy</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select><button disabled={!project} onClick={()=>run(async()=>{const s=await openDesign(project);if(!s)throw Error('Không mở được dự án.');try{await publish(await writeTavlaFile(s.doc))}finally{await s.close()}})}>Chia sẻ bản sao</button></div>}
      <label>Nhập thiết kế từ tệp <input aria-label="Nhập tệp vào nhóm" type="file" accept=".takidesign,.opentempl" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void run(()=>publish(f))}}/></label></section>}
    <section><h2>Kho thiết kế chung</h2>{!ws.rooms.length&&<p>Nhóm chưa có thiết kế.</p>}{[...ws.rooms].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)).map(r=><article className="team-row" key={r.id}><div><a href={'#/team/d/'+r.id}><strong>{r.title}</strong></a><small>{r.pinned&&"Đã ghim · "}Bản {r.rev} · {r.submitted?'Chờ duyệt':r.approved===r.rev&&r.approvedPolicy===r.policyRev?'Đã duyệt':'Bản nháp'}{r.approved&&(r.approved!==r.rev||r.approvedPolicy!==r.policyRev)?' · Mẫu đã duyệt v'+r.approved:''}</small></div>
      <a href={'#/team/d/'+r.id}>{r.access==='viewer'?'Xem':'Mở thiết kế'}</a>
      <button onClick={()=>inspect(r.id)}>Quyền và duyệt thiết kế</button>
      {ws.me.role==='owner'&&!!r.approved&&r.approvedPolicy===r.policyRev&&<button aria-pressed={!!r.pinned} onClick={()=>run(async()=>{await teamJson('/rooms/'+r.id+'/pin',{method:'PUT',body:JSON.stringify({approved:r.approved,pinned:!r.pinned})})})}>{r.pinned?'Bỏ ghim mẫu':'Ghim mẫu cho nhóm'}</button>}
      {!!r.approved&&<button onClick={()=>run(async()=>{const id=await importDesign(await (await teamRequest('/rooms/'+r.id+'/approved')).blob());if(!id)throw Error('Không đọc được mẫu.');location.hash='/d/'+id})}>Dùng mẫu đã duyệt</button>}
      {ws.me.role==='owner'&&!!r.submitted&&<button onClick={()=>run(async()=>{await review(r,'return')})}>Trả về chỉnh sửa</button>}</article>)}</section>
    {ws.me.role==='owner'&&<section><h2>Thành viên và liên kết mời</h2><div className="hub-filters"><input aria-label="Tên thành viên" value={name} onChange={e=>setName(e.target.value)} placeholder="Tên thành viên"/><select aria-label="Vai trò" value={role} onChange={e=>setRole(e.target.value)}><option value="editor">Biên tập viên</option><option value="viewer">Người xem</option></select><button disabled={!name.trim()} onClick={()=>run(async()=>{const v=await teamJson<{token:string}>('/members',{method:'POST',body:JSON.stringify({role,name})});setLink(location.origin+location.pathname+'#/team?invite='+v.token);setName('')})}>Tạo liên kết mời</button></div>
    {link&&<label>Liên kết riêng cho thành viên<input aria-label="Liên kết mời" readOnly value={link} onFocus={e=>e.target.select()}/></label>}
    {ws.members.map(m=><article className="team-row" key={m.id}><span>{m.name} · {roleName[m.role]}</span><button onClick={()=>run(async()=>{await teamRequest('/members/'+m.id,{method:'DELETE'});setLink('')})}>Thu hồi quyền của {m.name}</button></article>)}</section>}</fieldset>}</main>
}
