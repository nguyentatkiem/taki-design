import {useState} from 'react'
import {FORMATS} from '../doc/formats'
import {Icon} from '../ui/icons'
import {Modal} from './Modal'
import {facetKeys, facets, emptyFilters, validDimensions, type Filters} from './browse'

const presetLabels = [
  ['ig-square','Bài đăng','image'], ['story','Story','page'], ['slides','Trình chiếu','present'],
  ['a3-poster','Áp phích','image'], ['yt-thumb','Bìa video','video'], ['a4','Tài liệu','file']
] as const
export const presets = presetLabels.map(([id,label,icon]) => {
  const format = FORMATS.find(row => row.id === id)!
  return {id, label, icon, w:format.width, h:format.height}
})
export type FormatChoice = typeof presets[number]
export function CreatePanel({custom=false,busy,onCreate,onClose,error}:{
  custom?:boolean;busy:boolean;onCreate:(name:string,width:number,height:number,format?:string)=>void;onClose:()=>void;error:string
}){
  const [manual,setManual] = useState(custom)
  const [width,setWidth] = useState('1080'), [height,setHeight] = useState('1080')
  return <Modal title={manual?'Kích thước tùy chỉnh':'Tạo thiết kế'} onClose={onClose}>
    {manual ? <form className="tk-form" onSubmit={e=>{
      e.preventDefault()
      if(validDimensions(Number(width),Number(height))) onCreate('Thiết kế tùy chỉnh',Number(width),Number(height))
    }}>
      <div className="dimensions">
        <label>Chiều rộng (px)<input type="number" min="1" max="15000" step="1" required value={width} onChange={e=>setWidth(e.target.value)}/></label>
        <label>Chiều cao (px)<input type="number" min="1" max="15000" step="1" required value={height} onChange={e=>setHeight(e.target.value)}/></label>
      </div>
      <small>Mỗi chiều từ 1 đến 15.000 pixel, dùng số nguyên.</small>
      <button className="tk-primary" disabled={busy || !validDimensions(Number(width),Number(height))}>Tạo thiết kế</button>
      <button type="button" onClick={()=>setManual(false)}>Chọn định dạng có sẵn</button>
    </form> : <div className="preset-list">{presets.map(p=><button key={p.id} disabled={busy} onClick={()=>onCreate(p.label,p.w,p.h,p.id)}>
      <Icon name={p.icon}/><strong>{p.label}</strong><small>{p.w} × {p.h} px</small></button>)}
      <button onClick={()=>setManual(true)}><Icon name="resize"/><strong>Kích thước tùy chỉnh</strong></button></div>}
    {error&&<p role="alert">{error}</p>}
  </Modal>
}
export function FilterPanel({current,count,onApply,onClose}:{
  current:Filters;count:(f:Filters)=>number;onApply:(f:Filters)=>void;onClose:()=>void
}){
  const [draft,setDraft]=useState(current)
  return <Modal title="Bộ lọc chi tiết" onClose={onClose}><form className="tk-form filters-modal" onSubmit={e=>{e.preventDefault();onApply(draft)}}>
    {facetKeys.map(k=><fieldset key={k}><legend>{facets[k].title}</legend><div>{Object.entries(facets[k].choices).map(([v,label])=>
      <label key={v}><input type="checkbox" checked={draft[k].includes(v)} onChange={e=>setDraft({...draft,[k]:e.target.checked?[...draft[k],v]:draft[k].filter(x=>x!==v)})}/>{label}</label>)}</div></fieldset>)}
    <div className="filter-actions"><button type="button" onClick={()=>setDraft(emptyFilters())}>Xóa bộ lọc</button><button className="tk-primary">Xem {count(draft)} mẫu</button></div>
  </form></Modal>
}
export const updates = [
  {id:'editor-08', title:'Thêm 100 mẫu Việt và xuất PowerPoint', text:'Thử tách nền AI ngay trên máy, thêm đồ họa, đặt chuyển động cho lớp và xem trước khi trình chiếu.'},
  {id:'editor-07', title:'12 mẫu Việt và công cụ chỉnh ảnh', text:'Mở Mẫu Việt để điền thông tin doanh nghiệp. Thử xóa nền, ghép ảnh và đổi khổ ngay trong trình biên tập.'},
  {id:'catalog-05', title:'505 mẫu theo 12 nhóm ngành', text:'Chọn ngành nghề trong Kho mẫu. Với mẫu đã dịch, bạn có thể chuyển về nội dung gốc trước khi tạo dự án.'},
  {id:'catalog-02', title:'Mở kho mẫu theo nhu cầu',text:'Lọc theo khổ dọc, ngang, vuông hoặc tìm mẫu điền nhanh. Gõ từ khóa có dấu hoặc không dấu.'},
  {id:'variants-02', title:'Ba kiểu phối cho mẫu điền nhanh',text:'Mở một mẫu chứng nhận hoặc danh thiếp để thử Gốc, Aurora và Ink trước khi tạo dự án.'}
]
export function Updates({read,onRead,onClose}:{read:string[];onRead:(ids:string[])=>void;onClose:()=>void}){
  return <Modal title="Thông báo" onClose={onClose}><div className="updates">
    {updates.map(u=><article key={u.id}><strong>{u.title}</strong><p>{u.text}</p><button disabled={read.includes(u.id)} onClick={()=>onRead([u.id])}>{read.includes(u.id)?'Đã đọc':'Đánh dấu đã đọc'}</button></article>)}
  </div></Modal>
}
export function KeysPanel({onClose}:{onClose:()=>void}){
  const mod=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl'
  return <Modal title="Phím tắt" onClose={onClose}><dl className="key-list">{[
    ['Tìm mẫu',mod+' K'],['Đóng cửa sổ đang mở','Esc'],['Hoàn tác',mod+' Z'],['Làm lại',mod+' Shift Z'],
    ['Nhân đôi lớp',mod+' D'],['Chọn tất cả lớp',mod+' A'],['Xóa lớp đang chọn','Delete'],
    ['Di chuyển lớp','↑ ↓ ← →']
  ].map(([label,key])=><div key={label}><dt>{label}</dt><dd><kbd>{key}</kbd></dd></div>)}</dl></Modal>
}

