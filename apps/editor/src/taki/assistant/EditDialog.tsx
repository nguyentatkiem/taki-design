import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import {getUpload,uploadIndex,type UploadInfo} from '../../io/uploads'
import {useEditor} from '../../editor/Editor'
import {useUI} from '../../editor/hooks'
import {DesignDoc,newId} from '../../doc/design'
import {AccountBox} from './AccountBox'
import {ask} from './api'
import {scopeLayers,checkEdits,offlineEdits} from './edits'
import {readBrandKits} from '../Brands'
import type {BrandKit} from '../../panels/brand'
import type {DesignSnapshot} from '../../doc/types'
import {thumbnail} from '../../export/render'
import {createIndependentDesign,listDesigns,persistDesignNow,type DesignEntry} from '../../io/designs'
import {readThread,evidence,writeTurn,pageImage,compatible,type Turn,type Evidence,type Option} from './thread'
import {references,setReference,referenceStyle,type Reference} from './references'
import {inspectPage} from './critique'
import {campaignFormat} from './formats'
import {applyOption,localActions,structuralOption,buttonIntent,groupIntent} from './structure'
import {approvalDate,pickTurn,requestedDay} from './approval'
import {fold} from './plan'
import './studio-ai.css'
const CampaignDialog=lazy(()=>import('../CampaignKitDialog'))

