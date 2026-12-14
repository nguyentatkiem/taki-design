import { useEditor } from '../editor/Editor';
import { useDoc, useUI } from '../editor/hooks';
import type { ImageElement, ImageFilters } from '../doc/types';
import { DUOTONES, FILTER_PRESETS, ImageFilterDef } from '../render/paint';
import { Section, Slider } from './controls';
import { NO_FILTERS } from '../doc/factory';
const ADJUST: { key: keyof ImageFilters; label: string; min: number }[] = [
  { key: 'brightness', label: 'Độ sáng', min: -100 },
  { key: 'contrast', label: 'Tương phản', min: -100 },
  { key: 'saturation', label: 'Bão hòa', min: -100 },
  { key: 'temperature', label: 'Độ ấm', min: -100 },
  { key: 'tint', label: 'Sắc độ', min: -100 },
  { key: 'blur', label: 'Làm mờ', min: 0 },
  { key: 'vignette', label: 'Tối góc', min: 0 },
  { key: 'sharpen', label: 'Độ sắc nét', min: 0 },
  { key: 'grain', label: 'Hạt phim', min: 0 },
];

export default function AdjustPanel() {
  const editor = useEditor();
  const sel = useUI((s) => s.selection);
  const el = useDoc((s) => s.elements[sel[0]]) as ImageElement | undefined;
  if (!el || el.type !== 'image') return <div className="hint">Chọn một ảnh để chỉnh.</div>;
  const url = editor.doc.assetUrl(el.assetId);
  const f = el.filters;
  const set = (patch: Partial<ImageFilters>) => editor.update(el.id, { filters: { ...f, ...patch } } as Partial<ImageElement>);

  return (
    <>
      <Section title="Bộ lọc" action={f.preset !== 'none' ? <button onClick={() => set({ preset: 'none' })}>Bỏ lọc</button> : null}>
        <div className="grid-3">
          {Object.keys(FILTER_PRESETS).map((name) => (
            <button key={name} className="effect-tile" aria-pressed={f.preset===name} onClick={() => set({ preset: name })}>
              <span className="face" style={{ overflow: 'hidden', boxShadow: f.preset === name ? '0 0 0 2px var(--cobalt)' : undefined }}>
                {url ? (
                  <svg viewBox="0 0 100 100" width="100%" height="100%">
                    <defs>
                      <ImageFilterDef id={`pv-${name}`} filters={{ ...NO_FILTERS, preset: name }} w={100} h={100} />
                    </defs>
                    <image href={url} width="100" height="100" preserveAspectRatio="xMidYMid slice" filter={name === 'none' ? undefined : `url(#pv-${name})`} />
                  </svg>
                ) : null}
              </span>
              {name === 'none' ? 'Gốc' : name}
            </button>
          ))}
        </div>
        {f.preset !== 'none' && <label>Cường độ bộ lọc (%)
          <Slider label="Cường độ bộ lọc" min={0} max={100} value={f.presetStrength ?? 100} onChange={presetStrength=>set({presetStrength})}/>
        </label>}
      </Section>
      <Section title="Điều chỉnh" action={<button onClick={() => set({ ...NO_FILTERS, sharpen:0, preset: f.preset })}>Đặt lại</button>}>
        {ADJUST.map((a) => (
          <div key={a.key}>
            <span className="label">{a.label}</span>
            <Slider label={a.label} value={(f[a.key] as number | undefined) ?? 0} min={a.min} max={100} onChange={(v) => set({ [a.key]: v })} />
          </div>
        ))}
      </Section>
      <Section title="Hai tông màu" action={f.duotone ? <button onClick={() => set({ duotone: null })}>Bỏ màu</button> : null}>
        <div className="grid-3">
          {DUOTONES.map((d) => (
            <button
              key={d.join()}
              className="tile"
              style={{ aspectRatio: '1', background: `linear-gradient(135deg, ${d[0]}, ${d[1]})`, boxShadow: f.duotone?.join() === d.join() ? '0 0 0 2px var(--cobalt)' : undefined }}
              onClick={() => set({ duotone: d })}
              aria-label={`Hai màu ${d.join(' và ')}`}
            />
          ))}
        </div>
        <div className="tk-pair">{['Màu vùng tối','Màu vùng sáng'].map((label,index)=><label key={label}>{label}
          <input type="color" aria-label={label} value={(f.duotone??DUOTONES[0])[index]} onChange={e=>{
            const pair:[string,string]=[...(f.duotone??DUOTONES[0])];
            pair[index]=e.target.value;set({duotone:pair});
          }}/>
        </label>)}</div>
      </Section>
    </>
  );
}
