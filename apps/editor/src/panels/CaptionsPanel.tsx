import { useMemo, useRef, useState } from 'react';
import { newId } from '../doc/design';
import type { CaptionCue, Page } from '../doc/types';
import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import { captionTime, collectCaptions, distributeCaptions, readCaptionFile, sceneMs, writeCaptions, type CaptionFormat } from '../io/captions';
import { download } from '../taki/download';
import { Modal } from '../taki/Modal';
import { Section } from './controls';

export function CaptionsPanel() {
  const editor = useEditor();
  const active = useUI(s => s.activePageId);
  const order = useDoc(s => s.pageOrder);
  const pages = useDoc(s => s.pages);
  const page = active ? pages[active] : undefined;
  const [scope,setScope] = useState<'visible'|'scene'>('visible');
  const [error,setError] = useState('');
  const [reading,setReading] = useState(false);
  const [pending,setPending] = useState<{name:string; cues:CaptionCue[]; pageIds:string[]} | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const scopeIds = scope === 'scene' ? (active ? [active] : []) : order.filter(id => pages[id] && !pages[id].hidden);
  const preview = useMemo(() => pending ? distributeCaptions(pending.cues,pending.pageIds.map(id=>pages[id]).filter(Boolean)) : null, [pending,pages]);
  async function load(file: File) {
    const pageIds = scopeIds;
    setError(''); setReading(true);
    try {
      const cues = (await readCaptionFile(file)).map(c => ({...c,id:newId()}));
      setPending({name:file.name,cues,pageIds});
    } catch (e) { setError(e instanceof Error ? e.message : 'Không đọc được tệp phụ đề.'); }
    finally { setReading(false); }
  }
  function apply() {
    if (!preview || !pending) return;
    editor.doc.undo.stopCapturing();
    editor.doc.transact(() => {
      for (const [id,captions] of preview.pages) editor.doc.updatePage(id,{captions});
    });
    editor.doc.undo.stopCapturing();
    editor.toast('Đã nhập phụ đề'); setPending(null);
  }
  async function save(format: CaptionFormat) {
    setError('');
    try {
      const cues = collectCaptions(scopeIds.map(id => pages[id]));
      if (!cues.length) throw Error('Phạm vi đã chọn chưa có phụ đề trong thời lượng phát.');
      const suffix = scope === 'scene' ? ' - cảnh '+(order.indexOf(active ?? '')+1) : '';
      const body = new Blob([writeCaptions(cues,format)],{type:format==='vtt'?'text/vtt;charset=utf-8':'application/x-subrip;charset=utf-8'});
      await download(body,editor.s.meta.title+suffix+'.'+format);
    } catch (e) { setError(e instanceof Error ? e.message : 'Không lưu được tệp phụ đề.'); }
  }
  return <div className="caption-panel">
    <label>Phạm vi tệp phụ đề<select value={scope} onChange={e=>{setScope(e.target.value as typeof scope);setError('');}}>
      <option value="visible">Các cảnh đang hiện</option><option value="scene">Cảnh đang chọn</option>
    </select></label>
    <input hidden ref={input} type="file" accept=".srt,.vtt" aria-label="Tệp phụ đề" onChange={e=>{
      const file=e.target.files?.[0]; e.target.value=''; if(file) void load(file);
    }}/>
    <button className="btn btn-ink" disabled={reading||!scopeIds.length} onClick={()=>input.current?.click()}>{reading?'Đang đọc…':'Nhập SRT hoặc VTT'}</button>
    <div className="caption-actions"><button className="btn btn-outline" onClick={()=>save('srt')}>Tải SRT</button>
      <button className="btn btn-outline" onClick={()=>save('vtt')}>Tải VTT</button></div>
    {error && <p role="alert">{error}</p>}
    {page && <SceneCues key={page.id} page={page} number={order.indexOf(page.id)+1}/>}
    {pending && preview && <Modal title="Nhập phụ đề" onClose={()=>setPending(null)}>
      <p><strong>{pending.name}</strong></p>
      <p>{pending.cues.length-preview.outside} câu nằm trong thời lượng của {preview.pages.size} cảnh.
        {preview.outside>0 && ` Bỏ qua ${preview.outside} câu nằm sau thời điểm kết thúc.`}
        {preview.clipped>0 && ` Cắt ${preview.clipped} câu tại cuối phạm vi.`}</p>
      {[...preview.pages.keys()].some(id=>pages[id]?.captions?.length) &&
        <p>Nhập tệp sẽ thay phụ đề hiện có trong các cảnh đã chọn. Có thể hoàn tác ngay sau khi nhập.</p>}
      <button className="tk-primary" disabled={pending.cues.length===preview.outside} onClick={apply}>Áp dụng phụ đề</button>
    </Modal>}
  </div>;
}

