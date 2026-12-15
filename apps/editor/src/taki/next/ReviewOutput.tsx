import {useEffect,useRef,useState} from 'react'
import {Modal} from '../Modal'
import {emptyInput,InputList} from '../batch/InputList'
import {spreadsheetCsv} from '../batch/report-csv'
import {download} from '../download'
import type {Table} from '../batch/data'
import {fieldLabels,reviewFiles,type Bindings,type Finding} from './output-review'
export default function ReviewOutput({close,initialTable}:{close:()=>void;initialTable?:Table}){
 const [table,setTable]=useState(initialTable),[files,setFiles]=useState<File[]>([]),[map,setMap]=useState<Bindings>({})
 const [report,setReport]=useState<Finding[]>([]),[running,setRunning]=useState(false),[text,setText]=useState(''),[only,setOnly]=useState(true)
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>()=>controller.current?.abort(),[])
 const reset=()=>{setReport([]);setText('')}
 async function check(){
   if(!table||controller.current)return
   const ctrl=new AbortController();controller.current=ctrl;setRunning(true);reset()
   const rows:Finding[]=[]
   try{await reviewFiles(files,table,map,ctrl.signal,setText,r=>rows.push(r));setReport(rows);setText('Đã đối chiếu xong.')}
   catch(e){setReport(rows);setText(ctrl.signal.aborted?'Đã dừng. Báo cáo mới có các mục đã đọc.':'Chưa hoàn tất · '+(e instanceof Error?e.message:String(e)))}
   finally{controller.current=null;setRunning(false)}
 }
 const fields={...fieldLabels,file:'Tên tệp hoặc trang (tùy chọn)'},bad=report.filter(r=>!r.ok)
 return <Modal wide title="Đối chiếu tệp đã xuất" onClose={()=>{controller.current?.abort();close()}}>
 <div className="tk-form"><p>TAKI đọc chữ và giải mã QR trên từng ảnh hoặc trang PDF, rồi so với nguồn Excel hoặc CSV.</p>
 {!table?<InputList draft={emptyInput} fields={Object.entries(fieldLabels).map(([key,label])=>({key,label,optional:false}))} pageCount={1} onePage onScope={()=>{}} onReady={(_,v)=>{setTable(v);reset()}}/>:<>
 <fieldset disabled={running}><legend>Nguồn · {table.rows.length} dòng</legend><button onClick={()=>{setTable(undefined);setMap({});reset()}}>Chọn lại danh sách</button><div className="kit-fields">{(Object.keys(fields) as (keyof Bindings)[]).map(k=><label key={k}>{fields[k]}<select value={map[k]??''} onChange={e=>{setMap({...map,[k]:e.target.value});reset()}}><option value="">Bỏ qua</option>{table.headers.map(c=><option key={c}>{c}</option>)}</select></label>)}</div>
 <p>{map.file?'Khớp chính xác tên PNG, đường dẫn trong ZIP hoặc tên.pdf#số_trang.':'Mỗi dòng ứng với một ảnh hoặc trang. Tệp được xếp theo tên, trang PDF theo thứ tự. Với tên tùy chỉnh, hãy nối cột tên tệp.'}</p>
 <label>Chọn PNG, PDF hoặc ZIP<input multiple type="file" accept=".png,.pdf,.zip" onChange={e=>{setFiles(Array.from(e.target.files??[]));reset()}}/></label>
 <button className="tk-primary" disabled={!files.length||!Object.keys(fieldLabels).some(k=>map[k as keyof Bindings])} onClick={()=>void check()}>Đối chiếu ngay</button></fieldset></>}
 {running&&<button onClick={()=>controller.current?.abort()}>Dừng đối chiếu</button>}<p role="status">{text}</p>
 {!!report.length&&<><strong>{report.length-bad.length}/{report.length} mục khớp · {bad.length} mục cần xem</strong><label><input type="checkbox" checked={only} onChange={e=>setOnly(e.target.checked)}/>Chỉ xem mục cần kiểm tra</label>
 <ul className="v4-review-list">{(only?bad:report).slice(0,100).map((r,i)=><li key={i}><strong>{r.file} · Dòng {r.line||'—'} · {r.field}</strong><small>Nguồn: {r.expected||'—'} · Đọc được: {r.observed||'—'}</small></li>)}</ul>
 <button onClick={()=>void download(new Blob([spreadsheetCsv([['Tệp','Dòng','Trường','Nguồn','Đọc được','Kết quả'],...report.map(r=>[r.file,String(r.line),r.field,r.expected,r.observed,r.ok?'Khớp':'Cần xem'])])],{type:'text/csv;charset=utf-8'}),'TAKI-doi-chieu.csv').catch(e=>setText(String(e)))}>Tải toàn bộ báo cáo CSV</button></>}
 </div></Modal>
}
