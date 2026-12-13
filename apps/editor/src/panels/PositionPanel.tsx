import { useEffect, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import type { Element } from '../doc/types';
import { Icon } from '../ui/icons';
import { Section } from './controls';

function NumField({ label, value, onCommit, suffix }: { label: string; value: number; onCommit: (v: number) => void; suffix?: string }) {
  const [v, setV] = useState(String(Math.round(value * 10) / 10));
  useEffect(() => setV(String(Math.round(value * 10) / 10)), [value]);
  return (
    <label className="field" style={{ height: 34, padding: '0 8px' }}>
      <span className="muted" style={{ fontSize: 12, minWidth: 18 }}>
        {label}
      </span>
      <input
        aria-label={label}
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => {
          const n = Number(v);
          if (v.trim() && Number.isFinite(n) && Math.abs(n) <= 100000 && n !== Math.round(value * 10) / 10) onCommit(n);
          setV(String(Math.round(value * 10) / 10));
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const n = Number(v) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1);
            if (!Number.isFinite(n) || Math.abs(n)>100000) return;
            setV(String(n));
            onCommit(n);
          }
        }}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      />
      {suffix ? <span className="muted">{suffix}</span> : null}
    </label>
  );
}

export default function PositionPanel() {
  const editor = useEditor();
  const sel = useUI((s) => s.selection);
  const els = useDoc((s) => sel.map((id) => s.elements[id]).filter(Boolean)) as Element[];
  const [ratio, setRatio] = useState(true);
  const [scope,setScope] = useState<'page'|'selection'>('selection');
  if (els.some(el=>el.locked)) return <><p>Vùng chọn có lớp đang khóa.</p>
    <button className="btn btn-outline" onClick={()=>editor.toggleLock()}>Mở khóa các lớp</button></>
  if (!els.length) return <div className="hint">Chọn một hoặc nhiều lớp trên trang để căn chỉnh.</div>;
  const one = els.length === 1 ? els[0] : null;
  const count = editor.layoutUnits().length;
  const multi = count > 1;

  return (
    <>
      <Section title="Thứ tự lớp">
        <div className="grid-2">
          <button className="btn btn-outline" onClick={() => editor.reorder('forward')}>
            <Icon name="forward" /> Tiến một lớp
          </button>
          <button className="btn btn-outline" onClick={() => editor.reorder('backward')}>
            <Icon name="backward" /> Lùi một lớp
          </button>
          <button className="btn btn-outline" onClick={() => editor.reorder('front')}>
            <Icon name="front" /> Lên đầu
          </button>
          <button className="btn btn-outline" onClick={() => editor.reorder('back')}>
            <Icon name="back" /> Xuống cuối
          </button>
        </div>
      </Section>
      {multi && <div className="studio-options">
        <button aria-pressed={scope==='selection'} onClick={()=>setScope('selection')}>Theo vùng chọn</button>
        <button aria-pressed={scope==='page'} onClick={()=>setScope('page')}>Theo trang</button>
      </div>}
      <Section title={multi && scope==='selection' ? 'Căn theo vùng chọn' : 'Căn theo trang'}>
        <div className="grid-3">
          {(
            [
              ['left', 'align-left-obj', 'Trái'],
              ['hcenter', 'align-hcenter-obj', 'Giữa'],
              ['right', 'align-right-obj', 'Phải'],
              ['top', 'align-top-obj', 'Trên'],
              ['vcenter', 'align-vcenter-obj', 'Giữa'],
              ['bottom', 'align-bottom-obj', 'Dưới'],
            ] as const
          ).map(([m, icon, label]) => (
            <button key={m} aria-label={m==='hcenter'?'Căn giữa ngang':m==='vcenter'?'Căn giữa dọc':'Căn '+label.toLowerCase()} className="btn btn-outline" onClick={() => editor.align(m,scope)}>
              <Icon name={icon} size={14}/> {label}
            </button>
          ))}
        </div>
        {multi ? (
          <div className="grid-3" style={{ marginTop: 8 }}>
            <button className="btn btn-outline" onClick={() => editor.distribute('x')} disabled={count < 3}>
              <Icon name="distribute-h" /> Đều ngang
            </button>
            <button className="btn btn-outline" onClick={() => editor.distribute('y')} disabled={count < 3}>
              <Icon name="distribute-v" /> Đều dọc
            </button>
            <button className="btn btn-outline" onClick={() => editor.tidy()}>
              <Icon name="tidy" /> Xếp lưới
            </button>
          </div>
        ) : null}
      </Section>
      {one ? (
        <Section
          title="Kích thước và vị trí"
          action={
            <button onClick={() => setRatio((r) => !r)} style={{ color: ratio ? 'var(--cobalt)' : undefined }}>
              {ratio ? 'Giữ tỷ lệ' : 'Tự do'}
            </button>
          }
        >
          <div className="grid-2">
            <NumField label="X" value={one.x} onCommit={(x) => editor.update(one.id, { x })} />
            <NumField label="Y" value={one.y} onCommit={(y) => editor.update(one.id, { y })} />
            <NumField
              label="Rộng"
              value={one.w}
              onCommit={(w) => {
                if (w <= 0) return;
                const h = ratio && one.type !== 'text' ? (one.h * w) / one.w : one.h;
                const patch: Partial<Element> & Record<string, unknown> = { w, h };
                if (one.type === 'text' && ratio) patch.fontSize = Math.round(one.fontSize * (w / one.w) * 10) / 10;
                editor.update(one.id, patch);
              }}
            />
            {one.type !== "text" && <NumField
              label="Cao"
              value={one.h}
              onCommit={(h) => {
                if (h <= 0) return;
                editor.update(one.id, ratio ? { h, w: (one.w * h) / one.h } : { h });
              }}
            />}
            <NumField
              label="Góc"
              value={one.rotation}
              onCommit={(r) => editor.update(one.id, { rotation: ((r % 360) + 360) % 360 })}
            />
            <button
              className="btn btn-outline"
              onClick={() => {
                editor.update(one.id, { rotation: (one.rotation + 90) % 360 });
              }}
            >
              <Icon name="rotate" /> Xoay 90°
            </button>
          </div>
        </Section>
      ) : null}
      {one && (one.type === 'image' || one.type === 'svg' || one.type === 'chart' || one.type === 'draw' || one.type === 'shape') ? (
        <Section title="Mô tả hình">
          <textarea
            defaultValue={one.alt ?? ''}
            key={one.id}
            placeholder="Nhập mô tả cho lớp này…"
            onBlur={(e) => editor.update(one.id, { alt: e.target.value.trim() || undefined })}
            onKeyDown={(e) => e.stopPropagation()}
            style={{ width: '100%', height: 72, borderRadius: 10, border: 0, boxShadow: 'inset 0 0 0 1px var(--line)', padding: 10, resize: 'vertical', background: 'var(--sheet)' }}
          />
        </Section>
      ) : null}
      <Section title="Khóa">
        <button className="btn btn-outline btn-block" onClick={() => editor.toggleLock()}>
          <Icon name={els.every((e) => e.locked) ? 'unlock' : 'lock'} /> {els.every((e) => e.locked) ? 'Mở khóa' : 'Khóa vị trí'}
        </button>
      </Section>
    </>
  );
}
