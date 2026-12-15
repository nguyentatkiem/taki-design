import {useEffect,useRef,useState} from 'react'
import {Modal} from './Modal'
import {artDirections,directionIds,directionCopy} from './next/directions'
import {normalize} from './browse'
import {designFromBrief, readBrief, recommend} from './brief'
import {catalog} from './catalog'
import {references,type Reference} from './assistant/references'
import {AccountBox} from './assistant/AccountBox'
import {ask} from './assistant/api'
import {BriefCard} from './assistant/BriefCard'
import type {Asset} from '../doc/types'
import {preparePhoto} from '../io/upload'
import {readBrandKits} from './Brands'
import type {BrandKit} from '../panels/brand'
import type {Card} from './catalog'

export function BriefDialog({close,open}:{close:()=>void,open:(id:string)=>void}){
  const [brief,setBrief]=useState('')
  const [matches,setMatches]=useState<Card[]>([])
  const [selected,select]=useState(0)
  const [descriptions,setDescriptions]=useState<string[]>([])
  const [titles,setTitles]=useState<string[]>([]),[copy,setCopy]=useState(0)
  const [lockFacts,setLockFacts]=useState(true),[date,setDate]=useState(''),[price,setPrice]=useState('')
  const [approved,setApproved]=useState<Reference[]>([]),[refId,setRefId]=useState('')
  const reference=approved.find(r=>r.id===refId)
  useEffect(()=>{references().then(setApproved).catch(()=>{})},[])
  const directions=artDirections(brief)
  const [title,setTitle]=useState(''),[company,setCompany]=useState(''),[website,setWebsite]=useState('')
  const [detail,setDetail]=useState(''),[format,setFormat]=useState('original')
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const lock=useRef(false)
  const [summary,setSummary]=useState(''),[why,setWhy]=useState<Record<string,string>>({})
  const [kits,setKits]=useState<BrandKit[]>([]),[kitId,setKitId]=useState(''),[photo,setPhoto]=useState<Asset>()
  const [model,setModel]=useState(''),[useAI,setUseAI]=useState(false)
  const blankDate=/(?:để trống|chưa (?:có|điền)).{0,28}ngày|ngày.{0,30}(?:để trống|chưa điền)/iu.test(brief)
  const kit=kits.find(k=>k.id===kitId)
  useEffect(()=>{readBrandKits().then(setKits).catch(()=>{})},[])
  async function suggest(){
    if(lock.current)return
    setBusy(true);lock.current=true
    try{
    const fields=readBrief(brief)
    const ranked=recommend(brief)
    let candidates=ranked.slice(0,3).map(x=>x.card)
    let reasons=Object.fromEntries(ranked.slice(0,3).map(x=>[x.card.key,x.reason]))
    const copyOptions=directionCopy(brief,fields.title),lines=copyOptions.map(c=>c.title)
    if(useAI&&model){
      const pool=ranked.length?ranked.slice(0,32).map(x=>x.card):catalog.slice(0,32)
      const result=await ask(model,JSON.stringify({brief,brand:kit?.name,voice:kit?.voice,avoid:kit?.avoid,reference,templates:pool.map(c=>({id:c.key,name:c.name,group:c.group})),directions:directions.map(d=>d[0]),output:'JSON {choices:[{id,title,reason}]} in given direction order, with three distinct IDs, headlines and reasons in Vietnamese. Preserve supplied facts. Do not invent claims, dates or prices.'})) as {title?:string;choices?:{id:string;reason:string;title?:string}[]}
      if(!Array.isArray(result?.choices))throw Error('Phương án AI chưa hợp lệ.')
      const seen=new Set<string>();candidates=[];reasons={}
      for(const x of result.choices){const c=pool.find(item=>item.key===x?.id)
        if(c&&!seen.has(c.key)&&candidates.length<3){seen.add(c.key);candidates.push(c);if(x.title?.trim())lines[candidates.length-1]=x.title.trim().slice(0,140);reasons[c.key]=String(x.reason??'').slice(0,160)}}
      if(candidates.length<Math.min(3,pool.length))throw Error('AI chưa trả đủ phương án khác nhau.')

    }
    setSummary(ranked.length+' mẫu phù hợp trong '+catalog.length+' mẫu');setWhy(reasons)
    setError(candidates.length?'':'Hãy thêm ngành nghề hoặc chủ đề, chẳng hạn cà phê, tuyển dụng hoặc đào tạo AI.');
    select(0);setCopy(0);setTitles(lines);setMatches(candidates);setTitle(lines[0]);setDate(fields.date);setPrice(brief.match(/(?:giá|học phí)\s*[:=]?\s*([\d][\d., ]*(?:triệu|nghìn|ngàn|đồng|vnđ|vnd|đ|₫)?)/iu)?.[1]?.trim()??'');setCompany(fields.brand||kit?.name||'')
    setWebsite(fields.website);setDescriptions(copyOptions.map(c=>c.detail));setDetail(copyOptions[0].detail)
    setFormat(/story|reels|9 16/.test(normalize(brief))?'story':/vuong|1 1/.test(normalize(brief))?'square':'original')
    }catch(e){setError((e as Error).message)}finally{setBusy(false);lock.current=false}
  }
  async function create(){
    if(lock.current)return
    lock.current=true;setBusy(true);setError('')
    try{open(await designFromBrief(matches[selected],title.trim(),company.trim(),website.trim(),detail.trim(),format,{brand:kit,photo,blankDate,lockFacts,date,price,reference,direction:directionIds[selected]}))}
    catch(err){setError(err instanceof Error?err.message:'Chưa tạo được thiết kế.')}
    finally{lock.current=false;setBusy(false)}
  }
  return <Modal title="Thiết kế từ mô tả" wide onClose={()=>{if(!lock.current)close()}}>
    <div className="tk-form brief-form"><label>Yêu cầu bằng tiếng Việt
      <textarea rows={3} maxLength={1600} disabled={busy} value={brief} onChange={e=>{setBrief(e.target.value);setMatches([]);setError('')}}
        placeholder={'Tạo poster khóa học AI, tiêu đề “AI cho đội sales”, thương hiệu TAKI Academy, ngày 20/12, taki.vn'}/></label>
      <details><summary>Nhận diện, ảnh và nguồn AI</summary><AccountBox onModel={setModel}/>
      <label><input type="checkbox" checked={useAI} disabled={!model||busy} onChange={e=>setUseAI(e.target.checked)}/>Dùng ChatGPT chọn mẫu và viết tiêu đề</label>
      {!!approved.length&&<label>Mẫu chuẩn cho bìa<select value={refId} onChange={e=>setRefId(e.target.value)}><option value="">Theo bố cục đã chọn</option>{approved.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
      <label>Nhận diện cho bản nháp<select disabled={busy} value={kitId} onChange={e=>setKitId(e.target.value)}><option value="">Theo mẫu</option>{kits.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select></label>
      <label>Ảnh dùng cho bản nháp<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];if(file)try{setPhoto(await preparePhoto(file))}catch(err){setError((err as Error).message)}}}/></label>
      </details><button className="btn btn-outline" disabled={brief.trim().length<3||busy||(useAI&&!model)} onClick={()=>void suggest()}>Gợi ý bố cục</button>
      {matches.length>0&&<><small>{summary}</small><div className="brief-options">{matches.map((card,index)=><button key={card.key} aria-pressed={selected===index} disabled={busy} onClick={()=>{select(index);setDetail(descriptions[index]??'')}}>
        <BriefCard {...{card,title:titles[index],company,website,detail:descriptions[index],format,brand:kit,photo,blankDate,lockFacts,date,price,reference,direction:directionIds[index]}}/><span>{directions[index][0]}</span><small>{directions[index][1]} {why[card.key]}</small></button>)}</div>
      <label>Lấy tiêu đề từ phương án<select value={copy} onChange={e=>{const i=+e.target.value;setCopy(i);setTitle(titles[i])}}>{matches.map((c,i)=><option key={c.key} value={i}>{directions[i][0]}</option>)}</select></label>
      <div className="v4-mixed"><BriefCard {...{card:matches[selected],title,company,website,detail,format,brand:kit,photo,blankDate,lockFacts,date,price,reference,direction:directionIds[selected]}}/><small>Bản sẽ mở trong trình sửa · {directions[selected][0]}</small></div>
      <div className="tk-pair"><label>Ngày hiển thị<input disabled={blankDate} value={date} onChange={e=>setDate(e.target.value)}/></label><label>Giá hiển thị<input value={price} onChange={e=>setPrice(e.target.value)}/></label></div>
      <label><input type="checkbox" checked={lockFacts} onChange={e=>setLockFacts(e.target.checked)}/>Khóa lớp logo, ngày và giá trên trang bìa</label>
      <label>Tiêu đề<input value={title} maxLength={140} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Nội dung phụ<input value={detail} maxLength={240} placeholder="Nhập thông điệp hoặc thông tin đã xác nhận" onChange={e=>setDetail(e.target.value)}/></label>
      <div className="tk-pair"><label>Thương hiệu<input value={company} maxLength={100} onChange={e=>setCompany(e.target.value)}/></label>
      <label>Website<input value={website} maxLength={120} onChange={e=>setWebsite(e.target.value)}/></label></div>
      <label>Khổ thiết kế<select value={format} onChange={e=>setFormat(e.target.value)}><option value="original">Theo mẫu</option>
        <option value="square">Bài vuông · 1:1</option><option value="story">Story · 9:16</option><option value="wide">Bài ngang · 16:9</option></select></label>
      <button className="tk-primary" disabled={busy||!title.trim()} onClick={()=>void create()}>{busy?'Đang tạo…':'Tạo thiết kế từ mô tả'}</button></>}
      {error&&<p role="alert">{error}</p>}
    </div></Modal>
}
