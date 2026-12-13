import {useEffect,useState} from 'react'
import {openProjectFile} from '../files'

interface LocalInfo {command:string;folder:string;files:{name:string;modified:number}[]}
async function request(file='',signal?:AbortSignal){
  const path='/_taki_agent'+(file?'/'+encodeURIComponent(file):'')
  const res=await fetch(path,{headers:{'X-TAKI-Client':'editor'},cache:'no-store',signal})
  if(!res.ok)throw Error('Không đọc được dữ liệu từ trình khởi chạy trên máy.')
  return res
}
export function AgentSettings(){
  const [info,setInfo]=useState<LocalInfo|null>(null),[revision,setRevision]=useState(0)
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('')
  useEffect(()=>{
    const abort=new AbortController()
    if(location.port==='4187'&&['127.0.0.1','localhost'].includes(location.hostname)){
      void request('',abort.signal).then(async r=>{
        if(!r.headers.get('content-type')?.includes('application/json'))return
        const data:LocalInfo=await r.json()
        if(!abort.signal.aborted&&data.command&&Array.isArray(data.files))setInfo(data)
      }).catch(()=>{if(!abort.signal.aborted)setStatus('Mở bản Mac bằng Mo_TAKI.command để đọc thiết kế từ trợ lý.')})
    }
    return ()=>abort.abort()
  },[revision])
  const config=info&&JSON.stringify({mcpServers:{'taki-design':{command:info.command}}},null,2)
  async function open(name:string){
    setBusy(true);setStatus('')
    try{
      const res=await request(name)
      const id=await openProjectFile(new File([await res.blob()],name))
      if(!id)throw Error('Không mở được thiết kế.')
      location.hash='/d/'+id
    }catch(e){setStatus(e instanceof Error?e.message:'Không mở được thiết kế.')}
    finally{setBusy(false)}
  }
  return <article className="agent-settings"><h3>Trợ lý thiết kế qua MCP</h3>
    {info&&config?<><p>Thêm cấu hình này vào ứng dụng trợ lý hỗ trợ MCP qua stdio. Giữ thư mục TAKI ở vị trí hiện tại sau khi kết nối.</p>
      <details><summary>Cấu hình kết nối</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{config}</pre>
        <button onClick={async()=>{try{await navigator.clipboard.writeText(config);setStatus('Đã sao chép cấu hình.')}catch{setStatus('Hãy chọn và sao chép nội dung cấu hình phía trên.')}}}>Sao chép cấu hình</button>
      </details>
      <p>Thử yêu cầu “Tìm mẫu lớp AI cho đội bán hàng của TAKI. Tạo thiết kế khai giảng ngày 21/01/2027 và gửi đường dẫn tệp.”</p>
      <h4>Thiết kế do trợ lý tạo</h4><p style={{overflowWrap:'anywhere'}}>{info.folder}</p>
      <button disabled={busy} onClick={()=>{setStatus('');setRevision(n=>n+1)}}>Cập nhật danh sách</button>
      {info.files.length?<ul>{info.files.map(f=><li key={f.name}><button disabled={busy} title={f.name}
        onClick={()=>void open(f.name)}>{f.name.replace(/-[0-9a-f]{24}\.takidesign$/,'').replaceAll('-',' ')} · {new Date(f.modified).toLocaleString('vi')}</button></li>)}</ul>:<p>Chưa có tệp. Thiết kế mới sẽ xuất hiện ở đây sau khi cập nhật.</p>}
      {info.files.length>0&&<p>Mở một tệp để tạo bản có thể sửa trong Dự án của tôi.</p>}
    </>:<p>Bản localhost cho Mac có kết nối MCP. Mở bằng Mo_TAKI.command để lấy cấu hình dành cho máy này.</p>}
    {status&&<p role="status">{status}</p>}
  </article>
}
