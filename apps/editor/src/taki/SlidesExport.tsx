import {useEffect,useRef,useState} from 'react'
import {useEditor} from '../editor/Editor'
import {useDoc,useUI} from '../editor/hooks'
import {Modal} from './Modal'
import {download} from './download'

export function SlidesExport({close}:{close:()=>void}){
  const editor=useEditor()
  const active=useUI(s=>s.activePageId)
  const order=useDoc(s=>s.pageOrder)
  const pages=useDoc(s=>s.pages)
  const visible=order.filter(id=>pages[id] && !pages[id].hidden)
  const [scope,setScope]=useState('visible')
  const [editable,setEditable]=useState(true)
  const [done,setDone]=useState<number|null>(null)
  const [error,setError]=useState('')
  const abort=useRef<AbortController|null>(null)
  useEffect(()=>()=>abort.current?.abort(),[])
  const ids=scope==='visible'?visible:active?[active]:[]
  async function run(){
    if(abort.current||!ids.length)return
    const control=new AbortController()
    abort.current=control
    setDone(0);setError('')
    try{
      const snapshot=editor.doc.toSnapshot()
      const {exportPptx}=await import('../export/pptx')
      const file=await exportPptx(editor.doc,snapshot,ids,n=>setDone(n),editable,control.signal)
      control.signal.throwIfAborted()
      if(file.size>200*1024*1024)throw Error('Tệp vượt 200 MiB. Hãy xuất ít trang hơn.')
      if(await download(file,snapshot.meta.title+'.pptx')){
        editor.toast('Đã xuất PowerPoint · '+ids.length+' trang')
        close()
      }
    }catch(e){
      setError(control.signal.aborted?'Đã hủy xuất PowerPoint.':e instanceof Error?e.message:'Không tạo được tệp PowerPoint.')
    }finally{abort.current=null;setDone(null)}
  }
  return <Modal title="Xuất PowerPoint" onClose={()=>{if(!abort.current)close()}}>
    <div className="tk-form">
      <button disabled={done!==null} onClick={()=>{close();editor.ui.set({panel:'check',tool:'select',editingTextId:null})}}>Kiểm tra thiết kế trước khi xuất</button>
      <label>Trang xuất<select aria-label="Trang xuất" disabled={done!==null} value={scope} onChange={e=>setScope(e.target.value)}>
        <option value="visible">Các trang đang hiện ({visible.length})</option>
        <option value="current">Chỉ trang đang chọn</option>
      </select></label>
      <label>Cách xuất chữ<select aria-label="Cách xuất chữ" disabled={done!==null} value={editable?'text':'visual'} onChange={e=>setEditable(e.target.value==='text')}>
        <option value="text">Ưu tiên sửa chữ trong PowerPoint</option>
        <option value="visual">Giữ hình thức chữ có hiệu ứng</option>
      </select></label>
      <p>{editable?'Bạn sửa được chữ thông thường và hình cơ bản. Một số hiệu ứng chữ sẽ được giản lược.':'Chữ có hiệu ứng được chuyển thành ảnh riêng để giữ hình thức.'}</p>
      <p>Bảng và biểu đồ thông dụng cho phép sửa số liệu trong PowerPoint. Lớp có hiệu ứng, chữ cong và đồ họa phức tạp được xuất thành ảnh. Chuyển trang có thể khác trong PowerPoint. Chuyển động từng lớp chỉ phát trong TAKI DESIGN.</p>
      {!ids.length&&<p role="alert">Không có trang hiện. Hãy chọn trang hiện tại.</p>}
      {error&&<p role="alert">{error}</p>}
      {done===null?<button className="tk-primary" disabled={!ids.length} onClick={()=>void run()}>Tải PowerPoint (.pptx)</button>:
        <><progress max={ids.length} value={done}/><span role="status">Đang tạo tệp · {done} / {ids.length} trang</span>
        <button onClick={()=>abort.current?.abort()}>Hủy xuất</button></>}
    </div>
  </Modal>
}