function SceneCues({page,number}: {page:Page;number:number}) {
  const editor=useEditor();
  const [selected,select]=useState<string|null>(null);
  const cues=page.captions ?? [];
  const current=selected==='new'?undefined:cues.find(c=>c.id===selected) ?? cues[0];
  function change(next: CaptionCue[]) {
    editor.doc.undo.stopCapturing();
    editor.doc.updatePage(page.id,{captions:next.sort((a,b)=>a.startMs-b.startMs)});
    editor.doc.undo.stopCapturing();
  }
  function save(cue: CaptionCue) {
    const previous=editor.s.pages[page.id]?.captions ?? [];
    change(previous.some(c=>c.id===cue.id) ? previous.map(c=>c.id===cue.id?cue:c) : [...previous,cue]);
    select(cue.id);
  }
  const duration=sceneMs(page);
  const lastEnd=cues.reduce((end,c)=>Math.max(end,c.endMs),0);
  const nextStart=lastEnd<duration ? lastEnd : 0;
  return <Section title={`Phụ đề cảnh ${number}`}>
    <label>Câu đang sửa<select value={current?.id ?? 'new'} onChange={e=>select(e.target.value)}>
      {cues.map((c,i)=><option key={c.id} value={c.id}>{i+1}. {c.text.slice(0,80)}</option>)}
      <option value="new">Thêm câu mới</option>
    </select></label>
    <CueEditor key={JSON.stringify(current ?? ['new',nextStart,duration])} cue={current} duration={duration} nextStart={nextStart}
      save={save} remove={()=>{if(current) change((editor.s.pages[page.id]?.captions ?? []).filter(c=>c.id!==current.id));select(null);}}/>
  </Section>;
}

function CueEditor({cue,duration,nextStart,save,remove}: {
  cue?:CaptionCue; duration:number; nextStart:number; save:(c:CaptionCue)=>void; remove:()=>void;
}) {
  const [start,setStart]=useState(String((cue?.startMs ?? nextStart)/1000));
  const [end,setEnd]=useState(String((cue?.endMs ?? Math.min(nextStart+2000,duration))/1000));
  const [text,setText]=useState(cue?.text ?? '');
  const [error,setError]=useState('');
  function commit() {
    const startMs=Math.round(Number(start)*1000),endMs=Math.round(Number(end)*1000);
    if (!start.trim() || !end.trim() || !Number.isSafeInteger(startMs) || !Number.isSafeInteger(endMs) ||
      startMs<0 || endMs<=startMs || endMs>duration) {
      setError(`Chọn thời điểm từ 0 đến ${duration/1000} giây, với điểm ra sau điểm vào.`); return;
    }
    if (!text.trim()) { setError('Hãy nhập nội dung phụ đề.'); return; }
    setError('');
    save({...cue,id:cue?.id ?? newId(),startMs,endMs,text:text.trim().replace(/\n\s*\n/g,'\n')});
  }
  return <>
    <div className="caption-times"><label>Vào (giây)<input type="number" min="0" step="0.001" value={start} onChange={e=>setStart(e.target.value)}/></label>
      <label>Ra (giây)<input type="number" min="0" step="0.001" value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
    <label>Nội dung phụ đề<textarea value={text} rows={3} onChange={e=>setText(e.target.value)}/></label>
    {cue && cue.endMs>duration && <p className="hint">Cảnh kết thúc tại {captionTime(duration)}. Phần sau mốc này sẽ được cắt khi phát.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="caption-actions"><button className="btn btn-ink" onClick={commit}>{cue?'Lưu câu':'Thêm câu'}</button>
      {cue && <button className="btn btn-outline" onClick={remove}>Xóa câu</button>}</div>
  </>;
}
