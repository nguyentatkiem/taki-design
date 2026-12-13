import {useEffect,useState} from 'react'
import {useEditor} from '../editor/Editor'
import {useUI,useDoc} from '../editor/hooks'
import {iconPath,ICON_NAMES,Icon} from '../ui/icons'
import {addLibraryItem,dragProps,type LibraryItem} from '../panels/library'
import {normalize} from './browse'

const aliases:Record<string,string>={
  heart:'Trái tim',star:'Ngôi sao',sparkle:'Lấp lánh',home:'Ngôi nhà',group:'Nhóm',users:'Cộng đồng',
  music:'Âm nhạc',video:'Video',wand:'Đũa thần',folder:'Thư mục',page:'Trang',link:'Liên kết',eye:'Mắt',
  chart:'Biểu đồ',sound:'Âm thanh',pen:'Bút',check:'Dấu tích',search:'Tìm kiếm',comment:'Bình luận',
  lock:'Ổ khóa',arrow:'Mũi tên',crown:'Vương miện',camera:'Máy ảnh',flower:'Hoa',scissors:'Kéo',
  play:'Phát',pause:'Tạm dừng',cursor:'Con trỏ',sun:'Mặt trời',tree:'Cây',bird:'Chim',red:'Đỏ',
  bubble:'Hội thoại',blue:'Xanh',circle:'Hình tròn',leaf:'Lá',fish:'Cá',grape:'Nho',chair:'Ghế',
  city:'Thành phố',skyline:'Đô thị',fruit:'Trái cây',train:'Tàu hỏa',street:'Đường phố',route:'Hành trình',
  bottle:'Chai',tube:'Ống',print:'Tranh',locket:'Mặt dây',botanical:'Thực vật',bolt:'Tia chớp',cloud:'Mây',
}
const sections=[['icon','Biểu tượng'],['stickers','Nhãn dán'],['art','Minh họa']] as const
type Group=typeof sections[number][0]
const icons=[...new Set([...Object.keys(aliases).filter(k=>ICON_NAMES.includes(k)),...ICON_NAMES])].filter(k=>!k.startsWith('nav-') && k!=='logo')
const nameOf=(key:string)=>key.replace(/^char-|^voxel-|^glass-/,'').split('-').map(s=>aliases[s]||s).join(' ')

export function Graphics(){
  const editor=useEditor()
  const [tab,setTab]=useState<Group>('icon')
  const [q,setQ]=useState('')
  const [paths,setPaths]=useState<string[]>([])
  const [failed,setFailed]=useState(false)
  const [color,setColor]=useState('#1756f5')
  const ids=useUI(s=>s.selection)
  const el=useDoc(s=>ids.length===1?s.elements[ids[0]]:undefined)
  const vector=el?.type==='svg' && !el.locked && el.source?.startsWith('taki:')?el:null
  const base=vector?.svg.match(/fill="(#[a-fA-F\d]{6})"/)?.[1]
  const tint=base && vector ? vector.colors[base]||base:color
  useEffect(()=>{
    const ac=new AbortController()
    fetch('./assets.manifest.json',{signal:ac.signal}).then(r=>r.json())
      .then((rows:{path:string}[])=>setPaths(rows.map(r=>r.path)))
      .catch(()=>{if(!ac.signal.aborted)setFailed(true)})
    return ()=>ac.abort()
  },[])
  const matches=(tab==='icon'?icons:paths.filter(p=>p.startsWith('library/'+tab+'/'))).map(path=>{
    const key=path.split('/').pop()!.replace(/\.\w+$/,'')
    return {path,key,label:nameOf(key)}
  }).filter(row=>normalize(row.label+' '+row.key).includes(normalize(q)))
  return <>
    <div className="studio-options graphic-switch">{sections.map(([id,title])=>
      <button key={id} aria-pressed={tab===id} onClick={()=>{setTab(id);setQ('')}}>{title}</button>)}</div>
    <input type="search" placeholder="Tìm hình, ví dụ trái tim" aria-label="Tìm đồ họa" value={q} onChange={e=>setQ(e.target.value)}/>
    <div className="studio-line"><strong>{matches.length} kết quả</strong>
      {tab==='icon' && <label className="icon-tint">Màu biểu tượng<input type="color" value={tint}
        onChange={e=>{
          setColor(e.target.value)
          if(vector && base)editor.update(vector.id,{colors:{...vector.colors,[base]:e.target.value}})
        }}/></label>}</div>
    <p>Bấm để chèn hoặc kéo đồ họa vào trang. Mỗi hình được thêm thành một lớp riêng.</p>
    {failed&&tab!=='icon' && <p role="alert">Không đọc được kho hình.</p>}
    <div className={'graphic-grid '+(tab==='icon'?'vectors':'pictures')}>
      {matches.map(({path,key,label})=>{
        const item:LibraryItem=tab==='icon'?{kind:'svg',name:label,source:'taki:'+key,
          svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="'+tint+'" d="'+iconPath(key)+'"/></svg>'}:
          {kind:'photo',url:'./'+path,w:0,h:0,name:label,credit:'OpenTempl',asLayer:true}
        return <button key={path} title={label} aria-label={label} style={{color:tint}}
          onClick={()=>addLibraryItem(editor,item)} {...dragProps(item)}>
          {tab==='icon'?<Icon name={key} size={25}/>:<img src={'./'+path} draggable={false} loading="lazy" alt=""/>}
        </button>
      })}
    </div>
    {!matches.length && <p>Thử từ khóa khác hoặc chuyển nhóm hình.</p>}
  </>
}
