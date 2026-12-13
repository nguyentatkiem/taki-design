import {useEffect,useState} from 'react'
import {db} from '../io/db'
import {deleteDesign,duplicateDesign,getThumb,listDesigns,onDesignsChange,type DesignEntry} from '../io/designs'
import {editFolder,listFolders,moveProject,renameProject,type Folder} from '../io/project-manager'
import {Icon} from '../ui/icons'
import {Modal} from './Modal'
import {normalize} from './browse'
import {rememberGallery} from './return-to-gallery'

export function ProjectCard({entry}:{entry:DesignEntry}){
  const [src,setSrc]=useState('')
  useEffect(()=>{
    let live=true,url=''
    getThumb(entry.id).then(b=>{if(live&&b){url=URL.createObjectURL(b);setSrc(url)}}).catch(()=>{})
    return()=>{live=false;if(url)URL.revokeObjectURL(url)}
  },[entry.id,entry.updatedAt])
  return <button className="tk-project" disabled={!!entry.deletedAt} onClick={()=>{rememberGallery(location.hash||'#/home');location.hash='/d/'+entry.id}}>
    {src?<img src={src} onError={()=>setSrc('')} alt=""/>:<span className="project-placeholder"><Icon name="file" size={27}/></span>}
    <span><strong>{entry.title}</strong><small>{entry.pages} trang · {entry.width} × {entry.height} px</small></span></button>
}
type Action='newFolder'|'renameFolder'|'removeFolder'|'rename'|'move'|'trash'|'purge'|'duplicate'|'restore'
const names:Record<Action,string>={newFolder:'Tạo thư mục',renameFolder:'Đổi tên thư mục',removeFolder:'Xóa thư mục',rename:'Đổi tên dự án',move:'Chuyển thư mục',trash:'Chuyển vào thùng rác',purge:'Xóa vĩnh viễn',duplicate:'Nhân bản',restore:'Khôi phục'}
export function Projects({trash,query}:{trash:boolean;query:string}){
  const [entries,setEntries]=useState<DesignEntry[]>([]),[folders,setFolders]=useState<Folder[]>([])
  const [folder,setFolder]=useState('*'),[mode,setMode]=useState<'grid'|'list'>('grid'),[menu,setMenu]=useState('')
  const [dialog,setDialog]=useState<{action:Action;entry?:DesignEntry}|null>(null),[text,setText]=useState('')
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const current=folders.find(f=>f.id===folder)
  useEffect(()=>{
    let live=true,revision=0
    async function load(){
      const token=++revision
      try{const [rows,list,view]=await Promise.all([listDesigns(trash),listFolders(),db.get('settings','taki:project-view')])
        if(live&&token===revision){setEntries(rows);setFolders(list);setMode(view==='list'?'list':'grid');setFolder(old=>old==='*'||old===''||list.some(f=>f.id===old)?old:'*')}
      }catch{if(live)setError('Không đọc được danh sách dự án.')}
    }
    void load();const stop=onDesignsChange(load);window.addEventListener('focus',load)
    return()=>{live=false;stop();window.removeEventListener('focus',load)}
  },[trash])
  function ask(action:Action,entry?:DesignEntry){
    setMenu('');setError('');setDialog({action,entry})
    setText(action==='rename'?entry!.title:action==='renameFolder'?current!.name:action==='move'?entry?.folder??'':'')
  }
  async function confirm(){
    if(!dialog||busy)return
    setBusy(true);setError('')
    const {action,entry}=dialog
    try{
      switch(action){
        case 'newFolder': await editFolder(null,text);break
        case 'renameFolder': await editFolder(folder,text);break
        case 'removeFolder': await editFolder(folder,null);setFolder('*');break
        case 'rename': await renameProject(entry!.id,text);break
        case 'move': await moveProject(entry!.id,text);break
        case 'duplicate': await duplicateDesign(entry!.id);break
        case 'restore': await moveProject(entry!.id,'',true);break
        case 'trash':case 'purge': await deleteDesign(entry!.id,action==='purge');break
      }
      setDialog(null)
    }catch(e){setError(e instanceof Error?e.message:'Không hoàn tất được thao tác.')}finally{setBusy(false)}
  }
  const shown=entries.filter(e=>(trash||folder==='*'||(e.folder??'')===folder)&&normalize(query).split(' ').every(k=>normalize(e.title).includes(k)))
  return <section className="projects-area"><div className="project-toolbar">
    {!trash&&<><label>Thư mục<select value={folder} onChange={e=>{setFolder(e.target.value);setMenu('')}}><option value="*">Tất cả dự án</option><option value="">Chưa xếp thư mục</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
    <button onClick={()=>ask('newFolder')}>＋ Tạo thư mục</button>{current&&<><button onClick={()=>ask('renameFolder')}>Đổi tên thư mục</button><button onClick={()=>ask('removeFolder')}>Xóa thư mục</button></>}</>}
    <div className="view-switch">{(['grid','list'] as const).map(v=><button key={v} aria-pressed={mode===v} onClick={async()=>{try{await db.set('settings','taki:project-view',v);setMode(v)}catch{setError('Không lưu được tùy chọn hiển thị.')}}}>{v==='grid'?'Dạng lưới':'Danh sách'}</button>)}</div>
  </div>
  {error&&!dialog&&<p role="alert">{error}</p>}
  <div className={mode==='grid'?'tk-grid managed-grid':'managed-list'}>{shown.map(e=><article className="managed-project" key={e.id} data-id={e.id}>
    <ProjectCard entry={e}/><div className="project-meta"><small>{folders.find(f=>f.id===e.folder)?.name??'Chưa xếp thư mục'}</small>
    <button aria-label={'Thao tác với '+e.title} aria-expanded={menu===e.id} onClick={()=>setMenu(menu===e.id?'':e.id)}>•••</button></div>
    {menu===e.id&&<div className="project-menu">{(trash?(e.purging?['purge']:['restore','purge']):['rename','move','duplicate','trash']).map(k=><button key={k} onClick={()=>ask(k as Action,e)}>{names[k as Action]}</button>)}</div>}
  </article>)}</div>
  {!shown.length&&<div className="browse-empty"><Icon name={trash?'trash':'folder'} size={26}/><h3>{trash?'Thùng rác trống':'Chưa có dự án phù hợp'}</h3>{!trash&&<a href="#/templates">Chọn mẫu để bắt đầu →</a>}</div>}
  {dialog&&<Modal title={names[dialog.action]} onClose={()=>{if(!busy)setDialog(null)}}><form className="tk-form" onSubmit={e=>{e.preventDefault();void confirm()}}>
    {['rename','newFolder','renameFolder'].includes(dialog.action)&&<label>{dialog.action==='rename'?'Tên dự án':'Tên thư mục'}<input autoFocus required maxLength={160} value={text} onChange={e=>setText(e.target.value)}/></label>}
    {dialog.action==='move'&&<label>Thư mục đích<select value={text} onChange={e=>setText(e.target.value)}><option value="">Chưa xếp thư mục</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}
    {dialog.action==='removeFolder'&&<p>Các dự án trong “{current?.name}” sẽ chuyển về mục Chưa xếp thư mục.</p>}
    {dialog.entry&&<p>{dialog.entry.title}{dialog.action==='purge'?' · Nội dung, ảnh xem trước và lịch sử của dự án sẽ bị xóa khỏi thiết bị.':''}</p>}
    {error&&<p role="alert">{error}</p>}<div className="form-actions"><button type="button" onClick={()=>setDialog(null)} disabled={busy}>Hủy</button><button className="tk-primary" disabled={busy}>{busy?'Đang xử lý…':'Xác nhận'}</button></div>
  </form></Modal>}
  </section>
}
