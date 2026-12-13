import {useEffect,useState} from 'react'
import {createDesign} from '../io/designs'
import {makeText,makeShape,makeChart,makeImage} from '../doc/factory'
import {newId} from '../doc/design'
import type {Page,DesignSnapshot,Element} from '../doc/types'
import {PageView} from '../render/PageView'
import {normalize} from './browse'
import {rememberGallery} from './return-to-gallery'

type Item={id:string;title:string;width:number;height:number;count:number;categories:string[];tags:string[]}
type Sheet={name:string;background:Page['background'];layers:Element[]}
const categories:Record<string,string>={business:'Kinh doanh',education:'Giáo dục',events:'Sự kiện',food:'Ẩm thực',marketing:'Marketing',personal:'Cá nhân',presentations:'Thuyết trình',print:'Ấn phẩm in',quotes:'Trích dẫn',social:'Mạng xã hội'}
async function data<T,>(name:string):Promise<T>{
  const res=await fetch('./hycanvas/'+name+'.json')
  if(!res.ok)throw Error('Không tải được dữ liệu mẫu HyCanvas.')
  return res.json()
}
function unpack(sheet:Sheet,id:string){
  const layers=sheet.layers.map(n=>{
    if(n.type==='text')return makeText(n)
    if(n.type==='shape')return makeShape(n.shape,n)
    if(n.type==='chart')return makeChart(n.kind,n)
    if(n.type==='image')return makeImage(n)
    throw Error('Lớp thiết kế chưa được hỗ trợ.')
  })
  const elements=Object.fromEntries(layers.map(n=>[n.id,n]))
  const page:Page={id,name:sheet.name,elementIds:layers.map(n=>n.id),background:sheet.background,notes:'',transition:'none',duration:5}
  return {page,elements}
}
function Cover({item}:{item:Item}){
  const [preview,setPreview]=useState<ReturnType<typeof unpack>>()
  useEffect(()=>{let live=true;data<Sheet>(item.id+'.cover').then(sheet=>{if(live)setPreview(unpack(sheet,item.id+'-cover'))}).catch(()=>{});return()=>{live=false}},[item])
  return <div className="hc-cover">{preview&&<PageView {...preview} width={item.width} height={item.height} displayWidth="100%" displayHeight="100%"/>}</div>
}
export async function openHyTemplate(item:Item){
  const sheets=await data<Sheet[]>(item.id)
  if(!sheets.length||sheets.length!==item.count)throw Error('Dữ liệu mẫu thiếu trang.')
  const snapshot:DesignSnapshot={meta:{id:newId(),title:item.title,width:item.width,height:item.height,unit:'px',createdAt:Date.now(),updatedAt:Date.now()},pageOrder:[],pages:{},elements:{}}
  snapshot.meta.takiTemplate='hycanvas:'+item.id
  const fieldLabels:Record<string,string>={}
  for(const sheet of sheets){
    for(const n of sheet.layers)if(n.type==='text'&&n.takiPattern&&n.name)fieldLabels[n.takiPattern.slice(2,-2)]=n.name
    const {page,elements}=unpack(sheet,newId())
    snapshot.pageOrder.push(page.id);snapshot.pages[page.id]=page;Object.assign(snapshot.elements,elements)
  }
  snapshot.meta.takiFieldLabels=fieldLabels
  return createDesign({snapshot})
}
export function HyCanvas(){
  const [items,setItems]=useState<Item[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState('')
  const [q,search]=useState(''),[category,choose]=useState(''),[page,setPage]=useState(0)
  useEffect(()=>{data<Item[]>('catalog').then(setItems).catch(e=>setError(e.message))},[])
  const results=items.filter(i=>(!category||i.categories.includes(category))&&normalize([i.title,...i.tags,...i.categories.map(c=>categories[c])].join(' ')).includes(normalize(q)))
  return <main className="tk-hub"><a href="#/home">← Trang chủ</a><header><h1>Kho mẫu HyCanvas</h1><p>{items.length||'…'} mẫu cho kinh doanh, mạng xã hội, thuyết trình và in ấn. Chọn mẫu để tạo dự án riêng.</p></header>
    <div className="hub-filters"><input type="search" aria-label="Tìm mẫu HyCanvas" placeholder="Tìm theo tên hoặc từ khóa" value={q} onChange={e=>{search(e.target.value);setPage(0)}}/><select aria-label="Chủ đề" value={category} onChange={e=>{choose(e.target.value);setPage(0)}}><option value="">Tất cả chủ đề</option>{Object.entries(categories).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
    {error&&<p role="alert">{error}</p>}<p role="status">{busy?'Đang tạo dự án…':results.length+' mẫu'}</p>
    <div className="hc-grid">{results.slice(page*8,page*8+8).map(i=><button key={i.id} disabled={!!busy} onClick={async()=>{setBusy(i.id);setError('');try{rememberGallery('#/hycanvas');location.hash='/d/'+await openHyTemplate(i)}catch(e){setError((e as Error).message)}finally{setBusy('')}}}><Cover item={i}/><strong>{i.title}</strong><small>{i.count} trang · {i.width} × {i.height}</small></button>)}</div>
    <div className="hub-filters"><button disabled={!page} onClick={()=>setPage(page-1)}>Trang trước</button><span>{page+1} / {Math.max(1,Math.ceil(results.length/8))}</span><button disabled={(page+1)*8>=results.length} onClick={()=>setPage(page+1)}>Trang sau</button></div>
    <footer>Dữ liệu mẫu của HyScaler / HyCanvas · <a href="./hycanvas/source/LICENSE.txt" target="_blank" rel="noreferrer">AGPL-3.0-only</a> · <a href="./hycanvas/source/NOTICE.txt" target="_blank" rel="noreferrer">Ghi công</a> · <a href="./credits.html" target="_blank" rel="noreferrer">Giấy phép hình minh họa</a> · <a href="https://github.com/hyscaler/HyCanvas/tree/e3852a72f6c51c387b0d41377e8952084834af8c" target="_blank" rel="noreferrer">Mã nguồn và mẫu gốc</a></footer></main>
}
