import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import type { Element, TextEffectKind, TextElement } from '../doc/types';
import { Section, Slider } from './controls';
import { COBALT } from '../doc/colors';

const TEXT_FX: { kind: TextEffectKind; label: string; style: React.CSSProperties }[] = [
  { kind: 'none', label: 'Gốc', style: {} },
  { kind: 'shadow', label: 'Bóng chữ', style: { textShadow: '3px 3px 4px rgba(0,0,0,.45)' } },
  { kind: 'lift', label: 'Nổi', style: { textShadow: '0 6px 10px rgba(0,0,0,.28)' } },
  { kind: 'hollow', label: 'Rỗng', style: { color: 'transparent', WebkitTextStroke: '1.5px #0B0B0D' } },
  { kind: 'splice', label: 'Lệch màu', style: { color: 'transparent', WebkitTextStroke: '1.5px #0B0B0D', textShadow: '3px 3px 0 #FFE600' } },
  { kind: 'outline', label: 'Viền chữ', style: { WebkitTextStroke: `4px ${COBALT}`, paintOrder: 'stroke' } as React.CSSProperties },
  { kind: 'echo', label: 'Dư ảnh', style: { textShadow: '3px 2px 0 rgba(11,11,13,.45), 6px 4px 0 rgba(11,11,13,.2)' } },
  { kind: 'glitch', label: 'Nhiễu', style: { textShadow: '-3px 0 #00E5FF, 3px 0 #FF2BD6' } },
  { kind: 'neon', label: 'Neon', style: { color: '#fff', textShadow: '0 0 4px #FF3C8E, 0 0 10px #FF3C8E, 0 0 18px #FF3C8E' } },
  { kind: 'highlight', label: 'Tô nền', style: { background: '#FFE600', padding: '0 4px', borderRadius: 4 } },
];

const DEFAULT_COLOR: Partial<Record<TextEffectKind, string>> = {
  shadow: '#0B0B0D',
  splice: '#FFE600',
  outline: COBALT,
  echo: '#0B0B0D',
  neon: '#FF3C8E',
  highlight: '#FFE600',
};

export default function EffectsPanel() {
  const editor = useEditor();
  const sel = useUI((s) => s.selection);
  const els = useDoc((s) => sel.map((id) => s.elements[id]).filter(Boolean)) as Element[];
  const el = els[0];
  if (!el) return <p>Chọn chữ, hình hoặc ảnh trên trang để thêm hiệu ứng.</p>
  if (els.some(layer=>layer.locked)) return <p>Mở khóa các lớp trước khi áp dụng hiệu ứng.</p>
  const text = els.every(e=>e.type==='text') ? (el as TextElement) : null;
  const fx = text?.effect;
  const setFx = (patch: Partial<TextElement['effect']>) => editor.updateSelected((e) => (e.type === 'text' ? { effect: { ...e.effect, ...patch } } : null));
  const shadow = el.shadow;
  const intensity = ['hollow','outline','splice'].includes(fx?.kind ?? '') ? 'Độ dày' : fx?.kind==='highlight' ? 'Bo góc' : 'Cường độ';
  const tint = (value:string) => /^#[a-f0-9]{6}$/i.test(value) ? value : '#182745';
  function step(run:()=>void){
    editor.doc.undo.stopCapturing()
    run()
    editor.doc.undo.stopCapturing()
  }

  return (
    <>
      {text && fx ? (
        <>
          <Section title="Kiểu chữ">
            <div className="effect-grid">
              {TEXT_FX.map((f) => (
                <button
                  key={f.kind} aria-label={f.label} aria-pressed={fx.kind===f.kind}
                  className={`effect-tile ${fx.kind === f.kind ? 'is-on' : ''}`}
                  onClick={() => step(()=>setFx({ kind: f.kind, color: f.kind === fx.kind ? fx.color : DEFAULT_COLOR[f.kind] ?? fx.color }))}
                >
                  <span className="face">
                    <span style={{ fontFamily: `"${text.fontFamily}"`, ...f.style }}>Aa</span>
                  </span>
                  {f.label}
                </button>
              ))}
            </div>
          </Section>
          {fx.kind !== 'none' ? (
            <div style={{ marginTop: 14 }}>
              {['shadow', 'splice', 'outline', 'echo', 'neon', 'highlight'].includes(fx.kind) ? (
                <div className="row-between" style={{ marginBottom: 10 }}>
                  <span className="label">Màu hiệu ứng</span>
                  <input type="color" aria-label="Màu hiệu ứng" value={tint(fx.color)} onChange={e=>setFx({color:e.target.value})}/>
                </div>
              ) : null}
              {fx.kind !== 'glitch' ? (
                <>
                  <span className="label">{intensity}</span>
                  <Slider label={intensity} value={fx.amount} min={0} max={100} onChange={(amount) => setFx({ amount })} />
                </>
              ) : null}
              {['shadow', 'splice', 'echo', 'glitch'].includes(fx.kind) ? (
                <>
                  <span className="label">Khoảng lệch</span>
                  <Slider label="Khoảng lệch" value={fx.offset} min={0} max={100} onChange={(offset) => setFx({ offset })} />
                </>
              ) : null}
              {['shadow', 'splice', 'echo'].includes(fx.kind) ? (
                <>
                  <span className="label">Góc chiếu</span>
                  <Slider label="Góc chiếu" value={fx.direction} min={-180} max={180} unit="°" onChange={(direction) => setFx({ direction })} />
                </>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
      <Section
        title="Bóng đổ"
        action={
          shadow ? (
            <button onClick={() => editor.updateSelected({ shadow: null })}>Bỏ bóng</button>
          ) : (
            <button onClick={() => editor.updateSelected({ shadow: { x: 0, y: 16, blur: 40, color: 'rgba(11,11,13,0.28)' } })}>Thêm bóng</button>
          )
        }
      >
        {shadow ? (
          <>
            <div className="row-between" style={{ marginBottom: 10 }}>
              <span className="label">Màu bóng</span>
              <input type="color" aria-label="Màu bóng" value={tint(shadow.color)}
                onChange={e=>editor.updateSelected({shadow:{...shadow,color:e.target.value}})}/>
            </div>
            <span className="label">Làm mờ bóng</span>
            <Slider label="Làm mờ bóng" value={shadow.blur} min={0} max={200} onChange={(blur) => editor.updateSelected({ shadow: { ...shadow, blur } })} />
            <span className="label">Dịch ngang</span>
            <Slider label="Dịch ngang" value={shadow.x} min={-200} max={200} onChange={(x) => editor.updateSelected({ shadow: { ...shadow, x } })} />
            <span className="label">Dịch dọc</span>
            <Slider label="Dịch dọc" value={shadow.y} min={-200} max={200} onChange={(y) => editor.updateSelected({ shadow: { ...shadow, y } })} />
          </>
        ) : (
          <p className="hint" style={{ margin: 0 }}>
            Tạo chiều sâu cho hình ảnh, chữ và hình khối.
          </p>
        )}
      </Section>
      <Section title="Độ mờ lớp">
        <Slider label="Độ mờ lớp" value={el.blur ?? 0} min={0} max={80} onChange={(blur) => editor.updateSelected({ blur: blur || undefined })} />
      </Section>
    </>
  );
}
