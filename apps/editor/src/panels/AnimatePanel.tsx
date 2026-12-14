import { useEffect, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import type { AnimationKind, Element, PageTransition } from '../doc/types';
import { ANIMATIONS, animState } from '../render/animate';
import {MotionPoints} from './MotionPoints'
import { Section, Slider } from './controls';

// Each tile plays its animation on hover, using the same maths as Present mode.
function Preview({ kind, playing }: { kind: AnimationKind; playing: boolean }) {
  const [t, setT] = useState(10000);
  useEffect(() => {
    if (!playing) {
      setT(10000);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const loop = () => {
      const e = (performance.now() - t0) % 1600;
      setT(e);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  const glyph = (time: number, fade = 1) => {
    const s = animState({ kind, delay: 0, duration: 900 }, time);
    return {
      display: 'block',
      fontWeight: 700,
      fontSize: 26,
      opacity: s.opacity * fade,
      transform: `translate(${s.tx * 40}px, ${s.ty * 30}px) rotate(${s.rotate}deg) scale(${s.scale})`,
      filter: s.blur ? `blur(${s.blur / 3}px)` : undefined,
      clipPath: s.reveal < 1 ? `inset(0 ${100 - s.reveal * 100}% 0 0)` : undefined,
    } as React.CSSProperties;
  };
  if (playing) return <span style={glyph(t)}>Ag</span>;
  // At rest each tile keeps a faint trace of where its motion starts, so the
  // tiles read apart without hovering.
  return (
    <span style={{ position: 'relative', display: 'block' }}>
      <span style={{ ...glyph(kind === 'typewriter' || kind === 'wipe' ? 380 : 220, 0.32), position: 'absolute', inset: 0 }}>Ag</span>
      <span style={glyph(10000)}>Ag</span>
    </span>
  );
}

export default function AnimatePanel() {
  const editor = useEditor();
  const sel = useUI((s) => s.selection);
  const pageId = useUI((s) => s.activePageId);
  const els = useDoc((s) => sel.map((id) => s.elements[id]).filter(e=>e && !e.locked && !e.hidden)) as Element[];
  const [hover, setHover] = useState<AnimationKind | null>(null);
  const el = els.find(e=>!e.locked && !e.hidden);
  const page = useDoc(s=>pageId ? s.pages[pageId]:null);
  const order = useDoc(s=>s.pageOrder.filter(id=>!s.pages[id]?.hidden));
  const [scope,setScope] = useState<'layer'|'page'>('layer')
  const pageMode = scope==='page' || !el
  if(!page || !pageId) return null
  const options:Record<PageTransition,string>={none:'Không',fade:'Mờ dần',slide:'Trượt',zoom:'Thu phóng',flip:'Lật trang',circle:'Vòng tròn'}
  const labels:Record<AnimationKind,string>={none:'Không',fade:'Hiện dần',rise:'Bay lên',drop:'Thả xuống',pop:'Bật lên',wipe:'Quét',pan:'Lướt',blur:'Rõ dần',typewriter:'Gõ chữ',stomp:'Nhấn',tumble:'Xoay'}
  const anim = el?.anim ?? {kind:'none',delay:0,duration:700}
  const apply=(kind:AnimationKind)=>{
    editor.doc.undo.stopCapturing()
    if(pageMode)animatePage(kind)
    else editor.updateSelected(e=>e.hidden?null:({anim:kind==='none'?null:{kind,delay:e.anim?.delay??0,duration:e.anim?.duration??700}}))
    editor.doc.undo.stopCapturing()
  }
  // Animate the whole page in reading order with a stagger.
  const animatePage = (kind: AnimationKind) => {
    if (!pageId) return;
    const ids = editor.s.pages[pageId].elementIds;
    const sorted = ids
      .map((id) => editor.s.elements[id])
      .filter(e=>e && !e.locked && !e.hidden)
      .sort((a, b) => (Math.abs(a.y - b.y) > 40 ? a.y - b.y : a.x - b.x));
    editor.doc.updateElements(Object.fromEntries(sorted.map((e, i) => [e.id, { anim: kind === 'none' ? null : { kind, delay: Math.round(i*Math.min(140,4000/Math.max(1,sorted.length-1))), duration: 700 } }])));
    editor.toast(kind === 'none' ? 'Đã bỏ chuyển động trên các lớp có thể sửa' : `${sorted.length} lớp xuất hiện lần lượt`);
  };

  return (
    <>
      <button className="tk-primary" disabled={!order.length} onClick={()=>editor.ui.set({presenting:true,presentStart:Math.max(0,order.indexOf(pageId))})}>Xem trình chiếu</button>
      <Section title="Chuyển trang">
        <div className="motion-choices">{Object.entries(options).map(([key,name])=>
          <button aria-label={'Chuyển trang · '+name} key={key} aria-pressed={page.transition===key}
            onClick={()=>{editor.doc.undo.stopCapturing();editor.doc.updatePage(pageId,{transition:key as PageTransition})}}>{name}</button>)}</div>
        <button className="btn btn-outline" onClick={()=>{
          editor.doc.undo.stopCapturing()
          editor.doc.transact(()=>editor.s.pageOrder.forEach(id=>editor.doc.updatePage(id,{transition:page.transition})))
          editor.toast('Đã áp dụng cho '+editor.s.pageOrder.length+' trang')
        }}>Áp dụng chuyển trang cho tất cả</button>
        <span className="label">Thời gian tự phát (giây)</span>
        <Slider label="Thời gian tự phát" min={1} max={60} value={page.duration} onChange={duration=>editor.doc.updatePage(pageId,{duration})}/>
      </Section>
      <Section title="Chuyển động">
        <div className="studio-options">
          <button disabled={!el} aria-pressed={!pageMode} onClick={()=>setScope('layer')}>Lớp đang chọn</button>
          <button aria-pressed={pageMode} onClick={()=>setScope('page')}>Cả trang</button>
        </div>
        {pageMode&&<p>Áp dụng lần lượt cho các lớp đang hiện và chưa khóa trên trang này.</p>}
          <div className="effect-grid">
            {ANIMATIONS.map((a) => (
              <button
                key={a.kind} aria-label={'Chuyển động · '+labels[a.kind]} aria-pressed={!pageMode && anim.kind===a.kind}
                className={`effect-tile ${!pageMode && anim.kind === a.kind ? 'is-on' : ''}`}
                onMouseEnter={() => setHover(a.kind)}
                onMouseLeave={() => setHover(null)}
                onClick={() => apply(a.kind)}
              >
                <span className="face">{a.kind === 'none' ? <span style={{ fontWeight: 700, fontSize: 26 }}>Ag</span> : <Preview kind={a.kind} playing={hover === a.kind || anim.kind === a.kind} />}</span>
                {labels[a.kind]}
              </button>
            ))}
          </div>
          {!pageMode && anim.kind !== 'none' ? (
            <div style={{ marginTop: 14 }}>
              <span className="label">Thời lượng (giây)</span>
              <Slider label="Thời lượng" value={anim.duration / 1000} min={0.1} max={4} step={0.05} unit="s" onChange={(v) => editor.updateSelected((e) => (e.anim ? { anim: { ...e.anim, duration: Math.round(v * 1000) } } : null))} />
              <span className="label">Độ trễ (giây)</span>
              <Slider label="Độ trễ" value={anim.delay / 1000} min={0} max={8} step={0.05} unit="s" onChange={(v) => editor.updateSelected((e) => (e.anim ? { anim: { ...e.anim, delay: Math.round(v * 1000) } } : null))} />
            </div>
          ) : null}
        {!pageMode&&el&&!el.locked&&<MotionPoints key={el.id} el={el} duration={page.duration} save={motion=>editor.update(el.id,{motion})}/>}
      </Section>
    </>
  );
}
