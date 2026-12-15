import {useEffect,useState} from 'react'
import {db} from '../io/db'
import {AccountBox} from './assistant/AccountBox'
import {AgentSettings} from './agent/AgentSettings'
import {Modal} from './Modal'

export function Settings(){
  const [format,setFormat]=useState('png'),[size,setSize]=useState('Đang đọc…'),[message,setMessage]=useState(''),[confirm,setConfirm]=useState(false)
  const [,setModel]=useState('')
  const desktop=!!window.tavlaDesktop
  function usage(){
    if(!navigator.storage?.estimate){setSize('Chưa xác định được dung lượng');return}
    navigator.storage.estimate().then(s=>setSize(s.usage===undefined?'Chưa xác định được dung lượng':(s.usage/1048576).toFixed(1)+' MiB đang dùng')).catch(()=>setSize('Chưa xác định được dung lượng'))
  }
  useEffect(()=>{usage();db.get('settings','taki:export-format').then(v=>setFormat(v==='jpg'?'jpg':'png')).catch(()=>setMessage('Không đọc được tùy chọn.'))},[])
  async function clearOffline(){
    setConfirm(false)
    try{
      const base=new URL('./',location.href).href
      const reg=await navigator.serviceWorker.getRegistration(base)
      if(reg?.scope===base)await reg.unregister()
      for(const key of await caches.keys()){
        if(!/^taki-design-[a-f0-9]{16}$/.test(key))continue
        const cache=await caches.open(key)
        if(await cache.match(new URL('index.html',base)))await caches.delete(key)
      }
      setMessage('Đã gỡ gói mẫu ngoại tuyến. Dự án và bộ nhận diện vẫn được lưu. Tải lại trang khi có kết nối để cài lại.');usage()
    }catch{setMessage('Không gỡ được gói mẫu. Vui lòng thử lại khi có kết nối.')}
  }
  return <section className="device-settings"><article><h3>Xuất ảnh</h3><label>Định dạng mặc định<select aria-label="Định dạng mặc định" value={format} onChange={async e=>{const v=e.target.value;try{await db.set('settings','taki:export-format',v);setFormat(v)}catch{setMessage('Không lưu được tùy chọn.')}}}><option value="png">PNG</option><option value="jpg">JPEG</option></select></label></article>
    <article><h3>Dữ liệu trên thiết bị</h3><p>{size}</p>{desktop?<p>Mẫu và phông chữ có sẵn trong ứng dụng.</p>:<button onClick={()=>setConfirm(true)} disabled={!('caches' in window)||!('serviceWorker' in navigator)}>Gỡ gói mẫu ngoại tuyến</button>}</article>
    <article><h3>Tài khoản ChatGPT</h3><AccountBox onModel={setModel}/></article>
    <AgentSettings/>
    <article><h3>TAKI DESIGN 4.2.0</h3><p>961 mẫu · TAKI Việt Nam, OpenTempl, Canvix và HyCanvas</p><a href="./credits.html" target="_blank" rel="noreferrer">Xem nguồn và ghi công ↗</a></article>
    {message&&<p role="status">{message}</p>}
    {confirm&&<Modal title="Gỡ gói mẫu ngoại tuyến" onClose={()=>setConfirm(false)}><div className="tk-form"><p>Trình duyệt sẽ cần kết nối để mở lại kho mẫu. Các dự án đã tạo vẫn còn trên thiết bị.</p><div className="form-actions"><button onClick={()=>setConfirm(false)}>Hủy</button><button onClick={()=>void clearOffline()}>Gỡ gói mẫu</button></div></div></Modal>}
  </section>
}
