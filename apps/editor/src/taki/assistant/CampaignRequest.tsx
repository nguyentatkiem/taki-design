import {useEffect,useRef,useState} from 'react'
import {ask} from './api'
import {AccountBox} from './AccountBox'
import {InputList,emptyInput} from '../batch/InputList'
import type {Table} from '../batch/data'
import type {Campaign} from '../next/campaign'
import {chooseRow,columnDefaults,plannedCampaign,type Columns} from './plan'
export function CampaignRequest({initial='',initialModel='',base,submit,media,busy}:{initial?:string;initialModel?:string;base:Campaign;submit:(c:Campaign,text:string)=>void;media:(key:'photo'|'logo',file?:File)=>void;busy:boolean}){
 const [prompt,setPrompt]=useState(initial),[table,setTable]=useState<Table>(),[cols,setCols]=useState<Columns>({}),[row,setRow]=useState(0),[error,setError]=useState('')
 const [model,setModel]=useState(initialModel),[online,setOnline]=useState(!!initialModel),[thinking,setThinking]=useState(false)
 const alive=useRef(true),pending=useRef(false)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 async function generate(){
   if(pending.current)return
   pending.current=true
   setThinking(true);setError('')
   try{
     const c=plannedCampaign(prompt,base,table,cols,row)
     if(online){
       if(!model)throw Error('Chọn mô hình ChatGPT trước khi dựng.')
       const result=await ask(model,JSON.stringify({request:prompt,fields:c.brief,outputs:c.outputs,
         task:'Return JSON {variants:[{id,layout,focus,titleScale}]}. Plan a visually coherent campaign with distinct compositions for repeated stories. Use every supplied id exactly once. Choose layout from split, band, column, frame. Focus 0–100, titleScale 65–125. Do not edit source copy, product identifiers or prices.'}))
       if(!result||typeof result!=='object'||!('variants' in result)||!Array.isArray(result.variants))throw Error('Chưa nhận được bộ bố cục từ ChatGPT.')
       const seen=new Set<string>()
       for(const v of result.variants){
         if(!c.outputs.some(o=>o.id===v?.id)||seen.has(v.id)||!['split','band','column','frame'].includes(v.layout)||!Number.isFinite(v.focus)||!Number.isFinite(v.titleScale))throw Error('ChatGPT trả về khổ hoặc bố cục không hợp lệ.')
         c.variants[v.id]={...c.variants[v.id],layout:v.layout,focus:Math.max(0,Math.min(100,v.focus)),titleScale:Math.max(65,Math.min(125,v.titleScale))};seen.add(v.id)
       }
       if(seen.size!==c.outputs.length)throw Error('ChatGPT chưa trả đủ các khổ đã yêu cầu.')
     }
     if(alive.current)submit(c,prompt)
   }catch(e){if(alive.current)setError((e as Error).message)}finally{pending.current=false;if(alive.current)setThinking(false)}
 }
 return <details open={initial?true:undefined} className="ai-campaign-request"><summary>Tạo chiến dịch bằng một yêu cầu</summary><label>Yêu cầu chiến dịch<textarea value={prompt} rows={3} maxLength={1600} onChange={e=>{setPrompt(e.target.value);if(table)setRow(chooseRow(table,cols,e.target.value))}} placeholder="Ra mắt đèn HULAKO SW02, làm một poster, hai story và một ảnh bìa."/></label>
 <div className="kit-fields"><label>Ảnh cho chiến dịch<input type="file" accept="image/*" disabled={busy} onChange={e=>media('photo',e.target.files?.[0])}/></label><label>Logo dùng chung<input type="file" accept="image/*" disabled={busy} onChange={e=>media('logo',e.target.files?.[0])}/></label></div>
 <details><summary>Nguồn lập bố cục</summary><AccountBox onModel={setModel}/><label><input type="checkbox" disabled={!model} checked={online} onChange={e=>setOnline(e.target.checked)}/>Dùng ChatGPT dàn trang từ yêu cầu và dòng dữ liệu đã chọn</label></details>
 <details><summary>Bảng giá Excel hoặc CSV</summary>{!table?<InputList draft={emptyInput} fields={[{key:'sku',label:'SKU',optional:false},{key:'price',label:'Giá',optional:false}]} pageCount={1} onePage onScope={()=>{}} onReady={(_,t)=>{const defaults=columnDefaults(t);setCols(defaults);setTable(t);setRow(chooseRow(t,defaults,prompt))}}/>:<><div className="kit-fields">{(Object.entries({title:'Tên sản phẩm',sku:'SKU',price:'Giá',brand:'Thương hiệu',contact:'Liên hệ',qr:'QR'}) as [keyof Columns,string][]).map(([key,label])=><label key={key}>Cột {label}<select value={cols[key]??''} onChange={e=>{const next={...cols,[key]:e.target.value};setCols(next);setRow(chooseRow(table,next,prompt))}}><option value="">Bỏ qua</option>{table.headers.map(h=><option key={h}>{h}</option>)}</select></label>)}</div>
 <label>Dòng sản phẩm<select value={row} onChange={e=>setRow(+e.target.value)}><option value={-1}>Chọn đúng dòng sản phẩm</option>{table.rows.map((r,i)=><option key={i} value={i}>{table.lines[i]} · {r.join(' · ').slice(0,100)}</option>)}</select></label><button type="button" onClick={()=>setTable(undefined)}>Đổi bảng giá</button></>}</details>
 {online&&<small>ChatGPT sẽ nhận yêu cầu và các trường của dòng nguồn đã chọn để sắp bố cục.</small>}
 {error&&<p role="alert">{error}</p>}<button type="button" className="tk-primary" disabled={busy||thinking||!prompt.trim()} onClick={()=>void generate()}>{thinking?'Đang lập bố cục…':'Dựng các bản để duyệt'}</button></details>
}