function BlobImage({blob,alt}:{blob:Blob;alt:string}){
 const [url,setUrl]=useState('')
 useEffect(()=>{const url=URL.createObjectURL(blob);setUrl(url);return()=>URL.revokeObjectURL(url)},[blob])
 return url?<img src={url} alt={alt}/>:null
}
type OpenTurn={turn:Turn;data:Evidence;index:number}
const isCritique=(q:string)=>/kho doc|de doc|doc duoc|gop y|nhan xet|danh gia|nhin trang|tren dien thoai|tuong phan/.test(fold(q))
const wantsCampaign=(q:string)=>/chien dich|(?:poster|bai vuong).*(?:story|anh bia)/.test(fold(q))
const guidance='Hãy chọn lớp cần sửa hoặc hỏi “Phần nào khó đọc trên điện thoại?”. Bạn cũng có thể chọn ảnh, đổi chữ trong dấu ngoặc kép, căn giữa hoặc tạo bộ chiến dịch.'
function draftOf(data:Pick<Evidence,'source'|'assets'>,option:Option){
 const doc=new DesignDoc()
 try{doc.load(data.source,data.assets);applyOption(doc,option);return doc}catch(e){doc.destroy();throw e}
}
export default function EditDialog({close}:{close:()=>void}){
 const editor=useEditor(),page=useUI(s=>s.activePageId),selected=useUI(s=>s.selection),id=editor.doc.snapshot.meta.id
 const [scope,setScope]=useState(selected.length?'selected':'page'),[prompt,setPrompt]=useState(''),[model,setModel]=useState('')
 const [online,setOnline]=useState(false),[vision,setVision]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState('')
 const [brand,setBrand]=useState(''),[kits,setKits]=useState<BrandKit[]>([]),[uploads,setUploads]=useState<UploadInfo[]>([]),[upload,setUpload]=useState('')
 const [turns,setTurns]=useState<Turn[]>([]),[view,setView]=useState<OpenTurn>(),[before,setBefore]=useState(false),[ready,setReady]=useState(false),[note,setNote]=useState('')
 const [refPending,setRefPending]=useState<{id:string;checked:boolean}|null>(null)
 const [refSet,setRefSet]=useState<Reference[]>([]),[entries,setEntries]=useState<DesignEntry[]>([]),[refId,setRefId]=useState('')
 const [campaign,setCampaign]=useState<{request?:string;id?:string}>()
 const job=useRef(false),alive=useRef(true)
 useEffect(()=>{let live=true;alive.current=true;setReady(false);setView(undefined);setTurns([])
   Promise.all([readThread(id),references(),listDesigns(),readBrandKits(),uploadIndex()]).then(([t,r,e,k,u])=>{
     if(live){setNote('');setTurns(t);setRefSet(r);setEntries(e);setKits(k);setUploads(u);setReady(true)}
   }).catch(e=>{if(live)setError(e.message)})
   return()=>{live=false;alive.current=false}
 },[id])
 async function act(label:string,fn:()=>Promise<void>){
   if(job.current)return
   job.current=true;setBusy(label);setError('')
   try{await fn()}catch(e){if(alive.current)setError(e instanceof Error?e.message:String(e))}
   finally{job.current=false;if(alive.current)setBusy('')}
 }
 async function record(t:Turn,data?:Evidence){
   const next=await writeTurn(id,t,data)
   if(alive.current)setTurns(next)
 }
 async function reopen(turn:Turn,index=turn.approved??0){
   const data=await evidence(id,turn.id)
   if(!data)throw Error('Chưa đọc được bản xem trước đã lưu.')
   if(data.options.length&&(!Number.isInteger(index)||index<0||index>=data.options.length))throw Error('Số phương án không có trong lượt chat này.')
   setView({turn,data,index});setNote(turn.approvalNote??'');setBefore(false)
   return {turn,data,index}
 }
 async function copy(v:OpenTurn,story:boolean){
   const draft=draftOf(v.data,v.data.options[v.index])
   try{
     const snap=story?campaignFormat(draft.toSnapshot(),'story',1080,1920,i=>draft.assets.get(i)):draft.toSnapshot()
     snap.meta.title=v.data.source.meta.title+' · '+(story?'Story':'Phương án '+(v.index+1))
     const newProject=await createIndependentDesign(snap,[...draft.assets.values()])
     const turn={id:newId(),time:Date.now(),page:v.turn.page,prompt:prompt.trim()||(story?'Dùng phương án cho story':'Mở bản sao'),answer:'Đã tạo '+snap.meta.title+' từ phương án '+(v.index+1)+'.',options:[],project:newProject}
     await record(turn);setPrompt('');location.hash='/d/'+newProject
   }finally{draft.destroy()}
 }
 async function send(force?:'critique'|'campaign'|'style'){
   const q=prompt.trim()||(force==='critique'?'Trên điện thoại, phần nào khó đọc nhất?':force==='style'?'Áp dụng bố cục theo mẫu đã duyệt':'')
   if(force==='campaign'||(!force&&q&&wantsCampaign(q))){setCampaign({request:q});return}
   if(!page||!q)return
   const recall=/tai sao|vi sao|ly do|da duyet gi/.test(fold(q))
   const day=requestedDay(q)
   const missing=day?'Không tìm thấy bản có thời điểm duyệt ngày '+day.toLocaleDateString('vi-VN')+'. Bạn có thể chọn bản khác trong lịch sử bên trên.':'Dự án chưa có phương án phù hợp.'
   if(recall&&(!online||day)){
     const last=pickTurn(day?'hôm qua':'',turns)?.entry
     const answer=last?'Lần gần nhất bạn duyệt “'+last.options[last.approved!]+'”. '+(last.approvalNote?'Lý do bạn ghi: '+last.approvalNote:last.answer):missing
     await record({id:newId(),time:Date.now(),page,prompt:q,answer,options:[]});setPrompt('');return
   }
   const restore=!force&&!recall&&/phuong an\s*\d|(?:dung|quay ve|lay|mo lai).*(?:phuong an|hom qua|ban da duyet)/.test(fold(q)),saved=restore?pickTurn(q,turns,view?.turn):undefined
   if(restore&&!saved){setView(undefined);await record({id:newId(),time:Date.now(),page,prompt:q,answer:missing,options:[]});setPrompt('');return}
   let seed:DesignDoc|undefined
   try{
     let active=page
     if(saved){const v=await reopen(saved.entry,saved.index)
       if(!v.data.options[v.index])throw Error('Số phương án không có trong lượt chat này.')
       if(/story|9:16/.test(fold(q))){setPrompt('');return}
       if(!/(sua|doi|thay|tang|giam|can |chu |mau )/.test(fold(q))){setPrompt('');return}
       seed=draftOf(v.data,v.data.options[v.index]);active=v.turn.page
     }
     const origin=seed??editor.doc,source=origin.toSnapshot(),critique=force==='critique'||isCritique(q)
     let layers=scopeLayers(source,active,critique?'page':scope,selected)
     if(!critique&&/(?:chi |doi |sua |thay )(?:phan )?tieu de/.test(fold(q))){
       const headings=layers.filter(el=>el.type==='text').sort((a,b)=>b.fontSize-a.fontSize)
       layers=headings.length?[headings[0]]:[]
     }
     const refs=refId==='none'?[]:refId?refSet.filter(r=>r.id===refId):refSet
     const kit=kits.find(k=>k.id===brand),banned=(kit?.avoid??'').split(/[,\n]/).filter(Boolean)
     const photo=upload?await getUpload(upload):undefined
     if(upload&&!photo)throw Error('Ảnh đã được gỡ khỏi kho.')
     let answer='',focus:string|undefined,options:Option[]=[]
     if(force==='style'||/theo mau|tham chieu|theo chuan/.test(fold(q))){
       const match=referenceStyle(source,active,layers,refs)
       if(!match.ref||!Object.keys(match.patches).length)throw Error('Chọn mẫu chuẩn có lớp cùng loại với thiết kế hiện tại.')
       answer='Tham chiếu “'+match.ref.name+'” để đặt vị trí, cỡ chữ và màu cho các lớp tương ứng.';options=[{title:'Theo '+match.ref.name,patches:match.patches}]
     }else if(online){
       if(!model)throw Error('Chọn mô hình ChatGPT trước khi gửi.')
       if(critique&&!vision)throw Error('Trong Nguồn xử lý và phạm vi, bật gửi ảnh trang hiện tại để ChatGPT nhìn thấy bố cục.')
       const data=await ask(model,JSON.stringify({request:q,mode:critique?'visual-critique':'conversation',size:[source.meta.width,source.meta.height],page:active,
         history:turns.slice(-12).map(t=>({user:t.prompt,assistant:t.answer,options:t.options,approvalNote:t.approvalNote,approved:t.approved===undefined?null:t.approved+1})),
         layers:layers.map(e=>({id:e.id,name:e.name,type:e.type,x:e.x,y:e.y,w:e.w,h:e.h,...(e.type==='text'?{text:e.text,fontSize:e.fontSize,color:e.color}:{})})),
         selectedLayerIds:selected.filter(id=>layers.some(e=>e.id===id)),chosenImage:photo&&{id:photo.id,name:photo.name},brand:kit&&{name:kit.name,colors:kit.colors,fonts:kit.fonts,voice:kit.voice,avoid:banned},approvedReferences:refs,
         output:'JSON {answer:string,focus?:layerId,options:[{title:string,changes?:[{id,text?,color?,fontSize?,x?,y?,w?,h?,assetId?}],actions?:[{kind:"button",label,afterId?}|{kind:"group",ids:string[]}]}]}. Reply conversationally in Vietnamese. For a question give an answer even without edits. On critique identify a visible layer, explain the evidence, give two distinct feasible fixes. Use supplied references when relevant. If explicitly asked to add a button or group layers, return actions. afterId is the named anchor underneath which the new button goes. Group selected or uniquely identified existing layers on the active page. Ask for clarification when ambiguous. Change only listed layers. Preserve facts. A screenshot is provided only when attached.'}),vision?await pageImage(origin,source,active):undefined)
       if(!data||typeof data!=='object'||!('answer' in data)||typeof data.answer!=='string'||!data.answer.trim())throw Error('ChatGPT chưa trả lời đúng định dạng. Hãy gửi lại.')
       answer=data.answer.slice(0,4000)
       if('focus' in data&&typeof data.focus==='string'&&source.pages[active].elementIds.includes(data.focus))focus=data.focus
       if('options' in data&&Array.isArray(data.options))options=data.options.slice(0,3).map(o=>{
         const patches=o.actions?.length&&!o.changes?.length?{}:checkEdits(o.changes,source,layers,banned,photo)
         if(o.actions?.length)return structuralOption(o.actions,q,source,active,layers,banned,patches)
         return {title:String(o.title??'Phương án').slice(0,100),patches}
       })
     }else if(!critique&&(buttonIntent(q)||groupIntent(q))){
       const pageLayers=layers.filter(e=>source.pages[active].elementIds.includes(e.id))
       options=[structuralOption(localActions(q,pageLayers,selected),q,source,active,pageLayers,banned)]
       answer=options[0].title+'. Xem trước và duyệt để sửa trang.'
     }else if(critique){({answer,focus,options}=inspectPage(source,active,layers))}
     else{const changes=offlineEdits(q,layers,source.meta.width,photo)
       if(changes.length){options=[{title:'Sửa theo yêu cầu',patches:checkEdits(changes,source,layers,banned,photo)}];answer='Đã dựng bản xem trước cho '+changes.length+' lớp.'}
       else answer=guidance
     }
     const reviewPage=focus?active:source.pageOrder.find(p=>source.pages[p].elementIds.some(i=>Object.hasOwn(options[0]?.patches??{},i)))??active
     const turn:Turn={id:newId(),time:Date.now(),page:reviewPage,prompt:q,answer,focus,options:options.map(o=>o.title)}
     if(!options.length&&!focus){await record(turn);setView(undefined)}
     else{const assets=[...origin.assets.values()];if(photo&&!assets.some(a=>a.id===photo.id))assets.push(photo)
       const image=await thumbnail(origin,source,reviewPage,640),thumbnails:Blob[]=[]
       for(const o of options){const d=draftOf({source,assets},o);try{thumbnails.push(await thumbnail(d,d.snapshot,reviewPage,640))}finally{d.destroy()}}
       const data={source,assets,options,image,thumbnails};await record(turn,data);setView({turn,data,index:0});setNote('');setBefore(!!focus)
     }
     setPrompt('')
   }finally{seed?.destroy()}
 }
 async function apply(v:OpenTurn){
   const current=editor.doc.toSnapshot(),option=v.data.options[v.index]
   if(compatible(v.data.source,current)){
     for(const a of v.data.assets)if(!editor.doc.assets.has(a.id))editor.doc.addAsset(a)
     applyOption(editor.doc,option)
   }else{
     const expected=draftOf(v.data,option)
     try{if(!compatible(expected.toSnapshot(),current))throw Error('Trang đã đổi. Mở phương án thành bản sao hoặc gửi lại yêu cầu trên bản hiện tại.')}finally{expected.destroy()}
   }
   await persistDesignNow(editor.doc)
   const turn={...v.turn,approved:v.index,approvedAt:v.turn.approved===v.index?v.turn.approvedAt??Date.now():Date.now(),approvalNote:note.trim()}
   await record(turn);setView({...v,turn});editor.toast('Đã áp dụng và lưu phương án.')
 }
 const marked=view?.turn.focus?view.data.source.elements[view.turn.focus]:undefined
 return <aside className="chat-studio tk-form" role="dialog" aria-label="Trợ lý thiết kế" onKeyDown={e=>e.stopPropagation()}>
 <header><div><strong>Trợ lý thiết kế</strong><small>{editor.doc.snapshot.meta.title} · {online?'ChatGPT':'Lệnh trên máy'}</small></div><button aria-label="Đóng" onClick={close} disabled={!!busy}>×</button></header>
 <details><summary>Nguồn xử lý và phạm vi</summary><AccountBox onModel={setModel}/>
 <label>Nguồn xử lý<select value={online?'chat':'local'} onChange={e=>setOnline(e.target.value==='chat')}><option value="local">Lệnh trên máy</option><option value="chat" disabled={!model}>Hạn mức ChatGPT</option></select></label>
 {online&&<label><input type="checkbox" checked={vision} onChange={e=>setVision(e.target.checked)}/>Gửi ảnh trang hiện tại cho ChatGPT</label>}
 {online&&<small>Lượt gửi gồm yêu cầu, các lớp trong phạm vi chọn, lịch sử gần đây và mô tả các mẫu chuẩn đã chọn.</small>}
 <label>Phạm vi chỉnh sửa<select value={scope} onChange={e=>setScope(e.target.value)}><option value="selected">Lớp đã chọn ({selected.length})</option><option value="page">Trang hiện tại</option><option value="design">Cả thiết kế</option></select></label>
 <label>Bộ nhận diện<select value={brand} onChange={e=>setBrand(e.target.value)}><option value="">Theo thiết kế</option>{kits.map(k=><option value={k.id} key={k.id}>{k.name}</option>)}</select></label>
 {uploads.length>0&&<label>Ảnh thay thế từ kho<select value={upload} onChange={e=>setUpload(e.target.value)}><option value="">Chọn ảnh</option>{uploads.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}</details>
 <details><summary>Mẫu chuẩn đã duyệt ({refSet.length}/10)</summary><p>Chọn các thiết kế làm chuẩn cho vị trí tiêu đề, ảnh, lời kêu gọi hành động và kiểu chữ.</p><div className="chat-references">{entries.map(e=><label key={e.id}><input type="checkbox" checked={refPending?.id===e.id?refPending.checked:refSet.some(r=>r.id===e.id)} disabled={!!busy} onChange={ev=>{const checked=ev.target.checked;void act('Đang ghi mẫu…',async()=>{setRefPending({id:e.id,checked});try{setRefSet(await setReference(e.id,checked,editor.doc,page!))}finally{setRefPending(null)}})}}/>{e.title}</label>)}</div>
 {refSet.filter(r=>!entries.some(e=>e.id===r.id)).map(r=><button key={r.id} disabled={!!busy} onClick={()=>void act('Đang cập nhật…',async()=>setRefSet(await setReference(r.id,false,editor.doc,page!)))}>Bỏ mẫu · {r.name}</button>)}
 {refSet.length>0&&<label>Tham chiếu khi thiết kế<select value={refId} onChange={e=>setRefId(e.target.value)}><option value="">Tự chọn theo khổ</option><option value="none">Bỏ qua</option>{refSet.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}</details>
 <div className="chat-turns" aria-label="Hội thoại dự án">{turns.map(t=><article key={t.id}><p className="chat-user">{t.prompt}</p><p>{t.answer}</p>
 {t.approved!==undefined&&<small>{t.approvedAt?'Duyệt ngày ':'Tạo ngày '}{approvalDate(t)}</small>}{t.approvalNote&&<small>Lý do duyệt · {t.approvalNote}</small>}{(t.options.length>0||t.focus)&&<button disabled={!!busy} onClick={()=>void act('Đang đọc…',async()=>{await reopen(t)})}>{t.approved===undefined?'Xem phương án':'Xem lại bản duyệt '+(t.approved+1)}</button>}
 {t.campaign&&<button onClick={()=>setCampaign({id:t.campaign})}>Mở chiến dịch đã tạo</button>}{t.project&&<a href={'#/d/'+t.project}>Mở thiết kế đã tạo</a>}</article>)}</div>
 {view&&<div className="ai-paper">{view.turn.approved!==undefined&&<strong>{view.turn.approvedAt?'Bản duyệt ngày ':'Phương án tạo ngày '}{approvalDate(view.turn)}</strong>}<div className="chat-candidates">{view.data.options.map((o,i)=><button key={i} aria-pressed={i===view.index} onClick={()=>{setView({...view,index:i});setBefore(false)}}>Phương án {i+1} · {o.title}</button>)}</div>
 {view.data.options[view.index]?.additions&&<small>{Object.entries(view.data.options[view.index].patches).filter(([,patch])=>patch.groupId).map(([id])=>{const el=view.data.source.elements[id];return el?.name||(el?.type==='text'?el.text:id)}).join(' · ')}</small>}
 <label><input type="checkbox" checked={before} onChange={e=>setBefore(e.target.checked)}/>Xem trước khi sửa</label>
 <div className="chat-figure"><BlobImage blob={before||!view.data.thumbnails[view.index]?view.data.image:view.data.thumbnails[view.index]} alt={before?'Trước chỉnh sửa':'Sau chỉnh sửa'}/>
 {marked&&before&&<i style={{left:100*marked.x/view.data.source.meta.width+'%',top:100*marked.y/view.data.source.meta.height+'%',width:100*marked.w/view.data.source.meta.width+'%',height:100*marked.h/view.data.source.meta.height+'%'}}/>}</div>
 {marked&&<button onClick={()=>{setBefore(true);if(editor.doc.snapshot.elements[marked.id])editor.ui.set({activePageId:view.turn.page,selection:[marked.id]})}}>Chỉ vị trí · {marked.name||'Lớp cần xem'}</button>}
 { !!view.data.options.length&&<><label>Lý do duyệt (tùy chọn)<input value={note} maxLength={400} onChange={e=>setNote(e.target.value)}/></label><button className="tk-primary" disabled={!!busy||(view.turn.approved===view.index&&note.trim()===(view.turn.approvalNote??''))} onClick={()=>void act('Đang lưu…',()=>apply(view))}>Áp dụng thay đổi</button>
 <div className="v4-line"><button disabled={!!busy} onClick={()=>void act('Đang tạo…',()=>copy(view,true))}>Dùng phương án cho story</button><button disabled={!!busy} onClick={()=>void act('Đang tạo…',()=>copy(view,false))}>Mở thành bản sao</button></div></>}</div>}
 <div className="chat-compose"><div className="v4-line"><button disabled={!!busy||!ready} onClick={()=>void act('Đang xem trang…',()=>send('critique'))}>Góp ý trên điện thoại</button><button disabled={!!busy||!ready} onClick={()=>setCampaign({request:prompt})}>Tạo chiến dịch</button>{!!refSet.length&&<button disabled={!!busy} onClick={()=>void act('Đang tham chiếu…',()=>send('style'))}>Theo mẫu đã duyệt</button>}</div>
 <label>Yêu cầu chỉnh sửa<textarea rows={3} maxLength={1600} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Hỏi về thiết kế hoặc mô tả điều muốn sửa…" onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();void act('Đang xử lý…',()=>send())}}}/></label>
 <button className="tk-primary" disabled={!!busy||!ready||!prompt.trim()} onClick={()=>void act('Đang xử lý…',()=>send())}>Gửi tin nhắn</button></div>
 {busy&&<small role="status">{busy}</small>}{error&&<p role="alert">{error}</p>}
 {campaign&&<Suspense fallback={null}><CampaignDialog initialRequest={campaign.request} initialModel={online?model:undefined} initialId={campaign.id} close={()=>setCampaign(undefined)} open={nid=>{close();location.hash='/d/'+nid}} onGenerated={async(cid,q)=>{await record({id:newId(),prompt:q,answer:'Đã dựng bộ chiến dịch để duyệt từng bản.',page:page!,options:[],time:Date.now(),campaign:cid});setPrompt('')}}/></Suspense>}
 </aside>
}
