import {useRef,useState} from 'react'
import {Modal} from './Modal'
import {coverUrl,normalize} from './browse'
import {designFromBrief, readBrief, suggestDesigns} from './brief'
import type {Card} from './catalog'

export function BriefDialog({close,open}:{close:()=>void,open:(id:string)=>void}){
  const [brief,setBrief]=useState('')
  const [matches,setMatches]=useState<Card[]>([])
  const [selected,select]=useState(0)
  const [title,setTitle]=useState(''),[company,setCompany]=useState(''),[website,setWebsite]=useState('')
  const [detail,setDetail]=useState(''),[format,setFormat]=useState('original')
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const lock=useRef(false)
  function suggest(){
    const fields=readBrief(brief)
    const candidates=suggestDesigns(brief)
    setError(candidates.length?'':'Hãy thêm ngành nghề hoặc chủ đề, chẳng hạn cà phê, tuyển dụng hoặc đào tạo AI.');
    select(0);setMatches(candidates);setTitle(fields.title);setCompany(fields.brand)
    setWebsite(fields.website);setDetail(fields.date?'Ngày '+fields.date:'')
    setFormat(/story|reels|9 16/.test(normalize(brief))?'story':/vuong|1 1/.test(normalize(brief))?'square':'original')
  }
  async function create(){
    if(lock.current)return
    lock.current=true;setBusy(true);setError('')
    try{open(await designFromBrief(matches[selected],title.trim(),company.trim(),website.trim(),detail.trim(),format))}
    catch(err){setError(err instanceof Error?err.message:'Chưa tạo được thiết kế.')}
    finally{lock.current=false;setBusy(false)}
  }
  return <Modal title="Thiết kế từ mô tả" wide onClose={()=>{if(!lock.current)close()}}>
    <div className="tk-form brief-form"><label>Yêu cầu bằng tiếng Việt
      <textarea rows={3} maxLength={1600} disabled={busy} value={brief} onChange={e=>{setBrief(e.target.value);setMatches([]);setError('')}}
        placeholder={'Tạo poster khóa học AI, tiêu đề “AI cho đội sales”, thương hiệu TAKI Academy, ngày 20/12, taki.vn'}/></label>
      <button className="btn btn-outline" disabled={brief.trim().length<3||busy} onClick={suggest}>Gợi ý bố cục</button>
      {matches.length>0&&<><div className="brief-options">{matches.map((card,index)=><button key={card.key} aria-pressed={selected===index} disabled={busy} onClick={()=>select(index)}>
        <img src={coverUrl(card)} alt=""/><span>{card.name}</span></button>)}</div>
      <label>Tiêu đề<input value={title} maxLength={140} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Nội dung phụ<input value={detail} maxLength={240} placeholder="Dùng nội dung của mẫu" onChange={e=>setDetail(e.target.value)}/></label>
      <div className="tk-pair"><label>Thương hiệu<input value={company} maxLength={100} onChange={e=>setCompany(e.target.value)}/></label>
      <label>Website<input value={website} maxLength={120} onChange={e=>setWebsite(e.target.value)}/></label></div>
      <label>Khổ thiết kế<select value={format} onChange={e=>setFormat(e.target.value)}><option value="original">Theo mẫu</option>
        <option value="square">Bài vuông · 1:1</option><option value="story">Story · 9:16</option><option value="wide">Bài ngang · 16:9</option></select></label>
      <button className="tk-primary" disabled={busy||!title.trim()} onClick={()=>void create()}>{busy?'Đang tạo…':'Tạo thiết kế từ mô tả'}</button></>}
      {error&&<p role="alert">{error}</p>}
    </div></Modal>
}
