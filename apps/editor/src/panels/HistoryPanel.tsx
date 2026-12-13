import { useEffect, useState, useRef } from 'react';
import { useEditor } from '../editor/Editor';
import { listVersions, restoreVersion, saveVersion, versionSnapshot, type Version } from '../io/versions';
import { thumbnail } from '../export/render';
import { Icon } from '../ui/icons';

function when(t: number) {
  const d = new Date(t);
  const today = new Date();
  const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `Hôm nay ${time}`;
  return `${d.toLocaleDateString('vi-VN', { day: 'numeric', month: 'short' })} ${time}`;
}

export default function HistoryPanel() {
  const editor = useEditor();
  const [list, setList] = useState<Version[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [label,setLabel]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const pending=useRef(false)
  const load=()=>listVersions(editor.s.meta.id).then(setList)
  useEffect(()=>{void load().catch(()=>setError('Không đọc được lịch sử.'))},[editor])
  useEffect(()=>{
    let live=true
    const urls:Record<string,string>={}
    ;(async()=>{
      for(const v of (list??[]).slice(0,12)){
        if(!live)break
        const {snapshot,doc}=versionSnapshot(v)
        try {
          const pic=await thumbnail(doc,snapshot,snapshot.pageOrder[0],240)
          if(live)urls[v.id]=URL.createObjectURL(pic)
        }catch{/* Preview is optional. */}finally{doc.destroy()}
      }
      if(live)setThumbs({...urls})
    })()
    return ()=>{live=false;Object.values(urls).forEach(url=>URL.revokeObjectURL(url))}
  },[list])
  async function run(fn:()=>Promise<void>){
    if(pending.current)return
    pending.current=true;setBusy(true);setError('')
    try{await fn();await load()}catch(e){setError(e instanceof Error?e.message:'Không thể lưu hoặc khôi phục phiên bản.')}
    finally{pending.current=false;setBusy(false)}
  }
  return (
    <>
      <label>Tên mốc<input aria-label="Tên mốc" value={label} maxLength={80} onChange={e=>setLabel(e.target.value)} placeholder="Ví dụ: Trước khi gửi duyệt"/></label>
      {error&&<p role="alert">{error}</p>}
      <button disabled={busy}
        className="btn btn-ink btn-block"
        onClick={()=>void run(async()=>{await saveVersion(editor.doc,label.trim()||'Mốc thủ công');setLabel('');editor.toast('Đã lưu mốc')})}
      >
        <Icon name="history" /> Lưu mốc hiện tại
      </button>
      <p className="hint">Tự lưu mốc mỗi 10 phút có chỉnh sửa. Giữ 40 mốc gần nhất.</p>
      {list === null ? (
        <div className="hint">Đang tải…</div>
      ) : !list.length ? (
        <div className="empty">
          <h4>Chưa có mốc nào</h4>
          <span className="hint">Lưu mốc để có thể quay lại bố cục hiện tại.</span>
        </div>
      ) : (
        list.map((v) => (
          <div key={v.id} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line-2)' }}>
            <div style={{ width: 88, height: 60, borderRadius: 8, background: 'var(--paper)', overflow: 'hidden', flex: 'none' }}>
              {thumbs[v.id] ? <img src={thumbs[v.id]} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : null}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{when(v.at)}</div>
              <div className="hint">
                {({'Autosave':'Tự động','Before restoring':'Trước khi khôi phục','Saved by hand':'Mốc thủ công'} as Record<string,string>)[v.label]??v.label} · {v.pages} trang
              </div>
            </div>
            <button
              className="btn btn-sm btn-outline"
              disabled={busy} onClick={()=>void run(async()=>{
                await restoreVersion(editor.doc, v);
                editor.ui.set({ selection: [], activePageId: editor.s.pageOrder[0] });
                editor.toast('Đã khôi phục và lưu bản trước đó.');
              })}
            >
              Khôi phục
            </button>
          </div>
        ))
      )}
    </>
  );
}
